import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Icon } from '../lib/icons';
import { Crystal } from '../lib/ui';
import { prettyPhone } from '../lib/phone';
import { signOut } from '../lib/push';

// Shown on a member's first sign-in when an admin created their account.
// Setting their own password proves the phone owner is the one using it.
export default function Activate({ me, house, onDone }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault(); setErr('');
    if (pw.length < 8) return setErr('كلمة السر لازم 8 أحرف على الأقل');
    if (pw !== pw2) return setErr('كلمتا السر غير متطابقتين');
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) { setBusy(false); return setErr(error.message.includes('different') ? 'اختر كلمة سر غير المؤقتة' : error.message); }
    const { error: e2 } = await supabase.rpc('verify_me');
    setBusy(false);
    if (e2) return setErr(e2.message);
    onDone();
  }

  return (
    <div className="app nonav">
      <div className="auth-top">
        <Crystal size={200} style={{ left: -85, top: 40, transform: 'rotate(-16deg)' }} />
        <Crystal kind="gem2" size={100} style={{ right: -30, top: 170, transform: 'rotate(18deg)', opacity: 0.8 }} />
        <div className="logo"><Icon n="check" /></div>
        <div className="big" style={{ fontSize: 30 }}>أهلاً {me.display_name}</div>
        <div className="sub" style={{ fontSize: 14, marginTop: 6, color: 'rgba(255,255,255,.8)', whiteSpace: 'normal', padding: '0 24px', lineHeight: 1.6 }}>تمت إضافتك إلى «{house.name}»<br />فعّل حسابك عشان تبدأ</div>
      </div>
      <form className="card auth-card" onSubmit={submit}>
        <div className="banner info"><Icon n="lock" />اختر كلمة سر خاصة فيك بدل الكلمة المؤقتة اللي وصلتك. بعدها يتفعّل حسابك وتقدر تستخدم التطبيق.</div>
        <div><label className="lbl">رقمك</label><div className="inp" dir="ltr" style={{ fontWeight: 700, background: 'rgba(14,59,46,.04)', display: 'flex', alignItems: 'center' }}>{prettyPhone(me.phone)}</div></div>
        <div><label className="lbl">كلمة السر الجديدة</label>
          <div style={{ position: 'relative' }}>
            <input className="inp" type={show ? 'text' : 'password'} dir="ltr" required minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" style={{ paddingRight: 48 }} />
            <button type="button" onClick={() => setShow(!show)} aria-label="إظهار كلمة السر" style={{ position: 'absolute', right: 12, top: 14, color: show ? 'var(--g6)' : 'var(--muted)' }}><Icon n="eye" size={22} /></button>
          </div></div>
        <div><label className="lbl">أعد كتابة كلمة السر</label><input className="inp" type={show ? 'text' : 'password'} dir="ltr" required value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" /></div>
        {err && <div className="err">{err}</div>}
        <button className="btn l" disabled={busy}>{busy ? '...' : 'تفعيل الحساب'}</button>
        <button type="button" className="link" onClick={signOut}>هذا مو رقمي؟ تسجيل خروج</button>
      </form>
    </div>
  );
}
