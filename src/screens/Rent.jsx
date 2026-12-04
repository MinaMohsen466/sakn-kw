import { ask, notify } from '../lib/dialog';
import { useEffect, useState } from 'react';
import { useHouse } from '../App';
import { supabase } from '../lib/supabase';
import { fmt, isoDate, monthLabel, monthStart, shortDate, toFils, MONTHS } from '../lib/money';
import { AmountInput, Avatar, Crystal, FilePick, Header, Icon, Sheet } from '../lib/ui';
import { openReceipt, uploadReceipt } from '../lib/receipts';
import { sendReminder } from '../lib/remind';
import { exemptIn, isAway, rentShares } from '../lib/away';

// rent start month: a zero base amount followed by the first real amount
export function rentStart(changes) {
  const base = changes.find((c) => c.from_month === '2000-01-01');
  if (!base || Number(base.amount) > 0) return null;
  return changes.find((c) => c.from_month > '2000-01-01' && Number(c.amount) > 0)?.from_month || null;
}
const nextMonth = (iso) => { const d = new Date(iso + 'T00:00'); return isoDate(new Date(d.getFullYear(), d.getMonth() + 1, 1)); };

export default function Rent() {
  const { house, active, me, isAdmin, nameOf, memberOf, reload, rentFor, rentChanges, rentExempt } = useHouse();
  const start = rentStart(rentChanges);
  const [m, setM] = useState(() => start && start > isoDate(monthStart()) ? new Date(start + 'T00:00') : monthStart());
  const [pays, setPays] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [sheet, setSheet] = useState(null);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const month = isoDate(m);
  async function load() { const { data } = await supabase.from('rent_payments').select('*').eq('house_id', house.id).order('month', { ascending: false }); setPays(data || []); setLoaded(true); }
  useEffect(() => { load(); }, [house.id]);

  const total = toFils(rentFor(m));
  const changedThisMonth = rentChanges.some((c) => c.from_month === month && c.from_month !== '2000-01-01' && c.from_month !== start);
  // members an admin took out of this month's rent; their share is spread over the rest
  const exempt = exemptIn(rentExempt, month);
  const billed = active.filter((x) => !exempt.has(x.user_id));
  const shares = rentShares(total, active, month, rentExempt);
  const shareOf = (uid) => shares[active.findIndex((x) => x.user_id === uid)] || 0;
  const isCollector = house.rent_collector === me.user_id;
  // the collector holds the rent money, so their own share counts as received without a pay step
  const real = pays.filter((p) => p.month === month);
  const colShare = house.rent_collector ? shareOf(house.rent_collector) : 0;
  const mp = house.rent_collector && colShare && !real.some((p) => p.user_id === house.rent_collector && p.status === 'confirmed')
    ? [...real.filter((p) => p.user_id !== house.rent_collector), { id: 'collector', user_id: house.rent_collector, month, amount: colShare / 1000, status: 'confirmed', self: true }]
    : real;
  const payOf = (uid) => mp.find((p) => p.user_id === uid);
  const mine = payOf(me.user_id);
  const confirmedF = mp.filter((p) => p.status === 'confirmed' && !exempt.has(p.user_id)).reduce((a, p) => a + toFils(p.amount), 0);
  const nConfirmed = mp.filter((p) => p.status === 'confirmed' && !exempt.has(p.user_id)).length;
  const pending = mp.filter((p) => p.status === 'pending');
  const unpaid = billed.filter((x) => x.user_id !== house.rent_collector && (!payOf(x.user_id) || payOf(x.user_id).status === 'rejected'));
  const iExempt = exempt.has(me.user_id);

  // keep a real record of the collector's own share for months up to now, so history and statements stay right
  useEffect(() => {
    if (!isCollector || !colShare || !loaded) return;
    const ex = real.find((p) => p.user_id === me.user_id);
    if (!ex && month > isoDate(monthStart())) return; // future months: only fix an existing record
    if (ex?.status === 'confirmed' && toFils(ex.amount) === colShare) return;
    (async () => {
      const now = new Date().toISOString();
      let id = ex?.id;
      if (!id) {
        const { data, error } = await supabase.from('rent_payments').insert({ house_id: house.id, month, user_id: me.user_id, amount: colShare / 1000, status: 'pending', submitted_at: now }).select('id').single();
        if (error) return; id = data.id;
      }
      const { error } = await supabase.from('rent_payments').update({ status: 'confirmed', amount: colShare / 1000, decided_by: me.user_id, decided_at: now }).eq('id', id);
      if (!error) load();
    })();
  }, [isCollector, month, colShare, loaded, pays]);

  async function submit() {
    setBusy(true);
    try {
      const receipt_path = file ? await uploadReceipt(house.id, 'rent', file) : null;
      const row = { house_id: house.id, month, user_id: me.user_id, amount: shareOf(me.user_id) / 1000, receipt_path, status: 'pending', submitted_at: new Date().toISOString() };
      const { error } = mine ? await supabase.from('rent_payments').update(row).eq('id', mine.id) : await supabase.from('rent_payments').insert(row);
      if (error) throw error;
      setFile(null); await load();
    } catch (e) { notify(e.message); }
    setBusy(false);
  }
  async function decide(p, status) {
    if (status === 'rejected' && !await ask(`رفض دفعة ${nameOf(p.user_id)}؟`, { danger: true, ok: 'رفض' })) return;
    await supabase.from('rent_payments').update({ status, decided_by: me.user_id, decided_at: new Date().toISOString() }).eq('id', p.id); load();
  }
  const remindAll = () => sendReminder({ house, me, link: '/rent', mentions: unpaid.filter((x) => x.user_id !== me.user_id).map((x) => x.user_id),
    body: `تذكير إيجار ${monthLabel(m)} 🏠\n` + unpaid.map((x) => `• @${x.display_name}: ${fmt(shareOf(x.user_id) / 1000)}`).join('\n') + '\nارفعوا إيصال التحويل من صفحة الإيجار' });
  const remindOne = (x) => sendReminder({ house, me, to: x.user_id, toName: x.display_name, link: '/rent',
    body: `هلا ${x.display_name} 👋\nتذكير بإيجار ${monthLabel(m)}: حصتك ${fmt(shareOf(x.user_id) / 1000)}\nارفع إيصال التحويل من صفحة الإيجار` });
  const shift = (n) => setM(new Date(m.getFullYear(), m.getMonth() + n, 1));
  async function toggleExempt(x) {
    const p = payOf(x.user_id);
    if (exempt.has(x.user_id)) {
      if (!await ask(`إلغاء إعفاء ${x.display_name} من إيجار ${monthLabel(m)}؟\nبترجع عليه حصته، وحصص الباقين بتنزل.`, { ok: 'إلغاء الإعفاء' })) return;
      const { error } = await supabase.from('rent_exemptions').delete().eq('house_id', house.id).eq('month', month).eq('user_id', x.user_id);
      if (error) return notify(error.message);
    } else {
      const warn = p && !p.self && p.status !== 'rejected' ? `\n\nتنبيه: ${x.display_name} ${p.status === 'confirmed' ? 'دافع' : 'رافع إيصال'} لهذا الشهر، رجّعوا له المبلغ بينكم.` : '';
      if (!await ask(`إعفاء ${x.display_name} من إيجار ${monthLabel(m)}؟\nحصته (${fmt(shareOf(x.user_id) / 1000)}) تتوزع على الباقين حسب نسبهم.${warn}`, { ok: 'إعفاء' })) return;
      const { error } = await supabase.from('rent_exemptions').insert({ house_id: house.id, month, user_id: x.user_id });
      if (error) return notify(error.message);
    }
    reload();
  }

  if (!total && start && month < start) return (
    <>
      <Header title={`إيجار ${MONTHS[m.getMonth()]}`} icon="key" right={<div className="row" style={{ gap: 6 }}>
        <button className="ic icl" onClick={() => shift(-1)} aria-label="الشهر السابق"><Icon n="chevR" /></button><button className="ic icl" onClick={() => shift(1)} aria-label="الشهر التالي"><Icon n="chevL" /></button>
        {isAdmin && <button className="ic icl" onClick={() => setSheet('settings')} aria-label="إعدادات الإيجار"><Icon n="sliders" /></button>}
      </div>} />
      <div className="content"><div className="card empty">
        <Icon n="calendar" />
        <div className="t" style={{ color: 'var(--g8)', margin: '8px 0' }}>الإيجار يبدأ من {monthLabel(new Date(start + 'T00:00'))}</div>
        <div>ما في إيجار على {monthLabel(m)}</div>
        <button className="btn o" style={{ marginTop: 12 }} onClick={() => setM(new Date(start + 'T00:00'))}>روح لشهر البداية</button>
      </div></div>
      {sheet === 'settings' && <RentSettings house={house} active={active} m={m} rentFor={rentFor} rentChanges={rentChanges} pays={pays} onClose={() => setSheet(null)} onDone={() => { setSheet(null); reload(); load(); }} />}
    </>
  );

  if (!total) return (
    <>
      <Header title="الإيجار" icon="key" />
      <div className="content"><div className="card empty">
        <Icon n="key" />
        <div className="t" style={{ color: 'var(--g8)', margin: '8px 0' }}>لم يُحدد مبلغ الإيجار بعد</div>
        {isAdmin ? <button className="btn" onClick={() => setSheet('settings')}>تحديد الإيجار والمحصّل</button> : <div>اطلب من مدير السكن تحديد الإيجار</div>}
      </div></div>
      {sheet === 'settings' && <RentSettings house={house} active={active} m={m} rentFor={rentFor} rentChanges={rentChanges} pays={pays} onClose={() => setSheet(null)} onDone={() => { setSheet(null); reload(); load(); }} />}
    </>
  );

  const status = (p) => p?.self || (p?.status === 'confirmed' && p.user_id === house.rent_collector && p.decided_by === p.user_id) ? <span className="pill pg">المحصّل ✓</span> : !p ? <span className="pill pr">لم يدفع</span> : p.status === 'confirmed' ? <span className="pill pg">مدفوع ✓</span> : p.status === 'pending' ? <span className="pill pa">بانتظار التأكيد</span> : <span className="pill pr">مرفوض</span>;

  return (
    <>
      <Header title={`إيجار ${MONTHS[m.getMonth()]}`} icon="key" sub={`المحصّل: ${nameOf(house.rent_collector)} · يستحق يوم ${house.rent_due_day}${start ? ` · من ${monthLabel(new Date(start + 'T00:00'))}` : ''}`}
        right={<div className="row" style={{ gap: 6 }}>
          <button className="ic icl" onClick={() => shift(-1)} aria-label="الشهر السابق"><Icon n="chevR" /></button><button className="ic icl" onClick={() => shift(1)} aria-label="الشهر التالي"><Icon n="chevL" /></button>
          {isAdmin && <button className="ic icl" onClick={() => setSheet('settings')} aria-label="إعدادات الإيجار"><Icon n="sliders" /></button>}
        </div>} />
      <div className="content">
        <div className="hero">
          <Crystal size={130} style={{ left: 120, top: -50, transform: 'rotate(25deg)', opacity: 0.5 }} />
          <div className="row">
            <div>
              <div className="s">تم تحصيل</div>
              <div className="big" style={{ fontSize: 30 }}>{fmt(confirmedF / 1000, { cur: false })}</div>
              <div className="s">من {fmt(total / 1000)}{changedThisMonth && <span className="pill pl" style={{ marginRight: 6 }}>إيجار جديد</span>}</div>
            </div>
            <div className="ring" style={{ background: `conic-gradient(#A8E04A 0 ${(nConfirmed / Math.max(1, billed.length)) * 100}%, rgba(255,255,255,.15) 0 100%)` }}>
              <div><b style={{ fontSize: 22 }}>{nConfirmed}/{billed.length}</b><span className="s" style={{ fontSize: 11 }}>دفعوا</span></div>
            </div>
          </div>
          <div className="row" style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid rgba(255,255,255,.12)' }}>
            <div><div className="s">حصتك · {monthLabel(m)}</div><div className="t" style={{ fontSize: 18 }}>{fmt(shareOf(me.user_id) / 1000)}</div></div>
            {iExempt ? <span className="pill pl">معفى</span> : status(mine)}
          </div>
        </div>
        {isAdmin && <button className="card row" onClick={() => setSheet('collector')}>
          <div className="row" style={{ gap: 10 }}><Avatar m={memberOf(house.rent_collector)} size="sm" /><div style={{ textAlign: 'right' }}><div className="t">المحصّل: {nameOf(house.rent_collector) || 'ما في'}</div><div className="s">اللي يستلم الإيجار ويأكد الإيصالات</div></div></div>
          <span className="btn sm o">تغيير</span>
        </button>}
        {iExempt && <div className="banner info"><Icon n="check" />أنت معفى من إيجار {monthLabel(m)}. ما عليك شي هالشهر.</div>}
        {house.rent_collector && !iExempt && <Wamd collector={memberOf(house.rent_collector)} amount={shareOf(me.user_id) / 1000} canEdit={isCollector || isAdmin} isCollector={isCollector} showPay={!isCollector && (!mine || mine.status === 'rejected')} onSaved={reload} />}
        {isCollector && colShare > 0 && <div className="banner info"><Icon n="check" />أنت المحصّل، فحصتك ({fmt(colShare / 1000)}) محسوبة مستلمة. دورك تأكد أو ترفض إيصالات الباقين.</div>}
        {!isCollector && !iExempt && (!mine || mine.status === 'rejected' || mine.status === 'pending') && <>
          {mine?.status === 'rejected' && <div className="banner pr"><Icon n="alert" />المحصّل رفض الإيصال السابق. ارفع إيصال صحيح.</div>}
          {mine?.status === 'pending' ? (
            <div className="card row"><div className="row" style={{ gap: 10 }}><div className="ico"><Icon n="refresh" /></div><div><div className="t">بانتظار التأكيد</div><div className="s">سيؤكد {nameOf(house.rent_collector)} الاستلام</div></div></div>
              {mine.receipt_path && <button className="btn sm o" onClick={() => openReceipt(mine.receipt_path)}>الإيصال</button>}</div>
          ) : <>
            <FilePick file={file} onChange={setFile} label="إرفاق إيصال التحويل" hint="سكرين شوت من تطبيق البنك" />
            {<div className="banner info"><Icon n="chat" />بدل الواتساب: ارفع الإيصال هنا ويوصل لـ{nameOf(house.rent_collector)} مباشرة</div>}
            <button className="btn l" style={{ height: 58, fontSize: 18 }} disabled={busy || !file} onClick={submit}>{busy ? '...' : <><Icon n="check" />دفعت</>}</button>
          </>}
        </>}

        {isCollector && pending.map((p) => (
          <div className="card" key={p.id} style={{ border: '1.5px solid #F4D27E' }}>
            <div className="row">
              <div className="row" style={{ gap: 10 }}><Avatar m={memberOf(p.user_id)} /><div><div className="t">رفع إيصال الإيجار</div><div className="s">{fmt(p.amount)} · {shortDate(p.submitted_at)}</div></div></div>
              <span className="pill pa">بانتظار التأكيد</span>
            </div>
            <div className="row" style={{ marginTop: 12, gap: 10 }}>
              {p.receipt_path ? <button className="receipt" style={{ width: 52, height: 52 }} onClick={() => openReceipt(p.receipt_path)} aria-label="الإيصال"><Icon n="receipt" /></button> : <span className="s">بدون إيصال</span>}
              <button className="btn sm l" style={{ flex: 1 }} onClick={() => decide(p, 'confirmed')}><Icon n="check" />تأكيد الاستلام</button>
              <button className="btn sm o" style={{ color: 'var(--red)' }} onClick={() => decide(p, 'rejected')}>رفض</button>
            </div>
          </div>
        ))}

        <div className="sec">الحالة<span>{fmt(shareOf(me.user_id) / 1000, { cur: false })} حصتك</span></div>
        <div className="card" style={{ padding: '6px 16px' }}>
          {active.map((x) => { const p = payOf(x.user_id); const ex = exempt.has(x.user_id); return (
            <div className="li" key={x.user_id} style={ex ? { opacity: 0.7 } : undefined}>
              <Avatar m={x} />
              <div className="grow"><div className="s">{x.user_id === me.user_id ? 'أنت · ' : ''}{isAway(x) ? 'مسافر · ' : ''}{ex ? 'معفى هالشهر' : fmt(shareOf(x.user_id) / 1000, { cur: false })}{p?.receipt_path ? ' · ' : ''}{p?.receipt_path && <button className="link s" onClick={() => openReceipt(p.receipt_path)}><Icon n="clip" /> إيصال</button>}</div></div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
                {ex ? <span className="pill pl">معفى</span> : status(p)}
                {!ex && (!p || p.status === 'rejected') && x.user_id !== me.user_id && <button className="btn sm o" onClick={() => remindOne(x)}><Icon n="bell" />تذكير</button>}
                {isAdmin && (ex || billed.length > 1) && <button className="link s" onClick={() => toggleExempt(x)}>{ex ? 'إلغاء الإعفاء' : 'إعفاء'}</button>}
              </div>
            </div>); })}
        </div>
        {unpaid.length > 0 && <button className="btn o" onClick={remindAll}><Icon n="bell" />تذكير جماعي في جروب السكن</button>}
        <button className="card row" onClick={() => setSheet('archive')}>
          <div className="row" style={{ gap: 10 }}><div className="ico"><Icon n="archive" /></div><div style={{ textAlign: 'right' }}><div className="t">أرشيف الإيصالات</div><div className="s">كل إيصالات الإيجار حسب الشهر</div></div></div><span className="s"><Icon n="chevL" /></span>
        </button>
      </div>
      {sheet === 'settings' && <RentSettings house={house} active={active} m={m} rentFor={rentFor} rentChanges={rentChanges} pays={pays} onClose={() => setSheet(null)} onDone={() => { setSheet(null); reload(); load(); }} />}
      {sheet === 'collector' && <CollectorSheet house={house} active={active} pending={pending.length} nameOf={nameOf} onClose={() => setSheet(null)} onDone={() => { setSheet(null); reload(); }} />}
      {sheet === 'archive' && (
        <Sheet title="أرشيف الإيصالات" onClose={() => setSheet(null)}>
          {[...new Set(pays.map((p) => p.month))].map((mo) => (
            <div key={mo}>
              <div className="sec" style={{ marginBottom: 6 }}>{monthLabel(new Date(mo + 'T00:00'))}</div>
              <div className="card" style={{ padding: '6px 16px' }}>
                {pays.filter((p) => p.month === mo).map((p) => (
                  <div className="li" key={p.id}>
                    <div className="grow"><Avatar m={memberOf(p.user_id)} size="sm" /><div className="s" style={{ marginTop: 4 }}>{fmt(p.amount)} · {shortDate(p.submitted_at)}</div></div>
                    {status(p)}
                    {p.receipt_path && <button className="receipt" onClick={() => openReceipt(p.receipt_path)} aria-label="الإيصال"><Icon n="receipt" /></button>}
                  </div>
                ))}
              </div>
            </div>
          ))}
          {!pays.length && <div className="empty">لا توجد إيصالات بعد</div>}
        </Sheet>
      )}
    </>
  );
}

