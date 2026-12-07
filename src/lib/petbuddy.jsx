// The cat on the home screen: walks along the bottom, points at new chat messages,
// and sometimes messes up the quick buttons and hides behind a card.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useHouse, go } from '../App';
import { Icon } from './ui';
import { Cat, CatBack, CatFace, myPet, petAction, since, stats, sleeping } from './pets';
import { notify } from './dialog';

const today = () => new Date().toISOString().slice(0, 10);
const rnd = (a, b) => a + Math.random() * (b - a);
let scrId = 0;

// claw marks left on the screen: 3-4 parallel strokes that are scratched in, then fade.
// big = angry swipes (bolder, 4 claws). They stay under the cat and its speech bubble.
function Scratches({ list }) {
  if (!list.length) return null;
  return createPortal(
    <div className="pet-scr-layer">
      {list.map((m) => {
        const n = m.big ? 4 : 3, gap = m.big ? 7 : 5.5, L = m.len, W = gap * (n - 1) + 8;
        const lines = Array.from({ length: n }, (_, i) => {
          const x = 4 + i * gap, bow = (i - (n - 1) / 2) * 1.2 + m.bend, l = L * (i === 0 || i === n - 1 ? 0.78 : 1), y0 = (L - l) / 2;
          return `M${x} ${y0} Q${x + bow} ${y0 + l / 2} ${x + bow * 0.4} ${y0 + l}`;
        });
        return (
          <svg key={m.id} className={'pet-scr' + (m.front ? ' front' : '') + (m.big ? ' big' : '')} width={W} height={L} viewBox={`0 0 ${W} ${L}`} style={{ left: m.x + 'px', top: m.y + 'px', '--r': m.r + 'deg', '--d': m.d + 'ms' }}>
            {lines.map((d, i) => <path key={'g' + i} className="g" d={d} pathLength="100" style={{ animationDelay: m.d + i * 35 + 'ms' }} />)}
            {lines.map((d, i) => <path key={'h' + i} className="h" d={d} pathLength="100" transform="translate(1.2 .6)" style={{ animationDelay: m.d + i * 35 + 'ms' }} />)}
          </svg>
        );
      })}
    </div>, document.body);
}

// Home card for visits, so nobody has to dig into the cat screen:
// - my cat is away: it is gone from my screen, this says where it is and brings it back
// - my cat asked to visit someone: waiting, with cancel
// - a guest cat is here: it shows up on my home, with play / send home
export function VisitCard({ pets, reload }) {
  const { house, me, nameOf } = useHouse();
  const [busy, setBusy] = useState('');
  if (!pets || house.pets_mode !== 'each') return null;
  const mine = myPet(house, pets, me.user_id);
  const guests = pets.filter((x) => x.visiting === me.user_id && x.id !== mine?.id);
  const run = async (e, p, kind, done) => {
    e.preventDefault(); e.stopPropagation();
    setBusy(kind + p.id);
    try { const note = await petAction(p, kind); const msg = typeof done === 'function' ? done(note) : done; if (msg) notify(msg); await reload?.(); } catch (er) { notify(er.message); }
    setBusy('');
  };
  const cards = [];
  if (mine?.visiting) cards.push(
    <a key="away" className="card visit-card" href="#/pet">
      <span className="visit-cats"><Cat pet={mine} w={56} className="away" /></span>
      <div className="grow"><div className="t">{mine.name} في زيارة</div><div className="s">عند {nameOf(mine.visiting)}{mine.visit_at ? ` · ${since(mine.visit_at)}` : ''}</div></div>
      <button className="btn l sm" disabled={!!busy} onClick={(e) => run(e, mine, 'return', `${mine.name} رجعت البيت`)}><Icon n="home" />رجّعها</button>
    </a>);
  else if (mine?.visit_req) cards.push(
    <a key="req" className="card visit-card" href="#/pet">
      <span className="visit-cats"><Cat pet={mine} w={56} /></span>
      <div className="grow"><div className="t">{mine.name} تنتظر</div><div className="s">طلبت زيارة عند {nameOf(mine.visit_req)}</div></div>
      <button className="btn o sm" disabled={!!busy} onClick={(e) => run(e, mine, 'cancel')}>إلغاء</button>
    </a>);
  guests.forEach((g) => cards.push(
    <a key={g.id} className="card visit-card in col" href="#/pet">
      <div className="row grow" style={{ gap: 12, width: '100%' }}>
        <span className="visit-cats">{mine && <Cat pet={mine} w={50} />}<Cat pet={g} w={56} happy /></span>
        <div className="grow"><div className="t">{g.name} عندك زيارة</div><div className="s">قطّة {nameOf(g.owner)}{g.visit_at ? ` · ${since(g.visit_at)}` : ''}</div></div>
      </div>
      <div className="row" style={{ gap: 8, width: '100%' }}>
        {mine && <button className="btn l sm" style={{ flex: 1 }} disabled={!!busy} onClick={(e) => run(e, g, 'together', (n) => `${g.name} و${mine.name} ${n}`)}><Icon n="paw" />العبوا مع بعض</button>}
        <button className="btn o sm" style={{ flex: 1 }} disabled={!!busy} onClick={(e) => run(e, g, 'return', `${g.name} رجعت لبيتها`)}><Icon n="home" />رجّعها لبيتها</button>
      </div>
    </a>));
  return cards.length ? <>{cards}</> : null;
}

