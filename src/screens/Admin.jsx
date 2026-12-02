import { useState } from 'react';
import { useHouse, go } from '../App';
import { supabase } from '../lib/supabase';
import { ask, notify } from '../lib/dialog';
import { Avatar, Header, Icon, Sheet } from '../lib/ui';

// Owner (أدمن) control panel: house-wide choices that only the house's creator can change.
export default function Admin() {
  const { house, active, me, isOwner, data, reload } = useHouse();
  const [busy, setBusy] = useState(false);
  const [wipe, setWipe] = useState(null); // 'data' | 'house'
  if (!isOwner) return <><Header title="لوحة الأدمن" onBack={() => history.back()} /><div className="content"><div className="card empty">هذي الصفحة للأدمن (صاحب السكن) بس</div></div></>;
  const openPeriods = (data.periods || []).filter((p) => p.status === 'open').length;

  async function set(patch, msg) {
    if (msg && !await ask(msg)) return;
    setBusy(true);
    const { error } = await supabase.from('houses').update(patch).eq('id', house.id);
    if (error) notify(error.message);
    await reload(); setBusy(false);
  }
  async function setRole(m, role) {
    if (role === 'admin' && !await ask(`تخلي ${m.display_name} مدير؟\nالمدير يقدر يدير الأعضاء والإيجار والمصاريف، ويأكد الدفعات.`)) return;
    const { error } = await supabase.from('members').update({ role }).eq('house_id', house.id).eq('user_id', m.user_id);
    if (error) notify(error.message);
    reload();
  }
  function mode(m) {
    if (m === house.settle_mode) return;
    if (m === 'direct' && openPeriods) return notify('في تسوية بالإجمالي مفتوحة. أنهها أول من صفحة التسويات، بعدين غيّر النوع.');
    set({ settle_mode: m }, m === 'pool'
      ? 'نحوّل التسوية لـ"بالإجمالي"؟\nكل واحد بيشوف كم له أو عليه بس، والمدير يقفل الحساب ويطلع التسوية.'
      : 'نرجع للتسوية المباشرة؟\nكل واحد يدفع للي دفع عنه.');
  }

  return (
    <>
      <Header title="لوحة الأدمن" icon="sliders" sub={house.name} onBack={() => history.back()} />
      <div className="content">
        <div className="banner info"><Icon n="lock" />انت الأدمن لأنك أنشأت السكن. المدراء ما يقدرون يغيّرون دورك أو هالإعدادات.</div>

        <div className="sec">نوع التسوية</div>
        <div className="card admin-opts">
          <button className={house.settle_mode === 'direct' ? 'on' : ''} disabled={busy} onClick={() => mode('direct')}>
            <span className="ico"><Icon n="users" /></span>
            <span className="grow"><span className="t">مباشرة</span><span className="s">كل واحد يدفع للي دفع عنه، والمستلم يأكد</span></span>
            <span className="radio" />
          </button>
          <button className={house.settle_mode === 'pool' ? 'on' : ''} disabled={busy} onClick={() => mode('pool')}>
            <span className="ico"><Icon n="coins" /></span>
            <span className="grow"><span className="t">بالإجمالي</span><span className="s">كل واحد له أو عليه بس. المدير يقفل الحساب، واللي عليه يدفع مع صورة والمدير يأكد</span></span>
            <span className="radio" />
          </button>
        </div>

        <div className="sec">مين يقفل الحساب وينهي التسوية</div>
        <div className="seg">
          <button className={house.close_by === 'owner' ? 'on' : ''} disabled={busy} onClick={() => house.close_by !== 'owner' && set({ close_by: 'owner' })}>الأدمن بس</button>
          <button className={house.close_by !== 'owner' ? 'on' : ''} disabled={busy} onClick={() => house.close_by === 'owner' && set({ close_by: 'admins' })}>الأدمن والمدراء</button>
        </div>

        <div className="sec">إثبات الدفع</div>
        <button className="card row" style={{ width: '100%', textAlign: 'right' }} disabled={busy} onClick={() => set({ require_proof: !house.require_proof })}>
          <div className="grow"><div className="t">صورة الإيصال إلزامية</div><div className="s">لو الدفع تحويل بنكي لازم يرفق لقطة الشاشة. الكاش ما يحتاج.</div></div>
          <span className={'switch' + (house.require_proof ? ' on' : '')}><i /></span>
        </button>

        <div className="sec">المهام</div>
        <button className="card row" style={{ width: '100%', textAlign: 'right' }} disabled={busy} onClick={() => set({ show_chores: !house.show_chores })}>
          <div className="grow"><div className="t">جدول التنظيف والطبخ</div><div className="s">يظهر "المهام" في الرئيسية، وكل واحد يشوف دوره اليوم</div></div>
          <span className={'switch' + (house.show_chores ? ' on' : '')}><i /></span>
        </button>
        {house.show_chores && <button className="btn o" onClick={() => go('/chores')}><Icon n="broom" />افتح المهام وأضف الجدول</button>}

        <div className="sec">القطط</div>
        <div className="seg">
          {[['off', 'مقفلة'], ['house', 'قطّة للسكن'], ['each', 'قطّة لكل شخص']].map(([k, l]) => (
            <button key={k} className={(house.pets_mode || 'off') === k ? 'on' : ''} disabled={busy} onClick={() => (house.pets_mode || 'off') !== k && set({ pets_mode: k })}>{l}</button>
          ))}
        </div>
        {house.pets_mode && house.pets_mode !== 'off' && <>
          {house.pets_mode === 'each' && <button className="card row" style={{ width: '100%', textAlign: 'right' }} disabled={busy} onClick={() => set({ pets_visits: !house.pets_visits })}>
            <div className="grow"><div className="t">الزيارات والهواش</div><div className="s">كل واحد يقدر يرسل قطّته لغيره، يلعبون ويتهاوشون وياكلون</div></div>
            <span className={'switch' + (house.pets_visits ? ' on' : '')}><i /></span>
          </button>}
          <button className="card row" style={{ width: '100%', textAlign: 'right' }} disabled={busy} onClick={() => set({ pets_mess: !house.pets_mess })}>
            <div className="grow"><div className="t">تبهدل الشاشة وتتخبّى</div><div className="s">أحياناً تفتح التطبيق تلقى الأزرار مبهدلة والقطّة متخبّية</div></div>
            <span className={'switch' + (house.pets_mess ? ' on' : '')}><i /></span>
          </button>
          <button className="btn o" onClick={() => go('/pet')}><Icon n="paw" />افتح القطط</button>
        </>}

        <div className="sec">المدراء</div>
        <div className="card" style={{ padding: '4px 14px' }}>
          {active.map((m) => (
            <div className="li" key={m.user_id}>
              <Avatar m={m} />
              <div className="grow" />
              {m.user_id === house.created_by ? <span className="pill pl">أدمن</span>
                : <div className="seg" style={{ padding: 3, width: 140 }}>
                  <button className={m.role !== 'admin' ? 'on' : ''} onClick={() => m.role === 'admin' && setRole(m, 'member')}>عضو</button>
                  <button className={m.role === 'admin' ? 'on' : ''} onClick={() => m.role !== 'admin' && setRole(m, 'admin')}>مدير</button>
                </div>}
            </div>
          ))}
        </div>
        <button className="btn o" onClick={() => go('/members')}><Icon n="sliders" />صلاحيات الأعضاء بالتفصيل</button>

        <div className="sec" style={{ color: 'var(--red)' }}>منطقة الخطر</div>
        <div className="card danger-zone">
          <button onClick={() => setWipe('data')}>
            <span className="ico"><Icon n="trash" /></span>
            <span className="grow"><span className="t">مسح كل بيانات السكن</span><span className="s">المصاريف، التسويات، الدردشة، الإيجار، الصندوق، الأوراق، المهام والقطط. يبقى السكن والأعضاء.</span></span>
          </button>
          <button onClick={() => setWipe('house')}>
            <span className="ico"><Icon n="alert" /></span>
            <span className="grow"><span className="t">حذف السكن نهائياً</span><span className="s">يحذف السكن بكل بياناته وأعضائه. ما يرجع.</span></span>
          </button>
          <button onClick={() => setWipe('all')}>
            <span className="ico"><Icon n="x" /></span>
            <span className="grow"><span className="t">حذف كامل مع الحسابات</span><span className="s">يحذف السكن وحسابات كل الأعضاء حتى حسابك، كأنه ما كان موجود. تقدرون تسجلون من جديد بنفس الأرقام.</span></span>
          </button>
        </div>
      </div>
      {wipe && <WipeSheet house={house} mode={wipe} onClose={() => setWipe(null)} onDone={async (r) => {
        setWipe(null);
        if (wipe === 'data') { await reload(); notify('تم مسح كل بيانات السكن.'); return; }
        localStorage.removeItem('house');
        if (wipe === 'all' && r?.me_deleted) { await supabase.auth.signOut().catch(() => {}); localStorage.clear(); }
        location.hash = '#/'; location.reload();
      }} />}
    </>
  );
}

