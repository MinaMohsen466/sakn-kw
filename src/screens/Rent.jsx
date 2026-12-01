import { useEffect, useState } from 'react';
import { useHouse } from '../App';
import { supabase } from '../lib/supabase';
import { fmt, isoDate, monthLabel, monthStart, shortDate, splitFils, toFils, MONTHS } from '../lib/money';
import { AmountInput, Avatar, FilePick, Header, Sheet, waLink, WaButton } from '../lib/ui';
import { openReceipt, uploadReceipt } from '../lib/receipts';

export default function Rent() {
  const { house, active, me, isAdmin, nameOf, memberOf, reload } = useHouse();
  const [m, setM] = useState(monthStart());
  const [pays, setPays] = useState([]);
  const [sheet, setSheet] = useState(null);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const month = isoDate(m);
  async function load() { const { data } = await supabase.from('rent_payments').select('*').eq('house_id', house.id).order('month', { ascending: false }); setPays(data || []); }
  useEffect(() => { load(); }, [house.id]);

  const total = toFils(house.rent_amount);
  const shares = splitFils(total, active.map((x) => Number(x.rent_weight) || 0));
  const shareOf = (uid) => shares[active.findIndex((x) => x.user_id === uid)] || 0;
  const mp = pays.filter((p) => p.month === month);
  const payOf = (uid) => mp.find((p) => p.user_id === uid);
  const isCollector = house.rent_collector === me.user_id;
  const mine = payOf(me.user_id);
  const confirmedF = mp.filter((p) => p.status === 'confirmed').reduce((a, p) => a + toFils(p.amount), 0);
  const nConfirmed = mp.filter((p) => p.status === 'confirmed').length;
  const pending = mp.filter((p) => p.status === 'pending');
  const unpaid = active.filter((x) => !payOf(x.user_id) || payOf(x.user_id).status === 'rejected');

  async function submit() {
    setBusy(true);
    try {
      const receipt_path = file ? await uploadReceipt(house.id, 'rent', file) : null;
      const row = { house_id: house.id, month, user_id: me.user_id, amount: shareOf(me.user_id) / 1000, receipt_path, status: 'pending', submitted_at: new Date().toISOString() };
      const { error } = mine ? await supabase.from('rent_payments').update(row).eq('id', mine.id) : await supabase.from('rent_payments').insert(row);
      if (error) throw error;
      setFile(null); await load();
    } catch (e) { alert(e.message); }
    setBusy(false);
  }
  async function decide(p, status) {
    if (status === 'rejected' && !confirm(`رفض دفعة ${nameOf(p.user_id)}؟`)) return;
    await supabase.from('rent_payments').update({ status, decided_by: me.user_id, decided_at: new Date().toISOString() }).eq('id', p.id); load();
  }
  const remind = `تذكير إيجار ${monthLabel(m)} 🏠\n` + unpaid.map((x) => `• ${x.display_name}: ${fmt(shareOf(x.user_id) / 1000)}`).join('\n') + `\nارفع إيصال التحويل من التطبيق: ${location.origin}/#/rent`;
  const shift = (n) => setM(new Date(m.getFullYear(), m.getMonth() + n, 1));

  if (!total) return (
    <>
      <Header title="🔑 الإيجار" />
      <div className="content"><div className="card empty">
        <div style={{ fontSize: 40 }}>🔑</div>
        <div className="t" style={{ color: 'var(--navy)', margin: '8px 0' }}>لم يُحدد مبلغ الإيجار بعد</div>
        {isAdmin ? <button className="btn" onClick={() => setSheet('settings')}>تحديد الإيجار والمحصّل</button> : <div>اطلب من مدير السكن تحديد الإيجار</div>}
      </div></div>
      {sheet === 'settings' && <RentSettings house={house} active={active} onClose={() => setSheet(null)} onDone={() => { setSheet(null); reload(); }} />}
    </>
  );

  const status = (p) => !p ? <span className="pill pr">لم يدفع</span> : p.status === 'confirmed' ? <span className="pill pg">مدفوع ✓</span> : p.status === 'pending' ? <span className="pill pa">بانتظار التأكيد</span> : <span className="pill pr">مرفوض</span>;

  return (
    <>
      <Header title={`🔑 إيجار ${MONTHS[m.getMonth()]}`} sub={`المحصّل: ${nameOf(house.rent_collector)} · يستحق يوم ${house.rent_due_day}`}
        right={<div className="row" style={{ gap: 6 }}>
          <button className="ic icl" onClick={() => shift(-1)}>›</button><button className="ic icl" onClick={() => shift(1)}>‹</button>
          {isAdmin && <button className="ic icl" onClick={() => setSheet('settings')}>⚙️</button>}
        </div>} />
      <div className="content">
        <div className="card" style={{ textAlign: 'center', padding: 16 }}>
          <div className="s">حصتك من الإيجار · {monthLabel(m)}</div>
          <div className="big" style={{ color: 'var(--navy)' }}>{fmt(shareOf(me.user_id) / 1000, { cur: false })} <span className="kwd">د.ك</span></div>
          <div className="s">من أصل {fmt(total / 1000)} · {active.length} أعضاء</div>
          <div style={{ marginTop: 8 }}>{status(mine)}</div>
        </div>
        {(!mine || mine.status === 'rejected' || mine.status === 'pending') && <>
          {mine?.status === 'rejected' && <div className="banner pr">❌ المحصّل رفض الإيصال السابق. ارفع إيصال صحيح.</div>}
          {mine?.status === 'pending' ? (
            <div className="card row"><div className="row" style={{ gap: 10 }}><div style={{ fontSize: 24 }}>⏳</div><div><div className="t">بانتظار التأكيد</div><div className="s">سيؤكد {nameOf(house.rent_collector)} الاستلام</div></div></div>
              {mine.receipt_path && <button className="btn sm o" onClick={() => openReceipt(mine.receipt_path)}>الإيصال</button>}</div>
          ) : <>
            <FilePick file={file} onChange={setFile} label="إرفاق إيصال التحويل" hint="سكرين شوت من تطبيق البنك" />
            {!isCollector && <div className="banner" style={{ background: '#E9EEF6', color: 'var(--navy)' }}>💬 بدل الواتساب: ارفع الإيصال هنا ويوصل لـ{nameOf(house.rent_collector)} مباشرة</div>}
            <button className="btn g" style={{ height: 58, fontSize: 18 }} disabled={busy || (!file && !isCollector)} onClick={submit}>{busy ? '...' : '✓ دفعت'}</button>
          </>}
        </>}

        {isCollector && pending.map((p) => (
          <div className="card" key={p.id} style={{ border: '2px solid #F2D27A' }}>
            <div className="row">
              <div className="row" style={{ gap: 10 }}><Avatar m={memberOf(p.user_id)} /><div><div className="t">{nameOf(p.user_id)}</div><div className="s">{fmt(p.amount)} · {shortDate(p.submitted_at)}</div></div></div>
              <span className="pill pa">بانتظار التأكيد</span>
            </div>
            <div className="row" style={{ marginTop: 12, gap: 10 }}>
              {p.receipt_path ? <button className="receipt" style={{ width: 52, height: 52 }} onClick={() => openReceipt(p.receipt_path)}>🧾</button> : <span className="s">بدون إيصال</span>}
              <button className="btn sm g" style={{ flex: 1 }} onClick={() => decide(p, 'confirmed')}>✓ تأكيد الاستلام</button>
              <button className="btn sm o" onClick={() => decide(p, 'rejected')}>رفض</button>
            </div>
          </div>
        ))}

        <div className="card">
          <div className="row"><div><div className="s">تم تحصيل</div><div className="t" style={{ fontSize: 20, color: 'var(--green)' }}>{fmt(confirmedF / 1000, { cur: false })} <span className="s">/ {fmt(total / 1000)}</span></div></div><span className="pill pn">{nConfirmed} من {active.length}</span></div>
          <div className="bar" style={{ marginTop: 10 }}><i style={{ width: `${(confirmedF / total) * 100}%`, background: 'var(--green)' }} /></div>
        </div>
        <div className="sec">الحالة</div>
        <div className="card" style={{ padding: '6px 16px' }}>
          {active.map((x) => { const p = payOf(x.user_id); return (
            <div className="li" key={x.user_id}>
              <Avatar m={x} />
              <div className="grow"><div className="t">{x.display_name}{x.user_id === me.user_id ? ' (أنت)' : ''}</div><div className="s">{fmt(shareOf(x.user_id) / 1000, { cur: false })}{p?.receipt_path ? ' · ' : ''}{p?.receipt_path && <button className="link s" onClick={() => openReceipt(p.receipt_path)}>📎 إيصال</button>}</div></div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
                {status(p)}
                {(!p || p.status === 'rejected') && x.user_id !== me.user_id && <WaButton phone={x.phone} label="تذكير" text={`هلا ${x.display_name} 👋\nتذكير بإيجار ${monthLabel(m)}: حصتك ${fmt(shareOf(x.user_id) / 1000)}\nارفع إيصال التحويل هنا: ${location.origin}/#/rent`} />}
              </div>
            </div>); })}
        </div>
        {unpaid.length > 0 && <a className="btn o" href={waLink(remind)} target="_blank">🔔 رسالة جماعية لمن لم يدفع</a>}
        <button className="card row" onClick={() => setSheet('archive')}>
          <div className="row" style={{ gap: 10 }}><span style={{ fontSize: 20 }}>🗂️</span><div style={{ textAlign: 'right' }}><div className="t">أرشيف الإيصالات</div><div className="s">كل إيصالات الإيجار حسب الشهر</div></div></div><span className="s">‹</span>
        </button>
      </div>
      {sheet === 'settings' && <RentSettings house={house} active={active} onClose={() => setSheet(null)} onDone={() => { setSheet(null); reload(); }} />}
      {sheet === 'archive' && (
        <Sheet title="🗂️ أرشيف الإيصالات" onClose={() => setSheet(null)}>
          {[...new Set(pays.map((p) => p.month))].map((mo) => (
            <div key={mo}>
              <div className="sec" style={{ marginBottom: 6 }}>{monthLabel(new Date(mo + 'T00:00'))}</div>
              <div className="card" style={{ padding: '6px 16px' }}>
                {pays.filter((p) => p.month === mo).map((p) => (
                  <div className="li" key={p.id}>
                    <div className="grow"><div className="t">{nameOf(p.user_id)}</div><div className="s">{fmt(p.amount)} · {shortDate(p.submitted_at)}</div></div>
                    {status(p)}
                    {p.receipt_path && <button className="receipt" onClick={() => openReceipt(p.receipt_path)}>🧾</button>}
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

function RentSettings({ house, active, onClose, onDone }) {
  const [amount, setAmount] = useState(Number(house.rent_amount) ? Number(house.rent_amount).toFixed(3) : '');
  const [day, setDay] = useState(String(house.rent_due_day));
  const [col, setCol] = useState(house.rent_collector);
  const [err, setErr] = useState('');
  async function save() {
    const { error } = await supabase.from('houses').update({ rent_amount: toFils(amount) / 1000, rent_due_day: Math.min(28, Math.max(1, Number(day) || 1)), rent_collector: col }).eq('id', house.id);
    error ? setErr(error.message) : onDone();
  }
  return (
    <Sheet title="إعدادات الإيجار" onClose={onClose}>
      <div className="card" style={{ padding: 10 }}><span className="lbl" style={{ textAlign: 'center' }}>الإيجار الشهري الكامل (د.ك)</span><AmountInput value={amount} onChange={setAmount} /></div>
      <div className="row"><span className="lbl">يوم الاستحقاق</span><input className="inp" style={{ width: 90, textAlign: 'center' }} inputMode="numeric" value={day} onChange={(e) => setDay(e.target.value.replace(/\D/g, ''))} /></div>
      <div><span className="lbl">محصّل الإيجار</span><div className="chips">{active.map((m) => <button key={m.user_id} className={'chip' + (col === m.user_id ? ' on' : '')} onClick={() => setCol(m.user_id)}>{m.display_name}</button>)}</div></div>
      <div className="s">حصة كل عضو تتحدد من صفحة الأعضاء (بالتساوي أو بنسب حسب الغرفة).</div>
      {err && <div className="err">{err}</div>}
      <button className="btn" onClick={save}>حفظ</button>
    </Sheet>
  );
}
