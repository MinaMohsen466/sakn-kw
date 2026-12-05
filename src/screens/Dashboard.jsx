import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { DayChip } from '../lib/hourglass';
import { DaySheet } from '../lib/daysheet';
import { PetBuddy, VisitCard } from '../lib/petbuddy';
import { usePets } from '../lib/pets';
import { useHouse, go } from '../App';
import { houseState } from '../lib/balances';
import { fmt, isoDate, toFils, monthLabel, monthStart, shortDate } from '../lib/money';
import { Avatar, CatIcon, catOf, Crystal, Icon } from '../lib/ui';
import { rentShares } from '../lib/away';

function greeting() { const h = new Date().getHours(); return h < 12 ? 'صباح الخير' : 'مساء الخير'; }

const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
function InstallTip() {
  const [hide, setHide] = useState(() => standalone() || localStorage.getItem('installTip') === 'off');
  if (hide) return null;
  return (
    <div className="card" style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
      <div className="ico hl"><Icon n="download" /></div>
      <div className="grow">
        <div className="t">ثبّت التطبيق على شاشة جوالك</div>
        <div className="s" style={{ marginTop: 2, lineHeight: 1.7 }}>{isIOS() ? 'من Safari: اضغط زر المشاركة (المربع والسهم) تحت ← "إضافة إلى الشاشة الرئيسية" ← إضافة.' : 'من Chrome: اضغط ⋮ فوق ← "إضافة إلى الشاشة الرئيسية" أو "تثبيت التطبيق".'}</div>
      </div>
      <button onClick={() => { localStorage.setItem('installTip', 'off'); setHide(true); }} aria-label="إخفاء" style={{ color: 'var(--muted)' }}><Icon n="x" /></button>
    </div>
  );
}

