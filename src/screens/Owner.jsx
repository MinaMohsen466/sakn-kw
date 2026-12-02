import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase as sb } from '../lib/supabase';
import './owner.css';

// Platform owner dashboard (all houses). Shown instead of the app when the platform owner's
// email signs in on the normal login page. Data comes from the platform-admin edge function,
// which only answers the owner's account.
export const OWNER_EMAIL = 'minamohsen466@gmail.com';
export const isPlatformOwner = (s) => s?.user?.app_metadata?.platform_owner === true && (s.user.email || '').toLowerCase() === OWNER_EMAIL;
const call = async (body) => {
  const { data, error } = await sb.functions.invoke('platform-admin', { body });
  if (data?.error) throw new Error(data.error);
  if (error) {
    let msg = error.message;
    try { const j = await error.context?.json(); if (j?.error) msg = j.error; } catch { /* keep msg */ }
    throw new Error(msg);
  }
  return data;
};
const fmt = (d) => (d ? new Date(d).toLocaleDateString('ar-KW', { year: 'numeric', month: 'short', day: 'numeric' }) : '—');
const fmtT = (d) => (d ? new Date(d).toLocaleString('ar-KW', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'ما دخل');
const kwd = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const ROLE = { admin: 'مدير', member: 'عضو' };
const ERR = {
  forbidden: 'هالحساب ما عنده صلاحية المالك',
  'not signed in': 'سجّل دخول من جديد',
};
const tr = (m) => ERR[m] || m;

export default function Owner({ session, recovery, onRecovered }) {
  if (recovery || !session.user.user_metadata?.pw_set) return <SetPassword first recovery={recovery} onDone={onRecovered} />;
  return <Dashboard session={session} />;
}

function SetPassword({ first, recovery, onClose, onDone }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function save(e) {
    e.preventDefault(); setErr('');
    if (pw.length < 8) return setErr('كلمة السر لازم 8 حروف أو أكثر');
    if (pw !== pw2) return setErr('كلمتين السر مو نفس بعض');
    setBusy(true);
    const { error } = await sb.auth.updateUser({ password: pw, data: { pw_set: true } });
    setBusy(false);
    if (error) return setErr(error.message);
    await sb.auth.refreshSession();
    onClose?.(true);
    onDone?.();
  }
  const box = (
    <form className="o-card o-login-box" onSubmit={save}>
      <h1>{first ? 'اختر كلمة سر جديدة' : 'تغيير كلمة السر'}</h1>
      {first && <p className="o-muted">{recovery ? 'اكتب كلمة السر الجديدة.' : 'أول دخول: غيّر كلمة السر المؤقتة بكلمة سر خاصة فيك.'}</p>}
      <label>كلمة السر الجديدة<input type="password" dir="ltr" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} required /></label>
      <label>أعدها<input type="password" dir="ltr" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} required /></label>
      {err && <div className="o-err">{err}</div>}
      <button className="o-btn" disabled={busy}>{busy ? '...' : 'حفظ'}</button>
      {onClose && <button type="button" className="o-btn o-ghost" onClick={() => onClose(false)}>إلغاء</button>}
      {first && <button type="button" className="o-btn o-ghost" onClick={() => sb.auth.signOut()}>خروج</button>}
    </form>
  );
  return first ? <div className="o-login">{box}</div> : <div className="o-modal" onClick={(e) => e.target === e.currentTarget && onClose(false)}>{box}</div>;
}

