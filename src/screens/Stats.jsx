import { useMemo, useState } from 'react';
import { useHouse } from '../App';
import { fmt, toFils, monthStart, MONTHS } from '../lib/money';
import { catOf, CatIcon, Header, Icon, Avatar } from '../lib/ui';

const PERIODS = [['week', 'أسبوعي'], ['month', 'شهري'], ['year', 'سنوي']];
const PREV = { week: 'الأسبوع الماضي', month: 'الشهر الماضي', year: 'السنة الماضية' };
const DONUT = ['#D8FF85', '#7FD39B', '#3DB5C0', '#F0A04A', '#A9C9BA'];
const day = (s) => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };

// Time buckets for a period, oldest first: { label, start, end }
function buckets(p, now = new Date()) {
  const out = [];
  if (p === 'week') {
    const s = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay()); // week starts Sunday
    for (let i = 5; i >= 0; i--) { const a = new Date(s.getFullYear(), s.getMonth(), s.getDate() - 7 * i); out.push({ label: `${a.getDate()}/${a.getMonth() + 1}`, start: a, end: new Date(a.getFullYear(), a.getMonth(), a.getDate() + 7) }); }
  } else if (p === 'month') {
    const s = monthStart(now);
    for (let i = 5; i >= 0; i--) { const a = new Date(s.getFullYear(), s.getMonth() - i, 1); out.push({ label: MONTHS[a.getMonth()], start: a, end: new Date(a.getFullYear(), a.getMonth() + 1, 1) }); }
  } else {
    for (let i = 3; i >= 0; i--) { const y = now.getFullYear() - i; out.push({ label: String(y), start: new Date(y, 0, 1), end: new Date(y + 1, 0, 1) }); }
  }
  return out;
}