// admins pick who collects the rent; the new collector reviews receipts from now on
function CollectorSheet({ house, active, pending, nameOf, onClose, onDone }) {
  const [col, setCol] = useState(house.rent_collector);
  const [busy, setBusy] = useState(false);
  async function save() {
    if (col === house.rent_collector) return onClose();
    if (!await ask(`تغيير محصّل الإيجار إلى ${nameOf(col)}؟${pending ? `\n\nفي ${pending} إيصال بانتظار التأكيد، راح تنتقل مراجعتها لـ${nameOf(col)}.` : ''}`, { ok: 'تغيير' })) return;
    setBusy(true);
    const { error } = await supabase.from('houses').update({ rent_collector: col }).eq('id', house.id);
    setBusy(false);
    if (error) return notify(error.message);
    onDone();
  }
  return (
    <Sheet title="محصّل الإيجار" onClose={onClose}>
      <div className="s">المحصّل يستلم تحويلات الإيجار ويأكد أو يرفض الإيصالات. حصته تنحسب مستلمة تلقائياً.</div>
      <div className="card" style={{ padding: '6px 16px' }}>
        {active.map((x) => (
          <button key={x.user_id} className="li" style={{ width: '100%' }} onClick={() => setCol(x.user_id)}>
            <Avatar m={x} />
            <div className="grow" style={{ textAlign: 'right' }}>{x.user_id === house.rent_collector && <div className="s">المحصّل الحالي</div>}</div>
            <span className={'pill ' + (col === x.user_id ? 'pg' : 'pl')}>{col === x.user_id ? 'المحصّل ✓' : 'اختيار'}</span>
          </button>
        ))}
      </div>
      <button className="btn l" disabled={busy || !col} onClick={save}>{busy ? '...' : 'حفظ'}</button>
    </Sheet>
  );
}

