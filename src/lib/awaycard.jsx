import { useState } from 'react';
import { supabase } from './supabase';
import { notify } from './dialog';
import { isoDate, shortDate } from './money';
import { Icon } from './icons';
import { isAway } from './away';

// Mark a member as traveling (from a date) or back home. While traveling, new shared
// expenses don't split on them by default. Used by the member themselves and by admins.
export function AwayCard({ m, self, onSaved }) {
  const [date, setDate] = useState(isoDate(new Date()));
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const away = !!m.away_since;
  async function save(v) {
    setBusy(true);
    const { error } = await supabase.from('members').update({ away_since: v }).eq('house_id', m.house_id).eq('user_id', m.user_id);
    setBusy(false);
    if (error) return notify(error.message);
    setOpen(false); onSaved?.();
  }
  const who = self ? 'أنت' : m.display_name;
  if (away) return (
    <div className="card" style={{ border: '1.5px solid #F4D27E' }}>
      <div className="row" style={{ gap: 10, justifyContent: 'flex-start' }}>
        <div className="ico"><Icon n="plane" /></div>
        <div className="grow"><div className="t">{who} {isAway(m) ? 'مسافر' : 'بيسافر'} من {shortDate(m.away_since + 'T00:00')}</div><div className="s">المصاريف الجديدة ما تنقسم عليه إلا إذا أحد اختاره</div></div>
      </div>
      <button className="btn l sm" style={{ width: '100%', marginTop: 10 }} disabled={busy} onClick={() => save(null)}><Icon n="home" />{busy ? '...' : self ? 'رجعت للسكن' : `${m.display_name} رجع`}</button>
    </div>
  );
  return (
    <div className="card">
      <div className="row" style={{ gap: 10, justifyContent: 'flex-start' }}>
        <div className="ico"><Icon n="plane" /></div>
        <div className="grow"><div className="t">{self ? 'مسافر؟' : `${m.display_name} مسافر؟`}</div><div className="s">وقت السفر ما تنقسم عليه المصاريف الجديدة</div></div>
        {!open && <button className="btn sm o" onClick={() => setOpen(true)}>مسافر</button>}
      </div>
      {open && <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
        <div className="row"><span className="lbl" style={{ margin: 0 }}>من تاريخ</span><input type="date" className="inp" style={{ width: 170 }} value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn l sm" style={{ flex: 1 }} disabled={busy || !date} onClick={() => save(date)}><Icon n="check" />{busy ? '...' : 'حفظ'}</button>
          <button className="btn o sm" style={{ flex: 1 }} onClick={() => setOpen(false)}>إلغاء</button>
        </div>
      </div>}
    </div>
  );
}
