import { useEffect, useState } from 'react';
import { useHouse, go } from '../App';
import { supabase } from '../lib/supabase';
import { ask, notify } from '../lib/dialog';
import { shortDate } from '../lib/money';
import { Header, Icon } from '../lib/ui';

const QUICK = ['ماي', 'غاز', 'كلينكس', 'صابون', 'كلوركس', 'أكياس زبالة', 'سائل صحون', 'سكر', 'شاي', 'رز'];
const CLEANING = /كلوركس|صابون|كلينكس|منظف|سائل|فيري|ديتول|مناديل|أكياس|اسفنج|معطر|تايد|ورق/;

// Shared shopping list: anyone adds what's missing, whoever buys it ticks it,
// and the buyer turns what they bought into one split expense.
export default function Shopping() {
  const { house, me, isAdmin, nameOf, can } = useHouse();
  const [items, setItems] = useState(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    const since = new Date(Date.now() - 14 * 864e5).toISOString();
    const { data } = await supabase.from('shopping_items').select('*').eq('house_id', house.id).order('created_at');
    setItems((data || []).filter((i) => !i.expense_id || (i.bought_at || i.created_at) > since));
  }
  useEffect(() => {
    load();
    const ch = supabase.channel('shop-' + house.id).on('postgres_changes', { event: '*', schema: 'public', table: 'shopping_items', filter: `house_id=eq.${house.id}` }, load).subscribe();
    window.addEventListener('app:refresh', load);
    return () => { supabase.removeChannel(ch); window.removeEventListener('app:refresh', load); };
  }, [house.id]);

  const all = items || [];
  const missing = all.filter((i) => !i.bought_by);
  const bought = all.filter((i) => i.bought_by && !i.expense_id);
  const done = all.filter((i) => i.expense_id).reverse().slice(0, 10);
  const mine = bought.filter((i) => i.bought_by === me.user_id);
  const onList = new Set(missing.map((i) => i.name.trim()));

  async function add(text = name) {
    const n = text.trim().slice(0, 60);
    if (!n || busy) return;
    if (onList.has(n)) { setName(''); return notify(`"${n}" موجود بالقائمة`); }
    setBusy(true);
    const { error } = await supabase.from('shopping_items').insert({ house_id: house.id, name: n, added_by: me.user_id });
    setBusy(false);
    if (error) return notify(error.message);
    setName(''); load();
  }
  async function setBought(i, on) {
    const { error } = await supabase.from('shopping_items').update({ bought_by: on ? me.user_id : null }).eq('id', i.id);
    if (error) notify(error.message); else if (on) navigator.vibrate?.(15);
    load();
  }
  async function del(i) {
    if (!await ask(`نشيل "${i.name}" من القائمة؟`, { ok: 'شيل' })) return;
    const { error } = await supabase.from('shopping_items').delete().eq('id', i.id);
    if (error) notify(error.message);
    load();
  }
  function toExpense() {
    const names = mine.map((i) => i.name);
    let title = names.join('، ');
    if (title.length > 60) title = names.slice(0, 3).join('، ') + ` +${names.length - 3}`;
    const category = names.every((n) => CLEANING.test(n)) ? 'cleaning' : 'groceries';
    sessionStorage.setItem('prefill', JSON.stringify({ title, category, shop_items: mine.map((i) => i.id) }));
    go('/add');
  }
  const canDel = (i) => i.added_by === me.user_id || i.bought_by === me.user_id || isAdmin;

  return (
    <>
      <Header title="المشتريات" icon="cart" sub="قائمة البيت المشتركة" onBack={() => history.back()} />
      <div className="content">
        <form className="row" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); add(); }}>
          <input className="inp grow" placeholder="شنو ناقص بالبيت؟" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          <button className="btn l" style={{ width: 54, padding: 0, flexShrink: 0 }} disabled={busy || !name.trim()} aria-label="إضافة"><Icon n="plus" /></button>
        </form>
        <div className="chips">{QUICK.filter((q) => !onList.has(q)).slice(0, 8).map((q) => <button key={q} className="chip" onClick={() => add(q)}><Icon n="plus" />{q}</button>)}</div>

        {items === null && <div className="empty">...</div>}

        {items && <>
          <div className="sec">ناقص{missing.length > 0 && ` · ${missing.length}`}</div>
          <div className="card" style={{ padding: '6px 16px' }}>
            {missing.map((i) => (
              <div className="li shop" key={i.id}>
                <button className="shop-tick" onClick={() => setBought(i, true)} aria-label={`اشتريت ${i.name}`} />
                <div className="grow"><div className="t">{i.name}</div><div className="s">{i.added_by === me.user_id ? 'أنت أضفته' : `أضافه ${nameOf(i.added_by)}`} · {shortDate(i.created_at)}</div></div>
                {canDel(i) && <button className="s" onClick={() => del(i)} aria-label="شيل"><Icon n="x" size={18} /></button>}
              </div>
            ))}
            {!missing.length && <div className="empty">ما في شي ناقص 👌<br />أضف أي غرض يخلص بالبيت عشان اللي يطلع يجيبه</div>}
          </div>
        </>}

        {bought.length > 0 && <>
          <div className="sec">انشرى · بانتظار التسجيل</div>
          <div className="card" style={{ padding: '6px 16px' }}>
            {bought.map((i) => (
              <div className="li shop on" key={i.id}>
                <button className="shop-tick on" onClick={() => (i.bought_by === me.user_id || isAdmin) && setBought(i, false)} aria-label="تراجع"><Icon n="check" size={16} /></button>
                <div className="grow"><div className="t">{i.name}</div><div className="s">{i.bought_by === me.user_id ? 'أنت اشتريته' : `اشتراه ${nameOf(i.bought_by)}`}</div></div>
                {canDel(i) && <button className="s" onClick={() => del(i)} aria-label="شيل"><Icon n="x" size={18} /></button>}
              </div>
            ))}
          </div>
          {mine.length > 0 && (can('add_expense')
            ? <button className="btn l" onClick={toExpense}><Icon n="receipt" />سجّل اللي اشتريته مصروف ({mine.length})</button>
            : <div className="banner info"><Icon n="receipt" />ما عندك صلاحية إضافة مصاريف، اطلب من المدير يسجلها أو يعطيك الصلاحية</div>)}
          {!mine.length && <div className="s" style={{ textAlign: 'center' }}>اللي اشترى يسجلها مصروف عشان تتقسم على الكل</div>}
        </>}

        {done.length > 0 && <>
          <div className="sec">تسجلت كمصروف<a href="#/expenses">المصاريف</a></div>
          <div className="card" style={{ padding: '6px 16px', opacity: 0.75 }}>
            {done.map((i) => (
              <div className="li" key={i.id}>
                <div className="grow"><div className="t">{i.name}</div><div className="s">{nameOf(i.bought_by)} · {shortDate(i.bought_at || i.created_at)}</div></div>
                <Icon n="check" size={18} />
              </div>
            ))}
          </div>
        </>}
      </div>
    </>
  );
}
