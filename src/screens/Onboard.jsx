import { useState } from 'react';
import { supabase } from '../lib/supabase';
export default function Onboard({ session, onDone }) {
  const code = sessionStorage.getItem('join');
  const [name, setName] = useState(''); const [house, setHouse] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr('');
    const { data, error } = code ? await supabase.rpc('join_house', { p_code: code, p_display_name: name.trim() }) : await supabase.rpc('create_house', { p_name: house.trim(), p_display_name: name.trim() });
    setBusy(false);
    if (error) { setErr(error.message.includes('invalid code') ? 'رابط الدعوة غير صحيح' : error.message); if (error.message.includes('invalid')) sessionStorage.removeItem('join'); return; }
    onDone(data);
  }
  return (
    <div className="app nonav">
      <div className="hdr"><div><h1>{code ? 'الانضمام للسكن 🏠' : 'أهلاً فيك 👋'}</h1><div className="sub">{code ? 'وصلتك دعوة للانضمام لسكن' : 'أنشئ سكنك وادعُ زملاءك'}</div></div></div>
      <form className="content" onSubmit={submit}>
        <div><label className="lbl">اسمك (يظهر للأعضاء)</label><input className="inp" required value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً: مينا" /></div>
        {!code && <div><label className="lbl">اسم السكن</label><input className="inp" required value={house} onChange={(e) => setHouse(e.target.value)} placeholder="مثلاً: شقة السالمية" /></div>}
        {err && <div className="err">{err}</div>}
        <button className="btn" disabled={busy}>{code ? 'انضمام' : 'إنشاء السكن'}</button>
        {code && <button type="button" className="btn o" onClick={() => { sessionStorage.removeItem('join'); location.hash = '/'; location.reload(); }}>إلغاء</button>}
        <button type="button" className="link" style={{ marginTop: 12 }} onClick={() => supabase.auth.signOut()}>تسجيل خروج ({session.user.email})</button>
      </form>
    </div>
  );
}
