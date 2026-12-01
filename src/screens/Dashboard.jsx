import { useMemo, useState } from 'react';
import { useHouse, go } from '../App';
import { computeBalances } from '../lib/balances';
import { fmt, toFils, monthLabel, monthStart } from '../lib/money';
import { Avatar, catOf } from '../lib/ui';

export default function Dashboard() {
  const { house, active, members, me, data, houses, setHouseId } = useHouse();
  const [m, setM] = useState(monthStart());
  const monthEx = useMemo(() => data.expenses.filter((e) => { const d = new Date(e.spent_on); return d.getFullYear() === m.getFullYear() && d.getMonth() === m.getMonth(); }), [data, m]);
  const totalFils = monthEx.reduce((a, e) => a + toFils(e.amount), 0) + toFils(house.rent_amount);
  const { balances } = useMemo(() => computeBalances(members, data.expenses, data.splits, data.settlements), [members, data]);
  const paidMonth = {}; monthEx.forEach((e) => { paidMonth[e.paid_by] = (paidMonth[e.paid_by] || 0) + toFils(e.amount); });
  const myBal = balances[me.user_id] || 0;
  const cats = {}; monthEx.forEach((e) => { cats[e.category] = (cats[e.category] || 0) + toFils(e.amount); });
  if (toFils(house.rent_amount)) cats.__rent = toFils(house.rent_amount);
  const catList = Object.entries(cats).sort((a, b) => b[1] - a[1]);
  const sorted = [...active].sort((a, b) => (balances[b.user_id] || 0) - (balances[a.user_id] || 0));
  const shift = (n) => setM(new Date(m.getFullYear(), m.getMonth() + n, 1));

  return (
    <>
      <div className="navyhdr sticky">
        <div className="hdr">
          <div style={{ flex: 1 }}>
            {houses.length > 1 ? (
              <select className="sub" style={{ background: 'none', border: 0, color: '#B9C7DD' }} value={house.id} onChange={(e) => setHouseId(e.target.value)}>
                {houses.map((h) => <option key={h.house_id} value={h.house_id} style={{ color: '#000' }}>{h.houses?.name}</option>)}
              </select>
            ) : <div className="sub">سكني KWD · {house.name}</div>}
            <div className="row" style={{ justifyContent: 'flex-start', gap: 6 }}>
              <button className="ic" style={{ width: 30, height: 30 }} onClick={() => shift(-1)}>›</button>
              <h1 style={{ minWidth: 130, textAlign: 'center' }}>{monthLabel(m)}</h1>
              <button className="ic" style={{ width: 30, height: 30 }} onClick={() => shift(1)}>‹</button>
            </div>
          </div>
        </div>
        <div style={{ padding: '0 20px 18px' }}>
          <div className="sub">إجمالي مصاريف الشهر{toFils(house.rent_amount) ? ' (مع الإيجار)' : ''}</div>
          <div className="big" style={{ color: '#fff' }}>{fmt(totalFils / 1000, { cur: false })} <span className="kwd">د.ك</span></div>
          <div className="row sub" style={{ marginTop: 8 }}>
            <span>حصة كل عضو: <b style={{ color: '#fff' }}>{fmt(active.length ? totalFils / active.length / 1000 : 0)}</b></span>
            <span>{active.length} أعضاء</span>
          </div>
        </div>
      </div>
      <div className="content" style={{ paddingTop: 14 }}>
        <div className="card" style={{ background: myBal > 0 ? 'var(--greenbg)' : myBal < 0 ? 'var(--redbg)' : '#fff' }}>
          <div className="row">
            <div>
              <div className="s">رصيدك</div>
              <div className={myBal >= 0 ? 'pos' : 'neg'} style={{ fontSize: 22 }}>{fmt(myBal / 1000, { sign: true })}</div>
              <div className="s">{myBal > 0 ? 'لك عند الآخرين' : myBal < 0 ? 'عليك للآخرين' : 'حسابك مصفّى ✓'}</div>
            </div>
            <button className={'btn sm ' + (myBal < 0 ? 'r' : 'g')} onClick={() => go('/settle')}>عرض التسويات</button>
          </div>
        </div>
        <div className="sec">أرصدة الأعضاء</div>
        <div className="card" style={{ padding: '6px 16px' }}>
          {sorted.map((mm) => {
            const b = balances[mm.user_id] || 0;
            return (
              <div className="li" key={mm.user_id}>
                <Avatar m={mm} />
                <div className="grow"><div className="t">{mm.display_name}{mm.user_id === me.user_id ? ' (أنت)' : ''}</div><div className="s">دفع هذا الشهر {fmt((paidMonth[mm.user_id] || 0) / 1000, { cur: false })}</div></div>
                <div className={b > 0 ? 'pos' : b < 0 ? 'neg' : 's'}>{fmt(b / 1000, { sign: true, cur: false })}</div>
              </div>
            );
          })}
          {active.length < 2 && <div className="empty">ادعُ زملاءك من صفحة <a className="link" href="#/members">الأعضاء</a></div>}
        </div>
        {catList.length > 0 && <>
          <div className="sec">حسب الفئة</div>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {catList.map(([c, f]) => {
              const cat = c === '__rent' ? { icon: '🏠', label: 'إيجار' } : catOf(c);
              return (
                <div key={c}>
                  <div className="row" style={{ marginBottom: 4 }}><span className="t">{cat.icon} {cat.label}</span><span className="t">{fmt(f / 1000, { cur: false })}</span></div>
                  <div className="bar"><i style={{ width: `${Math.max(3, (f / totalFils) * 100)}%` }} /></div>
                </div>
              );
            })}
          </div>
        </>}
        {!monthEx.length && <div className="empty">ما في مصاريف هذا الشهر بعد. اضغط + لإضافة أول مصروف.</div>}
      </div>
      <a className="fab" href="#/add">+</a>
    </>
  );
}
