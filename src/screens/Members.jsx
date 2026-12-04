import { signOut } from '../lib/push';
import { ask, notify } from '../lib/dialog';
import { useEffect, useMemo, useState } from 'react';
import { useHouse } from '../App';
import { supabase } from '../lib/supabase';
import { houseState } from '../lib/balances';
import { fmt, shortDate, toFils } from '../lib/money';
import { Avatar, defaultPerms, Header, Icon, PermsEditor, PERMS, permOf, Sheet, waLink, WaButton } from '../lib/ui';
import { normalizePhone, prettyPhone } from '../lib/phone';
import LeaveSheet from './Leave';
import { AwayCard } from '../lib/awaycard';
import { isAway } from '../lib/away';

const ERRS = {
  has_account: 'هذا الرقم عنده حساب في التطبيق من قبل. أرسل له رابط الدعوة عشان ينضم بنفسه، وبعدها توافق عليه من هنا.',
  other_houses: 'ما تقدر تعيد تعيين كلمة سر هذا العضو لأنه عضو في سكن ثاني. يقدر يغيّرها بنفسه من صفحة حسابي.',
  'admin only': 'هذا الإجراء للمدير فقط',
};
async function adminCall(body) {
  const { data, error } = await supabase.functions.invoke('admin-members', { body });
  if (error) {
    let msg = error.message;
    try { const j = await error.context.json(); msg = ERRS[j.code] || ERRS[j.error] || j.error || msg; } catch { /* keep generic message */ }
    throw new Error(msg);
  }
  return data;
}
const credsText = (name, phone, pw) =>
  `هلا ${name} 👋\nضفتك في تطبيق سكني لمصاريف السكن.\nالرابط: ${location.origin}\nرقم الدخول: ${phone}\nكلمة السر المؤقتة: ${pw}\nأول ما تدخل بيطلب منك تختار كلمة سر جديدة عشان يتفعّل حسابك.`;

