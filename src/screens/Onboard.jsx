import { signOut } from '../lib/push';
import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { emailToPhone, prettyPhone } from '../lib/phone';
export default function Onboard({ session, onDone }) {
  const code = sessionStorage.getItem('join');
  const [name, setName] = useState(''); const [house, setHouse] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const phone = emailToPhone(session.user.email) || session.user.user_metadata?.phone || '';
  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr('');
    const { data, error } = code ? await supabase.rpc('join_house', { p_code: code, p_display_name: name.trim(), p_phone: phone, p_email: session.user.user_metadata?.email || null }) : await supabase.rpc('create_house', { p_name: house.trim(), p_display_name: name.trim(), p_phone: phone, p_email: session.user.user_metadata?.email || null });
    setBusy(false);
    if (error) {
      const m = error.message;
      setErr(m.includes('invalid code') ? 'رابط الدعوة غير صحيح أو تم تغييره. اطلب رابط جديد من المشرف.' : m.includes('removed') ? 'تمت إزالتك من هذا السكن من قبل. تواصل مع المشرف عشان يضيفك.' : m);
      if (m.includes('invalid') || m.includes('removed')) sessionStorage.removeItem('join');
      return;
    }
    onDone(data);
  }
  return (
    <div className="app nonav">
      <div className="hdr"><div><h1>{code ? 'الانضمام للسكن' : 'أهلاً فيك 👋'}</h1><div className="sub">{code ? 'وصلتك دعوة للانضمام لسكن' : 'أنشئ سكنك وادعُ زملاءك'}</div></div></div>
      <form className="content" onSubmit={submit}><div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div><label className="lbl">اسمك (يظهر للأعضاء)</label><input className="inp" required value={name} onChange={(e) => setName(e.target.value)} placeholder="اسمك" /></div>
        {!code && <div><label className="lbl">اسم السكن</label><input className="inp" required value={house} onChange={(e) => setHouse(e.target.value)} placeholder="مثلاً: شقة السالمية" /></div>}
        {err && <div className="err">{err}</div>}
        <button className="btn l" disabled={busy}>{code ? 'انضمام' : 'إنشاء السكن'}</button>
        </div>
        {code && <button type="button" className="btn o" onClick={() => { sessionStorage.removeItem('join'); location.hash = '/'; location.reload(); }}>إلغاء</button>}
        <button type="button" className="link" style={{ marginTop: 12 }} onClick={signOut}>تسجيل خروج ({prettyPhone(phone)})</button>
      </form>
    </div>
  );
}
