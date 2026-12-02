import { useEffect, useState } from 'react';
import { useHouse } from '../App';
import { supabase } from '../lib/supabase';
import { ask, notify } from '../lib/dialog';
import { isoDate } from '../lib/money';
import { Avatar, Header, Icon, Sheet } from '../lib/ui';
import { CHORE_ICONS, DAYS, DAYS_SHORT, doneOn, nextDays, nextOn, scheduleText, turnOn } from '../lib/chores';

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
  const names = (ids) => ids.map((u) => nameOf(u)).join(' و');
  const todays = (chores || []).map((c) => ({ c, who: turnOn(c, today), d: doneOn(done, c, today) })).filter((x) => x.who.length);
  // my next turn per chore in the coming 60 days
  const mine = (chores || []).flatMap((c) => nextDays(60).slice(1).filter((d) => turnOn(c, d).includes(me.user_id)).slice(0, 1).map((d) => ({ c, d }))).sort((a, b) => a.d - b.d).slice(0, 3);
  const when = (d) => { const n = Math.round((d - new Date(today.getFullYear(), today.getMonth(), today.getDate())) / 864e5); return n === 1 ? 'بكرة' : n < 7 ? 'يوم ' + DAYS[d.getDay()] : `بعد ${n} يوم`; };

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
            const myTurn = who.includes(me.user_id);
            return (
              <div className={'card chore' + (d ? ' done' : myTurn ? ' mine' : '')} key={c.id}>
                <span className={'ico' + (myTurn && !d ? ' hl' : '')}><Icon n={c.icon} /></span>
                <div className="grow">
                  <div className="t">{c.name}</div>
                  <div className="s">{d ? `${nameOf(d.user_id)} خلّصها ✓${!who.includes(d.user_id) ? ` بدال ${names(who)}` : ''}` : myTurn ? (who.length > 1 ? `دورك اليوم مع ${names(who.filter((u) => u !== me.user_id))}` : 'دورك اليوم') : `الدور على ${names(who)}`}</div>
                </div>
                {d ? (d.user_id === me.user_id || isAdmin) && <button className="s" onClick={() => undo(c)}>تراجع</button>
                  : myTurn ? <button className="btn l sm" onClick={() => markDone(c)}><Icon n="check" />خلّصت</button>
                  : <button className="btn o sm" onClick={async () => { if (await ask(`سوّيت "${c.name}" بدال ${names(who)}؟`)) markDone(c); }}>سوّيتها</button>}
              </div>
            );
          })}
        </>}
        {chores?.length > 0 && !todays.length && <div className="banner info"><Icon n="check" />ما في مهام اليوم</div>}

        {mine.length > 0 && <div className="banner info"><Icon n="calendar" />دورك الجاي: {mine.map((x) => `${x.c.name} ${when(x.d)}`).join('، ')}</div>}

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
                      <td key={i} className={(i === 0 ? 'now ' : '') + (who.includes(me.user_id) ? 'me ' : '') + (ok ? 'ok' : '')}>{who.length ? <>{who.map((u) => (memberOf(u)?.display_name || '—').split(' ')[0]).join('، ')}{ok && ' ✓'}</> : '·'}</td>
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
                <div className="grow"><div className="t">{c.name}</div><div className="s">{scheduleText(c)} · {(c.per_turn || 1) > 1 ? `${c.per_turn} أشخاص كل مرة` : 'شخص كل مرة'} · {c.members.length} بالدور{(() => { const n = nextOn(c); return !n ? '' : n.toDateString() === today.toDateString() ? ' · اليوم' : ` · الجاي ${n.getDate()}/${n.getMonth() + 1}`; })()}</div></div>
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
  const [mode, setMode] = useState(c.every_days ? 'every' : 'days');
  const [every, setEvery] = useState(String(c.every_days || 7));
  const [per, setPer] = useState(c.per_turn || 1);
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
    const ev = Math.round(Number(every));
    if (mode === 'days' && !days.length) return setErr('اختر يوم واحد على الأقل');
    if (mode === 'every' && !(ev >= 1 && ev <= 90)) return setErr('كل كم يوم؟ من 1 إلى 90');
    if (!members.length) return setErr('اختر عضو واحد على الأقل');
    setBusy(true);
    // changing who or when restarts the rotation from today, so turns stay predictable
    const row = { name: name.trim(), icon, rotate: 'day', every_days: mode === 'every' ? ev : null, per_turn: Math.max(1, Math.min(per, members.length)), days: mode === 'days' ? [...days].sort() : [0, 1, 2, 3, 4, 5, 6], members, start_date: isoDate(new Date()) };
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
      <div><span className="lbl">متى؟</span>
        <div className="seg">
          <button className={mode === 'days' ? 'on' : ''} onClick={() => setMode('days')}>أيام محددة</button>
          <button className={mode === 'every' ? 'on' : ''} onClick={() => setMode('every')}>كل كم يوم</button>
        </div>
      </div>
      {mode === 'days' ? (
        <div className="chips">
          <button className={'chip' + (days.length === 7 ? ' on' : '')} onClick={() => setDays(days.length === 7 ? [] : [0, 1, 2, 3, 4, 5, 6])}>كل يوم</button>
          {DAYS_SHORT.map((d, i) => <button key={i} className={'chip' + (days.includes(i) ? ' on' : '')} onClick={() => setDays(days.includes(i) ? days.filter((x) => x !== i) : [...days, i])}>{d}</button>)}
        </div>
      ) : (
        <div>
          <div className="chips">{[[2, 'كل يومين'], [3, '3 أيام'], [7, 'أسبوع'], [10, '10 أيام'], [14, 'أسبوعين'], [15, '15 يوم'], [30, 'شهر']].map(([n, l]) => <button key={n} className={'chip' + (Number(every) === n ? ' on' : '')} onClick={() => setEvery(String(n))}>{l}</button>)}</div>
          <div className="row" style={{ gap: 8, marginTop: 8, justifyContent: 'flex-start' }}><span className="s">أو كل</span><input className="inp" style={{ width: 80, height: 40, textAlign: 'center' }} inputMode="numeric" value={every} onChange={(e) => setEvery(e.target.value.replace(/[^0-9]/g, ''))} /><span className="s">يوم، تبدأ اليوم</span></div>
        </div>
      )}
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="lbl" style={{ margin: 0 }}>كم شخص كل مرة؟</span>
        <div className="stepper">
          <button onClick={() => setPer(Math.max(1, per - 1))} aria-label="أقل">−</button>
          <b>{per}</b>
          <button onClick={() => setPer(Math.min(order.filter((x) => x.on).length || 1, per + 1))} aria-label="أكثر">+</button>
        </div>
      </div>
      <div><span className="lbl">الأعضاء بالدور ({per > 1 ? `أول ${per} يبدأون` : 'أول واحد يبدأ'}) · اسحب ⠿ للترتيب</span>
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
