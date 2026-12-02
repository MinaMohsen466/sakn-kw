import { ask, notify } from '../lib/dialog';
import { useMemo, useState } from 'react';
import { useHouse } from '../App';
import { supabase } from '../lib/supabase';
import { houseState, periodState } from '../lib/balances';
import { fmt, shortDate, toFils } from '../lib/money';
import { AmountInput, Avatar, FilePick, Header, Icon, Sheet, waLink } from '../lib/ui';
import { openReceipt, uploadReceipt, uploadErrorText } from '../lib/receipts';
import { notifyPeriodPay } from '../lib/push';

// "Totals" settlement: everyone just sees what they owe or are owed. Whoever owes taps
// "paid" with a receipt for the managers to confirm, whoever is owed taps "received",
// and a manager closes the period when everyone is done. The running account restarts at each cut.
export default function PoolSettle() {
  const { house, members, me, isAdmin, canClose, data, reload, nameOf, memberOf } = useHouse();
  const st = useMemo(() => houseState(members, data), [members, data]);
  const closed = useMemo(() => (data.periods || []).filter((p) => p.status === 'closed').map((p) => periodState(p, data.periodPays || [])), [data]);
  const [sheet, setSheet] = useState(null);
  const [busy, setBusy] = useState(false);
  // a manager's own payment is confirmed by another manager, unless there is no other one
  const otherMgr = members.some((m) => m.active && m.user_id !== me.user_id && (m.role === 'admin' || m.user_id === house.created_by));
  const runRows = Object.entries(st.running).filter(([, f]) => f).sort((a, b) => b[1] - a[1]);

  async function cut() {
    if (!await ask('نقفل الحساب الحين ونبدأ العد من جديد؟\nكل واحد بيطلع له كم عليه أو له، والمصاريف الجديدة تنحسب في الحساب الجديد.', { ok: 'اقفل الحساب' })) return;
    setBusy(true);
    const { error } = await supabase.rpc('open_settle_period', { p_house: house.id });
    if (error) notify(/nothing/.test(error.message) ? 'ما في شي يتسوّى، كل الحسابات صفر' : error.message);
    await reload(); setBusy(false);
  }
  async function finish(p) {
    if (!p.finished && !await ask('في أعضاء ما خلصوا الدفع أو الاستلام. تنهي التسوية مع ذلك؟\nاللي باقي بيختفي من الحسابات.', { danger: true, ok: 'إنهاء' })) return;
    if (p.finished && !await ask('الكل خلّص. ننهي هالتسوية؟', { ok: 'إنهاء التسوية' })) return;
    const { error } = await supabase.rpc('close_settle_period', { p_id: p.id });
    if (error) notify(error.message);
    reload();
  }
  async function decide(x, ok) {
    if (!ok && !await ask(x.to_user ? `ما وصلك ${fmt(x.amount)} من ${nameOf(x.user_id)}؟` : `رفض دفعة ${nameOf(x.user_id)} (${fmt(x.amount)})؟`, { danger: true, ok: x.to_user ? 'ما وصلني' : 'رفض' })) return;
    const { error } = await supabase.from('period_payments').update({ status: ok ? 'confirmed' : 'rejected' }).eq('id', x.id);
    if (error) notify(error.message); else notifyPeriodPay(x.id);
    reload();
  }
  async function cancel(x) {
    if (!await ask('إلغاء هذا التسجيل؟')) return;
    const { error } = await supabase.from('period_payments').delete().eq('id', x.id);
    if (error) notify(error.message);
    reload();
  }

  return (
    <>
      <Header title="التسويات" sub="بالإجمالي: كل واحد له أو عليه" onBack={() => history.back()} />
      <div className="content">
        {st.open.map((p) => {
          const meRow = p.rows.find((r) => r.u === me.user_id);
          const done = p.rows.filter((r) => Math.abs(r.left) < 1).length;
          const share = `تسوية ${house.name} حتى ${shortDate(p.end_at)} 🏠\n` + p.rows.map((r) => `• ${nameOf(r.u)}: ${r.bal < 0 ? 'عليه' : 'له'} ${fmt(Math.abs(r.bal) / 1000)}${Math.abs(r.left) < 1 ? ' ✓' : ''}`).join('\n') + `\n${location.origin}/#/settle`;
          return (
            <div className="pool" key={p.id}>
              <div className="pool-hd">
                <div><div className="t">تسوية حتى {shortDate(p.end_at)}</div><div className="s">{p.start_at ? `من ${shortDate(p.start_at)} · ` : ''}خلّص {done} من {p.rows.length}</div></div>
                <div className="pool-ring" style={{ background: `conic-gradient(var(--lime2) 0 ${(done / Math.max(1, p.rows.length)) * 100}%, rgba(14,59,46,.1) 0 100%)` }}><span>{done}/{p.rows.length}</span></div>
              </div>

              {meRow && Math.abs(meRow.left) >= 1 && (
                <div className={'pool-me ' + (meRow.bal < 0 ? 'owe' : 'get')}>
                  <div className="grow">
                    <div className="s">{meRow.bal < 0 ? 'عليك' : 'لك'}</div>
                    <div className="big">{fmt(Math.abs(meRow.left) / 1000)}</div>
                    {meRow.waiting > 0 && <div className="s">{fmt(meRow.waiting / 1000)} بانتظار التأكيد</div>}
                  </div>
                  {meRow.bal < 0 && -meRow.left - meRow.waiting >= 1 && <button className="btn l sm" onClick={() => setSheet({ p, max: -meRow.left - meRow.waiting, kind: 'pay', rows: p.rows })}><Icon n="check" />دفعت</button>}
                  {meRow.bal > 0 && meRow.left - meRow.waiting >= 1 && <button className="btn l sm" onClick={() => setSheet({ p, max: meRow.left - meRow.waiting, kind: 'receive' })}><Icon n="check" />استلمت حقي</button>}
                </div>
              )}

              <div className="card" style={{ padding: '4px 14px' }}>
                {p.rows.map((r) => {
                  const ok = Math.abs(r.left) < 1;
                  return (
                    <div className="li" key={r.u}>
                      <Avatar m={memberOf(r.u)} />
                      <div className="grow"><div className="s">{r.bal < 0 ? 'عليه' : 'له'} {fmt(Math.abs(r.bal) / 1000, { cur: false })}</div></div>
                      {ok ? <span className="pill pg">{r.bal < 0 ? 'دفع ✓' : 'استلم ✓'}</span>
                        : r.waiting > 0 && Math.abs(r.left) - r.waiting < 1 ? <span className="pill pa">بانتظار التأكيد</span>
                        : <span className={'pill ' + (r.bal < 0 ? 'pr' : 'pn')} dir="rtl">{r.bal < 0 ? 'باقي ' : 'باقي له '}{fmt(Math.abs(r.left) / 1000, { cur: false })}</span>}
                    </div>
                  );
                })}
              </div>

              {p.pending.length > 0 && <>
                <div className="sec" style={{ fontSize: 14 }}>دفعات بانتظار التأكيد</div>
                {p.pending.map((x) => (
                  <div className="card" key={x.id}>
                    <div className="row">
                      <div className="row" style={{ gap: 6 }}><Avatar m={memberOf(x.user_id)} size="sm" />{x.to_user && <><span className="s">←</span><Avatar m={memberOf(x.to_user)} size="sm" /></>}<span className="s">{shortDate(x.created_at)}</span></div>
                      <b dir="ltr">{fmt(x.amount)}</b>
                    </div>
                    <div className="row" style={{ marginTop: 8, justifyContent: 'flex-start', gap: 6 }}>
                      {x.receipt_path ? <button className="pill pl" onClick={() => openReceipt(x.receipt_path)}><Icon n="receipt" />الإيصال</button> : <span className="pill pn">{x.method === 'cash' ? 'كاش' : 'بدون إيصال'}</span>}
                      {x.note && <span className="s">"{x.note}"</span>}
                    </div>
                    {(x.to_user ? x.to_user === me.user_id : isAdmin && (x.user_id !== me.user_id || !otherMgr))
                      ? <div className="row" style={{ marginTop: 10, gap: 6, justifyContent: 'flex-end' }}><button className="btn sm l" onClick={() => decide(x, true)}><Icon n="check" />{x.to_user ? 'استلمت' : 'تأكيد'}</button><button className="btn sm o" style={{ color: 'var(--red)' }} onClick={() => decide(x, false)}>{x.to_user ? 'ما وصلني' : 'رفض'}</button></div>
                      : <div className="row" style={{ marginTop: 10 }}><span className="pill pa">بانتظار تأكيد {x.to_user ? nameOf(x.to_user) : 'المدير'}</span>{x.user_id === me.user_id && <button className="s" onClick={() => cancel(x)}>إلغاء</button>}</div>}
                  </div>
                ))}
              </>}

              <div className="row" style={{ gap: 8 }}>
                <a className="btn o sm" style={{ flex: 1 }} href={waLink(share)} target="_blank"><Icon n="chat" />واتساب</a>
                {canClose && <button className={'btn sm ' + (p.finished ? 'l' : 'o')} style={{ flex: 1 }} onClick={() => finish(p)}><Icon n="lock" />إنهاء التسوية</button>}
              </div>
            </div>
          );
        })}

        <div className="sec">الحساب الحالي</div>
        <div className="card" style={{ padding: '4px 14px' }}>
          <div className="s" style={{ padding: '10px 0 4px' }}>{st.lastCut ? `من ${shortDate(st.lastCut)} لين الحين` : 'من بداية السكن لين الحين'} · {st.expenses.length} مصروف</div>
          {runRows.map(([u, f]) => (
            <div className="li" key={u}>
              <Avatar m={memberOf(u)} />
              <div className="grow" />
              <div className={f > 0 ? 'pos' : 'neg'} dir="rtl">{f > 0 ? 'له ' : 'عليه '}{fmt(Math.abs(f) / 1000, { cur: false })}</div>
            </div>
          ))}
          {!runRows.length && <div className="empty">ما في شي جديد من آخر تسوية</div>}
        </div>
        {canClose && runRows.length > 0 && <button className="btn l" disabled={busy} onClick={cut}><Icon n="lock" />اقفل الحساب الآن وابدأ من جديد</button>}
        {!canClose && <div className="banner info"><Icon n="lock" />{house.close_by === 'owner' ? 'الأدمن' : 'المدير'} يقفل الحساب ويطلع التسوية</div>}

        {closed.length > 0 && <>
          <div className="sec">تسويات منتهية</div>
          <div className="card" style={{ padding: '4px 14px' }}>
            {closed.slice(0, 24).map((p) => (
              <div className="li" key={p.id}>
                <div className="ico"><Icon n="check" /></div>
                <div className="grow"><div className="t">حتى {shortDate(p.end_at)}</div><div className="s">انقفلت {p.closed_at ? shortDate(p.closed_at) : ''}{p.closed_by ? ` · ${nameOf(p.closed_by)}` : ''}</div></div>
                <span className="s" dir="ltr">{fmt(p.rows.filter((r) => r.bal > 0).reduce((a, r) => a + r.bal, 0) / 1000, { cur: false })}</span>
              </div>
            ))}
          </div>
        </>}
      </div>
      {sheet && <PoolPaySheet {...sheet} onClose={() => setSheet(null)} onDone={() => { setSheet(null); reload(); }} />}
    </>
  );
}

