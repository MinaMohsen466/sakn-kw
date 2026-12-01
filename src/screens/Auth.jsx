import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { normalizePhone, phoneToEmail } from '../lib/phone';
export default function Auth() {
  const [mode, setMode] = useState('login');
  const [phone, setPhone] = useState(''); const [rec, setRec] = useState(''); const [pw, setPw] = useState('');
  const [err, setErr] = useState(''); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setErr(''); setMsg('');
    const d = normalizePhone(phone);
    if (!d) return setErr('اكتب رقم هاتف صحيح، مثلاً 50001234 أو مع رمز الدولة');
    setBusy(true);
    const email = phoneToEmail(d);
    const fn = mode === 'login' ? supabase.auth.signInWithPassword({ email, password: pw }) : supabase.auth.signUp({ email, password: pw, options: { data: { phone: d, email: rec.trim() || null } } });
    const { data, error } = await fn; setBusy(false);
    if (error) {
      const m = error.message;
      setErr(m.includes('Invalid login') ? 'رقم الهاتف أو كلمة السر غير صحيحة' : m.includes('not confirmed') ? 'الحساب غير مفعّل بعد، تواصل مع مدير السكن' : m.includes('already registered') ? 'الرقم مسجل من قبل، سجل دخول' : m.includes('least 6') ? 'كلمة السر لازم 6 أحرف على الأقل' : m.includes('rate limit') ? 'محاولات كثيرة، جرب بعد شوي' : m);
    } else if (mode === 'signup' && !data.session) setMsg('تم إنشاء الحساب لكنه يحتاج تفعيل من إعدادات التطبيق. تواصل مع مدير السكن.');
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
        <div><label className="lbl">رقم الهاتف (واتساب)</label><input className="inp" type="tel" dir="ltr" inputMode="tel" required placeholder="5000 1234" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" /><div className="s" style={{ marginTop: 4 }}>رقم كويتي من 8 أرقام، أو رقم دولي مع رمز الدولة</div></div>
        {mode === 'signup' && <div><label className="lbl">الإيميل (اختياري)</label><input className="inp" type="email" dir="ltr" value={rec} onChange={(e) => setRec(e.target.value)} placeholder="name@example.com" autoComplete="email" /><div className="s" style={{ marginTop: 4 }}>يساعد مستقبلاً في استرجاع كلمة السر</div></div>}
        <div><label className="lbl">كلمة السر</label><input className="inp" type="password" dir="ltr" required minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></div>
        {err && <div className="err">{err}</div>}
        {msg && <div className="banner pg">{msg}</div>}
        <button className="btn" disabled={busy}>{busy ? '...' : mode === 'login' ? 'دخول' : 'إنشاء حساب'}</button>
        {mode === 'login' && <div className="s" style={{ textAlign: 'center' }}>نسيت كلمة السر؟ تواصل مع مدير السكن</div>}
      </form>
    </div>
  );
}
