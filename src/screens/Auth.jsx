import { useState } from 'react';
import { supabase } from '../lib/supabase';
export default function Auth() {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState(''); const [pw, setPw] = useState('');
  const [err, setErr] = useState(''); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setErr(''); setMsg(''); setBusy(true);
    const fn = mode === 'login' ? supabase.auth.signInWithPassword({ email, password: pw }) : supabase.auth.signUp({ email, password: pw, options: { emailRedirectTo: location.origin + location.hash } });
    const { data, error } = await fn; setBusy(false);
    if (error) {
      const m = error.message;
      setErr(m.includes('Invalid login') ? 'الإيميل أو كلمة السر غير صحيحة' : m.includes('not confirmed') ? 'لازم تأكد إيميلك أولاً من الرسالة اللي وصلتك' : m.includes('already registered') ? 'الإيميل مسجل من قبل، سجل دخول' : m.includes('least 6') ? 'كلمة السر لازم 6 أحرف على الأقل' : m.includes('rate limit') ? 'محاولات كثيرة، جرب بعد شوي' : m);
    } else if (mode === 'signup' && !data.session) setMsg('أرسلنا لك رسالة تأكيد على الإيميل. افتحها ثم ارجع وسجل دخول.');
  }
  return (
    <div className="app nonav">
      <div className="navyhdr" style={{ padding: 'calc(40px + env(safe-area-inset-top)) 24px 36px', textAlign: 'center' }}>
        <div style={{ fontSize: 56 }}>🏠</div>
        <div className="big" style={{ color: '#fff' }}>سكني <span style={{ color: '#5FD39B' }}>KWD</span></div>
        <div className="sub" style={{ fontSize: 14 }}>مصاريف السكن المشترك بالدينار الكويتي</div>
      </div>
      <form className="content" style={{ marginTop: 20 }} onSubmit={submit}>
        <div className="seg"><button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>تسجيل دخول</button><button type="button" className={mode === 'signup' ? 'on' : ''} onClick={() => setMode('signup')}>حساب جديد</button></div>
        <div><label className="lbl">الإيميل</label><input className="inp" type="email" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></div>
        <div><label className="lbl">كلمة السر</label><input className="inp" type="password" dir="ltr" required minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></div>
        {err && <div className="err">{err}</div>}
        {msg && <div className="banner pg">{msg}</div>}
        <button className="btn" disabled={busy}>{busy ? '...' : mode === 'login' ? 'دخول' : 'إنشاء حساب'}</button>
      </form>
    </div>
  );
}
