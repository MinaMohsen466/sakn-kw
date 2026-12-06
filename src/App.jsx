import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from './lib/supabase';
import Auth from './screens/Auth';
import Onboard from './screens/Onboard';
import Dashboard from './screens/Dashboard';
import AddExpense from './screens/AddExpense';
import Expenses from './screens/Expenses';
import Bills from './screens/Bills';
import Settle from './screens/Settle';
import Fund from './screens/Fund';
import Rent from './screens/Rent';
import Members from './screens/Members';
import Docs from './screens/Docs';
import Summary from './screens/Summary';
import Stats from './screens/Stats';
import Account from './screens/Account';
import Chat from './screens/Chat';
import Activate from './screens/Activate';
import Dms from './screens/Dms';
import Waiting from './screens/Waiting';
import Admin from './screens/Admin';
import Chores from './screens/Chores';
import Pet from './screens/Pet';
import Shopping from './screens/Shopping';
import Owner, { isPlatformOwner } from './screens/Owner';
import { PullToRefresh } from './lib/pull';
import { ChorePopup } from './lib/chorepop';
import { permOf } from './lib/ui';
import { Dialogs } from './lib/dialog';
import { refreshPush } from './lib/push';
import { isoDate, monthStart } from './lib/money';

// Rent amount in force for the month containing date d (changes apply from their month onward)
function rentFor(changes, house, d = new Date()) {
  const key = isoDate(monthStart(d));
  let amt = null;
  for (const c of changes) if (c.from_month <= key) amt = Number(c.amount);
  return amt ?? (changes.length ? 0 : Number(house.rent_amount || 0));
}
import { Icon } from './lib/icons';

const Ctx = createContext(null);
export const useHouse = () => useContext(Ctx);

