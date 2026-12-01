import { useEffect, useState } from 'react';
import { useHouse } from '../App';
import { supabase } from '../lib/supabase';
import { fmt, shortDate, toFils } from '../lib/money';
import { AmountInput, Avatar, Crystal, FilePick, Header, Icon, Sheet } from '../lib/ui';
import { openReceipt, uploadReceipt } from '../lib/receipts';

export default function Fund() {
  const { house, active, me, isAdmin, nameOf, memberOf, can } = useHouse();
  const [funds, setFunds] = useState(null);
  const [txns, setTxns] = useState([]);
  const [cur, setCur] = useState(null);
  const [sheet, setSheet] = useState(null);
  async function load() {
    const { data: f } = await supabase.from('funds').select('*').eq('house_id', house.id).order('created_at');
    setFunds(f || []);
    const id = (f || []).find((x) => x.id === cur)?.id || f?.[0]?.id || null; setCur(id);
    if (f?.length) { const { data: t } = await supabase.from('fund_txns').select('*').in('fund_id', f.map((x) => x.id)).order('created_at', { ascending: false }); setTxns(t || []); }
  }
  useEffect(() => { load(); }, [house.id]);
  if (funds === null) return <Header title="الصندوق" icon="wallet" />;
  const fund = funds.find((f) => f.id === cur);
  const ft = txns.filter((t) => t.fund_id === cur);
  const inF = ft.filter((t) => t.kind === 'topup').reduce((a, t) => a + toFils(t.amount), 0);
  const outF = ft.filter((t) => t.kind === 'deduction').reduce((a, t) => a + toFils(t.amount), 0);
  const bal = inF - outF;
  const isCustodian = fund?.custodian === me.user_id;
  const isOwner = fund && (fund.created_by === me.user_id || isAdmin);

  return (
    <>
      <Header title="الصندوق" icon="wallet" sub="منفصل تماماً عن مصاريف البيت" right={can('manage_fund') && <button className="ic icl" onClick={() => setSheet('new')} aria-label="صندوق جديد"><Icon n="plus" /></button>} />
      <div className="content">
        {funds.length > 1 && <div className="chips">{funds.map((f) => <button key={f.id} className={'chip' + (f.id === cur ? ' on' : '')} onClick={() => setCur(f.id)}>{f.name}</button>)}</div>}
        {!fund && <div className="card empty">
          <Icon n="wallet" />
          <div className="t" style={{ color: 'var(--g8)', margin: '8px 0' }}>الصندوق مبلغ منفصل يمسكه شخص واحد</div>
          <div>تحدد المبلغ وأمين الصندوق، وهو الوحيد اللي يسجل الخصومات مع الإيصال، والباقي يشوفون بس.</div>
          {can('manage_fund') ? <button className="btn" style={{ marginTop: 16 }} onClick={() => setSheet('new')}>إنشاء صندوق</button> : <div className="s" style={{ marginTop: 12 }}>مدير السكن هو اللي ينشئ الصندوق</div>}
        </div>}
        {fund && <>
          <div className="hero">
            <Crystal size={190} style={{ left: -30, top: -30, transform: 'rotate(-12deg)' }} />
            <Crystal kind="gem2" size={90} style={{ left: 130, bottom: -26, transform: 'rotate(20deg)', opacity: 0.7 }} />
            <div className="row"><div className="s">{fund.name}</div><span className="pill pd">أنشأه {nameOf(fund.created_by)}</span></div>
            <div className="big" style={{ marginTop: 4 }}>{fmt(bal / 1000, { cur: false })} <span className="kwd">د.ك</span></div>
            <div className="s">متبقي من {fmt(inF / 1000)} · المصروف {fmt(outF / 1000, { cur: false })}</div>
            <div className="bar" style={{ background: 'rgba(255,255,255,.15)', margin: '12px 0' }}><i style={{ width: `${inF ? Math.max(0, (bal / inF) * 100) : 0}%`, ...(bal < inF * 0.2 ? { background: '#F2A65A' } : {}) }} /></div>
            <div className="row"><div className="row" style={{ gap: 8 }}><Avatar m={memberOf(fund.custodian)} /><span className="s">أمين الصندوق{isCustodian ? ' (أنت)' : ''}</span></div><span className="pill pl"><Icon n="lock" />هو فقط يخصم</span></div>
          </div>
          {isCustodian && <button className="btn" onClick={() => setSheet('deduct')}><Icon n="receipt" />تسجيل خصم مع إيصال</button>}
          {isOwner && <div className="row" style={{ gap: 10 }}>
            <button className="btn l sm" style={{ flex: 1 }} onClick={() => setSheet('topup')}><Icon n="plus" />تعبئة رصيد</button>
            <button className="btn o sm" style={{ flex: 1 }} onClick={() => setSheet('custodian')}><Icon n="refresh" />تغيير الأمين</button>
          </div>}
          {!isCustodian && <div className="banner pa"><Icon n="lock" />{nameOf(fund.custodian)} فقط يستطيع تسجيل الخصومات. {isOwner ? 'أنت تقدر تعبّي الرصيد وتغيّر الأمين.' : 'أنت للمشاهدة.'}</div>}
          <div className="sec">الحركات</div>
          <div className="card" style={{ padding: '6px 16px' }}>
            {ft.map((t) => (
              <button className="li" key={t.id} style={{ width: '100%', textAlign: 'right' }} onClick={() => t.receipt_path && openReceipt(t.receipt_path)}>
                <div className={'ico' + (t.kind === 'topup' ? ' hl' : '')}><Icon n={t.kind === 'topup' ? 'coins' : 'receipt'} /></div>
                <div className="grow"><div className="t">{t.note || (t.kind === 'topup' ? 'تعبئة رصيد' : 'خصم')}</div><div className="s">{nameOf(t.by_user)} · {shortDate(t.created_at)}{t.receipt_path && <> · <Icon n="clip" /> إيصال</>}</div></div>
                <div className={t.kind === 'topup' ? 'pos' : 'neg'} dir="ltr">{t.kind === 'topup' ? '+' : '−'}{fmt(t.amount, { cur: false })}</div>
              </button>
            ))}
            {!ft.length && <div className="empty">لا توجد حركات بعد</div>}
          </div>
        </>}
      </div>
      {sheet === 'new' && <NewFund house={house} active={active} me={me} onClose={() => setSheet(null)} onDone={(id) => { setSheet(null); setCur(id); load(); }} />}
      {(sheet === 'topup' || sheet === 'deduct') && <TxnSheet kind={sheet === 'topup' ? 'topup' : 'deduction'} fund={fund} house={house} bal={bal} onClose={() => setSheet(null)} onDone={() => { setSheet(null); load(); }} />}
      {sheet === 'custodian' && (
        <Sheet title="تغيير أمين الصندوق" onClose={() => setSheet(null)}>
          {active.map((m) => (
            <button key={m.user_id} className="card row" onClick={async () => { await supabase.from('funds').update({ custodian: m.user_id }).eq('id', fund.id); setSheet(null); load(); }}>
              <Avatar m={m} />
              {fund.custodian === m.user_id && <span className="pill pa">الأمين الحالي</span>}
            </button>
          ))}
        </Sheet>
      )}
    </>
  );
}

