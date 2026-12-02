import { useEffect, useState } from 'react';
import { useHouse } from '../App';
import { supabase } from '../lib/supabase';
import { ask, notify } from '../lib/dialog';
import { isoDate } from '../lib/money';
import { Avatar, Header, Icon, Sheet } from '../lib/ui';
import { CHORE_ICONS, DAYS, DAYS_SHORT, doneOn, nextDays, turnOn } from '../lib/chores';

// Cleaning / cooking rota: each chore rotates through members on its days.
export default function Chores() {
  const { house, me, isAdmin, active, nameOf, memberOf } = useHouse();
  const [chores, setChores] = useState(null);
  const [done, setDone] = useState([]);
  const [edit, setEdit] = useState(null);
  async function load() {
    const [c, d] = await Promise.all([
      supabase.from('chores').select('*').eq('house_id', house.id).eq('active', true).order('created_at'),
      supabase.from('chore_done').select('*').eq('house_id', house.id).gte('due_date', isoDate(new Date(Date.now() - 8 * 864e5))),
    ]);
    setChores(c.data || []); setDone(d.data || []);
  }
  useEffect(() => {
    load();
    const ch = supabase.channel('chores-' + house.id).on('postgres_changes', { event: '*', schema: 'public', table: 'chore_done', filter: `house_id=eq.${house.id}` }, load).subscribe();
    window.addEventListener('app:refresh', load);
    return () => { supabase.removeChannel(ch); window.removeEventListener('app:refresh', load); };
  }, [house.id]);

  const today = new Date();
  const week = nextDays(7);
  const todays = (chores || []).map((c) => ({ c, who: turnOn(c, today), d: doneOn(done, c, today) })).filter((x) => x.who);
  const mine = (chores || []).flatMap((c) => week.slice(1).filter((d) => turnOn(c, d) === me.user_id).map((d) => ({ c, d }))).sort((a, b) => a.d - b.d).slice(0, 3);

  async function markDone(c) {
    const { error } = await supabase.from('chore_done').insert({ chore_id: c.id, house_id: house.id, due_date: isoDate(today) });
    if (error) notify(error.message); else navigator.vibrate?.(15);
    load();
  }
  async function undo(c) {
    const { error } = await supabase.from('chore_done').delete().eq('chore_id', c.id).eq('due_date', isoDate(today));
    if (error) notify(error.message);
    load();
  }

  return (
    <>
      <Header title="المهام" icon="broom" sub="التنظيف والطبخ بالدور" onBack={() => history.back()}
        right={isAdmin && <button className="ic icl" onClick={() => setEdit({})} aria-label="مهمة جديدة"><Icon n="plus" /></button>} />
      <div className="content">
        {chores === null && <div className="empty">...</div>}
        {chores?.length === 0 && (
          <div className="card empty"><Icon n="broom" /><div>ما في مهام بعد.{isAdmin ? <><br />أضف مهمة مثل التنظيف أو الطبخ، واختر الأعضاء بالدور.</> : <><br />المدير يضيف المهام والدور.</>}</div>
            {isAdmin && <button className="btn l sm" style={{ marginTop: 12 }} onClick={() => setEdit({})}><Icon n="plus" />مهمة جديدة</button>}
          </div>
        )}

        {todays.length > 0 && <>
          <div className="sec">اليوم · {DAYS[today.getDay()]}</div>
          {todays.map(({ c, who, d }) => {
            const myTurn = who === me.user_id;
            return (
              <div className={'card chore' + (d ? ' done' : myTurn ? ' mine' : '')} key={c.id}>
                <span className={'ico' + (myTurn && !d ? ' hl' : '')}><Icon n={c.icon} /></span>
                <div className="grow">
                  <div className="t">{c.name}</div>
                  <div className="s">{d ? `${nameOf(d.user_id)} خلّصها ✓${d.user_id !== who ? ` بدال ${nameOf(who)}` : ''}` : myTurn ? 'دورك اليوم' : `الدور على ${nameOf(who)}`}</div>
                </div>
                {d ? (d.user_id === me.user_id || isAdmin) && <button className="s" onClick={() => undo(c)}>تراجع</button>
                  : myTurn ? <button className="btn l sm" onClick={() => markDone(c)}><Icon n="check" />خلّصت</button>
                  : <button className="btn o sm" onClick={async () => { if (await ask(`سوّيت "${c.name}" بدال ${nameOf(who)}؟`)) markDone(c); }}>سوّيتها</button>}
              </div>
            );
          })}
        </>}
        {chores?.length > 0 && !todays.length && <div className="banner info"><Icon n="check" />ما في مهام اليوم</div>}

        {mine.length > 0 && <div className="banner info"><Icon n="calendar" />دورك الجاي: {mine.map((x) => `${x.c.name} ${x.d.getDay() === (today.getDay() + 1) % 7 ? 'بكرة' : 'يوم ' + DAYS[x.d.getDay()]}`).join('، ')}</div>}

        {chores?.length > 0 && <>
          <div className="sec">جدول الأسبوع</div>
          <div className="card chore-week">
            <table>
              <thead><tr><th />{week.map((d, i) => <th key={i} className={i === 0 ? 'now' : ''}>{i === 0 ? 'اليوم' : DAYS_SHORT[d.getDay()]}</th>)}</tr></thead>
              <tbody>
                {chores.map((c) => (
                  <tr key={c.id}>
                    <th><Icon n={c.icon} /><span>{c.name}</span></th>
                    {week.map((d, i) => { const who = turnOn(c, d); const ok = doneOn(done, c, d); return (
                      <td key={i} className={(i === 0 ? 'now ' : '') + (who === me.user_id ? 'me ' : '') + (ok ? 'ok' : '')}>{who ? <>{(memberOf(who)?.display_name || '—').split(' ')[0]}{ok && ' ✓'}</> : '·'}</td>
                    ); })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {isAdmin && <div className="card" style={{ padding: '4px 14px' }}>
            {chores.map((c) => (
              <button className="li" key={c.id} style={{ width: '100%', textAlign: 'right' }} onClick={() => setEdit(c)}>
                <span className="ico"><Icon n={c.icon} /></span>
                <div className="grow"><div className="t">{c.name}</div><div className="s">{c.days.length === 7 ? 'كل يوم' : c.days.map((x) => DAYS_SHORT[x]).join('، ')} · {c.rotate === 'week' ? 'شخص كل أسبوع' : 'بالدور كل مرة'} · {c.members.length} أعضاء</div></div>
                <Icon n="edit" />
              </button>
            ))}
          </div>}
        </>}
      </div>
      {edit && <ChoreSheet c={edit} active={active} onClose={() => setEdit(null)} onDone={() => { setEdit(null); load(); }} />}
    </>
  );
}

function ChoreSheet({ c, active, onClose, onDone }) {
  const { house } = useHouse();
  const isNew = !c.id;
  const [name, setName] = useState(c.name || '');
  const [icon, setIcon] = useState(c.icon || 'broom');
  const [days, setDays] = useState(c.days || [0, 1, 2, 3, 4, 5, 6]);
  const [rotate, setRotate] = useState(c.rotate || 'day');
  const [drag, setDrag] = useState(null); // index being dragged
  const [order, setOrder] = useState(() => {
    const ids = active.map((m) => m.user_id);
    const chosen = (c.members || ids).filter((u) => ids.includes(u));
    return [...chosen, ...ids.filter((u) => !chosen.includes(u))].map((u) => ({ u, on: isNew || chosen.includes(u) }));
  });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const { memberOf } = useHouse();
  // drag a row by its grip: whichever row is under the finger takes its place
  const dragTo = (from, to) => setOrder((l) => { if (to === from || to < 0 || to >= l.length) return l; const n = [...l]; const [x] = n.splice(from, 1); n.splice(to, 0, x); return n; });
  const grip = (i) => ({
    onPointerDown: (e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setDrag(i); navigator.vibrate?.(10); },
    onPointerMove: (e) => {
      if (drag === null) return;
      const row = document.elementsFromPoint(e.clientX, e.clientY).find((el) => el.dataset?.idx !== undefined);
      if (row) { const to = Number(row.dataset.idx); if (to !== drag) { dragTo(drag, to); setDrag(to); } }
    },
    onPointerUp: () => setDrag(null), onPointerCancel: () => setDrag(null),
  });

  async function save() {
    setErr('');
    const members = order.filter((x) => x.on).map((x) => x.u);
    if (!name.trim()) return setErr('اكتب اسم المهمة');
    if (!days.length) return setErr('اختر يوم واحد على الأقل');
    if (!members.length) return setErr('اختر عضو واحد على الأقل');
    setBusy(true);
    // changing who or when restarts the rotation from today, so turns stay predictable
    const row = { name: name.trim(), icon, rotate, days: [...days].sort(), members, start_date: isoDate(new Date()) };
    const { error } = isNew ? await supabase.from('chores').insert({ ...row, house_id: house.id }) : await supabase.from('chores').update(row).eq('id', c.id);
    if (error) { setErr(error.message); setBusy(false); return; }
    onDone();
  }
  async function del() {
    if (!await ask(`حذف مهمة "${c.name}"؟`, { danger: true, ok: 'حذف' })) return;
    const { error } = await supabase.from('chores').delete().eq('id', c.id);
    if (error) notify(error.message);
    onDone();
  }

  return (
    <Sheet title={isNew ? 'مهمة جديدة' : 'تعديل المهمة'} onClose={onClose}>
      <input className="inp" placeholder="اسم المهمة، مثلاً: تنظيف المطبخ" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
      <div><span className="lbl">الأيقونة</span>
        <div className="chips">{CHORE_ICONS.map(([k, l]) => <button key={k} className={'chip' + (icon === k ? ' on' : '')} onClick={() => { setIcon(k); if (!name.trim()) setName(l); }}><Icon n={k} />{l}</button>)}</div>
      </div>
      <div><span className="lbl">الأيام</span>
        <div className="chips">
          <button className={'chip' + (days.length === 7 ? ' on' : '')} onClick={() => setDays(days.length === 7 ? [] : [0, 1, 2, 3, 4, 5, 6])}>كل يوم</button>
          {DAYS_SHORT.map((d, i) => <button key={i} className={'chip' + (days.includes(i) ? ' on' : '')} onClick={() => setDays(days.includes(i) ? days.filter((x) => x !== i) : [...days, i])}>{d}</button>)}
        </div>
      </div>
      <div><span className="lbl">الدور يتغيّر</span>
        <div className="seg">
          <button className={rotate === 'day' ? 'on' : ''} onClick={() => setRotate('day')}>كل مرة</button>
          <button className={rotate === 'week' ? 'on' : ''} onClick={() => setRotate('week')}>كل أسبوع</button>
        </div>
        <div className="s" style={{ marginTop: 6 }}>{rotate === 'week' ? 'شخص واحد يسويها طول الأسبوع، والأسبوع اللي بعده اللي بعده' : 'كل يوم من أيام المهمة على شخص، بالترتيب'}</div>
      </div>
      <div><span className="lbl">الأعضاء بالدور ({rotate === 'week' ? 'أول واحد هذا الأسبوع' : 'أول واحد يبدأ اليوم'}) · اسحب ⠿ للترتيب</span>
        <div className="card" style={{ padding: '4px 12px' }}>
          {order.map((x, i) => (
            <div className={'li drag-row' + (drag === i ? ' dragging' : '')} key={x.u} data-idx={i} style={{ opacity: x.on ? 1 : 0.45 }}>
              <span className="drag-n">{x.on ? order.slice(0, i + 1).filter((y) => y.on).length : ''}</span>
              <input type="checkbox" className="chk" checked={x.on} onChange={(e) => setOrder((l) => l.map((y) => y.u === x.u ? { ...y, on: e.target.checked } : y))} />
              <div className="grow"><Avatar m={memberOf(x.u)} /></div>
              <span className="grip" {...grip(i)} aria-label="اسحب للترتيب">⠿</span>
            </div>
          ))}
        </div>
      </div>
      {!isNew && <div className="banner info"><Icon n="refresh" />الحفظ يبدأ الدور من جديد من اليوم</div>}
      {err && <div className="err">{err}</div>}
      <button className="btn l" disabled={busy} onClick={save}>{busy ? 'جاري الحفظ...' : <><Icon n="check" />حفظ</>}</button>
      {!isNew && <button className="btn r" onClick={del}>حذف المهمة</button>}
    </Sheet>
  );
}
