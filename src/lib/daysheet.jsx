import { useEffect, useState } from 'react';
import { useHouse, go } from '../App';
import { supabase } from './supabase';
import { fmt, isoDate, toFils, monthStart } from './money';
import { houseState } from './balances';
import { doneOn, turnOn } from './chores';
import { Icon, Sheet, catOf } from './ui';

const DAY = 864e5;

// "Your day in the house": what is left of today, what is waiting on me, and today's spending.
export function DaySheet({ onClose }) {
  const { house, me, isAdmin, members, data, nameOf } = useHouse();
  const [now, setNow] = useState(() => new Date());
  const [rent, setRent] = useState(null);
  const [chores, setChores] = useState([]);
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30e3); return () => clearInterval(t); }, []);
  useEffect(() => {
    supabase.from('rent_payments').select('user_id, status').eq('house_id', house.id).eq('month', isoDate(monthStart()))
      .then(({ data }) => setRent(data || []));
    if (house.show_chores) Promise.all([
      supabase.from('chores').select('*').eq('house_id', house.id).eq('active', true).order('created_at'),
      supabase.from('chore_done').select('*').eq('house_id', house.id).eq('due_date', isoDate(new Date())),
    ]).then(([c, d]) => setChores((c.data || []).map((x) => ({ c: x, who: turnOn(x, new Date()), d: doneOn(d.data || [], x, new Date()) })).filter((x) => x.who.length)));
  }, [house.id]);

  // time left in the day
  const end = new Date(now); end.setHours(24, 0, 0, 0);
  const left = Math.max(0, end - now), lh = Math.floor(left / 36e5), lm = Math.floor((left % 36e5) / 6e4);
  const dayShare = 1 - left / DAY;
  // next rent due date and end of month
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dueDay = house.rent_due_day || 1;
  let due = new Date(today.getFullYear(), today.getMonth(), dueDay);
  if (due < today) due = new Date(today.getFullYear(), today.getMonth() + 1, dueDay);
  const toDue = Math.round((due - today) / DAY);
  const toMonthEnd = Math.round((new Date(today.getFullYear(), today.getMonth() + 1, 0) - today) / DAY);

  // things waiting on me
  const todo = [];
  const toConfirm = data.settlements.filter((s) => s.confirmed === false && s.to_user === me.user_id);
  if (toConfirm.length) todo.push({ icon: 'coins', t: `${toConfirm.length === 1 ? 'تسوية' : toConfirm.length + ' تسويات'} تنتظر تأكيدك`, s: toConfirm.length === 1 ? `${nameOf(toConfirm[0].from_user)} يقول إنه حوّل ${fmt(toConfirm[0].amount)}` : 'أكّد إنك استلمت المبلغ', to: '/settle' });
  const iWait = data.settlements.filter((s) => s.confirmed === false && s.from_user === me.user_id);
  if (iWait.length) todo.push({ icon: 'refresh', t: 'تحويلك بانتظار التأكيد', s: `${nameOf(iWait[0].to_user)} لسه ما أكّد الاستلام`, to: '/settle', soft: true });
  if (rent && Number(house.rent_amount) > 0) {
    if (house.rent_collector === me.user_id) {
      const n = rent.filter((p) => p.status === 'pending').length;
      if (n) todo.push({ icon: 'key', t: `${n === 1 ? 'إيصال إيجار' : n + ' إيصالات إيجار'} تنتظر مراجعتك`, s: 'افتح صفحة الإيجار وأكّد الاستلام', to: '/rent' });
    } else {
      const mine = rent.find((p) => p.user_id === me.user_id);
      if (!mine || mine.status === 'rejected') todo.push({ icon: 'key', t: mine ? 'إيصال الإيجار انرفض' : 'ما رفعت إيصال الإيجار', s: toDue === 0 ? 'الإيجار يستحق اليوم' : `يستحق بعد ${days(toDue)}`, to: '/rent' });
    }
  }
  if (house.settle_mode === 'pool') {
    const st = houseState(members, data);
    st.open.forEach((p) => {
      const r = p.rows.find((x) => x.u === me.user_id);
      if (r && r.bal < 0 && -r.left - r.waiting >= 1) todo.push({ icon: 'coins', t: `عليك ${fmt(-(r.left + r.waiting) / 1000)} في التسوية`, s: 'ادفع وارفق الإيصال', to: '/settle' });
      if (r && r.bal > 0 && r.left >= 1) todo.push({ icon: 'coins', t: `لك ${fmt(r.left / 1000)} في التسوية`, s: 'لما يوصلك اضغط استلمت حقي', to: '/settle', soft: true });
      const n = isAdmin ? p.pending.filter((x) => x.user_id !== me.user_id).length : 0;
      if (n) todo.push({ icon: 'check', t: `${n === 1 ? 'دفعة' : n + ' دفعات'} تنتظر تأكيدك`, s: 'افتح التسويات وراجع الإيصالات', to: '/settle' });
    });
  }
  chores.filter((x) => x.who.includes(me.user_id) && !x.d).forEach((x) => todo.push({ icon: x.c.icon, t: `دورك اليوم: ${x.c.name}`, s: 'لما تخلّص اضغط خلّصت', to: '/chores' }));
  const joins = isAdmin ? members.filter((m) => m.pending) : [];
  if (joins.length) todo.push({ icon: 'users', t: `${joins.length === 1 ? 'طلب انضمام' : joins.length + ' طلبات انضمام'}`, s: joins.length === 1 ? `${joins[0].display_name} يبي ينضم للسكن` : 'وافق أو ارفض من صفحة الأعضاء', to: '/members' });

  // today's spending
  const todayIso = isoDate(today);
  const todayEx = data.expenses.filter((e) => e.spent_on === todayIso);
  const todayF = todayEx.reduce((a, e) => a + toFils(e.amount), 0);
  const last = todayEx[0];
  const open = (to) => { onClose(); go(to); };

  return (
    <Sheet title="يومك في السكن" onClose={onClose}>
      <div className="day-hero">
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <div>
            <div className="s">باقي على نهاية اليوم</div>
            <div className="day-left">{lh} <small>ساعة</small> {lm} <small>دقيقة</small></div>
          </div>
          <Icon n="calendar" />
        </div>
        <div className="day-bar"><i style={{ width: `${dayShare * 100}%` }} /></div>
        <div className="day-chips">
          {Number(house.rent_amount) > 0 && <span><Icon n="key" />{toDue === 0 ? 'الإيجار اليوم' : `الإيجار بعد ${days(toDue)}`}</span>}
          <span><Icon n="calendar" />{toMonthEnd === 0 ? 'آخر يوم في الشهر' : `${days(toMonthEnd)} على نهاية الشهر`}</span>
        </div>
      </div>

      <div className="sec" style={{ margin: '4px 2px 0' }}>ينتظرك</div>
      {todo.length ? (
        <div className="card" style={{ padding: 4 }}>
          {todo.map((x, i) => (
            <button key={i} className="day-todo" onClick={() => open(x.to)}>
              <span className={'ico' + (x.soft ? ' soft' : '')}><Icon n={x.icon} /></span>
              <span className="grow"><span className="t">{x.t}</span><span className="s">{x.s}</span></span>
              <Icon n="chevL" />
            </button>
          ))}
        </div>
      ) : <div className="banner info"><Icon n="check" />ما عندك شي معلّق اليوم، كل شي تمام</div>}

      <div className="sec" style={{ margin: '4px 2px 0' }}>مصاريف اليوم</div>
      <button className="card day-today" onClick={() => open('/expenses')}>
        <div className="row">
          <div><div className="big" style={{ fontSize: 24 }}>{fmt(todayF / 1000)}</div><div className="s">{todayEx.length ? `${todayEx.length} ${todayEx.length === 1 ? 'مصروف' : 'مصاريف'} اليوم` : 'ما انصرف شي اليوم'}</div></div>
          <span className="ico"><Icon n="receipt" /></span>
        </div>
        {last && <div className="s day-last">آخر مصروف: <b>{last.title || catOf(last.category).label}</b> · {fmt(last.amount)} · {nameOf(last.paid_by)}</div>}
      </button>

      {house.show_chores && <>
        <div className="sec" style={{ margin: '4px 2px 0' }}>مهام اليوم</div>
        {chores.length ? (
          <button className="card day-today" style={{ padding: '4px 14px' }} onClick={() => open('/chores')}>
            {chores.map(({ c, who, d }) => (
              <div className="li" key={c.id}>
                <span className={'ico' + (who.includes(me.user_id) && !d ? ' hl' : '')}><Icon n={c.icon} /></span>
                <div className="grow"><div className="t">{c.name}</div><div className="s">{d ? `خلّصها ${nameOf(d.user_id)} ✓` : who.includes(me.user_id) ? 'دورك اليوم' : `الدور على ${who.map((u) => nameOf(u)).join(' و')}`}</div></div>
              </div>
            ))}
          </button>
        ) : <button className="card day-soon" onClick={() => open('/chores')}><span className="ico"><Icon n="broom" /></span><div className="grow" style={{ textAlign: 'right' }}><div className="t">ما في مهام اليوم</div><div className="s">افتح جدول المهام</div></div></button>}
      </>}
    </Sheet>
  );
}

function days(n) { return n === 1 ? 'يوم' : n === 2 ? 'يومين' : n <= 10 ? `${n} أيام` : `${n} يوم`; }
