import { useEffect, useMemo, useState } from 'react';
import { useHouse } from '../App';
import { supabase } from '../lib/supabase';
import { computeBalances } from '../lib/balances';
import { fmt } from '../lib/money';
import { Avatar, Header, Sheet, waLink, WaButton } from '../lib/ui';
import { normalizePhone, prettyPhone } from '../lib/phone';

export default function Members() {
  const { house, members, active, me, isAdmin, data, reload, session } = useHouse();
  const [edit, setEdit] = useState(null);
  const [copied, setCopied] = useState(false);
  const { balances } = useMemo(() => computeBalances(members, data.expenses, data.splits, data.settlements), [members, data]);
  const link = `${location.origin}/#/join/${house.invite_code}`;
  const [funds, setFunds] = useState([]);
  useEffect(() => { supabase.from('funds').select('custodian').eq('house_id', house.id).then(({ data }) => setFunds(data || [])); }, [house.id]);
  const equal = active.every((m) => Number(m.rent_weight) === Number(active[0]?.rent_weight));
  const former = members.filter((m) => !m.active);
  return (
    <>
      <Header title="👥 الأعضاء" sub={`${house.name} · ${active.length} أعضاء`} />
      <div className="content">
        <div className="card" style={{ background: '#E9EEF6', boxShadow: 'none' }}>
          <div className="t" style={{ color: 'var(--navy)' }}>دعوة عضو جديد</div>
          <div className="s" style={{ marginBottom: 10 }}>أرسل الرابط، يسجل حساب وينضم مباشرة</div>
          <div className="row" style={{ gap: 8 }}>
            <a className="btn sm g" style={{ flex: 1 }} href={waLink(`انضم لسكننا "${house.name}" على سكني KWD لتقسيم المصاريف 🏠\n${link}`)} target="_blank">واتساب</a>
            <button className="btn sm" style={{ flex: 1 }} onClick={() => { navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>{copied ? 'تم النسخ ✓' : '🔗 نسخ الرابط'}</button>
          </div>
        </div>
        <div className="card" style={{ padding: '6px 16px' }}>
          {active.map((m) => { const b = balances[m.user_id] || 0; return (
            <button className="li" key={m.user_id} style={{ width: '100%', textAlign: 'right' }} onClick={() => (isAdmin || m.user_id === me.user_id) && setEdit({ ...m, rent_weight: String(m.rent_weight) })}>
              <Avatar m={m} />
              <div className="grow">
                <div className="t">{m.display_name}{m.user_id === me.user_id ? ' (أنت)' : ''} {m.role === 'admin' && <span className="pill pn">مدير</span>} {funds.some((f) => f.custodian === m.user_id) && <span className="pill pa">أمين الصندوق</span>}</div>
                <div className="s">{[house.rent_collector === m.user_id && 'محصّل الإيجار', m.room && `غرفة ${m.room}`].filter(Boolean).join(' · ') || ' '}</div>
                <div className="s" dir="ltr" style={{ textAlign: 'right' }}>{prettyPhone(m.phone)}</div>
              </div>
              <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
                <div className={b > 0 ? 'pos' : b < 0 ? 'neg' : 's'}>{fmt(b / 1000, { sign: true, cur: false })}</div>
                {m.user_id !== me.user_id && <WaButton phone={m.phone} text={`هلا ${m.display_name} 👋`} label="" />}
              </div>
            </button>); })}
        </div>
        <div className="sec">تقسيم الإيجار</div>
        <div className="card">
          <div className="row"><span className="t">التقسيم الحالي</span><span className="pill pn">{equal ? 'بالتساوي' : 'بنسب'}</span></div>
          <div className="s" style={{ marginTop: 6 }}>{isAdmin ? 'اضغط على أي عضو لتغيير نسبته (مثلاً الغرفة الكبيرة 1.5)' : 'المدير يحدد نسبة كل عضو'}</div>
        </div>
        {former.length > 0 && <div className="s" style={{ textAlign: 'center' }}>أعضاء سابقون: {former.map((m) => m.display_name).join('، ')}</div>}
        <button className="btn o" onClick={() => (location.hash = '/new')}>＋ إنشاء سكن آخر</button>
        <button className="link" onClick={() => supabase.auth.signOut()}>تسجيل خروج ({prettyPhone(me.phone)})</button>
      </div>
      {edit && <EditMember m={edit} me={me} isAdmin={isAdmin} balance={balances[edit.user_id] || 0} onClose={() => setEdit(null)} onDone={() => { setEdit(null); reload(); }} />}
    </>
  );
}

function EditMember({ m, me, isAdmin, balance, onClose, onDone }) {
  const [x, setX] = useState({ ...m, phone: m.phone || '' }); const [err, setErr] = useState('');
  async function save(patch = {}) {
    const phone = normalizePhone(x.phone);
    if (!phone) return setErr('رقم الهاتف غير صحيح');
    const row = { display_name: x.display_name.trim(), room: x.room || null, phone, ...(isAdmin ? { role: x.role, rent_weight: Number(x.rent_weight) || 1 } : {}), ...patch };
    const { error } = await supabase.from('members').update(row).eq('house_id', m.house_id).eq('user_id', m.user_id);
    error ? setErr(error.message.includes('only admin') ? 'هذا التعديل للمدير فقط' : error.message) : onDone();
  }
  async function remove() {
    if (balance !== 0 && !confirm(`رصيد ${m.display_name} ${fmt(balance / 1000, { sign: true })} غير مصفّى. إزالته على أي حال؟`)) return;
    if (balance === 0 && !confirm(`إزالة ${m.display_name} من السكن؟`)) return;
    save({ active: false });
  }
  return (
    <Sheet title={m.user_id === me.user_id ? 'بياناتي' : m.display_name} onClose={onClose}>
      <div><span className="lbl">الاسم</span><input className="inp" value={x.display_name} onChange={(e) => setX({ ...x, display_name: e.target.value })} /></div>
      <div><span className="lbl">رقم الهاتف (واتساب)</span><input className="inp" type="tel" dir="ltr" value={x.phone} onChange={(e) => setX({ ...x, phone: e.target.value })} /><div className="s" style={{ marginTop: 4 }}>رقم التذكير فقط، رقم الدخول ما يتغير</div></div>
      <div><span className="lbl">الغرفة</span><input className="inp" value={x.room || ''} onChange={(e) => setX({ ...x, room: e.target.value })} placeholder="مثلاً: 2" /></div>
      {isAdmin && <>
        <div className="row"><span className="lbl">نسبة الإيجار</span><input className="inp" style={{ width: 90, textAlign: 'center' }} inputMode="decimal" value={x.rent_weight} onChange={(e) => setX({ ...x, rent_weight: e.target.value.replace(/[^0-9.]/g, '') })} /></div>
        <div className="seg"><button className={x.role === 'member' ? 'on' : ''} onClick={() => setX({ ...x, role: 'member' })}>عضو</button><button className={x.role === 'admin' ? 'on' : ''} onClick={() => setX({ ...x, role: 'admin' })}>مدير</button></div>
      </>}
      {err && <div className="err">{err}</div>}
      <button className="btn" onClick={() => save()}>حفظ</button>
      {isAdmin && m.user_id !== me.user_id && <button className="btn o" style={{ color: 'var(--red)', borderColor: 'var(--red)' }} onClick={remove}>🚪 إزالة من السكن</button>}
    </Sheet>
  );
}