export default function Members() {
  const { house, members, active, me, isAdmin, isOwner, data, reload } = useHouse();
  const [edit, setEdit] = useState(null);
  const [leaving, setLeaving] = useState(null);
  const [adding, setAdding] = useState(false);
  const [creds, setCreds] = useState(null);
  const [copied, setCopied] = useState(false);
  const { balances } = useMemo(() => houseState(members, data), [members, data]);
  const link = `${location.origin}/#/join/${house.invite_code}`;
  const [funds, setFunds] = useState([]);
  useEffect(() => { supabase.from('funds').select('custodian').eq('house_id', house.id).then(({ data }) => setFunds(data || [])); }, [house.id]);
  const equal = active.every((m) => Number(m.rent_weight) === Number(active[0]?.rent_weight));
  const former = members.filter((m) => !m.active && !m.pending);
  const pending = members.filter((m) => m.pending);
  async function decide(m, ok) {
    if (!ok && !await ask(`رفض طلب ${m.display_name}؟`, { danger: true, ok: 'رفض' })) return;
    const { error } = await supabase.from('members').update(ok ? { active: true, pending: false } : { pending: false }).eq('house_id', house.id).eq('user_id', m.user_id);
    if (error) return notify(error.message);
    reload();
  }
  async function newLink() {
    if (!await ask('تغيير رابط الدعوة؟ الرابط القديم بيوقف، وأي أحد عنده الرابط القديم ما يقدر ينضم.', { ok: 'تغيير' })) return;
    const code = Array.from(crypto.getRandomValues(new Uint32Array(12)), (n) => 'abcdefghjkmnpqrstuvwxyz23456789'[n % 31]).join('');
    const { error } = await supabase.from('houses').update({ invite_code: code }).eq('id', house.id);
    if (error) return notify(error.message);
    reload(); notify('تم تغيير الرابط ✓');
  }
  return (
    <>
      <Header title="السكن" icon="users" sub={`${house.name} · ${active.length} أعضاء`} right={<div className="row" style={{ gap: 6 }}>{isOwner && <a className="ic icl" href="#/admin" aria-label="لوحة الأدمن"><Icon n="sliders" /></a>}{isAdmin && <button className="ic icl" onClick={() => setAdding(true)} aria-label="إضافة عضو"><Icon n="plus" /></button>}</div>} />
      <div className="content">
        <div className="card qa" style={{ padding: '14px 8px' }}>
          <a href="#/fund"><i><Icon n="wallet" /></i>الصندوق</a>
          <a href="#/settle"><i><Icon n="refresh" /></i>التسويات</a>
          <a href="#/bills"><i><Icon n="file" /></i>الفواتير</a>
          <a href="#/docs"><i><Icon n="archive" /></i>الأوراق</a>
        </div>
        <a className="card row admin-entry" href="#/shopping">
          <div className="row" style={{ gap: 12 }}><span className="ico hl"><Icon n="cart" /></span><div><div className="t">قائمة المشتريات</div><div className="s">اللي ناقص بالبيت، ومين اشتراه</div></div></div>
          <Icon n="chevL" />
        </a>
        {house.pets_mode && house.pets_mode !== 'off' && (
          <a className="card row admin-entry" href="#/pet">
            <div className="row" style={{ gap: 12 }}><span className="ico hl"><Icon n="paw" /></span><div><div className="t">{house.pets_mode === 'house' ? 'قطّة السكن' : 'قطط السكن'}</div><div className="s">أكّل، العب، لبّس، وزيارات</div></div></div>
            <Icon n="chevL" />
          </a>
        )}
        {isOwner && (
          <a className="card row admin-entry" href="#/admin">
            <div className="row" style={{ gap: 12 }}><span className="ico hl"><Icon n="sliders" /></span><div><div className="t">لوحة الأدمن</div><div className="s">نوع التسوية، مين يقفل الحساب، المدراء</div></div></div>
            <Icon n="chevL" />
          </a>
        )}
        {isAdmin && (
          <div className="card">
            <div className="t" style={{ color: 'var(--g8)' }}>إضافة عضو</div>
            <div className="s" style={{ marginBottom: 10 }}>أضفه بالاسم ورقم الهاتف، وأرسل له بيانات الدخول على الواتساب</div>
            <button className="btn l sm" style={{ width: '100%' }} onClick={() => setAdding(true)}><Icon n="plus" />إضافة عضو جديد</button>
            <div className="row" style={{ marginTop: 10, gap: 8 }}>
              <span className="s">أو رابط دعوة:</span>
              <button className="link s" onClick={() => { navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>{copied ? 'تم النسخ ✓' : <><Icon n="copy" /> نسخ الرابط</>}</button>
              <button className="link s" onClick={newLink}><Icon n="refresh" /> تغيير الرابط</button>
            </div>
            <div className="s" style={{ marginTop: 6 }}>اللي ينضم بالرابط ما يدخل السكن إلا بعد ما توافق عليه.</div>
          </div>
        )}
        {isAdmin && pending.length > 0 && (
          <div className="card" style={{ border: '1.5px solid var(--lime2)' }}>
            <div className="t" style={{ color: 'var(--g8)', marginBottom: 6 }}>طلبات انضمام ({pending.length})</div>
            {pending.map((m) => (
              <div className="li" key={m.user_id}>
                <Avatar m={m} />
                <div className="grow"><div className="s" dir="ltr" style={{ textAlign: 'right' }}>{prettyPhone(m.phone)}</div></div>
                <button className="btn sm l" onClick={() => decide(m, true)}><Icon n="check" />قبول</button>
                <button className="btn sm o" style={{ color: 'var(--red)' }} onClick={() => decide(m, false)}>رفض</button>
              </div>
            ))}
          </div>
        )}
        <div className="card" style={{ padding: '6px 16px' }}>
          {active.map((m) => { const b = balances[m.user_id] || 0; return (
            <button className="li" key={m.user_id} style={{ width: '100%', textAlign: 'right' }} onClick={() => m.user_id === me.user_id ? (location.hash = '/account') : isAdmin && (m.user_id !== house.created_by || isOwner) && setEdit({ ...m, rent_weight: String(m.rent_weight) })}>
              <Avatar m={m} />
              <div className="grow">
                <div className="row" style={{ justifyContent: 'flex-start', gap: 4, flexWrap: 'wrap' }}>{m.user_id === me.user_id && <span className="pill pn">أنت</span>}{m.user_id === house.created_by ? <span className="pill pl">أدمن</span> : m.role === 'admin' && <span className="pill pl">مدير</span>}{m.away_since && <span className="pill pa">{isAway(m) ? 'مسافر' : 'بيسافر'}</span>}{m.verified_at === null && <span className="pill pa">بانتظار التفعيل</span>}{funds.some((f) => f.custodian === m.user_id) && <span className="pill pa">أمين الصندوق</span>}{isAdmin && m.role !== 'admin' && PERMS.filter((p) => !p.def && permOf(m, p.k)).map((p) => <span key={p.k} className="pill pn">{p.label}</span>)}{isAdmin && m.role !== 'admin' && !permOf(m, 'add_expense') && <span className="pill pr">بدون مصاريف</span>}</div>
                <div className="s">{[house.rent_collector === m.user_id && 'محصّل الإيجار', m.room && `غرفة ${m.room}`].filter(Boolean).join(' · ') || ' '}</div>
                <div className="s" dir="ltr" style={{ textAlign: 'right' }}>{prettyPhone(m.phone)}</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
                <div className={b > 0 ? 'pos' : b < 0 ? 'neg' : 's'} dir="ltr">{fmt(b / 1000, { sign: true, cur: false })}</div>
                {m.user_id !== me.user_id && <WaButton phone={m.phone} text={`هلا ${m.display_name} 👋`} label="" />}
              </div>
            </button>); })}
        </div>
        <div className="sec">تقسيم الإيجار</div>
        <div className="card">
          <div className="row"><span className="t">التقسيم الحالي</span><span className="pill pn">{equal ? 'بالتساوي' : 'بنسب'}</span></div>
          <div className="s" style={{ marginTop: 6 }}>{isAdmin ? 'اضغط على أي عضو لتغيير نسبته (مثلاً الغرفة الكبيرة 1.5)' : 'المدير يحدد نسبة كل عضو'}</div>
        </div>
        {former.length > 0 && <>
          <div className="sec">أعضاء سابقون</div>
          <div className="card" style={{ padding: '6px 16px' }}>
            {former.map((m) => { const fb = toFils(m.final_balance), rd = toFils(m.rent_due), now = balances[m.user_id] || 0; return (
              <div className="li" key={m.user_id}>
                <Avatar m={m} />
                <div className="grow">
                  <div className="t">{m.display_name}</div>
                  <div className="s">{m.left_at ? `طلع ${shortDate(m.left_at)}` : 'عضو سابق'}{m.left_at && (fb || rd) ? ` · وقت الخروج: ${[fb && (fb > 0 ? 'له ' : 'عليه ') + fmt(Math.abs(fb) / 1000), rd && 'إيجار ' + fmt(rd / 1000)].filter(Boolean).join('، ')}` : ''}</div>
                </div>
                <div className={now > 0 ? 'pos' : now < 0 ? 'neg' : 's'} dir="ltr">{now ? fmt(now / 1000, { sign: true, cur: false }) : '✓'}</div>
              </div>); })}
          </div>
        </>}
        <button className="btn o" onClick={() => (location.hash = '/new')}><Icon n="plus" />إنشاء سكن آخر</button>
        <button className="link" onClick={signOut}>تسجيل خروج ({prettyPhone(me.phone)})</button>
      </div>
      {adding && <AddMember house={house} onClose={() => setAdding(false)} onDone={(c) => { setAdding(false); reload(); if (c) setCreds(c); }} />}
      {edit && <EditMember m={edit} me={me} house={house} isAdmin={isAdmin} onLeave={() => { setLeaving(members.find((x) => x.user_id === edit.user_id)); setEdit(null); }} onCreds={setCreds} onClose={() => setEdit(null)} onDone={() => { setEdit(null); reload(); }} />}
      {leaving && <LeaveSheet m={leaving} onClose={() => setLeaving(null)} onDone={() => { setLeaving(null); reload(); notify(`تم تسجيل خروج ${leaving.display_name} ✓`); }} />}
      {creds && (
        <Sheet title="بيانات الدخول" onClose={() => setCreds(null)}>
          <div className="card" style={{ textAlign: 'center' }}>
            <div className="t">{creds.name}</div>
            <div className="s" dir="ltr">{prettyPhone(creds.phone)}</div>
            <div className="lbl" style={{ marginTop: 12 }}>كلمة السر المؤقتة</div>
            <div className="big" dir="ltr" style={{ color: 'var(--navy)', letterSpacing: 4 }}>{creds.pw}</div>
          </div>
          <div className="banner pa">أرسلها له الحين، ما راح تظهر مرة ثانية. يقدر يغيّرها من "بياناتي".</div>
          <a className="btn g" href={waLink(credsText(creds.name, creds.phone, creds.pw), creds.phone)} target="_blank"><Icon n="chat" />إرسال على الواتساب</a>
        </Sheet>
      )}
    </>
  );
}

function AddMember({ house, onClose, onDone }) {
  const [x, setX] = useState({ display_name: '', phone: '', room: '', email: '', role: 'member', perms: defaultPerms() });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function save() {
    const phone = normalizePhone(x.phone);
    if (!x.display_name.trim()) return setErr('اكتب الاسم');
    if (!phone) return setErr('رقم الهاتف غير صحيح');
    setBusy(true); setErr('');
    try {
      const r = await adminCall({ action: 'add', house_id: house.id, display_name: x.display_name.trim(), phone, room: x.room.trim() || null, email: x.email.trim() || null, role: x.role, perms: x.perms });
      onDone(r.temp_password ? { name: x.display_name.trim(), phone, pw: r.temp_password } : null);
    } catch (e) { setErr(e.message === 'admin only' ? 'الإضافة للمدير فقط' : e.message); setBusy(false); }
  }
  return (
    <Sheet title="إضافة عضو" onClose={onClose}>
      <div><span className="lbl">الاسم</span><input className="inp" value={x.display_name} onChange={(e) => setX({ ...x, display_name: e.target.value })} placeholder="اسمك" /></div>
      <div><span className="lbl">رقم الهاتف (واتساب) · إجباري</span><input className="inp" type="tel" dir="ltr" value={x.phone} onChange={(e) => setX({ ...x, phone: e.target.value })} placeholder="5000 1234" /></div>
      <div><span className="lbl">الغرفة (اختياري)</span><input className="inp" value={x.room} onChange={(e) => setX({ ...x, room: e.target.value })} /></div>
      <div><span className="lbl">الإيميل (اختياري)</span><input className="inp" type="email" dir="ltr" value={x.email} onChange={(e) => setX({ ...x, email: e.target.value })} /></div>
      <PermsEditor role={x.role} perms={x.perms} onChange={(v) => setX({ ...x, ...v })} />
      {err && <div className="err">{err}</div>}
      <button className="btn l" disabled={busy} onClick={save}>{busy ? '...' : 'إضافة'}</button>
    </Sheet>
  );
}

function EditMember({ m, me, house, isAdmin, onLeave, onCreds, onClose, onDone }) {
  const [x, setX] = useState({ ...m, phone: m.phone || '', email: m.email || '', perms: { ...defaultPerms(), ...(m.perms || {}) } });
  const [pw, setPw] = useState('');
  const [err, setErr] = useState(''); const [msg, setMsg] = useState('');
  const self = m.user_id === me.user_id;
  async function save(patch = {}) {
    const phone = normalizePhone(x.phone);
    if (!phone) return setErr('رقم الهاتف غير صحيح');
    const row = { display_name: x.display_name.trim(), room: x.room || null, phone, email: x.email.trim() || null, ...(isAdmin ? { role: x.role, rent_weight: Number(x.rent_weight) || 1, perms: x.perms } : {}), ...patch };
    const { error } = await supabase.from('members').update(row).eq('house_id', m.house_id).eq('user_id', m.user_id);
    error ? setErr(error.message.includes('only admin') ? 'هذا التعديل للمدير فقط' : error.message) : onDone();
  }
  async function changePw() {
    if (pw.length < 8) return setErr('كلمة السر لازم 8 أحرف على الأقل');
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) setErr(error.message); else { setPw(''); setErr(''); setMsg('تم تغيير كلمة السر ✓'); }
  }
  async function resetPw() {
    if (!await ask(`إعادة تعيين كلمة سر ${m.display_name}؟\nبيطلع له كلمة سر مؤقتة جديدة.`, { ok: 'إعادة تعيين' })) return;
    try { const r = await adminCall({ action: 'reset_password', house_id: house.id, user_id: m.user_id }); onClose(); onCreds({ name: m.display_name, phone: m.phone, pw: r.temp_password }); }
    catch (e) { setErr(e.message); }
  }
  return (
    <Sheet title={self ? 'بياناتي' : m.display_name} onClose={onClose}>
      <div><span className="lbl">الاسم</span><input className="inp" value={x.display_name} onChange={(e) => setX({ ...x, display_name: e.target.value })} /></div>
      <div><span className="lbl">رقم الهاتف (واتساب)</span><input className="inp" type="tel" dir="ltr" value={x.phone} onChange={(e) => setX({ ...x, phone: e.target.value })} /><div className="s" style={{ marginTop: 4 }}>رقم التذكير فقط، رقم الدخول ما يتغير</div></div>
      <div><span className="lbl">الإيميل (اختياري)</span><input className="inp" type="email" dir="ltr" value={x.email} onChange={(e) => setX({ ...x, email: e.target.value })} /></div>
      <div><span className="lbl">الغرفة</span><input className="inp" value={x.room || ''} onChange={(e) => setX({ ...x, room: e.target.value })} placeholder="مثلاً: 2" /></div>
      {isAdmin && <>
        <div className="row"><span className="lbl">نسبة الإيجار</span><input className="inp" style={{ width: 90, textAlign: 'center' }} inputMode="decimal" value={x.rent_weight} onChange={(e) => setX({ ...x, rent_weight: e.target.value.replace(/[^0-9.]/g, '') })} /></div>
        {!self && <PermsEditor role={x.role} perms={x.perms} onChange={(v) => setX({ ...x, ...v })} />}
      </>}
      {err && <div className="err">{err}</div>}
      {msg && <div className="banner pg">{msg}</div>}
      <button className="btn l" onClick={() => save()}>حفظ</button>
      {self && <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span className="lbl">تغيير كلمة السر</span>
        <input className="inp" type="password" dir="ltr" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" placeholder="كلمة سر جديدة" />
        <button className="btn sm o" style={{ width: '100%' }} onClick={changePw}>تغيير</button>
      </div>}
      {isAdmin && !self && <AwayCard m={m} onSaved={onDone} />}
      {isAdmin && !self && <button className="btn o" onClick={resetPw}><Icon n="key" />إعادة تعيين كلمة السر</button>}
      {isAdmin && !self && <button className="btn o" style={{ color: 'var(--red)' }} onClick={onLeave}><Icon n="door" />خروج من السكن (كشف حساب نهائي)</button>}
    </Sheet>
  );
}
