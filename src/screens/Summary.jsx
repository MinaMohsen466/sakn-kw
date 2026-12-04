import { useEffect, useMemo, useRef, useState } from 'react';
import { useHouse } from '../App';
import { supabase } from '../lib/supabase';
import { directTransfers, houseState } from '../lib/balances';
import { fmt, isoDate, monthLabel, monthStart, shortDate, toFils } from '../lib/money';
import { Avatar, CatIcon, catOf, Header, Icon, waLink } from '../lib/ui';
import { exportPdf } from '../lib/pdf';
import { rentShares } from '../lib/away';
import { notify } from '../lib/dialog';

// Monthly report: what was spent, who paid, each member's share, rent status, open balances.
export default function Summary() {
  const { house, active, members, me, data, nameOf, memberOf, rentFor, rentExempt } = useHouse();
  const [m, setM] = useState(() => { const p = new URLSearchParams(location.hash.split('?')[1]).get('m'); return p ? new Date(p + 'T00:00') : monthStart(); });
  const [pays, setPays] = useState([]);
  const month = isoDate(m);
  useEffect(() => { supabase.from('rent_payments').select('*').eq('house_id', house.id).eq('month', month).then(({ data }) => setPays(data || [])); }, [house.id, month]);
  const shift = (n) => setM(new Date(m.getFullYear(), m.getMonth() + n, 1));
  const isNow = monthStart().getTime() === m.getTime();
  const sheetRef = useRef(null);
  const [making, setMaking] = useState(false);
  async function savePdf() {
    setMaking(true);
    try { await exportPdf(sheetRef.current, `sakn-summary-${month.slice(0, 7)}.pdf`); }
    catch (e) { notify('ما قدرنا نسوي ملف PDF: ' + (e?.message || e)); }
    setMaking(false);
  }

  const r = useMemo(() => {
    const ex = data.expenses.filter((e) => { const d = new Date(e.spent_on); return d.getFullYear() === m.getFullYear() && d.getMonth() === m.getMonth(); });
    const exF = ex.reduce((a, e) => a + toFils(e.amount), 0);
    const rentF = toFils(rentFor(m));
    const rentSh = rentShares(rentF, active, isoDate(m), rentExempt);
    const per = {};
    active.forEach((x, i) => { per[x.user_id] = { paid: 0, share: 0, rent: rentSh[i] || 0 }; });
    ex.forEach((e) => {
      per[e.paid_by] = per[e.paid_by] || { paid: 0, share: 0, rent: 0 }; per[e.paid_by].paid += toFils(e.amount);
      e.expense_splits.forEach((s) => { per[s.user_id] = per[s.user_id] || { paid: 0, share: 0, rent: 0 }; per[s.user_id].share += toFils(s.share); });
    });
    const cats = {}; ex.forEach((e) => { cats[e.category] = (cats[e.category] || 0) + toFils(e.amount); });
    const catList = Object.entries(cats).sort((a, b) => b[1] - a[1]);
    const top = [...ex].sort((a, b) => toFils(b.amount) - toFils(a.amount)).slice(0, 3);
    return { ex, exF, rentF, per, catList, top, total: exF + rentF };
  }, [data, m, active, rentFor, rentExempt]);

  const transfers = useMemo(() => { if (house.settle_mode === 'pool') return []; const w = houseState(members, data); return directTransfers(w.expenses, w.splits, w.settlements); }, [data, members, house.settle_mode]);
  const rentEach = active.length ? r.rentF / active.length : 0;
  const myShare = (r.per[me.user_id]?.share || 0) + (active.some((x) => x.user_id === me.user_id) ? rentEach : 0);
  // the collector holds the rent money, so their own share counts as received
  const col = house.rent_collector;
  const colRent = col && r.per[col]?.rent && !pays.some((p) => p.user_id === col && p.status === 'confirmed') ? r.per[col].rent : 0;
  const payOf = (uid) => uid === col && colRent ? { status: 'confirmed' } : pays.find((p) => p.user_id === uid);
  const rentPaid = pays.filter((p) => p.status === 'confirmed').reduce((a, p) => a + toFils(p.amount), 0) + colRent;
  const ids = Object.keys(r.per).filter((u) => active.some((x) => x.user_id === u) || r.per[u].paid || r.per[u].share);

  const text = [
    `ملخص ${house.name} · ${monthLabel(m)}`,
    `الإجمالي: ${fmt(r.total / 1000)}${r.rentF ? ` (مصاريف ${fmt(r.exF / 1000, { cur: false })} + إيجار ${fmt(r.rentF / 1000, { cur: false })})` : ''}`,
    '',
    'حسب الفئة:',
    ...r.catList.map(([c, f]) => `• ${catOf(c).label}: ${fmt(f / 1000, { cur: false })}`),
    r.rentF ? `• إيجار: ${fmt(r.rentF / 1000, { cur: false })}` : null,
    '',
    'الأعضاء (دفع / حصته من المصاريف):',
    ...ids.map((u) => `• ${nameOf(u)}: ${fmt(r.per[u].paid / 1000, { cur: false })} / ${fmt(r.per[u].share / 1000, { cur: false })}`),
    transfers.length ? '' : null,
    transfers.length ? 'التسويات المطلوبة الآن:' : null,
    ...transfers.map((t) => `• ${nameOf(t.from)} ← ${nameOf(t.to)}: ${fmt(t.fils / 1000)}`),
    '',
    `${location.origin}/#/summary?m=${month}`,
  ].filter((x) => x !== null).join('\n');

  return (
    <>
      <Header title="ملخص الشهر" icon="chart" sub={house.name} onBack={() => history.back()}
        right={<div className="row noprint" style={{ gap: 6 }}>
          <button className="ic icl" onClick={() => shift(-1)} aria-label="الشهر السابق"><Icon n="chevR" /></button>
          <button className="ic icl" onClick={() => shift(1)} disabled={isNow} style={{ opacity: isNow ? 0.4 : 1 }} aria-label="الشهر التالي"><Icon n="chevL" /></button>
        </div>} />
      <div className="content" ref={sheetRef}>
        <div className="pdf-only pdf-title">ملخص {house.name} · {monthLabel(m)}</div>
        <div className="hero">
          <div className="s">إجمالي {monthLabel(m)}</div>
          <div className="big">{fmt(r.total / 1000, { cur: false })} <span className="kwd">د.ك</span></div>
          <div className="row" style={{ marginTop: 10, gap: 8, justifyContent: 'flex-start', flexWrap: 'wrap' }}>
            <span className="pill pd">مصاريف {fmt(r.exF / 1000, { cur: false })}</span>
            {r.rentF > 0 && <span className="pill pd">إيجار {fmt(r.rentF / 1000, { cur: false })}</span>}
            <span className="pill pl">حصتك {fmt(myShare / 1000, { cur: false })}</span>
          </div>
          <div className="s" style={{ marginTop: 8 }}>{r.ex.length} مصروف · {active.length} أعضاء</div>
        </div>

        <div className="row noprint" style={{ gap: 10 }}>
          <button className="btn l" style={{ flex: 1 }} onClick={savePdf} disabled={making}><Icon n="print" />{making ? 'جاري التجهيز...' : 'تصدير PDF'}</button>
          <a className="btn o" style={{ flex: 1 }} href={waLink(text)} target="_blank"><Icon n="chat" />واتساب</a>
        </div>

        <div className="sec">الأعضاء هذا الشهر</div>
        <div className="card" style={{ padding: '6px 16px' }}>
          <div className="li s" style={{ fontWeight: 700 }}><span className="grow">العضو</span><span style={{ width: 70, textAlign: 'center' }}>دفع</span><span style={{ width: 70, textAlign: 'center' }}>حصته</span><span style={{ width: 70, textAlign: 'center' }}>الإيجار</span></div>
          {ids.map((u) => { const p = r.per[u]; const rp = payOf(u); return (
            <div className="li" key={u}>
              <div className="grow"><Avatar m={memberOf(u)} size="sm" /></div>
              <span className="t" dir="ltr" style={{ width: 70, textAlign: 'center', fontSize: 13 }}>{fmt(p.paid / 1000, { cur: false })}</span>
              <span className="t" dir="ltr" style={{ width: 70, textAlign: 'center', fontSize: 13 }}>{fmt(p.share / 1000, { cur: false })}</span>
              <span style={{ width: 70, textAlign: 'center' }}>{rentExempt?.some((x) => x.month === month && x.user_id === u) ? <span className="pill pl">معفى</span> : !p.rent ? <span className="s">—</span> : rp?.status === 'confirmed' ? <span className="pill pg">مدفوع</span> : rp?.status === 'pending' ? <span className="pill pa">بانتظار</span> : <span className="pill pr">لا</span>}</span>
            </div>); })}
        </div>
        {r.rentF > 0 && <div className="s" style={{ margin: '-4px 6px 0' }}>الإيجار المحصّل: {fmt(rentPaid / 1000)} من {fmt(r.rentF / 1000)}</div>}

        {r.catList.length > 0 && <>
          <div className="sec">حسب الفئة</div>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {r.catList.map(([c, f]) => (
              <div key={c}>
                <div className="row" style={{ marginBottom: 5 }}>
                  <span className="t" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ color: 'var(--g6)' }}><CatIcon id={c} /></span>{catOf(c).label}</span>
                  <span className="t">{fmt(f / 1000, { cur: false })} <span className="s">· {Math.round((f / r.exF) * 100)}%</span></span>
                </div>
                <div className="bar"><i style={{ width: `${Math.max(3, (f / r.exF) * 100)}%` }} /></div>
              </div>
            ))}
          </div>
        </>}

        {transfers.length > 0 && isNow && <>
          <div className="sec">التسويات المطلوبة الآن</div>
          <div className="card" style={{ padding: '6px 16px' }}>
            {transfers.map((t, i) => (
              <div className="li" key={i}>
                <div className="grow row" style={{ justifyContent: 'flex-start', gap: 6 }}><Avatar m={memberOf(t.from)} size="sm" /><span className="s">←</span><Avatar m={memberOf(t.to)} size="sm" /></div>
                <span className="t" dir="ltr">{fmt(t.fils / 1000, { cur: false })}</span>
              </div>
            ))}
          </div>
        </>}

        <div className="sec">كل المصاريف ({r.ex.length})</div>
        <div className="card" style={{ padding: '6px 16px' }}>
          {r.ex.map((e) => (
            <div className="li" key={e.id}>
              <div className="ico"><CatIcon id={e.category} /></div>
              <div className="grow"><div className="t">{e.title || catOf(e.category).label}</div><div className="s">{nameOf(e.paid_by)} · {shortDate(e.spent_on)}</div></div>
              <span className="t" dir="ltr">{fmt(e.amount, { cur: false })}</span>
            </div>
          ))}
          {!r.ex.length && <div className="empty">لا توجد مصاريف في هذا الشهر</div>}
        </div>
        <div className="s printonly" style={{ textAlign: 'center' }}>سكني · {new Date().toLocaleDateString('ar-KW')}</div>
      </div>
    </>
  );
}
