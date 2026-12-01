import { ask, notify } from '../lib/dialog';
import { useEffect, useState } from 'react';
import { useHouse, go } from '../App';
import { supabase } from '../lib/supabase';
import { fmt, toFils } from '../lib/money';
import { AmountInput, catOf, Crystal, Header, Icon, Sheet } from '../lib/ui';

const BILL_CATS = [['bills', 'كهرباء وماء'], ['internet', 'إنترنت'], ['cleaner', 'تنظيف'], ['other', 'أخرى']];

export default function Bills() {
  const { house, active, data, nameOf, rentFor, can } = useHouse();
  const canEdit = can('edit_bills');
  const rentNow = rentFor(new Date());
  const [bills, setBills] = useState([]);
  const [edit, setEdit] = useState(null);
  const load = async () => { const { data } = await supabase.from('recurring_bills').select('*').eq('house_id', house.id).eq('active', true).order('day_of_month'); setBills(data || []); };
  useEffect(() => { load(); }, [house.id]);
  const now = new Date();
  const paidThisMonth = (b) => data.expenses.some((e) => e.recurring_id === b.id && new Date(e.spent_on).getMonth() === now.getMonth() && new Date(e.spent_on).getFullYear() === now.getFullYear());
  const fixedFils = bills.reduce((a, b) => a + toFils(b.amount), 0) + toFils(rentNow);
  function record(b) {
    sessionStorage.setItem('prefill', JSON.stringify({ amount: b.variable ? '' : b.amount, title: b.name, category: b.category, payer: b.payer, recurring_id: b.id }));
    go('/add');
  }
  function status(b) {
    if (paidThisMonth(b)) return <span className="pill pg">مسجل ✓</span>;
    const d = b.day_of_month - now.getDate();
    if (d < 0) return <span className="pill pr">متأخر</span>;
    if (d <= 3) return <span className="pill pa">{d === 0 ? 'مستحق اليوم' : `خلال ${d} أيام`}</span>;
    return <span className="pill pn">قادم</span>;
  }
  return (
    <>
      <Header title="الفواتير الثابتة" icon="file" sub="تتكرر كل شهر" right={canEdit && <button className="ic icl" onClick={() => setEdit({ name: '', category: 'bills', amount: '', day_of_month: 1, payer: active[0]?.user_id, variable: false })} aria-label="فاتورة جديدة"><Icon n="plus" /></button>} />
      <div className="content">
        <div className="seg"><button onClick={() => (location.hash = '/expenses')}>كل المصاريف</button><button className="on">الفواتير الثابتة</button></div>
        <div className="hero">
          <Crystal kind="gem2" size={110} style={{ left: -20, top: -20, transform: 'rotate(10deg)', opacity: 0.8 }} />
          <div className="s">مجموع الثابت شهرياً</div>
          <div className="big" style={{ fontSize: 28 }}>{fmt(fixedFils / 1000, { cur: false })} <span className="kwd">د.ك</span></div>
          <div className="s">≈ {fmt(active.length ? fixedFils / active.length / 1000 : 0)} لكل عضو</div>
        </div>
        {toFils(rentNow) > 0 && (
          <a className="card row" href="#/rent" style={{ textDecoration: 'none', color: 'inherit' }}>
            <div className="row" style={{ gap: 12 }}><div className="ico"><Icon n="key" /></div><div><div className="t">الإيجار</div><div className="s">يوم {house.rent_due_day} · يجمعه {nameOf(house.rent_collector)}</div></div></div>
            <div style={{ textAlign: 'left' }}><div className="t">{fmt(rentNow, { cur: false })}</div><span className="pill pn">صفحة الإيجار <Icon n="chevL" /></span></div>
          </a>
        )}
        {bills.map((b) => (
          <div className="card" key={b.id}>
            <div className="row">
              <button className="row" style={{ gap: 12, textAlign: 'right' }} onClick={() => canEdit && setEdit({ ...b, amount: String(b.amount) })}>
                <div className="ico"><Icon n={catOf(b.category).icon} /></div>
                <div><div className="t">{b.name}</div><div className="s">يوم {b.day_of_month}{b.payer ? ` · يدفعه ${nameOf(b.payer)}` : ''}{b.variable ? ' · متغير' : ''}</div></div>
              </button>
              <div style={{ textAlign: 'left' }}><div className="t">{b.variable ? '≈ ' : ''}{fmt(b.amount, { cur: false })}</div>{status(b)}</div>
            </div>
            {!paidThisMonth(b) && can('add_expense') && <button className="btn sm o" style={{ width: '100%', marginTop: 10 }} onClick={() => record(b)}>تسجيل فاتورة هذا الشهر</button>}
          </div>
        ))}
        {!bills.length && <div className="empty">أضف الفواتير اللي تتكرر كل شهر: الإنترنت، الكهرباء والماء، عاملة التنظيف...</div>}
        <div className="banner info"><Icon n="bulb" />اضغط "تسجيل فاتورة هذا الشهر" لما تندفع، وتنقسم على الأعضاء تلقائياً</div>
      </div>
      {edit && <BillSheet bill={edit} house={house} active={active} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
    </>
  );
}

function BillSheet({ bill, house, active, onClose, onSaved }) {
  const [b, setB] = useState(bill); const [err, setErr] = useState('');
  async function save() {
    if (!b.name.trim()) return setErr('اكتب اسم الفاتورة');
    const row = { house_id: house.id, name: b.name.trim(), category: b.category, amount: toFils(b.amount) / 1000, day_of_month: Math.min(28, Math.max(1, Number(b.day_of_month) || 1)), payer: b.payer || null, variable: b.variable };
    const { error } = b.id ? await supabase.from('recurring_bills').update(row).eq('id', b.id) : await supabase.from('recurring_bills').insert(row);
    error ? setErr(error.message) : onSaved();
  }
  async function remove() { if (await ask('حذف الفاتورة؟', { danger: true, ok: 'حذف' })) { await supabase.from('recurring_bills').update({ active: false }).eq('id', b.id); onSaved(); } }
  return (
    <Sheet title={b.id ? 'تعديل فاتورة' : 'فاتورة ثابتة جديدة'} onClose={onClose}>
      <input className="inp" placeholder="الاسم، مثلاً: إنترنت زين" value={b.name} onChange={(e) => setB({ ...b, name: e.target.value })} />
      <div className="chips">{BILL_CATS.map(([id, l]) => <button key={id} className={'chip' + (b.category === id ? ' on' : '')} onClick={() => setB({ ...b, category: id })}><Icon n={catOf(id).icon} />{l}</button>)}</div>
      <div className="card" style={{ padding: 10 }}><span className="lbl" style={{ textAlign: 'center' }}>المبلغ الشهري (د.ك)</span><AmountInput value={b.amount} onChange={(v) => setB({ ...b, amount: v })} /></div>
      <label className="row card" style={{ padding: 12 }}><span className="t">المبلغ متغير كل شهر (مثل الكهرباء)</span><input type="checkbox" className="chk" checked={b.variable} onChange={(e) => setB({ ...b, variable: e.target.checked })} /></label>
      <div className="row"><span className="lbl">يوم الاستحقاق</span><input className="inp" style={{ width: 90, textAlign: 'center' }} inputMode="numeric" value={b.day_of_month} onChange={(e) => setB({ ...b, day_of_month: e.target.value.replace(/\D/g, '') })} /></div>
      <div><span className="lbl">من يدفعها عادة؟</span><select className="inp" value={b.payer || ''} onChange={(e) => setB({ ...b, payer: e.target.value })}>{active.map((m) => <option key={m.user_id} value={m.user_id}>{m.display_name}</option>)}</select></div>
      {err && <div className="err">{err}</div>}
      <button className="btn" onClick={save}>حفظ</button>
      {b.id && <button className="btn o" style={{ color: 'var(--red)', borderColor: 'var(--red)' }} onClick={remove}>حذف</button>}
    </Sheet>
  );
}
