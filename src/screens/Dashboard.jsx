import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { DayChip } from '../lib/hourglass';
import { DaySheet } from '../lib/daysheet';
import { PetBuddy, VisitCard } from '../lib/petbuddy';
import { usePets } from '../lib/pets';
import { useHouse, go } from '../App';
import { directTransfers, houseState } from '../lib/balances';
import { fmt, isoDate, toFils, monthLabel, monthStart, shortDate } from '../lib/money';
import { Avatar, CatIcon, catOf, colorFor, Crystal, firstName, Icon } from '../lib/ui';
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

// Dark card with a cut-out corner that holds a lime pill (like a card tab). The cut is an SVG mask sized to the card.
function NotchCard({ tab, children }) {
  const box = useRef(null), pill = useRef(null);
  const [mask, setMask] = useState('');
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const draw = () => {
      const W = el.offsetWidth, H = el.offsetHeight, nw = (pill.current?.offsetWidth || 130) + 10, nh = 46, R = 28, r = 20;
      const d = `M${nw + r},0 H${W - R} A${R},${R} 0 0 1 ${W},${R} V${H - R} A${R},${R} 0 0 1 ${W - R},${H} H${R} A${R},${R} 0 0 1 0,${H - R} V${nh + R} A${R},${R} 0 0 1 ${R},${nh} H${nw - r} A${r},${r} 0 0 0 ${nw},${nh - r} V${r} A${r},${r} 0 0 1 ${nw + r},0 Z`;
      setMask(`url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}'><path d='${d}'/></svg>`)}")`);
    };
    draw();
    const ro = new ResizeObserver(draw); ro.observe(el); if (pill.current) ro.observe(pill.current);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="ncard" ref={box}>
      <div className="ncard-sh"><div className="hero ncard-body" style={mask ? { WebkitMaskImage: mask, maskImage: mask } : undefined}>{children}</div></div>
      <div className="ncard-tab" ref={pill}>{tab}</div>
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
  const st = useMemo(() => houseState(members, data), [members, data]);
  const { balances } = st;
  const myBal = balances[me.user_id] || 0;
  // my real share this month: what I was included in, plus my part of the rent
  const monthIds = new Set(monthEx.map((e) => e.id));
  const myRentF = rentShares(rentF, active, isoDate(m), rentExempt)[active.findIndex((x) => x.user_id === me.user_id)] || 0;
  const myShareF = data.splits.filter((s) => s.user_id === me.user_id && monthIds.has(s.expense_id)).reduce((a, s) => a + toFils(s.share), 0) + myRentF;
  // who I should pay next (direct mode), or who owes me most
  const transfers = useMemo(() => (house.settle_mode === 'pool' ? [] : directTransfers(st.expenses, st.splits, st.settlements)), [st, house.settle_mode]);
  const iPays = transfers.filter((t) => t.from === me.user_id), iGets = transfers.filter((t) => t.to === me.user_id);
  const iPay = iPays[0], iGet = iGets[0];
  const more = (l) => (l.length === 2 ? ' وواحد ثاني' : l.length > 2 ? ` و${l.length - 1} ثانيين` : '');
  const others = active.filter((x) => x.user_id !== me.user_id);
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
        <NotchCard tab={<a className="ntab" href={`#/summary?m=${isoDate(m)}`}><b><Icon n="chart" /></b>ملخص الشهر</a>}>
          <Crystal kind="gem2" size={90} style={{ right: -30, bottom: -40, transform: 'rotate(15deg)', opacity: 0.35 }} />
          <a className="nstrip" href="#/stats"><Icon n="chart" />إحصائيات</a>
          <div className="nin">
            <div className="row" style={{ gap: 4, justifyContent: 'flex-start' }}>
              <button className="ic" style={{ width: 30, height: 30 }} onClick={() => shift(-1)} aria-label="الشهر السابق"><Icon n="chevR" /></button>
              <span className="s" style={{ textAlign: 'center' }}>مصاريف {monthLabel(m)}</span>
              <button className="ic" style={{ width: 30, height: 30, opacity: isNow ? 0.35 : 1 }} disabled={isNow} onClick={() => shift(1)} aria-label="الشهر التالي"><Icon n="chevL" /></button>
            </div>
            <div className="big" style={{ marginTop: 6, fontSize: 34 }}>{fmt(totalFils / 1000, { cur: false })} <span className="kwd">د.ك</span></div>
            <div className="s" style={{ marginTop: 0 }}>{rentF > 0 ? 'مع الإيجار · ' : ''}حصتك <b style={{ color: '#fff' }}>{fmt(myShareF / 1000, { cur: false })}</b> · {active.length} أعضاء</div>
            <div className="row" style={{ marginTop: 14, gap: 8 }}>
              <button className="btn l sm" style={{ flex: 1, padding: '0 8px', ...(myBal < 0 ? { background: '#FCE5E6', color: 'var(--red)', boxShadow: 'none' } : {}) }} onClick={() => go('/settle')}>
                {myBal === 0 ? 'حسابك مصفّى ✓' : <>{myBal > 0 ? 'لك' : 'عليك'} <span dir="ltr">{fmt(Math.abs(myBal) / 1000, { cur: false })}</span></>}
              </button>
              <button className="btn gl sm" style={{ flex: 1, padding: '0 8px' }} onClick={() => go('/settle')}>التسويات <Icon n="chevL" /></button>
            </div>
          </div>
        </NotchCard>

        {me.away_since && <a className="card row admin-entry" href="#/account">
          <div className="row" style={{ gap: 12 }}><span className="ico hl"><Icon n="plane" /></span><div><div className="t">أنت مسجّل مسافر</div><div className="s">من {shortDate(me.away_since + 'T00:00')} · رجعت؟ اضغط هنا</div></div></div>
          <Icon n="chevL" />
        </a>}
        <div className="pills">
          {can('add_expense') ? <a href="#/add" className="hl"><Icon n="plus" />مصروف</a> : <a href="#/account"><Icon n="user" />حسابي</a>}
          <a href="#/rent"><Icon n="key" />الإيجار</a>
          <a href="#/fund"><Icon n="wallet" />الصندوق</a>
          {house.show_chores ? <a href="#/chores"><Icon n="broom" />المهام</a> : <a href="#/docs"><Icon n="archive" />الأوراق</a>}
        </div>

        <VisitCard pets={pets} reload={reloadPets} />


        <InstallTip />

        <div className="combo">
          {shop && (
            <a className="combo-in" href="#/shopping">
              <span className="dk"><Icon n="cart" /></span>
              <div className="grow" style={{ minWidth: 0 }}><div className="t">{shop.length ? `ناقص بالبيت · ${shop.length}` : 'قائمة المشتريات'}</div>
                <div className="s" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{shop.length ? shop.slice(0, 4).join('، ') + (shop.length > 4 ? ` +${shop.length - 4}` : '') : 'أضف اللي يخلص بالبيت، واللي يطلع يجيبه'}</div></div>
              <span className="combo-chip">أضف</span>
            </a>
          )}
          <div className="split">
            <a href={others.length ? '#/settle' : '#/members'}>
              <div className="lbl">تسديد سريع</div>
              <div className="stk">
                {others.slice(0, 3).map((mm) => <i key={mm.user_id} style={{ background: colorFor(mm.user_id) }}>{firstName(mm.display_name).slice(0, 2)}</i>)}
                {others.length > 3 ? <i className="more">+{others.length - 3}</i> : !others.length && <i className="add"><Icon n="plus" /></i>}
              </div>
            </a>
            <a href="#/settle">
              <div className="lbl">{myBal < 0 ? 'عليك لين الحين' : myBal > 0 ? 'لك لين الحين' : 'حسابك'} {myBal < 0 && <span className="combo-chip neg">غير مسدّد</span>}</div>
              {myBal === 0 ? <div className="combo-amt pos">مصفّى ✓</div>
                : <div className="combo-amt">{fmt(Math.abs(myBal) / 1000, { cur: false })} <span className="kwd">د.ك</span></div>}
              {(iPay || iGet) && <div className="s">{iPay ? `لـ ${nameOf(iPay.to)}${more(iPays)}` : `من ${nameOf(iGet.from)}${more(iGets)}`}</div>}
            </a>
          </div>
          {!others.length ? <button className="btn" onClick={() => go('/members')}><Icon n="plus" />ادعُ أعضاء السكن</button>
            : iPay ? <button className="btn" onClick={() => go('/settle')}>سدّد لـ {firstName(nameOf(iPay.to))} <b className="lime">{fmt(iPay.fils / 1000, { cur: false })}</b> د.ك</button>
            : myBal !== 0 && <button className="btn" onClick={() => go('/settle')}>{myBal < 0 ? 'سدّد حصتك' : 'التسويات'}<Icon n="chevL" /></button>}
        </div>

        {monthEx.length > 0 && <>
          <div className="lc-h2" style={{ padding: '0 4px' }}>آخر النشاطات<a href="#/expenses">عرض الكل<Icon n="chevL" /></a></div>
          <div className="wcard act">
            {monthEx.slice(0, 5).map((e) => (
              <div className="li" key={e.id}>
                <div className="dk"><CatIcon id={e.category} /></div>
                <div className="grow"><div className="t">{e.title || catOf(e.category).label}</div><div className="s">{nameOf(e.paid_by)} · {shortDate(e.spent_on)}</div></div>
                <div className="amt" dir="ltr">−{fmt(e.amount, { cur: false })}</div>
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