function RentSettings({ house, active, m, rentFor, rentChanges, pays = [], onClose, onDone }) {
  const cur = monthStart();
  const start0 = rentStart(rentChanges);
  const firstPay = pays.reduce((a, p) => (!a || p.month < a ? p.month : a), null);
  const [start, setStart] = useState((start0 || firstPay || isoDate(cur)).slice(0, 7));
  const [startBusy, setStartBusy] = useState(false);
  const startMonth = start + '-01';
  const early = pays.filter((p) => p.month < startMonth && p.status !== 'rejected');
  // move a payment made before the start to the start month, unless that person already has one there
  const movable = early.filter((p) => !pays.some((x) => x.user_id === p.user_id && x.month === startMonth));
  async function saveStart(move) {
    if (!/^\d{4}-\d{2}$/.test(start)) return notify('اختر الشهر');
    setStartBusy(true);
    try {
      const amt = rentFor(new Date(startMonth + 'T00:00')) || rentFor(cur) || Number(house.rent_amount) || 0;
      if (!amt) throw new Error('حدد مبلغ الإيجار أول');
      const before = rentChanges.filter((c) => c.from_month < startMonth);
      if (before.length) { const { error } = await supabase.from('rent_changes').delete().in('id', before.map((c) => c.id)); if (error) throw error; }
      const { error: e1 } = await supabase.from('rent_changes').insert({ house_id: house.id, from_month: '2000-01-01', amount: 0, note: 'قبل بداية الإيجار' });
      if (e1) throw e1;
      const at = rentChanges.find((c) => c.from_month === startMonth);
      const { error: e2 } = at ? await supabase.from('rent_changes').update({ amount: Number(at.amount) || amt }).eq('id', at.id)
        : await supabase.from('rent_changes').insert({ house_id: house.id, from_month: startMonth, amount: amt, note: 'بداية الإيجار' });
      if (e2) throw e2;
      let stuck = 0;
      if (move) for (const p of movable) {
        const { data, error } = await supabase.from('rent_payments').update({ month: startMonth }).eq('id', p.id).select('id');
        if (error || !data?.length) stuck++;
      }
      await supabase.from('houses').update({ rent_amount: amt }).eq('id', house.id);
      if (stuck) await notify(`ما قدرت أنقل ${stuck} ${stuck === 1 ? 'دفعة' : 'دفعات'} مأكدة. المحصّل يقدر ينقلها من نفس المكان.`);
      onDone();
    } catch (e) { notify(e.message); setStartBusy(false); }
  }
  const [from, setFrom] = useState(isoDate(m < cur ? cur : m).slice(0, 7));
  const [amount, setAmount] = useState(() => { const a = rentFor(m); return a ? a.toFixed(3) : ''; });
  const [note, setNote] = useState('');
  const [day, setDay] = useState(String(house.rent_due_day));
  const [col, setCol] = useState(house.rent_collector);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const fromMonth = from + '-01';
  const oldAmt = rentFor(new Date(fromMonth + 'T00:00'));
  const amtChanged = toFils(amount) !== toFils(oldAmt);
  async function save() {
    setErr('');
    if (!/^\d{4}-\d{2}$/.test(from)) return setErr('اختر الشهر');
    setBusy(true);
    try {
      if (amtChanged) {
        // first change ever: keep the old amount for all earlier months
        if (!rentChanges.length && Number(house.rent_amount) > 0) {
          const { error } = await supabase.from('rent_changes').insert({ house_id: house.id, from_month: '2000-01-01', amount: Number(house.rent_amount) });
          if (error) throw error;
        }
        const ex = rentChanges.find((c) => c.from_month === fromMonth);
        const row = { house_id: house.id, from_month: fromMonth, amount: toFils(amount) / 1000, note: note.trim() || null };
        const { error } = ex ? await supabase.from('rent_changes').update(row).eq('id', ex.id) : await supabase.from('rent_changes').insert(row);
        if (error) throw error;
      }
      const nowAmt = fromMonth <= isoDate(cur) && amtChanged ? toFils(amount) / 1000 : rentFor(cur);
      const { error } = await supabase.from('houses').update({ rent_amount: nowAmt, rent_due_day: Math.min(28, Math.max(1, Number(day) || 1)), rent_collector: col }).eq('id', house.id);
      if (error) throw error;
      onDone();
    } catch (e) { setErr(e.message); setBusy(false); }
  }
  async function removeChange(c) {
    if (!await ask(`حذف تغيير الإيجار من ${monthLabel(new Date(c.from_month + 'T00:00'))}؟`, { danger: true, ok: 'حذف' })) return;
    await supabase.from('rent_changes').delete().eq('id', c.id); onDone();
  }
  const history = [...rentChanges].reverse();
  return (
    <Sheet title="إعدادات الإيجار" onClose={onClose}>
      <div className="card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="row"><span className="lbl" style={{ margin: 0 }}>بداية الإيجار</span><input type="month" className="inp" style={{ width: 170 }} value={start} onChange={(e) => setStart(e.target.value)} /></div>
        <div className="s">أول شهر عليه إيجار. الشهور اللي قبله ما عليها شي.</div>
        {early.length > 0 && <div className="banner info"><Icon n="alert" />{early.length === 1 ? `${'دفعة'} وحدة` : `${early.length} دفعات`} مسجّلة قبل {monthLabel(new Date(startMonth + 'T00:00'))} ({[...new Set(early.map((p) => monthLabel(new Date(p.month + 'T00:00'))))].join('، ')}).{movable.length > 0 && ` تقدر تنقلها لشهر البداية عشان تنحسب له.`}</div>}
        {(start0 ? startMonth !== start0 : true) && <div className="row" style={{ gap: 8 }}>
          {early.length > 0 && movable.length > 0 && <button className="btn l sm" style={{ flex: 1 }} disabled={startBusy} onClick={() => saveStart(true)}>{startBusy ? '...' : 'حفظ ونقل الدفعات'}</button>}
          <button className={'btn sm ' + (early.length && movable.length ? 'o' : 'l')} style={{ flex: 1 }} disabled={startBusy} onClick={() => saveStart(false)}>{startBusy ? '...' : 'حفظ البداية'}</button>
        </div>}
      </div>
      <div className="card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <span className="lbl" style={{ textAlign: 'center', margin: 0 }}>الإيجار الشهري الكامل (د.ك)</span>
        <AmountInput value={amount} onChange={setAmount} />
        <div className="row"><span className="lbl" style={{ margin: 0 }}>المبلغ الجديد من شهر</span><input type="month" className="inp" style={{ width: 170 }} value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        {amtChanged && <>
          <input className="inp" placeholder="ملاحظة (اختياري) مثلاً: تجديد العقد" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="banner info"><Icon n="calendar" />من {monthLabel(new Date(fromMonth + 'T00:00'))} وطالع يصير {fmt(toFils(amount) / 1000)} بدل {fmt(oldAmt)}. الشهور اللي قبله تبقى على المبلغ القديم.</div>
        </>}
      </div>
      <div className="row"><span className="lbl">يوم الاستحقاق</span><input className="inp" style={{ width: 90, textAlign: 'center' }} inputMode="numeric" value={day} onChange={(e) => setDay(e.target.value.replace(/\D/g, ''))} /></div>
      <div><span className="lbl">محصّل الإيجار</span><div className="chips">{active.map((x) => <button key={x.user_id} className={'chip' + (col === x.user_id ? ' on' : '')} onClick={() => setCol(x.user_id)}>{x.display_name}</button>)}</div></div>
      <div className="s">حصة كل عضو تتحدد من صفحة السكن (بالتساوي أو بنسب حسب الغرفة).</div>
      {err && <div className="err">{err}</div>}
      <button className="btn l" disabled={busy} onClick={save}>{busy ? '...' : 'حفظ'}</button>
      {history.length > 0 && <>
        <div className="sec">سجل الإيجار</div>
        <div className="card" style={{ padding: '6px 16px' }}>
          {history.map((c, i) => (
            <div className="li" key={c.id}>
              <div className="ico"><Icon n="calendar" /></div>
              <div className="grow"><div className="t">{c.from_month === '2000-01-01' ? (Number(c.amount) ? 'المبلغ الأساسي' : 'قبل بداية الإيجار') : `من ${monthLabel(new Date(c.from_month + 'T00:00'))}`}</div>{c.note && <div className="s">{c.note}</div>}</div>
              <div className="t" dir="ltr">{fmt(c.amount, { cur: false })}</div>
              {c.from_month !== '2000-01-01' && <button className="s" onClick={() => removeChange(c)} aria-label="حذف"><Icon n="trash" /></button>}
            </div>
          ))}
        </div>
      </>}
    </Sheet>
  );
}