export default function Dashboard() {
  const { house, active, members, me, data, houses, setHouseId, nameOf, rentFor, rentExempt, can } = useHouse();
  const [m, setM] = useState(monthStart());
  const [day, setDay] = useState(false);
  const [shop, setShop] = useState(null); // names of items still missing at home
  const [pets, reloadPets] = usePets(house);
  useEffect(() => {
    const load = () => supabase.from('shopping_items').select('name').eq('house_id', house.id).is('bought_by', null).order('created_at').limit(50).then(({ data }) => setShop((data || []).map((x) => x.name)));
    load(); window.addEventListener('app:refresh', load);
    return () => window.removeEventListener('app:refresh', load);
  }, [house.id]);
  const monthEx = useMemo(() => data.expenses.filter((e) => { const d = new Date(e.spent_on); return d.getFullYear() === m.getFullYear() && d.getMonth() === m.getMonth(); }), [data, m]);
  const rentF = toFils(rentFor(m));
  const totalFils = monthEx.reduce((a, e) => a + toFils(e.amount), 0) + rentF;
  const { balances } = useMemo(() => houseState(members, data), [members, data]);
  const paidMonth = {}; monthEx.forEach((e) => { paidMonth[e.paid_by] = (paidMonth[e.paid_by] || 0) + toFils(e.amount); });
  const myBal = balances[me.user_id] || 0;
  // my real share this month: what I was included in, plus my part of the rent
  const monthIds = new Set(monthEx.map((e) => e.id));
  const myRentF = rentShares(rentF, active, isoDate(m), rentExempt)[active.findIndex((x) => x.user_id === me.user_id)] || 0;
  const myShareF = data.splits.filter((s) => s.user_id === me.user_id && monthIds.has(s.expense_id)).reduce((a, s) => a + toFils(s.share), 0) + myRentF;
  const cats = {}; monthEx.forEach((e) => { cats[e.category] = (cats[e.category] || 0) + toFils(e.amount); });
  if (rentF) cats.__rent = rentF;
  const catList = Object.entries(cats).sort((a, b) => b[1] - a[1]);
  const sorted = [...active].sort((a, b) => (balances[b.user_id] || 0) - (balances[a.user_id] || 0));
  const shift = (n) => setM(new Date(m.getFullYear(), m.getMonth() + n, 1));
  const isNow = monthStart().getTime() === m.getTime();

  return (
    <>
      <div className="hdr sticky">
        <a href="#/account" aria-label="حسابي" style={{ textDecoration: 'none' }}><Avatar m={me} /></a>
        <div className="grow">
          <div className="s">{greeting()}</div>
          {houses.length > 1 ? (
            <select className="t" style={{ background: 'none', border: 0, maxWidth: '100%' }} value={house.id} onChange={(e) => setHouseId(e.target.value)}>
              {houses.map((h) => <option key={h.house_id} value={h.house_id}>{h.houses?.name}</option>)}
            </select>
          ) : <div className="t">{house.name}</div>}
        </div>
        <DayChip onClick={() => setDay(true)} />
        <a className="ic icl" href="#/members" aria-label="السكن"><Icon n="users" /></a>
      </div>

      <div className="content">
        <div className="hero">
          <Crystal size={150} style={{ left: -40, bottom: -70, transform: 'rotate(-18deg)', opacity: 0.75 }} />
          <Crystal kind="gem2" size={70} style={{ left: 80, bottom: -20, transform: 'rotate(15deg)', opacity: 0.7 }} />
          <div className="row">
            <div className="row" style={{ gap: 4 }}>
              <button className="ic" style={{ width: 32, height: 32, borderRadius: 10 }} onClick={() => shift(-1)} aria-label="الشهر السابق"><Icon n="chevR" /></button>
              <span className="s" style={{ minWidth: 104, textAlign: 'center' }}>مصاريف {monthLabel(m)}</span>
              <button className="ic" style={{ width: 32, height: 32, borderRadius: 10, opacity: isNow ? 0.35 : 1 }} disabled={isNow} onClick={() => shift(1)} aria-label="الشهر التالي"><Icon n="chevL" /></button>
            </div>
            <a className="pill pd" href={`#/summary?m=${isoDate(m)}`} style={{ textDecoration: 'none', padding: '6px 10px' }}><Icon n="chart" />ملخص الشهر</a>
          </div>
          <div className="big" style={{ marginTop: 6 }}>{fmt(totalFils / 1000, { cur: false })} <span className="kwd">د.ك</span></div>
          <div className="s" style={{ marginTop: 2 }}>{rentF > 0 ? 'مع الإيجار · ' : ''}{active.length} أعضاء</div>
          <div className="row" style={{ marginTop: 16, gap: 10 }}>
            <button className="btn l sm" style={{ flex: 1, ...(myBal < 0 ? { background: '#FCE5E6', color: 'var(--red)', boxShadow: 'none' } : {}) }} onClick={() => go('/settle')}>
              {myBal === 0 ? 'حسابك مصفّى ✓' : <>{myBal > 0 ? 'لك' : 'عليك'} <span dir="ltr">{fmt(Math.abs(myBal) / 1000, { cur: false })}</span></>}
            </button>
            <button className="btn gl sm" style={{ flex: 1 }} onClick={() => go('/settle')}>التسويات <Icon n="chevL" /></button>
          </div>
        </div>

        {me.away_since && <a className="card row admin-entry" href="#/account">
          <div className="row" style={{ gap: 12 }}><span className="ico hl"><Icon n="plane" /></span><div><div className="t">أنت مسجّل مسافر</div><div className="s">من {shortDate(me.away_since + 'T00:00')} · رجعت؟ اضغط هنا</div></div></div>
          <Icon n="chevL" />
        </a>}
        <div className="qp-grid">
          {can('add_expense') ? <a href="#/add" className="qp hl"><Icon n="plus" />مصروف</a> : <a href="#/account" className="qp"><Icon n="user" />حسابي</a>}
          <a href="#/rent" className="qp"><Icon n="key" />الإيجار</a>
          <a href="#/fund" className="qp"><Icon n="wallet" />الصندوق</a>
          {house.show_chores ? <a href="#/chores" className="qp"><Icon n="broom" />المهام</a> : <a href="#/docs" className="qp"><Icon n="archive" />أوراق السكن</a>}
        </div>

        <a className="card sumcard" href={`#/summary?m=${isoDate(m)}`}>
          <div className="row">
            <div><div className="s">ملخصك</div><div className="t">{monthLabel(m)}</div></div>
            <span className="go"><Icon n="chevL" /></span>
          </div>
          <div className="split">
            <div><div className="s">دفعت</div><div className="v pos" dir="ltr">+{fmt((paidMonth[me.user_id] || 0) / 1000, { cur: false })}</div><div className="xs">من المصاريف</div></div>
            <div><div className="s">حصتك</div><div className="v" dir="ltr">−{fmt(myShareF / 1000, { cur: false })}</div><div className="xs">{myRentF > 0 ? `منها إيجار ${fmt(myRentF / 1000, { cur: false })}` : 'من المصاريف'}</div></div>
          </div>
        </a>

        <VisitCard pets={pets} reload={reloadPets} />

        {shop && (
          <a className="card row admin-entry" href="#/shopping">
            <div className="row grow" style={{ gap: 12 }}><span className={'ico' + (shop.length ? ' hl' : '')}><Icon n="cart" /></span>
              <div className="grow"><div className="t">{shop.length ? `ناقص بالبيت · ${shop.length}` : 'قائمة المشتريات'}</div>
                <div className="s" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{shop.length ? shop.slice(0, 4).join('، ') + (shop.length > 4 ? ` +${shop.length - 4}` : '') : 'أضف اللي يخلص بالبيت، واللي يطلع يجيبه'}</div></div></div>
            <Icon n="chevL" />
          </a>
        )}

        <InstallTip />

        <div className="card listcard">
          <div className="lc-h">أرصدة الأعضاء<a href="#/settle">التسويات</a></div>
          {sorted.map((mm) => {
            const b = balances[mm.user_id] || 0;
            return (
              <div className="li" key={mm.user_id}>
                <Avatar m={mm} />
                <div className="grow"><div className="s">{mm.user_id === me.user_id ? 'أنت · ' : ''}دفع هذا الشهر {fmt((paidMonth[mm.user_id] || 0) / 1000, { cur: false })}</div></div>
                <div className={b > 0 ? 'pos' : b < 0 ? 'neg' : 's'} dir="ltr">{fmt(b / 1000, { sign: true, cur: false })}</div>
              </div>
            );
          })}
          {active.length < 2 && <div className="empty">أضف زملاءك من صفحة <a className="link" href="#/members">السكن</a></div>}
        </div>

        {catList.length > 0 && <>
          <div className="sec">حسب الفئة</div>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {catList.map(([c, f]) => (
              <div key={c}>
                <div className="row" style={{ marginBottom: 5 }}>
                  <span className="t" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ color: 'var(--g6)' }}><CatIcon id={c} /></span>{c === '__rent' ? 'إيجار' : catOf(c).label}</span>
                  <span className="t">{fmt(f / 1000, { cur: false })}</span>
                </div>
                <div className="bar"><i style={{ width: `${Math.max(3, (f / totalFils) * 100)}%` }} /></div>
              </div>
            ))}
          </div>
        </>}

        {monthEx.length > 0 && <>
          <div className="card listcard">
            <div className="lc-h">آخر المصاريف<a href="#/expenses">عرض الكل</a></div>
            {monthEx.slice(0, 5).map((e) => (
              <div className="li" key={e.id}>
                <div className="ico"><CatIcon id={e.category} /></div>
                <div className="grow"><div className="t">{e.title || catOf(e.category).label}</div><div className="s">{nameOf(e.paid_by)} · {shortDate(e.spent_on)}</div></div>
                <div className="neg" dir="ltr">−{fmt(e.amount, { cur: false })}</div>
              </div>
            ))}
          </div>
        </>}
        {!monthEx.length && <div className="card empty"><Icon n="receipt" /><div>ما في مصاريف هذا الشهر بعد.<br />اضغط + لإضافة أول مصروف.</div></div>}
      </div>
      {day && <DaySheet onClose={() => setDay(false)} />}
      {house.pets_mode && house.pets_mode !== 'off' && <PetBuddy pets={pets} />}
    </>
  );
}
