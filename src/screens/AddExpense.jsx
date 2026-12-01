import { useState } from 'react';
import { useHouse, go } from '../App';
import { supabase } from '../lib/supabase';
import { fmt, splitFils, toFils, isoDate } from '../lib/money';
import { AmountInput, Avatar, CATEGORIES, FilePick, Header, Icon } from '../lib/ui';
import { uploadReceipt } from '../lib/receipts';

export default function AddExpense() {
  const { house, active, me, reload, can } = useHouse();
  const forOthers = can('pay_for_others');
  const pre = JSON.parse(sessionStorage.getItem('prefill') || 'null');
  const [amount, setAmount] = useState(pre?.amount ? String(Number(pre.amount).toFixed(3)) : '');
  const [title, setTitle] = useState(pre?.title || '');
  const [cat, setCat] = useState(pre?.category || 'groceries');
  const [payer, setPayer] = useState((forOthers && pre?.payer) || me.user_id);
  const [mode, setMode] = useState('equal');
  const [sel, setSel] = useState(Object.fromEntries(active.map((m) => [m.user_id, true])));
  const [ratio, setRatio] = useState(Object.fromEntries(active.map((m) => [m.user_id, '1'])));
  const [date, setDate] = useState(isoDate(new Date()));
  const [file, setFile] = useState(null);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);

  const total = toFils(amount);
  const weights = active.map((m) => mode === 'ratio' ? Math.max(0, Number(ratio[m.user_id]) || 0) : (mode === 'equal' || sel[m.user_id]) ? 1 : 0);
  const shares = splitFils(total, weights);

  async function save() {
    setErr('');
    if (!can('add_expense')) return setErr('ما عندك صلاحية إضافة مصاريف، كلم مدير السكن');
    if (!total) return setErr('اكتب المبلغ');
    if (!weights.some((w) => w > 0)) return setErr('اختر عضو واحد على الأقل');
    setBusy(true);
    try {
      const receipt_path = file ? await uploadReceipt(house.id, 'expenses', file) : null;
      const { data: ex, error } = await supabase.from('expenses').insert({ house_id: house.id, amount: total / 1000, category: cat, title: title.trim() || null, paid_by: payer, spent_on: date, receipt_path, recurring_id: pre?.recurring_id || null }).select().single();
      if (error) throw error;
      const rows = active.map((m, i) => ({ expense_id: ex.id, user_id: m.user_id, share: shares[i] / 1000 })).filter((r) => r.share > 0);
      const { error: e2 } = await supabase.from('expense_splits').insert(rows);
      if (e2) { await supabase.from('expenses').delete().eq('id', ex.id); throw e2; }
      sessionStorage.removeItem('prefill');
      await reload(); history.back();
    } catch (e) { setErr(e.message); setBusy(false); }
  }

  return (
    <>
      <Header title="مصروف جديد" right={<button className="ic icl" onClick={() => { sessionStorage.removeItem('prefill'); history.length > 1 ? history.back() : go('/'); }} aria-label="إغلاق"><Icon n="x" /></button>} />
      <div className="content">
        <div className="card" style={{ textAlign: 'center', padding: 14 }}>
          <div className="lbl">المبلغ</div>
          <AmountInput value={amount} onChange={setAmount} autoFocus={!pre} />
          <span className="pill pl">دينار كويتي · د.ك</span>
        </div>
        <input className="inp" placeholder="الوصف (اختياري) مثلاً: خضار الجمعية" value={title} onChange={(e) => setTitle(e.target.value)} />
        <div>
          <span className="lbl">الفئة</span>
          <div className="chips">{CATEGORIES.map((c) => <button key={c.id} className={'chip' + (cat === c.id ? ' on' : '')} onClick={() => setCat(c.id)}><Icon n={c.icon} />{c.label}</button>)}</div>
        </div>
        {forOthers ? <div>
          <span className="lbl">من دفع؟</span>
          <div className="chips">{active.map((m) => <button key={m.user_id} className={'chip av' + (payer === m.user_id ? ' on' : '')} onClick={() => setPayer(m.user_id)}>{m.display_name}</button>)}</div>
        </div> : <div className="banner info"><Icon n="check" />المصروف بيتسجل باسمك إنك أنت اللي دفعت</div>}
        <div>
          <span className="lbl">طريقة التقسيم</span>
          <div className="seg">
            <button className={mode === 'equal' ? 'on' : ''} onClick={() => setMode('equal')}>بالتساوي</button>
            <button className={mode === 'ratio' ? 'on' : ''} onClick={() => setMode('ratio')}>بنسب</button>
            <button className={mode === 'select' ? 'on' : ''} onClick={() => setMode('select')}>أعضاء محددين</button>
          </div>
        </div>
        <div className="card" style={{ padding: '6px 16px' }}>
          {active.map((m, i) => (
            <div className="li" key={m.user_id} style={{ opacity: weights[i] ? 1 : 0.45 }}>
              {mode === 'select' && <input type="checkbox" className="chk" checked={!!sel[m.user_id]} onChange={(e) => setSel({ ...sel, [m.user_id]: e.target.checked })} />}
              <div className="grow"><Avatar m={m} /></div>
              {mode === 'ratio' && <input className="inp" style={{ width: 70, height: 38, textAlign: 'center' }} inputMode="decimal" value={ratio[m.user_id]} onChange={(e) => setRatio({ ...ratio, [m.user_id]: e.target.value.replace(/[^0-9.]/g, '') })} />}
              <span className="t" dir="ltr" style={{ minWidth: 70, textAlign: 'left' }}>{weights[i] ? fmt(shares[i] / 1000, { cur: false }) : '—'}</span>
            </div>
          ))}
        </div>
        <div><span className="lbl">التاريخ</span><input type="date" className="inp" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <FilePick file={file} onChange={setFile} label="إرفاق صورة الفاتورة" hint="اختياري · كاميرا أو معرض" />
        {err && <div className="err">{err}</div>}
        <button className="btn l" disabled={busy} onClick={save}>{busy ? 'جاري الحفظ...' : <><Icon n="check" />حفظ المصروف</>}</button>
      </div>
    </>
  );
}