function WipeSheet({ house, mode, onClose, onDone }) {
  const [txt, setTxt] = useState('');
  const [busy, setBusy] = useState(false);
  const ok = txt.trim() === house.name.trim();
  const T = {
    data: ['مسح كل بيانات السكن', <>بينمسح كل شي في "<b>{house.name}</b>": المصاريف والفواتير، التسويات، الدردشة والصور، الإيجار والصندوق، الأوراق، المهام والقطط. يبقى السكن والأعضاء والإعدادات.</>, 'امسح كل البيانات'],
    house: ['حذف السكن نهائياً', <>بينحذف السكن "<b>{house.name}</b>" بكل شي فيه، وكل الأعضاء بيطلعون منه. حساباتهم تبقى.</>, 'احذف السكن نهائياً'],
    all: ['حذف كامل مع الحسابات', <>بينحذف السكن "<b>{house.name}</b>" بكل شي فيه، <b>وحسابات كل الأعضاء حتى حسابك</b>، كأنه ما كان موجود. بعدها تقدرون تسجلون من جديد بنفس الأرقام وتنشئون السكن من الصفر. (اللي عنده سكن ثاني يبقى حسابه.)</>, 'احذف كل شي'],
  }[mode];
  async function run() {
    if (!ok) return;
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('admin-members', { body: { action: 'wipe', house_id: house.id, mode, confirm: txt } });
    setBusy(false);
    const msg = data?.error || error?.message;
    if (msg) return notify(msg.includes('confirm_mismatch') ? 'اسم السكن مو مطابق' : msg.includes('owner') ? 'هذا للأدمن (صاحب السكن) بس' : msg);
    onDone(data);
  }
  return (
    <Sheet title={T[0]} onClose={busy ? () => {} : onClose}>
      <div className="col" style={{ gap: 14 }}>
        <div className="banner" style={{ background: 'var(--redbg)', color: 'var(--red)', alignItems: 'flex-start', lineHeight: 1.8 }}><Icon n="alert" />
          <div>{T[1]}<br /><b>ما نقدر نرجعها بعد الحذف.</b></div>
        </div>
        <div><span className="lbl">للتأكيد اكتب اسم السكن: {house.name}</span>
          <input className="inp" value={txt} onChange={(e) => setTxt(e.target.value)} placeholder={house.name} /></div>
        <button className="btn danger" disabled={!ok || busy} onClick={run}><Icon n="trash" />{busy ? 'جاري الحذف…' : T[2]}</button>
        <button className="btn o" disabled={busy} onClick={onClose}>إلغاء</button>
      </div>
    </Sheet>
  );
}
