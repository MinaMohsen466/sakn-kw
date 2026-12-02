import { useEffect, useState } from 'react';
import { useHouse, go } from '../App';
import { supabase } from './supabase';
import { isoDate } from './money';
import { Icon } from './ui';
import { turnOn } from './chores';

// When the app opens and it's my turn for a chore today that isn't done, show a reminder once a day.
export function ChorePopup() {
  const { house, me } = useHouse();
  const [list, setList] = useState([]);
  const today = isoDate(new Date());
  const key = `chorePop:${house.id}:${today}`;
  useEffect(() => {
    if (!house.show_chores || localStorage.getItem(key)) return;
    Promise.all([
      supabase.from('chores').select('*').eq('house_id', house.id).eq('active', true),
      supabase.from('chore_done').select('chore_id').eq('house_id', house.id).eq('due_date', today),
    ]).then(([c, d]) => {
      const done = new Set((d.data || []).map((x) => x.chore_id));
      setList((c.data || []).filter((x) => turnOn(x, new Date()).includes(me.user_id) && !done.has(x.id)));
    });
  }, [house.id, house.show_chores, key]);
  if (!list.length) return null;
  const close = () => { localStorage.setItem(key, '1'); setList([]); };
  async function finish() {
    await supabase.from('chore_done').insert(list.map((c) => ({ chore_id: c.id, house_id: house.id, due_date: today })));
    navigator.vibrate?.(15); close();
  }
  return (
    <div className="sheet-bg" style={{ alignItems: 'center', zIndex: 90 }} onClick={close}>
      <div className="chore-pop" onClick={(e) => e.stopPropagation()}>
        <div className="chore-pop-ico"><Icon n={list[0].icon} /></div>
        <div className="t" style={{ fontSize: 19 }}>دورك اليوم 👋</div>
        <div className="s" style={{ fontSize: 15 }}>{list.map((c) => c.name).join('، ')}</div>
        <button className="btn l" onClick={finish}><Icon n="check" />خلّصت</button>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn o sm" style={{ flex: 1 }} onClick={() => { close(); go('/chores'); }}>جدول المهام</button>
          <button className="btn o sm" style={{ flex: 1 }} onClick={close}>بعدين</button>
        </div>
      </div>
    </div>
  );
}