export default function Stats() {
  const { house, data, members, rentFor } = useHouse();
  const [p, setP] = useState('month');
  const [sel, setSel] = useState(null);
  const startM = useMemo(() => {
    const ds = data.expenses.map((e) => day(e.spent_on));
    if (house.created_at) ds.push(new Date(house.created_at));
    return monthStart(ds.length ? new Date(Math.min(...ds)) : new Date());
  }, [data, house]);

  const bs = useMemo(() => buckets(p).map((b) => {
    const ex = data.expenses.filter((e) => { const d = day(e.spent_on); return d >= b.start && d < b.end; });
    let rent = 0; // rent counts per month, from the month the house started, up to this month
    if (p !== 'week') for (let m = new Date(b.start); m < b.end && m <= new Date(); m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) if (m >= startM) rent += toFils(rentFor(m));
    const exp = ex.reduce((a, e) => a + toFils(e.amount), 0);
    return { ...b, ex, exp, rent, total: exp + rent };
  }), [p, data, rentFor, startM]);

  const i = sel ?? bs.length - 1;
  const cur = bs[i], prev = bs[i - 1];
  const max = Math.max(1, ...bs.map((b) => b.total));
  const diff = prev && prev.total ? Math.round(((cur.total - prev.total) / prev.total) * 100) : null;

  const cats = {}; cur.ex.forEach((e) => { cats[e.category] = (cats[e.category] || 0) + toFils(e.amount); });
  if (cur.rent) cats.__rent = cur.rent;
  let catList = Object.entries(cats).sort((a, b) => b[1] - a[1]);
  if (catList.length > 5) catList = [...catList.slice(0, 4), ['__more', catList.slice(4).reduce((a, c) => a + c[1], 0)]];
  const catName = (c) => (c === '__rent' ? 'إيجار' : c === '__more' ? 'أخرى' : catOf(c).label);
  let acc = 0;
  const ring = catList.length ? `conic-gradient(${catList.map(([, f], k) => { const a = acc; acc += (f / cur.total) * 360; return `${DONUT[k]} ${a}deg ${acc}deg`; }).join(',')})` : 'rgba(255,255,255,.08)';
  const topCat = Object.entries(cats).filter(([c]) => c !== '__rent').sort((a, b) => b[1] - a[1])[0];

  const paid = {}; cur.ex.forEach((e) => { paid[e.paid_by] = (paid[e.paid_by] || 0) + toFils(e.amount); });
  const payers = Object.entries(paid).sort((a, b) => b[1] - a[1]);
  const maxPaid = Math.max(1, ...payers.map((x) => x[1]));
  const memberOf = (id) => members.find((m) => m.user_id === id) || { display_name: '—' };

  return (
    <>
      <Header title="الإحصائيات" icon="chart" sub={house.name} onBack={() => history.back()} />
      <div className="content" style={{ gap: 14 }}>
        <div className="per">{PERIODS.map(([k, l]) => <button key={k} className={p === k ? 'on' : ''} onClick={() => { setP(k); setSel(null); }}>{l}</button>)}</div>

        <div className="tiles">
          <div className="tl l">
            <div className="h"><Icon n="chart" />مقارنة بـ{i === bs.length - 1 ? PREV[p] : prev?.label || '—'}</div>
            <div className="p" dir="ltr">{diff == null ? '—' : `${diff > 0 ? '+' : diff < 0 ? '−' : ''}${Math.abs(diff)}%`}</div>
            <div className="x">{diff == null ? 'ما في بيانات كافية للمقارنة بعد' : diff === 0 ? 'نفس المصروف تقريباً' : `صرفتوا ${diff < 0 ? 'أقل' : 'أكثر'} بـ ${fmt(Math.abs(cur.total - prev.total) / 1000)}`}</div>
            {topCat && <div className="g"><div className="row"><span>أعلى فئة</span><span>{catName(topCat[0])}</span></div><div className="row" style={{ opacity: 0.75, fontWeight: 700 }}><span>المبلغ</span><span dir="ltr">{fmt(topCat[1] / 1000, { cur: false })}</span></div></div>}
          </div>
          <div className="tl d">
            <div className="h" style={{ color: '#D8FF85' }}><Icon n="wallet" />وين راحت؟</div>
            <div className="donut" style={{ background: ring }} />
            <div className="dlg">{catList.slice(0, 3).map(([c], k) => <span key={c}><i style={{ background: DONUT[k] }} />{catName(c)}</span>)}{!catList.length && <span>ما في مصاريف</span>}</div>
          </div>
        </div>

        <div className="wcard">
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <div><div className="s">إجمالي {cur.label}</div><div className="t" style={{ fontSize: 22 }}>{fmt(cur.total / 1000, { cur: false })} <span className="kwd" style={{ fontSize: 13 }}>د.ك</span></div></div>
            <div className="lgd"><span><i style={{ background: '#A8E04A' }} />مصاريف</span>{p !== 'week' && <span><i style={{ background: '#0E3B2E' }} />إيجار</span>}</div>
          </div>
          <div className="chart">
            {bs.map((b, k) => (
              <button className={'col' + (k === i ? ' on' : '')} key={b.label} onClick={() => setSel(k)} aria-label={b.label}>
                {k === i && <span className="tip">{fmt(b.total / 1000, { cur: false })}</span>}
                <div className="stack">
                  {b.exp > 0 && <i className="a" style={{ height: (b.exp / max) * 150 }} />}
                  {b.rent > 0 && <i className="b" style={{ height: (b.rent / max) * 150 }} />}
                  {!b.total && <i style={{ height: 4, background: 'rgba(14,59,46,.1)' }} />}
                </div>
                <small>{b.label}</small>
              </button>
            ))}
          </div>
        </div>

        {catList.length > 0 && <>
          <div className="lc-h2" style={{ padding: '0 4px' }}>حسب الفئة</div>
          <div className="wcard act">
            {catList.map(([c, f]) => (
              <div className="li" key={c}>
                <div className="dk"><CatIcon id={c === '__more' ? 'other' : c} /></div>
                <div className="grow"><div className="row" style={{ marginBottom: 5 }}><span className="t">{catName(c)}</span><span className="amt" dir="ltr">{fmt(f / 1000, { cur: false })}</span></div><div className="bar"><i style={{ width: `${Math.max(3, (f / cur.total) * 100)}%` }} /></div></div>
              </div>
            ))}
          </div>
        </>}

        {payers.length > 0 && <>
          <div className="lc-h2" style={{ padding: '0 4px' }}>مين دفع أكثر</div>
          <div className="wcard act">
            {payers.map(([u, f]) => (
              <div className="li" key={u}>
                <Avatar m={memberOf(u)} />
                <div className="grow"><div className="bar"><i style={{ width: `${Math.max(3, (f / maxPaid) * 100)}%` }} /></div></div>
                <div className="amt" dir="ltr">{fmt(f / 1000, { cur: false })}</div>
              </div>
            ))}
          </div>
        </>}
      </div>
    </>
  );
}
