import { useState } from 'react';
import { Icon } from './icons';
export { Icon };
const COLORS = ['linear-gradient(135deg,#1B6B52,#0E3B2E)', 'linear-gradient(135deg,#8B6CE0,#5B3FB8)', 'linear-gradient(135deg,#F0A04A,#C8701E)', 'linear-gradient(135deg,#3DB5C0,#1F7F8A)', 'linear-gradient(135deg,#E06C9A,#B03A6A)', 'linear-gradient(135deg,#5BAF5F,#2F7F3A)', 'linear-gradient(135deg,#E07A5A,#B04A2E)', 'linear-gradient(135deg,#6F86E8,#3F55C0)'];
export function colorFor(id = '') { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLORS[h % COLORS.length]; }
export const firstName = (n = '') => n.trim().split(/\s+/)[0] || '؟';
// Name badge: shows the member's first name instead of a single letter
export function Avatar({ m, size, style }) {
  const cls = size === 'lg' ? ' lg' : size === 'sm' || (typeof size === 'number' && size < 32) ? ' sm' : '';
  return <span className={'av' + cls} style={style} title={m?.display_name}>{firstName(m?.display_name)}</span>;
}
const GEMS = {
  gem: (u) => <><polygon points="60,0 100,30 85,110 35,110 20,30" fill={`url(#${u}b)`} /><polygon points="60,0 20,30 60,45" fill={`url(#${u}a)`} /><polygon points="60,0 100,30 60,45" fill={`url(#${u}c)`} /><polygon points="20,30 60,45 35,110" fill={`url(#${u}a)`} opacity=".7" /><polygon points="100,30 60,45 85,110" fill={`url(#${u}b)`} /><polygon points="60,45 35,110 85,110" fill={`url(#${u}c)`} opacity=".8" /></>,
  gem2: (u) => <><polygon points="50,0 95,50 50,100 5,50" fill={`url(#${u}b)`} /><polygon points="50,0 5,50 50,40" fill={`url(#${u}a)`} /><polygon points="50,0 95,50 50,40" fill={`url(#${u}c)`} /><polygon points="5,50 50,40 50,100" fill={`url(#${u}c)`} opacity=".6" /><polygon points="95,50 50,40 50,100" fill={`url(#${u}a)`} opacity=".8" /></>,
};
let gemN = 0;
// Decorative crystal shape
export function Crystal({ kind = 'gem', size = 120, style }) {
  const [u] = useState(() => 'cg' + (gemN++));
  return (
    <svg className="crystal" width={size} height={size} viewBox={kind === 'gem' ? '0 0 120 120' : '0 0 100 100'} style={style} aria-hidden="true">
      <defs>
        <linearGradient id={u + 'a'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#E9FFC2" stopOpacity=".95" /><stop offset="1" stopColor="#7FD39B" stopOpacity=".25" /></linearGradient>
        <linearGradient id={u + 'b'} x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" stopOpacity=".75" /><stop offset="1" stopColor="#9FE3C0" stopOpacity=".15" /></linearGradient>
        <linearGradient id={u + 'c'} x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#C6F36B" stopOpacity=".7" /><stop offset="1" stopColor="#ffffff" stopOpacity=".1" /></linearGradient>
      </defs>
      {GEMS[kind](u)}
    </svg>
  );
}
export const CATEGORIES = [
  { id: 'groceries', label: 'مشتريات', icon: 'cart' },
  { id: 'food', label: 'أكل', icon: 'utensils' },
  { id: 'cleaning', label: 'منظفات', icon: 'bottle' },
  { id: 'maintenance', label: 'صيانة', icon: 'wrench' },
  { id: 'bills', label: 'فواتير', icon: 'bulb' },
  { id: 'internet', label: 'إنترنت', icon: 'globe' },
  { id: 'cleaner', label: 'تنظيف', icon: 'broom' },
  { id: 'other', label: 'أخرى', icon: 'plus' },
];
export const catOf = (id) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[CATEGORIES.length - 1];
export function Header({ title, icon, sub, onBack, right }) {
  return (
    <div className="hdr sticky">
      {onBack && <button className="ic icl" onClick={onBack} aria-label="رجوع"><Icon n="back" /></button>}
      <div style={{ flex: 1 }}><h1>{icon && <Icon n={icon} />}{title}</h1>{sub && <div className="sub">{sub}</div>}</div>
      {right}
    </div>
  );
}
export function Sheet({ title, onClose, children }) {
  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ marginBottom: 12 }}><h2>{title}</h2><button className="ic icl" onClick={onClose} aria-label="إغلاق"><Icon n="x" /></button></div>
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
        {url ? <img src={url} className="receipt" style={{ objectFit: 'cover' }} /> : <div className="receipt"><Icon n="camera" /></div>}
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
  return <a className="btn sm wa" href={waLink(text, phone)} target="_blank" onClick={(e) => e.stopPropagation()}><Icon n="chat" />{label}</a>;
}

export const CatIcon = ({ id }) => <Icon n={id === '__rent' ? 'key' : catOf(id).icon} />;

// Member permissions (admins have all of them)
export const PERMS = [
  { k: 'add_expense', label: 'يضيف مصاريف', hint: 'يسجل اللي اشتراه، ويكون هو الدافع', def: true },
  { k: 'pay_for_others', label: 'يختار من دفع', hint: 'يسجل مصروف باسم عضو ثاني', def: false },
  { k: 'edit_bills', label: 'يعدّل الفواتير الثابتة', hint: 'إضافة وحذف الإنترنت والكهرباء...', def: false },
  { k: 'manage_fund', label: 'ينشئ صندوق', hint: 'إنشاء صندوق جديد وتعبئته', def: false },
  { k: 'upload_docs', label: 'يرفع أوراق السكن', hint: 'الكل يشوف ويطبع، الرفع بس لمن عنده الصلاحية', def: false },
];
export const defaultPerms = () => Object.fromEntries(PERMS.map((p) => [p.k, p.def]));
export const permOf = (m, k) => m?.role === 'admin' || (m?.perms?.[k] ?? PERMS.find((p) => p.k === k)?.def ?? false);
export function PermsEditor({ role, perms, onChange }) {
  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <span className="lbl" style={{ margin: 0 }}>الدور</span>
      <div className="seg">
        <button type="button" className={role !== 'admin' ? 'on' : ''} onClick={() => onChange({ role: 'member', perms })}>عضو</button>
        <button type="button" className={role === 'admin' ? 'on' : ''} onClick={() => onChange({ role: 'admin', perms })}>مدير</button>
      </div>
      {role === 'admin' ? <div className="s">المدير يقدر يسوي كل شي: الإيجار، الأعضاء، الصلاحيات، الصندوق، الأوراق.</div> : <>
        <span className="lbl" style={{ margin: '4px 0 0' }}>الصلاحيات</span>
        {PERMS.map((p) => (
          <label key={p.k} className="row" style={{ gap: 10, alignItems: 'flex-start', cursor: 'pointer' }}>
            <div className="grow"><div className="t" style={{ fontSize: 14 }}>{p.label}</div><div className="s">{p.hint}</div></div>
            <input type="checkbox" className="chk" checked={!!(perms?.[p.k] ?? p.def)} onChange={(e) => onChange({ role, perms: { ...defaultPerms(), ...perms, [p.k]: e.target.checked } })} />
          </label>
        ))}
      </>}
    </div>
  );
}