function NewFund({ house, active, me, onClose, onDone }) {
  const [name, setName] = useState('صندوق البيت'); const [amount, setAmount] = useState(''); const [cust, setCust] = useState(me.user_id);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function save() {
    if (!toFils(amount)) return setErr('اكتب المبلغ'); setBusy(true);
    const { data: f, error } = await supabase.from('funds').insert({ house_id: house.id, name: name.trim() || 'الصندوق', custodian: cust }).select().single();
    if (error) { setBusy(false); return setErr(error.message); }
    await supabase.from('fund_txns').insert({ fund_id: f.id, kind: 'topup', amount: toFils(amount) / 1000, note: 'المبلغ الافتتاحي' });
    onDone(f.id);
  }
  return (
    <Sheet title="صندوق جديد" onClose={onClose}>
      <div><span className="lbl">اسم الصندوق</span><input className="inp" value={name} onChange={(e) => setName(e.target.value)} /></div>
      <div className="card" style={{ padding: 10 }}><span className="lbl" style={{ textAlign: 'center' }}>المبلغ (د.ك)</span><AmountInput value={amount} onChange={setAmount} /></div>
      <div><span className="lbl">أمين الصندوق (الوحيد اللي يسجل الخصومات)</span>
        <div className="chips">{active.map((m) => <button key={m.user_id} className={'chip' + (cust === m.user_id ? ' on' : '')} onClick={() => setCust(m.user_id)}>{m.display_name}</button>)}</div></div>
      {err && <div className="err">{err}</div>}
      <button className="btn" disabled={busy} onClick={save}>إنشاء الصندوق</button>
    </Sheet>
  );
}

function TxnSheet({ kind, fund, house, bal, onClose, onDone }) {
  const [amount, setAmount] = useState(''); const [note, setNote] = useState(''); const [file, setFile] = useState(null);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const ded = kind === 'deduction';
  async function save() {
    const f = toFils(amount);
    if (!f) return setErr('اكتب المبلغ');
    if (ded && !note.trim()) return setErr('اكتب على ماذا صُرف المبلغ');
    if (ded && !file) return setErr('أرفق صورة الإيصال');
    if (ded && f > bal) return setErr('المبلغ أكبر من رصيد الصندوق');
    setBusy(true);
    try {
      const receipt_path = file ? await uploadReceipt(house.id, 'fund', file) : null;
      const { error } = await supabase.from('fund_txns').insert({ fund_id: fund.id, kind, amount: f / 1000, note: note.trim() || null, receipt_path });
      if (error) throw error; onDone();
    } catch (e) { setErr(e.message); setBusy(false); }
  }
  return (
    <Sheet title={ded ? 'تسجيل خصم من الصندوق' : 'تعبئة رصيد الصندوق'} onClose={onClose}>
      <div className="card" style={{ padding: 10 }}><span className="lbl" style={{ textAlign: 'center' }}>المبلغ (د.ك){ded ? ` · الرصيد ${fmt(bal / 1000)}` : ''}</span><AmountInput value={amount} onChange={setAmount} autoFocus /></div>
      <input className="inp" placeholder={ded ? 'على ماذا؟ مثلاً: غاز للمطبخ' : 'ملاحظة (اختياري)'} value={note} onChange={(e) => setNote(e.target.value)} />
      {ded && <FilePick file={file} onChange={setFile} hint="مطلوب" />}
      {err && <div className="err">{err}</div>}
      <button className={'btn ' + (ded ? 'r' : 'g')} disabled={busy} onClick={save}>{busy ? '...' : ded ? 'تسجيل الخصم' : 'إضافة الرصيد'}</button>
    </Sheet>
  );
}