function PoolPaySheet({ p, max: myMax, kind, rows = [], onClose, onDone }) {
  const { house, me, memberOf, nameOf } = useHouse();
  const [to, setTo] = useState(null); // null = to the house, a manager confirms
  // people still owed at least what I owe
  const owed = rows.filter((r) => r.bal > 0 && r.u !== me.user_id).map((r) => ({ u: r.u, room: r.bal - r.done - r.waiting })).filter((r) => r.room >= myMax); // only people who can take my whole amount
  const max = to ? Math.min(myMax, owed.find((r) => r.u === to)?.room || 0) : myMax;
  const [amount, setAmount] = useState((myMax / 1000).toFixed(3));
  const pick = (u) => { setTo(u); const m = u ? Math.min(myMax, owed.find((r) => r.u === u)?.room || 0) : myMax; if (toFils(amount) > m) setAmount((m / 1000).toFixed(3)); };
  const [method, setMethod] = useState('transfer');
  const [file, setFile] = useState(null);
  const [note, setNote] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const f = toFils(amount);
  const pay = kind === 'pay';
  const needProof = pay && method === 'transfer' && house.require_proof;

  async function save() {
    setErr('');
    if (!f) return setErr('اكتب المبلغ');
    if (f > max) return setErr(`أكثر من المطلوب (${fmt(max / 1000)})`);
    if (needProof && !file) return setErr('ارفق صورة إيصال التحويل، أو اختر كاش');
    setBusy(true);
    try {
      const receipt_path = file ? await uploadReceipt(house.id, 'settle', file) : null;
      const { data: row, error } = await supabase.from('period_payments').insert({ period_id: p.id, house_id: house.id, kind, to_user: pay ? to : null, amount: f / 1000, method: pay ? method : 'cash', receipt_path, note: note.trim() || null }).select('id').single();
      if (error) throw error;
      if (pay) notifyPeriodPay(row.id);
      onDone();
    } catch (e) { setErr(uploadErrorText(e)); setBusy(false); }
  }

  return (
    <Sheet title={pay ? 'دفعت حصتي' : 'استلمت حقي'} onClose={onClose}>
      <div className="card" style={{ textAlign: 'center', padding: 14 }}>
        <div className="lbl">المبلغ</div>
        <AmountInput value={amount} onChange={setAmount} />
        <span className="pill pl">{to ? `حق ${nameOf(to)}` : pay ? 'عليك' : 'لك'} {fmt(max / 1000)}</span>
      </div>
      {pay && owed.length > 0 && <div>
        <span className="lbl">دفعت لمين؟</span>
        <div className="chips">
          <button className={'chip' + (!to ? ' on' : '')} onClick={() => pick(null)}><Icon n="home" />للسكن</button>
          {owed.map((r) => <button key={r.u} className={'chip av' + (to === r.u ? ' on' : '')} onClick={() => pick(r.u)}>{memberOf(r.u)?.display_name || '—'} · {fmt(r.room / 1000, { cur: false })}</button>)}
        </div>
      </div>}
      {pay && <>
        <div className="seg">
          <button className={method === 'transfer' ? 'on' : ''} onClick={() => setMethod('transfer')}>تحويل بنكي</button>
          <button className={method === 'cash' ? 'on' : ''} onClick={() => setMethod('cash')}>كاش</button>
        </div>
        {method === 'transfer' && <FilePick file={file} onChange={setFile} label="صورة إيصال التحويل" hint={needProof ? 'مطلوب · لقطة شاشة من تطبيق البنك' : 'اختياري'} />}
      </>}
      <input className="inp" placeholder="ملاحظة (اختياري)" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="banner info"><Icon n={pay ? 'bell' : 'check'} />{!pay ? 'يعني وصلك حقك كامل أو جزء منه' : to ? `بيوصل إلى ${nameOf(to)} يأكد إنه استلم، وينخصم من حقه` : 'بتوصل للمدراء يأكدون الدفعة، وتنحسب بعد التأكيد'}</div>
      {err && <div className="err">{err}</div>}
      <button className="btn l" disabled={busy} onClick={save}>{busy ? 'جاري الحفظ...' : <><Icon n="check" />{pay ? 'إرسال للتأكيد' : 'تأكيد'}</>}</button>
    </Sheet>
  );
}
