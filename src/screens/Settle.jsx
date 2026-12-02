import { ask, notify } from '../lib/dialog';
import { useMemo, useState } from 'react';
import { useHouse } from '../App';
import { supabase } from '../lib/supabase';
import { directTransfers, houseState } from '../lib/balances';
import PoolSettle from './PoolSettle';
import { fmt, shortDate, toFils } from '../lib/money';
import { sendReminder } from '../lib/remind';
import { AmountInput, Avatar, FilePick, Header, Icon, Sheet, waLink } from '../lib/ui';
import { openReceipt, uploadReceipt, uploadErrorText } from '../lib/receipts';
import { notifySettle } from '../lib/push';

// Who owes whom, straight from the expenses: each member pays the person who paid for
// what they shared. Only the receiver can mark money as received. Anyone else records it
// as waiting (with a transfer receipt, or as cash), and the receiver confirms it.
export default function Settle() {
  const { house } = useHouse();
  return house.settle_mode === 'pool' ? <PoolSettle /> : <DirectSettle />;
}

function DirectSettle() {
  const { house, members, me, data: all, reload, nameOf, memberOf, phoneOf } = useHouse();
  const st = useMemo(() => houseState(members, all), [members, all]);
  const data = { expenses: st.expenses, splits: st.splits, settlements: st.settlements };
  const [pay, setPay] = useState(null); // transfer being recorded
  const transfers = useMemo(() => directTransfers(st.expenses, st.splits, st.settlements), [st]);
  const myBal = st.balances[me.user_id] || 0;
  const pending = data.settlements.filter((s) => s.confirmed === false);
  const settled = data.settlements.filter((s) => s.confirmed !== false);
  const pendingF = (from, to) => pending.filter((s) => s.from_user === from && s.to_user === to).reduce((a, s) => a + toFils(s.amount), 0);
  const mine = (t) => t.from === me.user_id || t.to === me.user_id;
  const list = [...transfers].sort((a, b) => mine(b) - mine(a));

  async function confirm(s, ok) {
    if (!ok && !await ask(`ما وصلك ${fmt(s.amount)} من ${nameOf(s.from_user)}؟\nبينلغي التسجيل ويرجع المبلغ دين عليه.`, { danger: true, ok: 'ما وصلني' })) return;
    const { error } = ok ? await supabase.from('settlements').update({ confirmed: true }).eq('id', s.id) : await supabase.from('settlements').delete().eq('id', s.id);
    if (error) notify(error.message);
    reload();
  }
  async function undo(s) { if (await ask('إلغاء هذا التسجيل؟')) { const { error } = await supabase.from('settlements').delete().eq('id', s.id); if (error) notify(error.message); reload(); } }
  const share = `تسوية ${house.name} 🏠\n` + transfers.map((t) => `• ${nameOf(t.from)} ← ${nameOf(t.to)}: ${fmt(t.fils / 1000)}`).join('\n');
  const proof = (s) => s.receipt_path
    ? <button className="pill pl" onClick={() => openReceipt(s.receipt_path)}><Icon n="receipt" />الإيصال</button>
    : <span className="pill pn">{s.method === 'cash' ? 'كاش' : 'بدون إيصال'}</span>;

  return (
    <>
      <Header title="التسويات" onBack={() => history.back()} />
      <div className="content">
        <div className="card" style={{ textAlign: 'center' }}>
          {myBal < 0 ? <><div className="s">عليك إجمالاً</div><div className="t neg" style={{ fontSize: 24 }}>{fmt(-myBal / 1000)}</div></>
            : myBal > 0 ? <><div className="s">لك عند الشباب</div><div className="t pos" style={{ fontSize: 24 }}>{fmt(myBal / 1000)}</div></>
            : <div className="t pos">حسابك مصفّى ✓</div>}
          <div className="s" style={{ marginTop: 6 }}>كل واحد يدفع للي دفع عنه مباشرة</div>
        </div>

        {pending.length > 0 && <>
          <div className="sec">بانتظار تأكيد الاستلام</div>
          {pending.map((s) => (
            <div className="card" key={s.id}>
              <div className="row">
                <div className="row" style={{ justifyContent: 'flex-start', gap: 6 }}><Avatar m={memberOf(s.from_user)} size="sm" /><span className="s">←</span><Avatar m={memberOf(s.to_user)} size="sm" /></div>
                <b dir="ltr">{fmt(s.amount)}</b>
              </div>
              <div className="row" style={{ marginTop: 8, justifyContent: 'flex-start', gap: 6, flexWrap: 'wrap' }}>
                {proof(s)}<span className="s">{shortDate(s.created_at)}{s.created_by !== s.from_user ? ` · سجّله ${nameOf(s.created_by)}` : ''}</span>
              </div>
              {s.note && <div className="s" style={{ marginTop: 6 }}>"{s.note}"</div>}
              {s.to_user === me.user_id
                ? <div className="row" style={{ marginTop: 10, gap: 6 }}><span className="s grow">{nameOf(s.from_user)} يقول إنه دفع لك</span><button className="btn sm l" onClick={() => confirm(s, true)}><Icon n="check" />استلمت</button><button className="btn sm o" style={{ color: 'var(--red)' }} onClick={() => confirm(s, false)}>ما وصلني</button></div>
                : <div className="row" style={{ marginTop: 10 }}><span className="pill pa">بانتظار تأكيد {nameOf(s.to_user)}</span>{s.created_by === me.user_id && <button className="s" onClick={() => undo(s)}>إلغاء</button>}</div>}
            </div>
          ))}
        </>}

        {list.length > 0 && <div className="sec">المطلوب دفعه</div>}
        {list.map((t) => {
          const wait = pendingF(t.from, t.to);
          const left = t.fils - wait;
          return (
            <div className={'card' + (mine(t) ? '' : ' dim')} key={t.from + t.to}>
              <div className="row">
                <Avatar m={memberOf(t.from)} />
                <div style={{ flex: 1, textAlign: 'center' }}>
                  <div className="t" style={{ fontSize: 22, color: 'var(--g8)' }}>{fmt(t.fils / 1000)}</div>
                  <div className="s">يدفع إلى ←</div>
                  <svg width="100%" height="8" style={{ maxWidth: 140 }}><line x1="0" y1="4" x2="100%" y2="4" stroke="#A8E04A" strokeWidth="2.5" strokeDasharray="5 6" /></svg>
                </div>
                <Avatar m={memberOf(t.to)} />
              </div>
              <div className="row" style={{ marginTop: 12 }}>
                <span className={'pill ' + (wait ? 'pa' : 'pr')}>{wait ? (left > 0 ? `${fmt(wait / 1000, { cur: false })} بانتظار التأكيد` : 'بانتظار التأكيد') : 'لم يُدفع'}</span>
                <div className="row" style={{ gap: 6 }}>
                  {t.to === me.user_id && <button className="btn sm o" onClick={() => sendReminder({ house, me, to: t.from, toName: nameOf(t.from), link: '/settle', body: `هلا ${nameOf(t.from)} 👋\nتذكير بتسوية ${house.name}: عليك ${fmt(t.fils / 1000)} لي.` })}><Icon n="bell" />تذكير</button>}
                  {left > 0 && t.to === me.user_id && <button className="btn sm l" onClick={() => setPay({ ...t, left, received: true })}><Icon n="check" />استلمت</button>}
                  {left > 0 && t.from === me.user_id && <button className="btn sm l" onClick={() => setPay({ ...t, left })}><Icon n="check" />دفعت</button>}
                </div>
              </div>
            </div>
          );
        })}
        {!transfers.length && <div className="card" style={{ textAlign: 'center' }}><div className="t pos">كل الحسابات مصفّاة ✓</div></div>}
        {transfers.length > 0 && <a className="btn o" href={waLink(share)} target="_blank"><Icon n="chat" />مشاركة على الواتساب</a>}

        {settled.length > 0 && <>
          <div className="sec">تسويات سابقة</div>
          <div className="card" style={{ padding: '6px 16px' }}>
            {settled.slice(0, 40).map((s) => (
              <div className="li" key={s.id}>
                <div className="grow">
                  <div className="row" style={{ justifyContent: 'flex-start', gap: 6 }}><Avatar m={memberOf(s.from_user)} size="sm" /><span className="s">←</span><Avatar m={memberOf(s.to_user)} size="sm" /></div>
                  <div className="row" style={{ justifyContent: 'flex-start', gap: 6, marginTop: 4 }}>{proof(s)}<span className="s">{shortDate(s.created_at)}</span></div>
                </div>
                <div className="pos" dir="ltr">{fmt(s.amount, { cur: false })}</div>
                {s.created_by === me.user_id && s.to_user === me.user_id && <button className="s" onClick={() => undo(s)}>إلغاء</button>}
              </div>
            ))}
          </div>
        </>}
      </div>
      {pay && <PaySheet t={pay} onClose={() => setPay(null)} onDone={() => { setPay(null); reload(); }} />}
    </>
  );
}