export function PetBuddy({ pets }) {
  const { house, me, unread, dmUnread } = useHouse();
  const pet = pets && myPet(house, pets, me.user_id);
  const [x, setX] = useState(40);
  const [y, setY] = useState(40);
  const [spot, setSpot] = useState('');
  const spotRef = useRef('');
  const [leaving, setLeaving] = useState(false);
  const walking = false;
  const [mess, setMess] = useState(false);
  const [hideIn, setHideIn] = useState(null); // card the cat hides behind
  const [found, setFound] = useState('');
  const [show, setShow] = useState(null); // tidy-up scene: {style, phase, x, y, items, line}
  const tidyStyle = useRef('');
  const showT = useRef([]);
  useEffect(() => () => showT.current.forEach(clearTimeout), []);
  const timer = useRef();
  const perchKey = `petPerch:${house.id}`;
  const [perched, setPerched] = useState(() => localStorage.getItem(perchKey) === '1');
  const [perchAt, setPerchAt] = useState(null); // {top,left} on the house name
  const [climb, setClimb] = useState(null); // {top,left,dy} while climbing down
  const [menu, setMenu] = useState(false);
  const [landed, setLanded] = useState(false);
  const landRef = useRef(false);
  const msgs = unread + dmUnread;
  const [scr, setScr] = useState([]);
  const meRef = useRef();
  // x,y = where the claws start (top of the marks), r = direction (0 = straight down)
  const scratch = (x, y, o = {}) => {
    const m = { id: ++scrId, x, y, r: o.r || 0, len: o.len || 26, big: !!o.big, front: !!o.front, d: o.d || 0, bend: rnd(-2, 2) };
    setScr((v) => [...v.slice(-24), m]);
    setTimeout(() => setScr((v) => v.filter((z) => z.id !== m.id)), (o.d || 0) + (o.big ? 4200 : 3200));
  };
  // a few marks next to the cat where its paws are (idle scratching)
  const scratchHere = () => {
    const r = meRef.current?.getBoundingClientRect();
    if (!r || !r.width) return;
    const sp = spotRef.current, side = Math.random() < 0.5 ? -1 : 1;
    let x, y, a, dx = 0, dy = 0;
    // on a side: claws rake inward from next to its paws; at the bottom: up beside it, above the bar
    if (sp === 'side') { x = r.right + 8; y = r.top + r.height * rnd(0.25, 0.4); a = -72; dy = 30; }
    else if (sp === 'side-r') { x = r.left - 8; y = r.top + r.height * rnd(0.25, 0.4); a = 72; dy = 30; }
    else { const navTop = document.querySelector('.nav')?.getBoundingClientRect().top || window.innerHeight - 66; x = r.left + r.width / 2 + side * (r.width * 0.5 + 6); y = navTop - rnd(54, 44); a = -side * rnd(10, 22); dx = side * 14; }
    (dy ? [0, 380] : [0, 260, 560]).forEach((d, i) => scratch(x + i * dx, y + i * dy, { r: a + (dy ? i * a * -0.25 : rnd(-8, 8)), len: rnd(24, 32), d }));
    setClaw(true); setTimeout(() => setClaw(false), 1000);
  };
  const [claw, setClaw] = useState(false);
  const away = pet && pet.visiting && house.pets_mode === 'each';

  // it messes up the screen and hides: always when it was left without care (hungry, dirty or
  // bored), otherwise sometimes, at most once a day. The day only counts once it really did it.
  useEffect(() => {
    if (!pet || away || !house.pets_mess || perched || sleeping(pet)) return;
    const k = `petMess:${house.id}:${today()}`;
    if (localStorage.getItem(k)) return;
    const s = stats(pet);
    const neglected = s.food < 30 || s.clean < 30 || s.fun < 30;
    const first = !localStorage.getItem('petMessSeen');
    if (!neglected && !first) {
      localStorage.setItem(k, '1'); // one roll a day
      if (Math.random() > 0.4) return;
    }
    const t = setTimeout(() => {
      // after the home redesign the cards are .wcard / .ncard; skip the quick buttons and short rows
      const cards = [...document.querySelectorAll('.content > .wcard, .content > .card, .content > .ncard')].filter((c) => !c.classList.contains('qa') && !c.classList.contains('pills') && c.offsetHeight > 80);
      if (!cards.length) return;
      localStorage.setItem(k, '1');
      localStorage.setItem('petMessSeen', '1');
      setHideIn(cards.find((c) => c.classList.contains('wcard')) || cards[cards.length - 1]);
      setMess(neglected ? 'neglect' : true);
    }, 600);
    return () => clearTimeout(t);
  }, [pet?.id, away, house.pets_mess]);

  // scatter / tidy the quick buttons
  useEffect(() => {
    const items = [...document.querySelectorAll('.content .qa > a, .content .qa > button, .content .pills > a, .content .pills > button')];
    const tf = ['translate(-6px,16px) rotate(-22deg)', 'translate(8px,34px) rotate(16deg)', 'translate(-4px,-6px) rotate(-10deg)', 'translate(14px,46px) rotate(74deg)'];
    const one = !mess && tidyStyle.current === 'one';
    items.forEach((e, i) => { e.style.transition = 'transform .6s cubic-bezier(.3,1.4,.5,1)'; e.style.transitionDelay = one ? i * 0.32 + 's' : '0s'; e.style.transform = mess ? tf[i % 4] : ''; });
    if (hideIn) { hideIn.classList.toggle('pet-host', mess); hideIn.style.transition = 'transform .6s'; hideIn.style.transform = mess ? 'rotate(2deg)' : ''; }
  }, [mess, hideIn]);
  useEffect(() => () => document.querySelectorAll('.content .qa > *, .content .pills > *').forEach((e) => { e.style.transform = ''; }), []);

  // rests on a screen edge, half hidden, and changes spot/mood every so often:
  // side = peeks in from the screen side, nap = lies on the bottom bar, peek = looks over the bottom bar
  useEffect(() => {
    if (!pet || away || mess || perched || climb) return;
    const pick = () => {
      if (landRef.current) { landRef.current = false; return; }
      setLanded(false);
      if (msgs > 0) { const chat = document.querySelector('.nav a[href="#/dms"]'); const W = Math.min(window.innerWidth, 480); const r = chat?.getBoundingClientRect(); setX(r ? Math.round(r.left + r.width / 2 - (window.innerWidth - W) / 2 - 34) : 40); setSpot('peek'); return; }
      if (sleeping(pet)) { setSpot('nap'); return; }
      const opts = ['side', 'nap', 'peek', 'side-r'].filter((o) => o !== spotRef.current);
      const o = opts[Math.floor(Math.random() * opts.length)];
      const go2 = () => {
        setLeaving(false); setSpot(o); spotRef.current = o;
        setX(Math.round(20 + Math.random() * (Math.min(window.innerWidth, 480) - 160)));
        setY(Math.round(28 + Math.random() * 30));
      };
      if (spotRef.current) { setLeaving(true); setTimeout(go2, 1100); } else go2();
      // sometimes it scratches the screen a bit once it has settled
      if (o !== 'nap' && Math.random() < 0.45) setTimeout(() => { if (spotRef.current === o) scratchHere(); }, rnd(4500, 9000) + (spotRef.current ? 1100 : 0));
    };
    pick();
    timer.current = setInterval(pick, 18000);
    return () => clearInterval(timer.current);
  }, [pet?.id, away, mess, msgs, perched, !!climb]);

  // ring the chat tab while the cat points at it
  const pointing = !!pet && !away && !mess && msgs > 0 && !walking && !perched && !climb;
  useEffect(() => {
    const chat = document.querySelector('.nav a[href="#/dms"]');
    chat?.classList.toggle('pet-point', pointing);
    return () => chat?.classList.remove('pet-point');
  }, [pointing]);

  // when hidden it lies on top of the house name in the header and just watches
  useEffect(() => {
    if (!perched) return;
    const place = () => {
      const el = document.querySelector('.hdr .grow .t');
      if (!el) return;
      let r = el.getBoundingClientRect();
      if (el.tagName !== 'SELECT' && el.firstChild) { const rg = document.createRange(); rg.selectNodeContents(el); const t = rg.getBoundingClientRect(); if (t.width) r = t; }
      setPerchAt({ top: Math.round(r.top + 3), left: Math.round(r.left - 48) });
    };
    place();
    const t = setTimeout(place, 300);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => { clearTimeout(t); window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [perched]);

  // climbing down like a person: turns its back, hangs from the name, steps down hand over hand,
  // looks back at you halfway, then turns around and hops to the bottom
  const climbRef = useRef();
  const shadeRef = useRef();
  const [cpose, setCpose] = useState('loaf'); // loaf | b0 | b1 | look | sit
  const [cfx, setCfx] = useState(''); // lookdown | oops | fixing
  const [lifted, setLifted] = useState(false);
  useEffect(() => {
    if (!climb || !climbRef.current) return;
    const { x0, ledge, y2, s0, LW, h } = climb;
    const f = [], ps = [];
    const hb = LW * 340 / 200 * s0, hl = LW * 250 / 220 * s0;
    const k = (t, x, y, o = {}) => f.push({ t, x, y, o });
    const pose = (t, v, fx) => ps.push([t, v, fx]);
    const yl = ledge + hl * 0.24; // loaf bottom
    const yb = (grip) => grip + hb * 0.87; // back pose: paws at the grip line
    const pawX = LW * s0 * 0.27; // paws sit ~27% of the width left/right of the middle
    const claws = (t2, y2b, side, o) => pose(t2, () => scratch(x0 + side * pawX, y2b - hb * 0.9, o));
    let t = 0;
    k(0, x0, yl, { s: s0 }); pose(350, 'loaf', 'lookdown');
    k(900, x0, yl, { s: s0 }); k(1000, x0, yl, { s: s0, sx: .08 });
    pose(1000, 'b0', '');
    claws(1080, yb(ledge), -1, { len: 12 }); claws(1120, yb(ledge), 1, { len: 12 }); k(1001, x0, yb(ledge) - 6, { s: s0, sx: .08 }); k(1150, x0, yb(ledge), { s: s0 });
    const dist = (y2 - hb * 0.95) - yb(ledge), n = Math.max(3, Math.ceil(dist / 62)), d = dist / n;
    let y = yb(ledge); t = 1250;
    // dressed up: fixes the agal first, then hitches up the dishdasha
    if (climb.ghutra) { pose(t, 'fix', 'fixing'); k(t, x0, y, { s: s0 }); k(t + 500, x0, y, { s: s0, r: -3 }); k(t + 1000, x0, y, { s: s0 }); t += 1100; }
    if (climb.dish) { pose(t, 'lift', ''); k(t, x0, y, { s: s0 }); k(t + 250, x0, y - 4, { s: s0, sy: 1.03 }); k(t + 500, x0, y, { s: s0 }); ps.push([t + 600, 'lifted']); t += 900; }
    for (let i = 1; i <= n; i++) {
      pose(t, i % 2 ? 'b1' : 'b0', '');
      claws(t + 60, y, i % 2 ? 1 : -1, { len: Math.max(16, d * 0.5) });
      k(t, x0, y, { s: s0, r: 0 });
      k(t + 140, x0 + (i % 2 ? 2 : -2), y + d * 0.35, { s: s0, r: i % 2 ? 3 : -3 });
      y += d;
      k(t + 330, x0, y, { s: s0, r: 0, e: 'ease-out' });
      t += 420;
      // halfway its grip slips: slides down a bit, claws dragging, then looks back at you
      if (i === Math.ceil(n / 2)) {
        const slip = 22;
        claws(t + 20, y, -1, { len: slip + 24, big: true }); claws(t + 50, y, 1, { len: slip + 24, big: true });
        k(t + 60, x0, y + 2, { s: s0, r: -2 }); k(t + 260, x0, y + slip, { s: s0, r: 3, sy: 1.04, e: 'ease-out' }); y += slip; t += 300;
        pose(t, 'look', 'oops'); k(t + 200, x0, y + 3, { s: s0, r: 4 }); k(t + 1300, x0, y, { s: s0 }); t += 1450;
      }
    }
    // turn around and hop down
    k(t, x0, y, { s: s0 }); k(t + 120, x0, y, { s: s0, sx: .08 });
    pose(t + 120, 'sit', '');
    const sitTop = y - hb * 0.87; // paws line ~ where the head will be
    const ys = sitTop + LW * 240 / 200 * s0 * 0.96;
    k(t + 121, x0, ys, { s: s0, sx: .08 }); k(t + 260, x0, ys, { s: s0, sy: .9, sx: 1.06 });
    for (let i = 1; i <= 8; i++) { const u = i / 8; k(t + 260 + 420 * u, x0, ys + (y2 - ys) * u * u - 4 * 22 * u * (1 - u), { s: s0 + (1 - s0) * u, sy: 1.05, sx: .97, e: 'linear', far: Math.sin(u * Math.PI) }); }
    t += 680;
    k(t + 80, x0, y2, { s: 1, sx: 1.2, sy: .78 }); k(t + 190, x0, y2, { s: 1, sx: .95, sy: 1.06 }); k(t + 300, x0, y2, { s: 1 });
    k(t + 700, x0, y2 + h * .52, { s: 1, e: 'ease-in' });
    const T = t + 700;
    // shadow on the wall: tight while it clings to the screen, wider and softer when it jumps off
    const wall = (far = 0) => `drop-shadow(${-3 - 9 * far}px ${4 + 12 * far}px ${3 + 6 * far}px rgba(8,42,32,${0.3 - 0.12 * far}))`;
    const frames = f.map(({ t: ft, x, y: fy, o }) => ({ offset: ft / T, transform: `translate(${x}px,${fy}px) translate(-50%,-100%) rotate(${o.r || 0}deg) scale(${(o.s || 1) * (o.sx || 1)},${(o.s || 1) * (o.sy || 1)})`, filter: wall(o.far || 0), easing: o.e || 'ease-in-out' }));
    const an = climbRef.current.animate(frames, { duration: T, fill: 'forwards' });
    // shadow on the floor (top of the bottom bar): small and faint while it is high up, grows and darkens as it comes down
    const H = Math.max(1, y2 - ledge);
    const sh = f.map(({ t: ft, y: fy, o }) => {
      const u = Math.max(0, Math.min(1, 1 - (y2 - fy) / H)), sunk = fy > y2 + 2;
      const sc = sunk ? 0.5 : (0.28 + 0.72 * u * u) * (o.sx && o.sx > 1 ? o.sx : 1);
      return { offset: ft / T, transform: `translate(${x0}px,${y2 - 10}px) translate(-50%,-50%) scale(${sc})`, opacity: sunk ? 0 : 0.15 + 0.7 * u * u, easing: o.e || 'ease-in-out' };
    });
    const an2 = shadeRef.current?.animate(sh, { duration: T, fill: 'forwards' });
    const ts = ps.map(([pt, v, fx]) => setTimeout(() => { if (typeof v === 'function') { v(); return; } if (v === 'lifted') { setLifted(true); return; } setCpose(v); setCfx(fx); }, pt));
    ts.push(setTimeout(() => setCfx(''), 1000));
    ts.push(setTimeout(climb.done, T));
    return () => { an.cancel(); an2?.cancel(); ts.forEach(clearTimeout); };
  }, [climb]);

  // taps: one tap = playing with it, several quick taps = hitting it; long press = options
  const press = useRef({});
  const taps = useRef([]);
  const [react, setReact] = useState(null); // {k:'play'|'angry', t, n}
  const [menuAt, setMenuAt] = useState(null);

  if (!pet || away || (house.pets_mode === 'house' && me.pet_off)) return null;
  const s = stats(pet);
  const asleep = sleeping(pet);
  const req = pets.find((x) => x.visit_req === me.user_id);
  const bubble = msgs > 0 ? { t: `عندك ${msgs} ${msgs > 2 && msgs < 11 ? 'رسائل' : 'رسالة'} جديدة 💬`, s: 'اضغط هنا وأوديك', to: '/dms' }
    : req ? { t: `${req.name} تبي تزورك`, e: 'happy', face: req, s: 'اضغط هنا ووافق أو ارفض', to: '/pet' }
    : s.food < 30 ? { t: 'جوعانة!', e: 'cry', s: 'اضغط هنا وأكّلني', to: '/pet' }
    : s.clean < 25 ? { t: 'أبي أتنظف', e: 'oops', s: 'اضغط هنا', to: '/pet' } : null;
  const tidy = (msg, e = 'happy') => { tidyStyle.current = ''; setMess(false); setFound([msg, e]); setTimeout(() => setFound(''), 2500); };
  // "tidy up" scene: walks in annoyed, does the job (smoke / spin / one by one), then stands at attention
  const ANNOYED = [['أوف… طيب طيب', 'pout'], ['يعني لازم أنا؟', 'weary'], ['حاضر… بس آخر مرة', 'pout'], ['ما في أحد غيري؟', 'cry']];
  const DONE = [['لا تشكرني على ذلك، فأنا في خدمتك', 'grin'], ['تم الترتيب يا معلّم', 'happy'], ['المرة الجاية رتّبها بنفسك', 'smirk'], ['نظيف ولامع', 'joy'], ['طلباتك أوامر', 'kiss'], ['خلصت! وين مكافأتي؟', 'love']];
  const pick1 = (a) => a[Math.floor(Math.random() * a.length)];
  const tidyShow = () => {
    const qa = document.querySelector('.content .qa, .content .pills');
    const r = qa ? qa.getBoundingClientRect() : { left: 20, width: window.innerWidth - 40, bottom: window.innerHeight * 0.5, top: window.innerHeight * 0.4 };
    const items = qa ? [...qa.querySelectorAll(':scope > a, :scope > button')].map((e) => { const b = e.getBoundingClientRect(); return b.left + b.width / 2; }) : [];
    const style = pick1(['smoke', 'spin', 'one']);
    tidyStyle.current = style;
    const base = { style, x: r.left + r.width / 2, y: Math.min(window.innerHeight - 70, r.bottom + 8), items, idx: -1 };
    qa?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    showT.current.forEach(clearTimeout);
    const T = (ms, f) => showT.current.push(setTimeout(f, ms));
    setShow({ ...base, phase: 'walk', line: pick1(ANNOYED) });
    const work = style === 'one' ? 400 + items.length * 330 : 1300;
    T(1900, () => { setShow((v) => v && { ...v, phase: 'work', line: null }); setMess(false); });
    if (style === 'one') items.forEach((_, i) => T(1900 + i * 330, () => setShow((v) => v && { ...v, idx: i })));
    T(1900 + work, () => setShow((v) => v && { ...v, phase: 'done', idx: -1, line: pick1(DONE) }));
    T(1900 + work + 2800, () => { setShow(null); tidyStyle.current = ''; });
  };

  if (show) {
    const cx = show.style === 'one' && show.idx >= 0 ? show.items[show.idx] : show.phase === 'walk' ? show.x : show.x;
    return (
      <div className={'pet-tidy ' + show.style + ' ' + show.phase} style={{ left: cx + 'px', top: show.y + 'px' }}>
        {show.line && <div className="pet-bubble tidy" key={show.line[0]}><CatFace pet={pet} expr={show.line[1]} />{show.line[0]}</div>}
        {!(show.style === 'smoke' && show.phase === 'work') && (
          <div className="pt-cat"><Cat pet={pet} w={pet.style === 'ghost' ? 84 : 96} pose="sit" expr={show.phase === 'walk' ? 'pout' : show.phase === 'done' ? (show.line?.[1] || 'happy') : 'grin'} wave={show.phase === 'done' && pet.style !== 'ghost'} /></div>
        )}
        {show.phase === 'work' && show.style !== 'one' && <div className="pt-smoke"><i /><i /><i /><i /><i /><b /><b /><b /></div>}
        {show.phase === 'work' && show.style === 'one' && <div className="pt-dust" key={show.idx}><i /><i /><i /></div>}
        {show.phase === 'done' && <span className="pt-spark">✦</span>}
      </div>
    );
  }

  if (mess && hideIn) return <>
    {createPortal(
      <button className="pet-peek" onClick={() => tidy(`لقيتني! ${pet.name} رتّبت كل شي`, 'joy')} aria-label="القطّة">
        <Cat pet={pet} w={pet.style === 'ghost' ? 64 : 74} pose="peek" />
      </button>, hideIn)}
    <div className="pet-toast">
      <b><CatFace pet={pet} expr={mess === 'neglect' ? 'pout' : 'smirk'} size={24} />{mess === 'neglect' ? `${pet.name} زعلت لأنك تركتها، بهدلت الشاشة وتخبّت!` : `${pet.name} بهدلت الشاشة وتخبّت!`}</b>
      <span>لقيتها؟ اضغط عليها، أو خلّها ترتّب</span>
      <div className="row" style={{ gap: 8, marginTop: 10 }}>
        <button className="btn l sm" style={{ flex: 1 }} onClick={tidyShow}><Icon n="sparkle" />رتّبي يا {pet.name}</button>
        <button className="btn sm pet-dark" style={{ flex: 1 }} onClick={() => hideIn.scrollIntoView({ behavior: 'smooth', block: 'center' })}><Icon n="search" />وين راحت؟</button>
      </div>
    </div>
  </>;

  const ghost = pet.style === 'ghost';
  const PW = 74; // loaf width on the name
  const LW = ghost ? 96 : 112; // size at the bottom
  const PLAY = [['ميااو', 'happy'], ['هههه تدغدغني', 'joy'], ['العب معي!', 'grin'], ['بررر', 'love'], ['مرة ثانية!', 'grin'], ['هات بوسة', 'kiss']];
  const ANGRY = [['لا تضربني!', 'pout'], ['خلاص عاد!', 'angry'], ['زعلت منك', 'cry'], ['ششش!', 'weary']];
  const onDown = (e) => {
    const el = e.currentTarget;
    press.current = { long: false, t: setTimeout(() => { press.current.long = true; navigator.vibrate?.(15); const r = el.getBoundingClientRect(); setMenuAt({ x: r.left + r.width / 2, y: r.top + r.height / 2 }); setMenu(true); }, 500) };
  };
  const onUp = () => {
    clearTimeout(press.current.t);
    if (press.current.long || menu) return;
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 2200), now];
    if (taps.current.length >= 3) {
      taps.current = [];
      // hit: scratches back at you, all over the glass around it
      const r = meRef.current?.getBoundingClientRect();
      if (r) {
        const cx = r.left + r.width / 2, cy = Math.min(r.top + r.height * 0.4, (document.querySelector('.nav')?.getBoundingClientRect().top || window.innerHeight) - 60);
        navigator.vibrate?.([25, 60, 25, 60, 25]);
        const VW = window.innerWidth, sp = spotRef.current;
        // swipes fan out around it, toward the inside of the screen when it sits on a side
        const a0 = sp === 'side' ? -Math.PI * 0.5 : sp === 'side-r' ? -Math.PI * 1.5 : -Math.PI;
        for (let i = 0; i < 8; i++) {
          const a = a0 + (i + rnd(0.1, 0.9)) / 8 * Math.PI, R = rnd(44, 100);
          const mx = Math.max(16, Math.min(VW - 16, cx + Math.cos(a) * R * 1.2)), my = Math.max(70, cy + Math.sin(a) * R * 0.9 - 20);
          scratch(mx, my, { r: rnd(-45, 45), len: rnd(30, 52), big: true, front: true, d: 120 + i * 210 + rnd(0, 80) });
        }
      }
      setReact({ k: 'angry', t: ANGRY[Math.floor(Math.random() * ANGRY.length)], n: now });
      setTimeout(() => { setReact(null); setLeaving(true); setTimeout(() => { const o = ['side', 'side-r', 'nap'].filter((x) => x !== spotRef.current)[Math.floor(Math.random() * 2)]; setLeaving(false); spotRef.current = o; setSpot(o); setY(Math.round(28 + Math.random() * 30)); }, 1000); }, 2300);
    } else {
      setReact({ k: 'play', t: PLAY[Math.floor(Math.random() * PLAY.length)], n: now });
      setTimeout(() => setReact((r) => (r && r.n === now ? null : r)), 1500);
    }
  };
  const onCancel = () => clearTimeout(press.current.t);
  const hide = () => {
    setMenu(false);
    setLeaving(true);
    setTimeout(() => { localStorage.setItem(perchKey, '1'); setLeaving(false); setPerched(true); }, 1000);
  };
  const comeDown = () => {
    if (!perchAt) return;
    const W = Math.min(window.innerWidth, 480), off = (window.innerWidth - W) / 2;
    const navTop = document.querySelector('.nav')?.getBoundingClientRect().top ?? window.innerHeight - 66;
    const s0 = PW / LW;
    const fx = Math.max(8, Math.min(W - LW - 8, Math.round(perchAt.left + PW / 2 - off - LW / 2)));
    const x0 = off + fx + LW / 2;
    localStorage.removeItem(perchKey);
    setCpose('loaf'); setCfx(''); setLifted(false);
    const wear = pet.wear || [];
    setClimb({ ghutra: wear.includes('ghutra'), dish: wear.includes('dishdasha'), x0, ledge: perchAt.top, y2: navTop + 10, s0, LW, h: LW * 240 / 200, done: () => {
      setX(fx);
      landRef.current = true; setLanded(true);
      spotRef.current = 'peek'; setSpot('peek'); setLeaving(false);
      setClimb(null);
    } });
    setPerched(false);
  };

  if (climb) return (<>
    <Scratches list={scr} />
    <i ref={shadeRef} className="pet-shade-c" style={{ width: LW * 1.4 + 'px' }} />
    <div ref={climbRef} className={'pet-climb ' + cfx}>
      {cpose === 'sit' || cpose === 'loaf'
        ? <Cat pet={pet} w={ghost ? LW * 0.9 : LW} pose={ghost ? 'sit' : cpose} tail={cpose === 'loaf' ? 'down' : undefined} happy={cpose === 'sit'} />
        : <CatBack pet={pet} w={LW} step={cpose === 'b1' ? 1 : 0} look={cpose === 'look'} act={cpose === 'fix' || cpose === 'lift' ? cpose : undefined} lifted={lifted && cpose !== 'lift'} />}
      {cfx === 'oops' && <span className="pet-oops"><CatFace pet={pet} expr="oops" size={30} /></span>}
    </div>
  </>);

  if (perched) return perchAt && (
    <div className="pet-perch" style={{ top: perchAt.top + 'px', left: perchAt.left + 'px' }}>
      <button className="pet-me" onClick={comeDown} aria-label={`نزّلي ${pet.name}`}>
        <Cat pet={pet} w={ghost ? 60 : PW} pose={ghost ? 'peek' : 'loaf'} tail="down" />
      </button>
    </div>
  );

  const say = react ? <div className={'pet-bubble ' + react.k} key={react.n}><CatFace pet={pet} expr={react.t[1]} />{react.t[0]}</div>
    : found ? <div className="pet-bubble"><CatFace pet={pet} expr={found[1]} />{found[0]}</div> : bubble ? <button className="pet-bubble" onClick={() => go(bubble.to)}>{bubble.e && <CatFace pet={bubble.face || pet} expr={bubble.e} />}{bubble.t}<small>{bubble.s}</small></button> : null;
  if (!spot) return null;
  // options pop out of the cat in a small arc toward the middle of the screen
  const opts = [
    ...(bubble?.to === '/dms' ? [{ k: 'chat', l: 'الرسائل', do: () => go('/dms') }] : []),
    { k: 'paw', l: 'إعداداتها', do: () => go('/pet') },
    { k: 'eye', l: 'خبّيها', do: hide },
  ];
  let chips = [];
  if (menu && menuAt) {
    const cx = window.innerWidth / 2, cy = window.innerHeight * 0.45;
    const base = Math.atan2(cy - menuAt.y, cx - menuAt.x), R = 84, step = 0.62;
    chips = opts.map((o, i) => {
      const a = base + (i - (opts.length - 1) / 2) * step;
      let dx = Math.cos(a) * R, dy = Math.sin(a) * R;
      const nx = Math.max(40, Math.min(window.innerWidth - 40, menuAt.x + dx)), ny = Math.max(40, Math.min(window.innerHeight - 90, menuAt.y + dy));
      return { ...o, dx: nx - menuAt.x, dy: ny - menuAt.y, i };
    });
  }
  const look = chips.length ? Math.max(-14, Math.min(14, chips.reduce((a, c) => a + c.dx, 0) / chips.length / 5)) : 0;
  const lookUp = chips.length && chips.reduce((a, c) => a + c.dy, 0) / chips.length < 0;
  return (
    <>
      <Scratches list={scr} />
      <div key={spot} className={'pet-edge ' + spot + (leaving ? ' out' : '') + (landed ? ' landed' : '') + (menu ? ' looking' : '') + (react ? ' r-' + react.k : '') + (claw && !react ? ' clawing' : '')} style={{ '--x': x + 'px', '--y': y + '%', '--look': look + 'deg', '--lookY': lookUp ? '-5px' : '4px' }}>
        {!menu && say}
        {spot !== 'side' && spot !== 'side-r' && <i className="pet-shade" />}
        <button ref={meRef} className="pet-me" onPointerDown={onDown} onPointerUp={onUp} onPointerLeave={onCancel} onPointerCancel={onCancel} onContextMenu={(e) => e.preventDefault()} aria-label={pet.name}>
          {spot === 'nap' && !ghost && !react
            ? <Cat pet={pet} w={132} pose="loaf" closed />
            : <Cat key={react?.n} pet={pet} w={spot.startsWith('side') ? (ghost ? 110 : 124) : LW} pose="peek" closed={react?.k === 'angry'} happy={react?.k === 'play' || s.fun > 70} />}
        </button>
        {react?.k === 'play' && <span className="pet-hearts" key={'h' + react.n}><i>💚</i><i>💚</i><i>✨</i></span>}
        {react?.k === 'angry' && <span className="pet-mad" key={'m' + react.n}>💢</span>}
        {spot === 'nap' && !react && <span className="pet-zz">z<small>z</small></span>}
      </div>
      {menu && <>
        <button className="pet-menu-bg" aria-label="إغلاق" onClick={() => setMenu(false)} />
        {chips.map((c) => (
          <button key={c.k} className="pet-chip" style={{ left: menuAt.x + 'px', top: menuAt.y + 'px', '--dx': c.dx + 'px', '--dy': c.dy + 'px', animationDelay: c.i * 70 + 'ms' }} onClick={() => { setMenu(false); c.do(); }}>
            <span className="pm-i"><Icon n={c.k} /></span><span className="pc-l">{c.l}</span>
          </button>
        ))}
      </>}
    </>
  );
}
