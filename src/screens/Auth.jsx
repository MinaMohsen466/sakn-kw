import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { supabase } from '../lib/supabase';
import { normalizePhone, phoneToEmail } from '../lib/phone';
import { Crystal, Icon } from '../lib/ui';
import { OWNER_EMAIL } from './Owner';
// After 5 wrong passwords on this device, wait 30s, then double each time (up to 15 min).
// The server also limits sign-in attempts per IP; this just slows down guessing on the screen.
const FAILS = 'loginFails';
const readFails = () => { try { return JSON.parse(localStorage.getItem(FAILS)) || { n: 0, until: 0 }; } catch { return { n: 0, until: 0 }; } };
function noteFail() {
  const f = readFails(); f.n += 1;
  if (f.n >= 5) f.until = Date.now() + Math.min(15 * 60e3, 30e3 * 2 ** (f.n - 5));
  localStorage.setItem(FAILS, JSON.stringify(f));
}
const waitText = (ms) => { const s = Math.ceil(ms / 1000); return s >= 60 ? `${Math.ceil(s / 60)} دقيقة` : `${s} ثانية`; };

export default function Auth() {
  const [mode, setMode] = useState('login');
  const [phone, setPhone] = useState(''); const [rec, setRec] = useState(''); const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  // tap the +965 box to switch to an email field (owner sign-in). The switch and the focus
  // happen inside the tap itself, otherwise phones won't open the letters keyboard.
  const [byEmail, setByEmail] = useState(false);
  const telRef = useRef(null); const mailRef = useRef(null);
  // long press (0.6s) on +965 opens the email field, so a normal tap can't switch it by mistake.
  // The switch runs on release so it still counts as a tap and the keyboard opens.
  const pressAt = useRef(0);
  const pressDown = () => { pressAt.current = Date.now(); };
  const pressUp = () => { if (!byEmail && pressAt.current && Date.now() - pressAt.current >= 600) toggleEmail(); pressAt.current = 0; };
  function toggleEmail() {
    const next = !byEmail;
    flushSync(() => { setByEmail(next); setPhone(''); });
    (next ? mailRef : telRef).current?.focus();
  }
  const [err, setErr] = useState(''); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  // owner only: reset link by email (members reset through their house admin)
  async function forgot() {
    setErr(''); setMsg(''); setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(OWNER_EMAIL, { redirectTo: location.origin + '/' });
    setBusy(false);
    if (error) setErr(error.message.includes('rate limit') || error.status === 429 ? 'طلبت رابط قبل شوي، جرّب بعد دقيقة' : error.message);
    else setMsg('أرسلنا رابط تغيير كلمة السر لإيميلك. افتحه من نفس الجهاز.');
  }
  async function submit(e) {
    e.preventDefault(); setErr(''); setMsg('');
    // the platform owner signs in here with their email instead of a phone number
    const ownerLogin = mode === 'login' && phone.trim().toLowerCase() === OWNER_EMAIL;
    const d = ownerLogin ? 'owner' : normalizePhone(phone);
    if (!d) return setErr('اكتب رقم هاتف صحيح، مثلاً 50001234 أو مع رمز الدولة');
    const lock = readFails().until - Date.now();
    if (mode === 'login' && lock > 0) return setErr(`محاولات خاطئة كثيرة. جرّب بعد ${waitText(lock)}.`);
    setBusy(true);
    const email = ownerLogin ? OWNER_EMAIL : phoneToEmail(d);
    const fn = mode === 'login' ? supabase.auth.signInWithPassword({ email, password: pw }) : supabase.auth.signUp({ email, password: pw, options: { data: { phone: d, email: rec.trim() || null } } });
    const { data, error } = await fn; setBusy(false);
    if (!error && mode === 'login') localStorage.removeItem(FAILS);
    if (error) {
      const m = error.message;
      if (mode === 'login' && m.includes('Invalid login')) noteFail();
      setErr(/banned/i.test(m) ? 'هالرقم موقوف من إدارة التطبيق' : m.includes('Invalid login') ? 'رقم الهاتف أو كلمة السر غير صحيحة' : m.includes('not confirmed') ? 'الحساب غير مفعّل بعد، تواصل مع مدير السكن' : m.includes('already registered') ? 'الرقم مسجل من قبل، سجل دخول' : /least \d+/.test(m) ? 'كلمة السر لازم 8 أحرف على الأقل' : m.includes('rate limit') ? 'محاولات كثيرة، جرب بعد شوي' : m);
    } else if (mode === 'signup' && !data.session) setMsg('تم إنشاء الحساب لكنه يحتاج تفعيل من إعدادات التطبيق. تواصل مع مدير السكن.');
  }
  return (
    <div className="app nonav">
      <div className="auth-top">
        <Crystal size={210} style={{ left: -85, top: 40, transform: 'rotate(-16deg)' }} />
        <Crystal kind="gem2" size={110} style={{ right: -34, top: 190, transform: 'rotate(18deg)', opacity: 0.8 }} />
        <Crystal kind="gem2" size={56} style={{ right: 56, top: 70, transform: 'rotate(-30deg)', opacity: 0.6 }} />
        <div className="logo"><Icon n="home" /></div>
        <div className="big" style={{ fontSize: 40 }}>سكني</div>
        <div className="sub" style={{ fontSize: 14, marginTop: 4 }}>مصاريف السكن المشترك بالدينار الكويتي</div>
      </div>
      <form className="card auth-card" onSubmit={submit}>
        <div className="seg"><button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>تسجيل دخول</button><button type="button" className={mode === 'signup' ? 'on' : ''} onClick={() => setMode('signup')}>حساب جديد</button></div>
        <div><label className="lbl">{byEmail ? 'الإيميل' : 'رقم الهاتف (واتساب)'}</label>
          <div className="phone-in"><button type="button" className="cc" onPointerDown={pressDown} onPointerUp={pressUp} onPointerLeave={() => { pressAt.current = 0; }} onContextMenu={(e) => e.preventDefault()} style={{ userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' }}>{byEmail ? '✉️' : '🇰🇼 +965'}</button>
            <input ref={telRef} className="inp" type="tel" dir="ltr" inputMode="tel" required={!byEmail} hidden={byEmail} placeholder="5000 1234" value={byEmail ? '' : phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" style={{ fontWeight: 700, letterSpacing: 1 }} />
            <input ref={mailRef} className="inp" type="email" dir="ltr" inputMode="email" required={byEmail} hidden={!byEmail} placeholder="name@example.com" value={byEmail ? phone : ''} onChange={(e) => setPhone(e.target.value)} autoComplete="username" autoCapitalize="off" autoCorrect="off" spellCheck={false} /></div>
          {byEmail && <button type="button" className="s" onClick={toggleEmail} style={{ marginTop: 6, color: 'var(--g7)', fontWeight: 700, textDecoration: 'underline' }}>الرجوع للدخول برقم الهاتف</button>}
          {!byEmail && <div className="s" style={{ marginTop: 4 }}>رقم كويتي من 8 أرقام، أو رقم دولي مع رمز الدولة</div>}</div>
        {mode === 'signup' && <div><label className="lbl">الإيميل (اختياري)</label><input className="inp" type="email" dir="ltr" value={rec} onChange={(e) => setRec(e.target.value)} placeholder="name@example.com" autoComplete="email" /><div className="s" style={{ marginTop: 4 }}>يساعد مستقبلاً في استرجاع كلمة السر</div></div>}
        <div><label className="lbl">كلمة السر</label>
          <div style={{ position: 'relative' }}>
            <input className="inp" type={show ? 'text' : 'password'} dir="ltr" required minLength={mode === 'signup' ? 8 : 6} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} style={{ paddingRight: 48 }} />
            <button type="button" onClick={() => setShow(!show)} aria-label="إظهار كلمة السر" style={{ position: 'absolute', right: 12, top: 14, color: show ? 'var(--g6)' : 'var(--muted)' }}><Icon n="eye" size={22} /></button>
          </div></div>
        {err && <div className="err">{err}</div>}
        {msg && <div className="banner pg">{msg}</div>}
        <button className="btn l" disabled={busy}>{busy ? '...' : mode === 'login' ? 'دخول' : 'إنشاء حساب'}</button>
        {mode === 'login' && <div className="s" style={{ textAlign: 'center' }}>نسيت كلمة السر؟ {phone.trim().toLowerCase() === OWNER_EMAIL
          ? <button type="button" disabled={busy} onClick={forgot} style={{ color: 'var(--g7)', fontWeight: 700, textDecoration: 'underline' }}>أرسل رابط لإيميلك</button>
          : <b style={{ color: 'var(--g7)' }}>تواصل مع مدير السكن</b>}</div>}
      </form>
      <div className="s" style={{ textAlign: 'center', marginTop: 18, padding: '0 20px' }}>وصلتك بيانات دخول من مدير السكن؟ ادخل فيها مباشرة</div>
    </div>
  );
}