function PaySheet({ t, onClose, onDone }) {
  const { house, me, nameOf } = useHouse();
  const [amount, setAmount] = useState((t.left / 1000).toFixed(3));
  const [method, setMethod] = useState('transfer');
  const [file, setFile] = useState(null);
  const [note, setNote] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const f = toFils(amount);
  const needProof = !t.received && method === 'transfer';

  async function save() {
    setErr('');
    if (!f) return setErr('اكتب المبلغ');
    if (f > t.left) return setErr(`أكثر من المطلوب (${fmt(t.left / 1000)})`);
    if (needProof && !file) return setErr('ارفق صورة إيصال التحويل، أو اختر كاش');
    setBusy(true);
    try {
      const receipt_path = file ? await uploadReceipt(house.id, 'settle', file) : null;
      const { data: row, error } = await supabase.from('settlements').insert({ house_id: house.id, from_user: t.from, to_user: t.to, amount: f / 1000, method, receipt_path, note: note.trim() || null, confirmed: !!t.received }).select('id').single();
      if (error) throw error;
      if (!t.received) notifySettle(row.id);
      onDone();
    } catch (e) { setErr(uploadErrorText(e)); setBusy(false); }
  }

  return (
    <Sheet title={t.received ? `استلمت من ${nameOf(t.from)}` : `دفعت إلى ${nameOf(t.to)}`} onClose={onClose}>
      <div className="card" style={{ textAlign: 'center', padding: 14 }}>
        <div className="lbl">المبلغ</div>
        <AmountInput value={amount} onChange={setAmount} />
        <span className="pill pl">المطلوب {fmt(t.left / 1000)}</span>
      </div>
      <div className="seg">
        <button className={method === 'transfer' ? 'on' : ''} onClick={() => setMethod('transfer')}>تحويل بنكي</button>
        <button className={method === 'cash' ? 'on' : ''} onClick={() => setMethod('cash')}>كاش</button>
      </div>
      {method === 'transfer' && <FilePick file={file} onChange={setFile} label="صورة إيصال التحويل" hint={needProof ? 'مطلوب · لقطة شاشة من تطبيق البنك' : 'اختياري'} />}
      <input className="inp" placeholder="ملاحظة (اختياري)" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
      {!t.received && <div className="banner info"><Icon n="bell" />بيوصل إلى {nameOf(t.to)} طلب يأكد إنه استلم المبلغ، وما ينحسب إلا بعد تأكيده</div>}
      {err && <div className="err">{err}</div>}
      <button className="btn l" disabled={busy} onClick={save}>{busy ? 'جاري الحفظ...' : <><Icon n="check" />{t.received ? 'تأكيد الاستلام' : 'إرسال للتأكيد'}</>}</button>
    </Sheet>
  );
}