function Dashboard({ session }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState('houses');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [pwOpen, setPwOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [open, setOpen] = useState({});

  const load = useCallback(async () => {
    setErr('');
    try { setD(await call({ action: 'overview' })); } catch (e) { setErr(tr(e.message)); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 3500); return () => clearTimeout(t); }, [toast]);

  const view = useMemo(() => {
    if (!d) return null;
    const users = new Map(d.users.map((u) => [u.id, { ...u, names: [], houses: [] }]));
    const houses = d.houses.map((h) => ({ ...h, members: [] }));
    const hById = new Map(houses.map((h) => [h.id, h]));
    for (const m of d.members) {
      const u = users.get(m.user_id);
      const h = hById.get(m.house_id);
      if (h) h.members.push({ ...m, banned: u?.banned });
      if (u) {
        if (m.display_name && !u.names.includes(m.display_name)) u.names.push(m.display_name);
        if (m.phone && !u.phone) u.phone = m.phone;
        if (h) u.houses.push({ id: h.id, name: h.name, role: h.created_by === u.id ? 'owner' : m.role, active: m.active, pending: m.pending });
      }
    }
    for (const h of houses) h.creator = users.get(h.created_by);
    for (const u of users.values()) u.owns = houses.filter((h) => h.created_by === u.id);
    return { houses, users: [...users.values()].sort((a, b) => (b.created_at || '').localeCompare(a.created_at || '')) };
  }, [d]);

  const match = (s) => !q.trim() || (s || '').toLowerCase().includes(q.trim().toLowerCase());
  const houses = view?.houses.filter((h) => match(h.name) || h.members.some((m) => match(m.display_name) || match(m.phone))) || [];
  const users = view?.users.filter((u) => match(u.phone) || u.names.some(match) || u.houses.some((h) => match(h.name))) || [];

  async function run(key, body, done) {
    setBusy(key);
    try { const r = await call(body); setToast(done(r)); await load(); } catch (e) { setToast('صار خطأ: ' + tr(e.message)); }
    setBusy(''); setConfirm(null);
  }
  const ban = (u) => {
    const name = u.names[0] || u.phone;
    if (u.banned) return run('ban' + u.id, { action: 'ban', user_id: u.id, on: false }, () => `تم فك الحظر عن ${name}`);
    setConfirm({
      title: `حظر ${name}؟`,
      body: <>ما بيقدر يسجّل دخول للتطبيق أبد لين تفك الحظر. بياناته تبقى مثل ما هي.</>,
      btn: 'احظر', go: () => run('ban' + u.id, { action: 'ban', user_id: u.id, on: true }, () => `تم حظر ${name}`),
    });
  };
  const delUser = (u) => setConfirm({
    title: `حذف ${u.names[0] || u.phone} نهائياً؟`,
    body: <>
      بينحذف حسابه وكل شي سوّاه: مصاريفه وحصصه، تسوياته، دفعات الإيجار، رسائله وملفاته، الصناديق اللي هو أمينها، أوراقه وقطّته.
      {u.owns.length > 0 && <><br /><b className="o-red">وبتنحذف السكنات اللي أنشأها بكل بياناتها وأعضائها: {u.owns.map((h) => h.name).join('، ')}</b></>}
      <br />ما يرجع.
    </>,
    type: u.phone, btn: 'احذف نهائياً',
    check: { label: 'امنعه يسجّل بنفس الرقم مرة ثانية', on: true },
    go: (block) => run('del' + u.id, { action: 'delete_user', user_id: u.id, block }, (r) => `تم الحذف${r.houses ? ` مع ${r.houses} سكن` : ''}${r.blocked ? '، والرقم محظور' : ''}`),
  });
  const delHouse = (h) => setConfirm({
    title: `حذف سكن "${h.name}"؟`,
    body: <>بينحذف السكن بكل بياناته وملفاته، وكل أعضائه ({h.members.length}) بيطلعون منه. حساباتهم تبقى. ما يرجع.</>,
    type: h.name, btn: 'احذف السكن',
    go: () => run('house' + h.id, { action: 'delete_house', house_id: h.id }, () => `تم حذف "${h.name}"`),
  });

  const banHouse = (h) => {
    const ids = h.members.map((m) => m.user_id).filter((id) => id !== session.user.id);
    const allBanned = ids.length > 0 && h.members.every((m) => m.banned || m.user_id === session.user.id);
    if (allBanned) return run('bh' + h.id, { action: 'ban_house', house_id: h.id, on: false }, () => `تم فك الحظر عن أعضاء "${h.name}"`);
    setConfirm({
      title: `حظر سكن "${h.name}"؟`,
      body: <>كل أعضائه ({ids.length}) ما بيقدرون يدخلون التطبيق، وأرقامهم تنحظر فما يقدرون يسجّلون فيها من جديد أو ينشئون السكن مرة ثانية.
        {h.members.some((m) => view.users.find((u) => u.id === m.user_id)?.houses.length > 1) && <><br /><b className="o-red">انتبه: بعضهم في سكنات ثانية، والحظر يشملهم هناك بعد.</b></>}</>,
      type: h.name, btn: 'احظر السكن',
      check: { label: 'واحذف السكن بكل بياناته', on: false },
      go: (del) => run('bh' + h.id, { action: 'ban_house', house_id: h.id, on: true, delete: del }, (r) => `تم حظر ${r.users} شخص${del ? ' وحذف السكن' : ''}`),
    });
  };

  const banned = view?.users.filter((u) => u.banned).length || 0;
  // people tab: one group per house (members inside), then people with no house
  const groups = !view ? [] : [
    ...view.houses.map((h) => ({ id: h.id, name: h.name, people: h.members.map((m) => users.find((u) => u.id === m.user_id)).filter(Boolean) })),
    { id: 'none', name: 'بدون سكن', people: users.filter((u) => !u.houses.length) },
  ].filter((g) => g.people.length).map((g) => ({ ...g, banned: g.people.filter((u) => u.banned).length }));
  const person = (u, inHouse) => (
    <div className={'o-person' + (u.banned ? ' o-banned' : '')} key={u.id}>
      <div className="o-t">
        {u.names.join(' / ') || 'بدون اسم'}
        {u.banned && <span className="o-pill o-pill-red">محظور</span>}
        {u.houses.filter((h) => h.id === inHouse).map((h) => <span key={h.id} className={'o-pill' + (h.role === 'owner' ? ' o-pill-lime' : '')}>{h.role === 'owner' ? 'أدمن' : ROLE[h.role] || h.role}{h.pending ? ' · ينتظر' : !h.active ? ' · طلع' : ''}</span>)}
      </div>
      <div className="o-muted"><Phone p={u.phone} /> · سجّل {fmt(u.created_at)} · آخر دخول {fmtT(u.last_sign_in_at)}</div>
      {u.houses.some((h) => h.id !== inHouse) && <div className="o-tags">
        {u.houses.filter((h) => h.id !== inHouse).map((h) => <span className="o-tag" key={h.id}>{inHouse ? 'وبعد في: ' : ''}{h.name} · {h.role === 'owner' ? 'أدمن' : ROLE[h.role] || h.role}</span>)}
      </div>}
      {!u.houses.length && u.banned && <div className="o-muted">بياناته محذوفة، والرقم محظور</div>}
      <div className="o-acts">
        <button className={'o-btn o-sm ' + (u.banned ? 'o-ghost' : 'o-warn')} disabled={!!busy} onClick={() => ban(u)}>{busy === 'ban' + u.id ? '...' : u.banned ? 'فك الحظر' : 'حظر'}</button>
        <button className="o-btn o-sm o-danger" disabled={!!busy} onClick={() => delUser(u)}>{busy === 'del' + u.id ? '...' : 'حذف بكل بياناته'}</button>
      </div>
    </div>
  );
  return (
    <div className="o-app">
      <header className="o-hdr">
        <div>
          <h1>لوحة المالك</h1>
          <div className="o-sub" dir="ltr">{session.user.email}</div>
        </div>
        <div className="o-hdr-btns">
          <button className="o-chip" onClick={load} title="تحديث">↻ تحديث</button>
          <button className="o-chip" onClick={() => setPwOpen(true)}>كلمة السر</button>
          <button className="o-chip" onClick={() => sb.auth.signOut()}>خروج</button>
        </div>
      </header>

      {err && <div className="o-card o-err">{err} <button className="o-link" onClick={load}>إعادة</button></div>}
      {!view && !err && <div className="o-center">جاري التحميل...</div>}

      {view && <>
        <div className="o-stats">
          <div className="o-card o-stat"><b>{view.houses.length}</b><span>سكن</span></div>
          <div className="o-card o-stat"><b>{view.users.length}</b><span>شخص</span></div>
          <div className="o-card o-stat"><b className={banned ? 'o-red' : ''}>{banned}</b><span>محظور</span></div>
        </div>

        <div className="o-bar">
          <div className="o-seg">
            <button className={tab === 'houses' ? 'on' : ''} onClick={() => setTab('houses')}>السكنات</button>
            <button className={tab === 'users' ? 'on' : ''} onClick={() => setTab('users')}>الأشخاص</button>
            <button className={tab === 'blocked' ? 'on' : ''} onClick={() => setTab('blocked')}>المحظورين{banned ? ` (${banned})` : ''}</button>
          </div>
          <input className="o-search" placeholder="بحث بالاسم أو الرقم أو السكن" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>

        {tab === 'houses' && <div className="o-list">
          {!houses.length && <div className="o-card o-muted">ما في سكنات</div>}
          {houses.map((h) => {
            const isOpen = open['h:' + h.id] ?? false;
            const st = d.stats?.[h.id];
            const allBanned = h.members.length && h.members.every((m) => m.banned || m.user_id === session.user.id);
            return (
              <div className={'o-card o-group' + (allBanned ? ' o-banned' : '')} key={h.id}>
                <button className="o-group-h" onClick={() => setOpen({ ...open, ['h:' + h.id]: !isOpen })}>
                  <span className="o-grow">
                    <span className="o-t">{h.name}{allBanned ? <span className="o-pill o-pill-red">محظور</span> : null}</span>
                    <span className="o-muted">{h.members.filter((m) => m.active).length} عضو · {h.creator?.names[0] || 'حساب محذوف'}</span>
                  </span>
                  <span className={'o-chev' + (isOpen ? ' on' : '')}>‹</span>
                </button>
                {isOpen && <div className="o-group-b o-house-b">
                  <div className="o-muted">
                    أنشأه {h.creator ? <b>{h.creator.names[0] || '—'}</b> : 'حساب محذوف'}
                    {h.creator?.phone && <> · <Phone p={h.creator.phone} /></>} · {fmt(h.created_at)}
                  </div>
                  {st && <div className="o-hstats">
                    <div><b>{st.expenses}</b><span>مصروف</span></div>
                    <div><b>{kwd(st.total)}</b><span>د.ك مجموع المصاريف</span></div>
                    <div><b>{st.messages}</b><span>رسالة</span></div>
                    <div><b>{st.rent}</b><span>دفعة إيجار</span></div>
                    <div className="o-hstats-w"><b>{st.last ? fmtT(st.last) : '—'}</b><span>آخر نشاط</span></div>
                  </div>}
                  <div className="o-mems">
                    {h.members.map((m) => (
                      <div key={m.user_id} className={'o-mem' + (!m.active && !m.pending ? ' o-dim' : '')}>
                        <span className="o-mem-n">{m.display_name}{m.banned && <span className="o-pill o-pill-red">محظور</span>}</span>
                        <Phone p={m.phone} />
                        <span className="o-mem-r">
                          {m.user_id === h.created_by ? <span className="o-pill o-pill-lime">أدمن</span> : <span className="o-pill">{ROLE[m.role] || m.role}</span>}
                          {m.pending && <span className="o-pill o-pill-amber">ينتظر</span>}
                          {!m.active && !m.pending && <span className="o-pill">طلع</span>}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="o-acts o-acts-end">
                    <button className="o-btn o-warn o-sm" disabled={!!busy} onClick={() => banHouse(h)}>{busy === 'bh' + h.id ? '...' : allBanned ? 'فك حظر السكن' : 'حظر السكن'}</button>
                    <button className="o-btn o-danger o-sm" disabled={!!busy} onClick={() => delHouse(h)}>حذف السكن</button>
                  </div>
                </div>}
              </div>
            );
          })}
        </div>}

        {tab === 'users' && <div className="o-list">
          {!groups.length && <div className="o-card o-muted">ما في أحد</div>}
          {groups.map((g) => {
            const isOpen = open[g.id] ?? !!q.trim();
            return (
              <div className="o-card o-group" key={g.id}>
                <button className="o-group-h" onClick={() => setOpen({ ...open, [g.id]: !isOpen })}>
                  <span className="o-grow"><span className="o-t">{g.name}</span><span className="o-muted">{g.people.length} شخص{g.banned ? ` · ${g.banned} محظور` : ''}</span></span>
                  <span className={'o-chev' + (isOpen ? ' on' : '')}>‹</span>
                </button>
                {isOpen && <div className="o-group-b">{g.people.map((u) => person(u, g.id))}</div>}
              </div>
            );
          })}
        </div>}

        {tab === 'blocked' && <div className="o-list">
          <div className="o-muted">المحظور ما يقدر يدخل، ورقمه ما ينقبل في تسجيل جديد. فك الحظر يرجّع له الدخول.</div>
          {!users.some((u) => u.banned) && <div className="o-card o-muted">ما في أحد محظور</div>}
          <div className="o-grid">{users.filter((u) => u.banned).map((u) => <div className="o-card" key={u.id}>{person(u)}</div>)}</div>
        </div>}
      </>}

      {confirm && <Confirm {...confirm} busy={!!busy} onClose={() => setConfirm(null)} />}
      {pwOpen && <SetPassword onClose={(ok) => { setPwOpen(false); if (ok) setToast('تم تغيير كلمة السر'); }} />}
      {toast && <div className="o-toast">{toast}</div>}
    </div>
  );
}

function Phone({ p }) {
  if (!p) return <span className="o-muted">—</span>;
  return <a className="o-phone" dir="ltr" href={`tel:+${p}`}>{`\u2066+${p}\u2069`}</a>;
}

function Confirm({ title, body, type, btn, check, go, busy, onClose }) {
  const [txt, setTxt] = useState('');
  const [on, setOn] = useState(!!check?.on);
  const ok = !type || txt.trim() === String(type).trim();
  return (
    <div className="o-modal" onClick={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="o-card o-login-box">
        <h1>{title}</h1>
        <p>{body}</p>
        {type && <label><span>للتأكيد اكتب <b dir="auto">{type}</b></span><input dir="auto" value={txt} onChange={(e) => setTxt(e.target.value)} autoFocus /></label>}
        {check && <label className="o-check"><input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} />{check.label}</label>}
        <button className="o-btn o-danger" disabled={!ok || busy} onClick={() => go(on)}>{busy ? '...' : btn}</button>
        <button className="o-btn o-ghost" disabled={busy} onClick={onClose}>إلغاء</button>
      </div>
    </div>
  );
}
