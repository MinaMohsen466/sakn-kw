import { useEffect, useMemo, useState } from 'react';
import { useHouse } from '../App';
import { supabase } from '../lib/supabase';
import { ask, notify } from '../lib/dialog';
import { leaveStatement } from '../lib/leave';
import { fmt, monthLabel } from '../lib/money';
import { Avatar, Icon, Sheet, waLink } from '../lib/ui';

const ERRS = {
  owner: 'صاحب السكن ما يقدر يطلع منه.',
  rent_collector: 'هذا العضو هو محصّل الإيجار. غيّر المحصّل من إعدادات الإيجار أول.',
  custodian: 'هذا العضو أمين الصندوق. غيّر الأمين من صفحة الصندوق أول.',
  'not allowed': 'ما عندك صلاحية لهذا الإجراء.',
};

// Final statement + leaving the house. Used by the member themselves (حسابي) and by an admin (السكن).
export default function LeaveSheet({ m, onClose, onDone }) {
  const { house, members, active, me, data, rentFor, rentExempt, nameOf, houses } = useHouse();
  const self = m.user_id === me.user_id;
  const [rentPays, setRentPays] = useState(null);
  const [funds, setFunds] = useState([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    supabase.from('rent_payments').select('*').eq('house_id', house.id).then(({ data }) => setRentPays(data || []));
    supabase.from('funds').select('custodian').eq('house_id', house.id).then(({ data }) => setFunds(data || []));
  }, [house.id]);
  const st = useMemo(() => rentPays && leaveStatement({ uid: m.user_id, house, members, active, data, rentPays, rentFor, rentExempt }), [rentPays, m.user_id, house, members, active, data, rentFor, rentExempt]);

  const who = self ? 'أنت' : m.display_name;
  const blockers = [
    house.created_by === m.user_id && (self ? 'أنت صاحب السكن، وصاحب السكن ما يقدر يطلع منه.' : ERRS.owner),
    house.rent_collector === m.user_id && `${who} ${self ? 'محصّل' : 'هو محصّل'} الإيجار. لازم يتغيّر المحصّل من إعدادات الإيجار قبل الخروج.`,
    funds.some((f) => f.custodian === m.user_id) && `${who} ${self ? 'أمين' : 'هو أمين'} الصندوق. لازم يتغيّر الأمين من صفحة الصندوق قبل الخروج.`,
  ].filter(Boolean);

  if (!st) return <Sheet title={self ? 'الخروج من السكن' : `خروج ${m.display_name}`} onClose={onClose}><div className="s" style={{ textAlign: 'center' }}>جاري الحساب...</div></Sheet>;

  const b = st.balance;
  const balText = b > 0 ? `${self ? 'لك' : 'له'} ${fmt(b / 1000)} عند السكن` : b < 0 ? `${self ? 'عليك' : 'عليه'} ${fmt(-b / 1000)} للسكن` : 'مصفّى، لا له ولا عليه';
  const statement = [
    `كشف حساب نهائي · ${m.display_name} 🏠`, house.name, '',
    `المصاريف والتسويات: ${b > 0 ? 'له' : b < 0 ? 'عليه' : 'مصفّى'}${b ? ' ' + fmt(Math.abs(b) / 1000) : ''}`,
    ...st.transfers.map((t) => t.from === m.user_id ? `• يدفع لـ${nameOf(t.to)}: ${fmt(t.fils / 1000)}` : `• يستلم من ${nameOf(t.from)}: ${fmt(t.fils / 1000)}`),
    st.rent.length ? `الإيجار غير المدفوع: ${fmt(st.rentDue / 1000)}` : 'الإيجار: مدفوع ✓',
    ...st.rent.map((r) => `• ${monthLabel(r.month)}: ${fmt(r.share / 1000)}${r.status === 'pending' ? ' (بانتظار التأكيد)' : ''}`),
  ].join('\n');

  async function leave() {
    const warn = st.clean ? '' : '\n\nالحساب مو مصفّى بالكامل. الأفضل تصفّون قبل الخروج، لأن بعد الخروج ما يقدر يدخل السكن يأكد أي تحويل.';
    const q = self ? `متأكد تبي تطلع من ${house.name}؟${warn}` : `تسجيل خروج ${m.display_name} من السكن؟${warn}`;
    if (!await ask(q, { danger: true, ok: self ? 'اطلع' : 'تسجيل الخروج' })) return;
    setBusy(true);
    const { error } = await supabase.rpc('leave_house', { p_house: house.id, p_user: m.user_id, p_final: b / 1000, p_rent_due: st.rentDue / 1000 });
    setBusy(false);
    if (error) return notify(Object.entries(ERRS).find(([k]) => error.message.includes(k))?.[1] || error.message);
    if (self) {
      const next = (houses || []).find((h) => h.house_id !== house.id);
      if (next) localStorage.setItem('house', next.house_id); else localStorage.removeItem('house');
      location.hash = '/'; location.reload();
      return;
    }
    onDone();
  }

  return (
    <Sheet title={self ? 'الخروج من السكن' : `خروج ${m.display_name}`} onClose={onClose}>
      <div className="row" style={{ gap: 10, justifyContent: 'flex-start' }}>
        <Avatar m={m} />
        <div><div className="t">كشف الحساب النهائي</div><div className="s">قبل ما {self ? 'تطلع' : 'يطلع'}، هذا اللي {self ? 'لك وعليك' : 'له وعليه'}</div></div>
      </div>

      <div className="card">
        <div className="row"><span className="t">المصاريف والتسويات</span><span className={b > 0 ? 'pos' : b < 0 ? 'neg' : 's'} dir="ltr">{fmt(b / 1000, { sign: true, cur: false })}</span></div>
        <div className="s" style={{ marginTop: 4 }}>{balText}</div>
        {st.transfers.map((t, i) => (
          <div className="row" key={i} style={{ marginTop: 8 }}>
            <span className="s">{t.from === m.user_id ? `${self ? 'تدفع' : 'يدفع'} لـ${nameOf(t.to)}` : `${self ? 'تستلم' : 'يستلم'} من ${nameOf(t.from)}`}</span>
            <b>{fmt(t.fils / 1000)}</b>
          </div>
        ))}
        {house.settle_mode === 'pool' && b !== 0 && <div className="s" style={{ marginTop: 8 }}>التسوية من صفحة التسويات (الصندوق المشترك)</div>}
        {st.pendingSettle.length > 0 && <div className="banner pa" style={{ marginTop: 10 }}><Icon n="refresh" />{st.pendingSettle.length} تحويل بانتظار التأكيد، أكّدوه قبل الخروج</div>}
      </div>

      <div className="card">
        <div className="row"><span className="t">الإيجار</span>{st.rent.length ? <span className="neg">{fmt(st.rentDue / 1000)}</span> : <span className="pill pg">مدفوع ✓</span>}</div>
        {st.rent.map((r) => (
          <div className="row" key={r.month.toISOString()} style={{ marginTop: 8 }}>
            <span className="s">{monthLabel(r.month)}</span>
            <span className="row" style={{ gap: 6 }}>{r.status === 'pending' ? <span className="pill pa">بانتظار التأكيد</span> : <span className="pill pr">لم يدفع</span>}<b>{fmt(r.share / 1000)}</b></span>
          </div>
        ))}
        {st.rent.length > 0 && <div className="s" style={{ marginTop: 8 }}>يدفعها لمحصّل الإيجار {nameOf(house.rent_collector)}</div>}
      </div>

      {st.clean ? <div className="banner pg"><Icon n="check" />الحساب مصفّى بالكامل</div>
        : <div className="banner pa"><Icon n="alert" />الأفضل تصفّون الحساب قبل الخروج. بعد الخروج {self ? 'ما تقدر تدخل' : 'ما يقدر يدخل'} السكن، وأي تحويل {self ? 'لك' : 'له'} لازم يتأكد من طرفه.</div>}
      <div className="s">بعد الخروج: {self ? 'ما تنحسب' : 'ما ينحسب'} في الإيجار والمصاريف الجديدة، {self ? 'تنشال' : 'ينشال'} من جدول المهام والفواتير الثابتة، و{self ? 'مصاريفك' : 'مصاريفه'} القديمة تبقى في السجل.</div>

      {blockers.map((x) => <div className="err" key={x}>{x}</div>)}
      <a className="btn o" href={waLink(statement, self ? '' : m.phone)} target="_blank" rel="noreferrer"><Icon n="chat" />إرسال الكشف على الواتساب</a>
      <button className="btn r" disabled={busy || blockers.length > 0} onClick={leave}><Icon n="door" />{busy ? '...' : self ? 'الخروج من السكن' : 'تسجيل الخروج من السكن'}</button>
    </Sheet>
  );
}