function useRoute() {
  const get = () => (location.hash.replace(/^#/, '') || '/');
  const [r, setR] = useState(get());
  useEffect(() => { const f = () => { setR(get()); window.scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return r;
}
export const go = (p) => { location.hash = p; };

const NAV = [
  ['/', 'home', 'الرئيسية'], ['/expenses', 'receipt', 'المصاريف'], ['/add', 'plus', ''], ['/dms', 'chat', 'الدردشة'], ['/members', 'users', 'السكن'],
];

export default function App() {
  const [session, setSession] = useState(undefined);
  const [recovery, setRecovery] = useState(false); // opened the owner's reset-password email link
  const [houses, setHouses] = useState(null);
  const [houseId, setHouseId] = useState(localStorage.getItem('house'));
  const [house, setHouse] = useState(null);
  const [members, setMembers] = useState([]);
  const [data, setData] = useState({ expenses: [], splits: [], settlements: [] });
  const [rentChanges, setRentChanges] = useState([]);
  const [rentExempt, setRentExempt] = useState([]);
  const [unread, setUnread] = useState(0);
  const [waiting, setWaiting] = useState(false); // joined by link, waiting for the admin
  const readKey = 'chatRead:' + houseId;
  const [dmUnread, setDmUnread] = useState(0);
  const dmKey = (peer) => `dmRead:${houseId}:${peer}`;
  // private messages to me that arrived after I last opened that chat
  const countDm = useCallback(async () => {
    if (!houseId || !session) return;
    const { data } = await supabase.from('chat_messages').select('user_id, created_at').eq('house_id', houseId).eq('to_user', session.user.id).order('created_at', { ascending: false }).limit(300);
    setDmUnread((data || []).filter((m) => m.created_at > (localStorage.getItem(dmKey(m.user_id)) || '1970')).length);
  }, [houseId, session]);
  const markChatRead = useCallback((peer) => {
    if (peer) { localStorage.setItem(dmKey(peer), new Date().toISOString()); countDm(); return; }
    localStorage.setItem(readKey, new Date().toISOString()); setUnread(0);
  }, [readKey, countDm]);
  const route = useRoute();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => { if (e === 'PASSWORD_RECOVERY') setRecovery(true); setSession(s); });
    return () => sub.subscription.unsubscribe();
  }, []);
  useEffect(() => { if (session) refreshPush(); }, [session?.user?.id]);

  const loadHouses = useCallback(async () => {
    const { data: all } = await supabase.from('members').select('house_id, active, pending, houses(name)').eq('user_id', session.user.id);
    const data = (all || []).filter((d) => d.active);
    setWaiting((all || []).some((d) => d.pending));
    setHouses(data);
    if (data?.length && !data.find((d) => d.house_id === houseId)) setHouseId(data[0].house_id);
  }, [session, houseId]);
  useEffect(() => { if (session && !isPlatformOwner(session)) loadHouses(); }, [session]);

  const reload = useCallback(async () => {
    if (!houseId) return;
    const [h, m, e, s, rc, sp, pp, rx] = await Promise.all([
      supabase.from('houses').select('*').eq('id', houseId).single(),
      supabase.from('members').select('*').eq('house_id', houseId).order('joined_at'),
      supabase.from('expenses').select('*, expense_splits(user_id, share)').eq('house_id', houseId).order('spent_on', { ascending: false }).order('created_at', { ascending: false }),
      supabase.from('settlements').select('*').eq('house_id', houseId).order('created_at', { ascending: false }),
      supabase.from('rent_changes').select('*').eq('house_id', houseId).order('from_month'),
      supabase.from('settle_periods').select('*').eq('house_id', houseId).order('end_at', { ascending: false }),
      supabase.from('period_payments').select('*').eq('house_id', houseId).order('created_at', { ascending: false }),
      supabase.from('rent_exemptions').select('*').eq('house_id', houseId),
    ]);
    setRentExempt(rx.data || []);
    setRentChanges((rc.data || []).slice().sort((a, b) => a.from_month.localeCompare(b.from_month)));
    if (h.error) { localStorage.removeItem('house'); setHouseId(null); return; }
    setHouse(h.data); setMembers(m.data || []);
    const ex = e.data || [];
    setData({ expenses: ex, splits: ex.flatMap((x) => x.expense_splits.map((sp) => ({ ...sp, expense_id: x.id }))), settlements: s.data || [], periods: sp.data || [], periodPays: pp.data || [] });
  }, [houseId]);
  useEffect(() => { if (houseId) { localStorage.setItem('house', houseId); reload(); } }, [houseId, reload]);

  // unread chat messages: count on load, then listen for new ones
  useEffect(() => {
    if (!houseId || !session) return;
    const since = localStorage.getItem('chatRead:' + houseId) || '1970-01-01';
    countDm();
    supabase.from('chat_messages').select('id', { count: 'exact', head: true }).eq('house_id', houseId).is('to_user', null).neq('user_id', session.user.id).gt('created_at', since)
      .then(({ count }) => setUnread(count || 0));
    const ch = supabase.channel('unread-' + houseId)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `house_id=eq.${houseId}` }, (p) => {
        if (p.new.user_id === session.user.id) return;
        if (!p.new.to_user) { if (location.hash !== '#/chat') setUnread((n) => n + 1); }
        else if (p.new.to_user === session.user.id && location.hash !== '#/chat/' + p.new.user_id) setDmUnread((n) => n + 1);
      }).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [houseId, session]);

  const joinMatch = route.match(/^\/join\/(\w+)/);
  if (joinMatch) sessionStorage.setItem('join', joinMatch[1]);

  if (session === undefined) return <div className="center">سكني</div>;
  if (!session) return <Auth />;
  if (isPlatformOwner(session)) return <Owner session={session} recovery={recovery} onRecovered={() => setRecovery(false)} />;
  if (houses === null) return <div className="center">جاري التحميل...</div>;
  if (!houses.length && waiting && !sessionStorage.getItem('join') && route !== '/new') return <Waiting onRefresh={loadHouses} />;
  if (!houses.length || sessionStorage.getItem('join') || route === '/new') return <Onboard session={session} onDone={(id) => { sessionStorage.removeItem('join'); setHouseId(id); loadHouses(); go('/'); }} />;
  if (!house) return <div className="center">جاري التحميل...</div>;

  const me = members.find((m) => m.user_id === session.user.id) || { user_id: session.user.id, display_name: 'أنا' };
  if (me.verified_at === null) return <Activate me={me} house={house} onDone={reload} />;
  const ctx = { session, house, members, active: members.filter((m) => m.active), me, isAdmin: me.role === 'admin', isOwner: house.created_by === me.user_id, canClose: house.created_by === me.user_id || (me.role === 'admin' && house.close_by !== 'owner'), data, reload, houses, setHouseId, nameOf: (id) => members.find((m) => m.user_id === id)?.display_name || '—', memberOf: (id) => members.find((m) => m.user_id === id), phoneOf: (id) => members.find((m) => m.user_id === id)?.phone || '', rentChanges, rentExempt, rentFor: (d) => rentFor(rentChanges, house, d), can: (k) => permOf(me, k), unread, dmUnread, markChatRead };

  let Screen = Dashboard, nav = true;
  const refreshAll = async () => { await Promise.all([reload(), countDm()]); };
  if (route === '/add') { Screen = AddExpense; nav = false; }
  else if (route === '/expenses') Screen = Expenses;
  else if (route === '/bills') Screen = Bills;
  else if (route === '/settle') Screen = Settle;
  else if (route === '/fund') Screen = Fund;
  else if (route === '/rent') Screen = Rent;
  else if (route === '/members') Screen = Members;
  else if (route === '/docs') Screen = Docs;
  else if (route.startsWith('/summary')) Screen = Summary;
  else if (route === '/stats') Screen = Stats;
  else if (route === '/account') Screen = Account;
  else if (route === '/chat' || route.startsWith('/chat/')) Screen = Chat;
  else if (route === '/dms') Screen = Dms;
  else if (route === '/admin') Screen = Admin;
  else if (route === '/chores') Screen = Chores;
  else if (route === '/pet') Screen = Pet;
  else if (route === '/shopping') Screen = Shopping;
  const base = '/' + ((route.split('/')[1] || '').split('?')[0]);

  return (
    <Ctx.Provider value={ctx}>
      <div className={'app' + (nav ? '' : ' nonav')}>
        <PullToRefresh onRefresh={refreshAll}>
          <Screen key={route} />
        </PullToRefresh>
        <Dialogs />
        <ChorePopup />
        {nav && (
          <nav className="nav">
            {NAV.filter(([p]) => p !== '/add' || ctx.can('add_expense')).map(([p, i, l]) => p === '/add'
              ? <a key={p} href="#/add" className="fab" aria-label="إضافة مصروف"><Icon n={i} /></a>
              : <a key={p} href={'#' + p} aria-label={l} className={base === p || (p === '/expenses' && base === '/bills') || (p === '/members' && (base === '/fund' || base === '/docs' || base === '/rent')) || (p === '/dms' && base === '/chat') ? 'on' : ''}><Icon n={i} /><span className="nl">{l}</span>{p === '/dms' && unread + dmUnread > 0 && base !== '/chat' && base !== '/dms' && <span className="badge">{unread + dmUnread > 99 ? '99+' : unread + dmUnread}</span>}</a>)}
          </nav>
        )}
      </div>
    </Ctx.Provider>
  );
}
