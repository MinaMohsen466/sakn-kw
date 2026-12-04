import { signOut } from '../lib/push';
import { ask, notify } from '../lib/dialog';
import { useState } from 'react';
import { useHouse } from '../App';
import { supabase } from '../lib/supabase';
import { emailToPhone, normalizePhone, prettyPhone } from '../lib/phone';
import { Avatar, Header, Icon, PERMS, permOf } from '../lib/ui';
import LeaveSheet from './Leave';
import { AwayCard } from '../lib/awaycard';

// The signed-in user's own account: name, login phone, email, password, sign out.
export default function Account() {
  const { session, house, me, reload, isOwner } = useHouse();
  const loginPhone = emailToPhone(session.user.email) || me.phone || '';
  const [name, setName] = useState(me.display_name || '');
  const [room, setRoom] = useState(me.room || '');
  const [email, setEmail] = useState(me.email || session.user.user_metadata?.email || '');
  const [phone, setPhone] = useState(/^965\d{8}$/.test(loginPhone) ? loginPhone.slice(3) : loginPhone);
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState(''); const [cur, setCur] = useState('');
  const [note, setNote] = useState({}); const [busy, setBusy] = useState('');
  const [leaving, setLeaving] = useState(false);
  const say = (k, ok, text) => setNote({ [k]: { ok, text } });
  const Note = ({ k }) => note[k] ? <div className={note[k].ok ? 'banner pg' : 'err'}>{note[k].text}</div> : null;

  async function saveProfile() {
    if (!name.trim()) return say('p', false, 'اكتب اسمك');
    const e = email.trim();
    if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return say('p', false, 'الإيميل غير صحيح');
    setBusy('p');
    const { error } = await supabase.from('members').update({ display_name: name.trim(), room: room.trim() || null, email: e || null }).eq('house_id', house.id).eq('user_id', me.user_id);
    if (!error) {
      await supabase.from('members').update({ email: e || null }).eq('user_id', me.user_id);
      await supabase.auth.updateUser({ data: { email: e || null } });
    }
    setBusy('');
    if (error) return say('p', false, error.message);
    say('p', true, 'تم حفظ بياناتك ✓'); reload();
  }

  async function savePhone() {
    const d = normalizePhone(phone);
    if (!d) return say('ph', false, 'رقم الهاتف غير صحيح');
    if (d === loginPhone) return say('ph', true, 'هذا رقمك الحالي');
    if (!await ask(`تغيير رقم الدخول إلى ${prettyPhone(d)}؟ بعدها تدخل بالرقم الجديد.`)) return;
    setBusy('ph');
    const { data, error } = await supabase.functions.invoke('admin-members', { body: { action: 'change_phone', phone: d } });
    let msg = error?.message;
    if (error) { try { msg = (await error.context.json()).error || msg; } catch { /* generic */ } }
    setBusy('');
    if (error || !data?.ok) return say('ph', false, msg === 'phone taken' ? 'هذا الرقم مسجل لحساب ثاني' : msg || 'تعذر التغيير');
    await supabase.auth.refreshSession();
    say('ph', true, `تم ✓ صار رقم دخولك ${prettyPhone(d)}`); reload();
  }

  async function savePw() {
    if (pw.length < 8) return say('pw', false, 'كلمة السر لازم 8 أحرف على الأقل');
    if (pw !== pw2) return say('pw', false, 'كلمتين السر مو متطابقتين');
    if (!cur) return say('pw', false, 'اكتب كلمة السر الحالية');
    setBusy('pw');
    // confirm the current password first, so nobody can change it from an unlocked phone
    const { data: { session: s } } = await supabase.auth.getSession();
    const { error: bad } = await supabase.auth.signInWithPassword({ email: s.user.email, password: cur });
    if (bad) { setBusy(''); return say('pw', false, 'كلمة السر الحالية غير صحيحة'); }
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy('');
    if (error) return say('pw', false, error.message.includes('different') ? 'اختر كلمة سر غير القديمة' : error.message);
    setPw(''); setPw2(''); setCur(''); say('pw', true, 'تم تغيير كلمة السر ✓');
  }

  const myPerms = isOwner ? ['الأدمن (صاحب السكن)'] : me.role === 'admin' ? ['كل الصلاحيات (مدير)'] : PERMS.filter((p) => permOf(me, p.k)).map((p) => p.label);

  return (
    <>
      <Header title="حسابي" icon="user" sub={house.name} onBack={() => history.back()} />
      <div className="content">
        <div className="hero" style={{ textAlign: 'center' }}>
          <Avatar m={me} size="lg" />
          <div className="t" style={{ marginTop: 10, fontSize: 18 }} dir="ltr">{prettyPhone(loginPhone)}</div>
          <div className="row" style={{ justifyContent: 'center', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
            {myPerms.map((p) => <span key={p} className="pill pd">{p}</span>)}
          </div>
        </div>

        {isOwner && (
          <a className="card row admin-entry" href="#/admin">
            <div className="row" style={{ gap: 12 }}><span className="ico hl"><Icon n="sliders" /></span><div><div className="t">لوحة الأدمن</div><div className="s">نوع التسوية، مين يقفل الحساب، المدراء</div></div></div>
            <Icon n="chevL" />
          </a>
        )}

        <AwayCard m={me} self onSaved={reload} />

        <div className="sec">بياناتي</div>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div><span className="lbl">الاسم (يظهر للأعضاء)</span><input className="inp" value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div><span className="lbl">الغرفة</span><input className="inp" value={room} onChange={(e) => setRoom(e.target.value)} placeholder="اختياري" /></div>
          <div><span className="lbl">الإيميل (اختياري)</span><input className="inp" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" /></div>
          <Note k="p" />
          <button className="btn l" disabled={busy === 'p'} onClick={saveProfile}>{busy === 'p' ? '...' : 'حفظ'}</button>
        </div>

        <div className="sec">رقم الهاتف (رقم الدخول والواتساب)</div>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="phone-in"><div className="cc">🇰🇼 +965</div><input className="inp" type="tel" dir="ltr" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} style={{ fontWeight: 700 }} /></div>
          <div className="s">بعد التغيير تدخل بالرقم الجديد، والأعضاء يذكرونك عليه بالواتساب.</div>
          <Note k="ph" />
          <button className="btn o" disabled={busy === 'ph'} onClick={savePhone}>{busy === 'ph' ? '...' : 'تغيير الرقم'}</button>
        </div>

        <div className="sec">كلمة السر</div>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input className="inp" type="password" dir="ltr" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" placeholder="كلمة السر الحالية" />
          <input className="inp" type="password" dir="ltr" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" placeholder="كلمة سر جديدة (8 أحرف على الأقل)" />
          <input className="inp" type="password" dir="ltr" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" placeholder="أعد كتابتها" />
          <Note k="pw" />
          <button className="btn o" disabled={busy === 'pw'} onClick={savePw}><Icon n="lock" />{busy === 'pw' ? '...' : 'تغيير كلمة السر'}</button>
        </div>

        <button className="btn o" style={{ color: 'var(--red)' }} onClick={signOut}><Icon n="door" />تسجيل خروج</button>
        {!isOwner && <button className="link" style={{ color: 'var(--red)' }} onClick={() => setLeaving(true)}>طالع من السكن؟ كشف حساب نهائي وخروج</button>}
      </div>
      {leaving && <LeaveSheet m={me} onClose={() => setLeaving(false)} onDone={() => setLeaving(false)} />}
    </>
  );
}