// the collector's WAMD number: copy it, send by WAMD from the bank app, then upload the receipt
function Wamd({ collector, amount, canEdit, isCollector, showPay, onSaved }) {
  const num = collector?.wamd_phone || '';
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(num);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState('');
  const copy = async (text, k) => { try { await navigator.clipboard.writeText(text); } catch { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); } setCopied(k); setTimeout(() => setCopied(''), 1600); };
  async function save() {
    const clean = v.replace(/[^0-9+]/g, '');
    if (clean && clean.length < 6) return notify('الرقم قصير');
    setBusy(true);
    const { error } = await supabase.from('members').update({ wamd_phone: clean || null }).eq('house_id', collector.house_id).eq('user_id', collector.user_id);
    setBusy(false);
    if (error) return notify(error.message);
    setEdit(false); onSaved?.();
  }
  if (!collector) return null;
  if (edit || (!num && isCollector)) return (
    <div className="card wamd">
      <div className="wamd-h"><div className="ico"><Icon n="send" /></div><div className="grow"><div className="t">{isCollector ? 'رقم ومض حقك' : `رقم ومض لـ${collector.display_name}`}</div><div className="s">الكل يشوفه وينسخه عشان يحوّل الإيجار عن طريق ومض</div></div></div>
      <input className="inp" inputMode="tel" dir="ltr" placeholder="99887766" value={v} onChange={(e) => setV(e.target.value)} style={{ marginTop: 10, textAlign: 'center', fontSize: 18, fontWeight: 800, letterSpacing: 1 }} />
      <div className="row" style={{ gap: 8, marginTop: 10 }}>
        <button className="btn l sm" style={{ flex: 1 }} disabled={busy} onClick={save}><Icon n="check" />{busy ? '...' : 'حفظ'}</button>
        {num && <button className="btn o sm" style={{ flex: 1 }} onClick={() => { setV(num); setEdit(false); }}>إلغاء</button>}
      </div>
    </div>
  );
  if (!num) return showPay ? <div className="banner info"><Icon n="send" />{collector.display_name} ما أضاف رقم ومض بعد. حوّل له بالطريقة اللي تتفقون عليها وارفع الإيصال.</div> : null;
  if (!showPay && !isCollector) return null;
  return (
    <div className="card wamd">
      <div className="wamd-h">
        <div className="ico"><Icon n="send" /></div>
        <div className="grow"><div className="t">{isCollector ? 'رقم ومض حقك' : `حوّل لـ${collector.display_name} بومض`}</div><div className="s">{isCollector ? 'يظهر للكل عشان يحوّلون لك' : 'انسخ الرقم وحوّل من تطبيق البنك'}</div></div>
        {canEdit && <button className="ic icl" onClick={() => { setV(num); setEdit(true); }} aria-label="تعديل الرقم"><Icon n="edit" /></button>}
      </div>
      <button className="wamd-num" onClick={() => copy(num, 'n')}><span dir="ltr">{num}</span><b>{copied === 'n' ? <><Icon n="check" />انتسخ</> : <><Icon n="copy" />نسخ</>}</b></button>
      {showPay && <>
        <button className="wamd-amt" onClick={() => copy(amount.toFixed(3), 'a')}><span>حصتك</span><span className="grow" style={{ textAlign: 'left' }}>{fmt(amount)}</span><b>{copied === 'a' ? <Icon n="check" /> : <Icon n="copy" />}</b></button>
        <div className="wamd-steps"><span><i>١</i>انسخ الرقم</span><span><i>٢</i>حوّل بومض</span><span><i>٣</i>ارفع الإيصال تحت</span></div>
      </>}
    </div>
  );
}
