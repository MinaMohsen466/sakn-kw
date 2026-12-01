import { useState } from 'react';
const COLORS = ['#2A4A7A', '#7A5AC8', '#D07A2E', '#2E9AA6', '#C2477A', '#3F8F4F', '#B5543A', '#5A6FD0'];
export function colorFor(id = '') { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLORS[h % COLORS.length]; }
export function Avatar({ m, size = 40 }) {
  return <div className="av" style={{ background: colorFor(m?.user_id), width: size, height: size, fontSize: size * 0.4 }}>{(m?.display_name || '?').trim()[0]}</div>;
}
export const CATEGORIES = [
  { id: 'groceries', label: 'مشتريات', icon: '🛒' },
  { id: 'food', label: 'أكل', icon: '🍽️' },
  { id: 'cleaning', label: 'منظفات', icon: '🧴' },
  { id: 'maintenance', label: 'صيانة', icon: '🔧' },
  { id: 'bills', label: 'فواتير', icon: '💡' },
  { id: 'internet', label: 'إنترنت', icon: '🌐' },
  { id: 'cleaner', label: 'تنظيف', icon: '🧹' },
  { id: 'other', label: 'أخرى', icon: '➕' },
];
export const catOf = (id) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[CATEGORIES.length - 1];
export function Header({ title, sub, onBack, right }) {
  return (
    <div className="hdr sticky">
      {onBack && <button className="ic icl" onClick={onBack}>→</button>}
      <div style={{ flex: 1 }}><h1>{title}</h1>{sub && <div className="sub">{sub}</div>}</div>
      {right}
    </div>
  );
}
export function Sheet({ title, onClose, children }) {
  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ marginBottom: 12 }}><h2>{title}</h2><button className="ic icl" onClick={onClose}>✕</button></div>
        {children}
      </div>
    </div>
  );
}
export function FilePick({ file, onChange, label = 'إرفاق صورة الإيصال', hint = 'كاميرا أو معرض الصور' }) {
  const [url, setUrl] = useState(null);
  return (
    <label className="card row pick">
      <div className="row" style={{ gap: 10 }}>
        {url ? <img src={url} className="receipt" style={{ objectFit: 'cover' }} /> : <div className="receipt">📷</div>}
        <div><div className="t">{file ? 'تم اختيار الصورة ✓' : label}</div><div className="s">{file ? 'اضغط للتغيير' : hint}</div></div>
      </div>
      <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files[0]; if (f) { onChange(f); setUrl(URL.createObjectURL(f)); } }} />
    </label>
  );
}
export function AmountInput({ value, onChange, autoFocus }) {
  return <input className="amount" inputMode="decimal" placeholder="0.000" value={value} autoFocus={autoFocus}
    onChange={(e) => { const v = e.target.value.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^0-9.]/g, ''); if (/^\d*\.?\d{0,3}$/.test(v)) onChange(v); }} />;
}
export function waLink(text, phone) { return `https://wa.me/${phone || ''}?text=${encodeURIComponent(text)}`; }
export function WaButton({ phone, text, label = 'واتساب' }) {
  if (!phone) return null;
  return <a className="btn sm g" href={waLink(text, phone)} target="_blank" onClick={(e) => e.stopPropagation()}>💬 {label}</a>;
}
