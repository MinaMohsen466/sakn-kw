import { ask, notify } from '../lib/dialog';
import { useMemo, useState } from 'react';
import { useHouse } from '../App';
import { supabase } from '../lib/supabase';
import { computeBalances, minimalTransfers } from '../lib/balances';
import { fmt, shortDate } from '../lib/money';
import { Avatar, Header, Icon, waLink, WaButton } from '../lib/ui';

export default function Settle() {
  const { house, members, me, isAdmin, data, reload, nameOf, memberOf, phoneOf } = useHouse();
  const [busy, setBusy] = useState(null);
  const { balances } = useMemo(() => computeBalances(members, data.expenses, data.splits, data.settlements), [members, data]);
  const transfers = minimalTransfers(balances);
  const n = Object.values(balances).filter((b) => b).length;
  // The receiver (or an admin) records a payment as done. If the payer records it,
  // it waits until the receiver confirms they actually got the money.
  const pending = data.settlements.filter((s) => s.confirmed === false);
  const settled = data.settlements.filter((s) => s.confirmed !== false);
  async function markPaid(t, i) {
    const iAmPayerOnly = t.from === me.user_id && t.to !== me.user_id && !isAdmin;
    if (!await ask(iAmPayerOnly ? `حوّلت ${fmt(t.fils / 1000)} إلى ${nameOf(t.to)}؟\nبيوصل له طلب يأكد إنه استلم المبلغ.` : `تأكيد أن ${nameOf(t.from)} حوّل ${fmt(t.fils / 1000)} إلى ${nameOf(t.to)}؟`)) return;
    setBusy(i);
    const { error } = await supabase.from('settlements').insert({ house_id: house.id, from_user: t.from, to_user: t.to, amount: t.fils / 1000, confirmed: !iAmPayerOnly });
    if (error) notify(error.message);
    await reload(); setBusy(null);
  }
  async function confirm(s, ok) {
    if (!ok && !await ask(`ما وصلك المبلغ من ${nameOf(s.from_user)}؟ بنلغي التسجيل.`, { danger: true, ok: 'ما وصلني' })) return;
    const { error } = ok ? await supabase.from('settlements').update({ confirmed: true }).eq('id', s.id) : await supabase.from('settlements').delete().eq('id', s.id);
    if (error) notify(error.message);
    reload();
  }
  async function undo(s) { if (await ask('إلغاء هذه التسوية؟')) { await supabase.from('settlements').delete().eq('id', s.id); reload(); } }
  const share = `تسوية ${house.name} 🏠\n` + transfers.map((t) => `• ${nameOf(t.from)} ← ${nameOf(t.to)}: ${fmt(t.fils / 1000)}`).join('\n');
  return (
    <>
      <Header title="التسويات" onBack={() => history.back()} />
      <div className="content">
        <div className="card" style={{ textAlign: 'center' }}>
          {transfers.length ? <>
            <div className="t" style={{ color: 'var(--g8)' }}>{transfers.length} {transfers.length === 1 ? 'تحويل واحد' : 'تحويلات فقط'} لتصفية الحسابات</div>
            {n > 2 && <div className="s">أقل عدد ممكن من التحويلات بين الأعضاء</div>}
          </> : <div className="t pos">كل الحسابات مصفّاة ✓</div>}
        </div>
        {pending.length > 0 && <>
          <div className="sec">بانتظار تأكيد الاستلام</div>
          {pending.map((s) => (
            <div className="card" key={s.id}>
              <div className="row">
                <div className="row" style={{ justifyContent: 'flex-start', gap: 6 }}><Avatar m={memberOf(s.from_user)} size="sm" /><span className="s">←</span><Avatar m={memberOf(s.to_user)} size="sm" /></div>
                <b dir="ltr">{fmt(s.amount)}</b>
              </div>
              {(s.to_user === me.user_id || isAdmin)
                ? <div className="row" style={{ marginTop: 10, gap: 6 }}><span className="s grow">{nameOf(s.from_user)} يقول إنه حوّل المبلغ</span><button className="btn sm l" onClick={() => confirm(s, true)}><Icon n="check" />استلمت</button><button className="btn sm o" style={{ color: 'var(--red)' }} onClick={() => confirm(s, false)}>ما وصلني</button></div>
                : <div className="row" style={{ marginTop: 10 }}><span className="pill pa">بانتظار تأكيد {nameOf(s.to_user)}</span>{s.created_by === me.user_id && <button className="s" onClick={() => undo(s)}>إلغاء</button>}</div>}
            </div>
          ))}
        </>}
        {transfers.map((t, i) => {
          const waitingFor = pending.some((s) => s.from_user === t.from && s.to_user === t.to);
          const can = !waitingFor && (t.from === me.user_id || t.to === me.user_id || isAdmin);
          return (
            <div className="card" key={i}>
              <div className="row">
                <Avatar m={memberOf(t.from)} />
                <div style={{ flex: 1, textAlign: 'center' }}>
                  <div className="t" style={{ fontSize: 22, color: 'var(--g8)' }}>{fmt(t.fils / 1000)}</div>
                  <div className="s">يحوّل إلى ←</div>
                  <svg width="100%" height="8" style={{ maxWidth: 140 }}><line x1="0" y1="4" x2="100%" y2="4" stroke="#A8E04A" strokeWidth="2.5" strokeDasharray="5 6" /></svg>
                </div>
                <Avatar m={memberOf(t.to)} />
              </div>
              <div className="row" style={{ marginTop: 12 }}>
                <span className="pill pa">{waitingFor ? 'بانتظار تأكيد الاستلام' : 'بانتظار الدفع'}</span>
                <div className="row" style={{ gap: 6 }}>
                  {t.to === me.user_id && <WaButton phone={phoneOf(t.from)} label="تذكير" text={`هلا ${nameOf(t.from)} 👋\nتذكير بتسوية ${house.name}: عليك ${fmt(t.fils / 1000)} لي.\n${location.origin}/#/settle`} />}
                  {can && <button className="btn sm l" disabled={busy === i} onClick={() => markPaid(t, i)}><Icon n="check" />تم الدفع</button>}
                </div>
              </div>
            </div>
          );
        })}
        {transfers.length > 0 && <a className="btn o" href={waLink(share)} target="_blank"><Icon n="chat" />مشاركة على الواتساب</a>}
        {settled.length > 0 && <>
          <div className="sec">تسويات سابقة</div>
          <div className="card" style={{ padding: '6px 16px' }}>
            {settled.slice(0, 30).map((s) => (
              <div className="li" key={s.id}>
                <div className="grow"><div className="row" style={{ justifyContent: 'flex-start', gap: 6 }}><Avatar m={memberOf(s.from_user)} size="sm" /><span className="s">←</span><Avatar m={memberOf(s.to_user)} size="sm" /></div><div className="s">{shortDate(s.created_at)}</div></div>
                <div className="pos" dir="ltr">{fmt(s.amount, { cur: false })}</div>
                {s.created_by === me.user_id && <button className="s" onClick={() => undo(s)}>إلغاء</button>}
              </div>
            ))}
          </div>
        </>}
      </div>
    </>
  );
}
