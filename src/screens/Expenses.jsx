import { ask, notify } from '../lib/dialog';
import { useState } from 'react';
import { useHouse } from '../App';
import { supabase } from '../lib/supabase';
import { fmt, shortDate } from '../lib/money';
import { catOf, Header, Icon, Sheet } from '../lib/ui';
import { openReceipt } from '../lib/receipts';

export default function Expenses() {
  const { data, nameOf, me, isAdmin, reload } = useHouse();
  const [open, setOpen] = useState(null);
  const [q, setQ] = useState('');
  const list = data.expenses.filter((e) => !q || (e.title || '').includes(q) || catOf(e.category).label.includes(q) || nameOf(e.paid_by).includes(q));
  async function del(e) {
    if (!await ask('حذف هذا المصروف؟', { danger: true, ok: 'حذف' })) return;
    await supabase.from('expenses').delete().eq('id', e.id); setOpen(null); reload();
  }
  return (
    <>
      <Header title="المصاريف" icon="receipt" sub={`${data.expenses.length} مصروف`} right={<a className="ic icl" href="#/summary" aria-label="ملخص الشهر"><Icon n="chart" /></a>} />
      <div className="content">
        <div className="seg"><button className="on">كل المصاريف</button><button onClick={() => (location.hash = '/bills')}>الفواتير الثابتة</button></div>
        <div style={{ position: 'relative' }}><input className="inp" placeholder="بحث" value={q} onChange={(e) => setQ(e.target.value)} style={{ paddingRight: 44 }} /><span style={{ position: 'absolute', right: 14, top: 15, color: 'var(--muted)' }}><Icon n="search" size={20} /></span></div>
        <div className="card" style={{ padding: '6px 16px' }}>
          {list.map((e) => {
            const c = catOf(e.category);
            return (
              <button className="li" key={e.id} style={{ width: '100%', textAlign: 'right' }} onClick={() => setOpen(e)}>
                <div className="ico"><Icon n={c.icon} /></div>
                <div className="grow"><div className="t">{e.title || c.label}</div><div className="s">{nameOf(e.paid_by)} · {shortDate(e.spent_on)}{e.receipt_path && <> · <Icon n="clip" /></>}</div></div>
                <div className="t" dir="ltr">{fmt(e.amount, { cur: false })}</div>
              </button>
            );
          })}
          {!list.length && <div className="empty">لا توجد مصاريف</div>}
        </div>
      </div>
      {open && (
        <Sheet title={open.title || catOf(open.category).label} onClose={() => setOpen(null)}>
          <div className="card">
            <div className="big" style={{ color: 'var(--g8)' }}>{fmt(open.amount)}</div>
            <div className="s">دفعه {nameOf(open.paid_by)} · {shortDate(open.spent_on)} · {catOf(open.category).label}</div>
          </div>
          <div className="card" style={{ padding: '6px 16px' }}>
            {open.expense_splits.map((s) => <div className="li" key={s.user_id}><div className="grow t">{nameOf(s.user_id)}</div><span className="t">{fmt(s.share)}</span></div>)}
          </div>
          {open.receipt_path && <button className="btn o" onClick={() => openReceipt(open.receipt_path)}><Icon n="receipt" />عرض الفاتورة</button>}
          {(open.created_by === me.user_id || isAdmin) && <button className="btn r" onClick={() => del(open)}>حذف المصروف</button>}
        </Sheet>
      )}
    </>
  );
}
