// The cat on the home screen: walks along the bottom, points at new chat messages,
// and sometimes messes up the quick buttons and hides behind a card.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useHouse, go } from '../App';
import { Icon } from './ui';
import { Cat, myPet, stats, sleeping, usePets } from './pets';

const today = () => new Date().toISOString().slice(0, 10);

export function PetBuddy() {
  const { house, me, unread, dmUnread } = useHouse();
  const [pets] = usePets(house);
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
  const timer = useRef();
  const perchKey = `petPerch:${house.id}`;
  const [perched, setPerched] = useState(() => localStorage.getItem(perchKey) === '1');
  const [perchAt, setPerchAt] = useState(null); // {top,left} on the house name
  const [climb, setClimb] = useState(null); // {top,left,dy} while climbing down
  const [menu, setMenu] = useState(false);
  const [landed, setLanded] = useState(false);
  const landRef = useRef(false);
  const msgs = unread + dmUnread;
  const away = pet && pet.visiting && house.pets_mode === 'each';

  // once a day (and the first time) it may mess up the screen and hide
  useEffect(() => {
    if (!pet || away || !house.pets_mess || perched) return;
    const k = `petMess:${house.id}:${today()}`;
    if (localStorage.getItem(k)) return;
    localStorage.setItem(k, '1');
    const first = !localStorage.getItem('petMessSeen');
    if (!first && Math.random() > 0.4) return;
    localStorage.setItem('petMessSeen', '1');
    const t = setTimeout(() => {
      const cards = [...document.querySelectorAll('.content > .card:not(.qa)')].filter((c) => c.offsetHeight > 80);
      if (!cards.length) return;
      setHideIn(cards[Math.min(1, cards.length - 1)]);
      setMess(true);
    }, 400);
    return () => clearTimeout(t);
  }, [pet?.id, away, house.pets_mess]);

  // scatter / tidy the quick buttons
  useEffect(() => {
    const items = [...document.querySelectorAll('.content .qa > a, .content .qa > button')];
    const tf = ['translate(-6px,16px) rotate(-22deg)', 'translate(8px,34px) rotate(16deg)', 'translate(-4px,-6px) rotate(-10deg)', 'translate(14px,46px) rotate(74deg)'];
    items.forEach((e, i) => { e.style.transition = 'transform .6s cubic-bezier(.3,1.4,.5,1)'; e.style.transform = mess ? tf[i % 4] : ''; });
    if (hideIn) { hideIn.classList.toggle('pet-host', mess); hideIn.style.transition = 'transform .6s'; hideIn.style.transform = mess ? 'rotate(2deg)' : ''; }
  }, [mess, hideIn]);
  useEffect(() => () => document.querySelectorAll('.content .qa > *').forEach((e) => { e.style.transform = ''; }), []);

  // rests on a screen edge, half hidden, and changes spot/mood every so often:
  // side = peeks in from the screen side, nap = lies on the bottom bar, peek = looks over the bottom bar
  useEffect(() => {
    if (!pet || away || mess || perched || climb) return;
    const pick = () => {
      if (landRef.current) { landRef.current = false; return; }
      setLanded(false);
      if (msgs > 0) { const chat = document.querySelector('.nav a[href="#/chat"]'); const W = Math.min(window.innerWidth, 480); const r = chat?.getBoundingClientRect(); setX(r ? Math.round(r.left + r.width / 2 - (window.innerWidth - W) / 2 - 34) : 40); setSpot('peek'); return; }
      if (sleeping(pet)) { setSpot('nap'); return; }
      const opts = ['side', 'nap', 'peek', 'side-r'].filter((o) => o !== spotRef.current);
      const o = opts[Math.floor(Math.random() * opts.length)];
      const go2 = () => {
        setLeaving(false); setSpot(o); spotRef.current = o;
        setX(Math.round(20 + Math.random() * (Math.min(window.innerWidth, 480) - 160)));
        setY(Math.round(28 + Math.random() * 30));
      };
      if (spotRef.current) { setLeaving(true); setTimeout(go2, 1100); } else go2();
    };
    pick();
    timer.current = setInterval(pick, 18000);
    return () => clearInterval(timer.current);
  }, [pet?.id, away, mess, msgs, perched, !!climb]);

  // ring the chat tab while the cat points at it
  const pointing = !!pet && !away && !mess && msgs > 0 && !walking && !perched && !climb;
  useEffect(() => {
    const chat = document.querySelector('.nav a[href="#/chat"]');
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

  // climbing down: hop to a card below, slip, then jump to the bottom (real arcs, squash on landing)
  const climbRef = useRef();
  const [cpose, setCpose] = useState('loaf');
  const [cfx, setCfx] = useState(''); // lookdown | oops
  useEffect(() => {
    if (!climb || !climbRef.current) return;
    const { x0, y0, x1, y1, x2, y2, s0, h } = climb;
    const T = 4300, f = [];
    const k = (t, x, y, o = {}) => f.push({ offset: t / T, transform: `translate(${x}px,${y}px) translate(-50%,-100%) rotate(${o.r || 0}deg) scale(${(o.s || 1) * (o.sx || 1)},${(o.s || 1) * (o.sy || 1)})`, easing: o.e || 'ease-in-out' });
    const sm = (s0 + 1) / 2;
    k(0, x0, y0, { s: s0 }); k(800, x0, y0, { s: s0 }); k(950, x0, y0, { s: s0, sy: .9, sx: 1.06 });
    k(1030, x0, y0, { s: s0, sy: .9, sx: 1.06, r: -3 }); k(1110, x0, y0, { s: s0, sy: .9, sx: 1.06, r: 3 }); k(1190, x0, y0, { s: s0, sy: .88, sx: 1.07, r: -2 }); k(1250, x0, y0, { s: s0, sy: .86, sx: 1.08 });
    const jump = (t0, t1, ax, ay, bx, by, sa, sb, hop) => { for (let i = 1; i <= 8; i++) { const u = i / 8; k(t0 + (t1 - t0) * u, ax + (bx - ax) * u, ay + (by - ay) * u * u - 4 * hop * u * (1 - u), { s: sa + (sb - sa) * u, sy: 1.06 - .06 * u, sx: .96 + .04 * u, r: (bx > ax ? 6 : -6) * Math.sin(Math.PI * u), e: 'linear' }); } };
    jump(1250, 1800, x0, y0, x1, y1, s0, sm, 28);
    k(1880, x1, y1, { s: sm, sx: 1.18, sy: .8 }); k(1980, x1, y1, { s: sm, sx: .96, sy: 1.05 }); k(2080, x1, y1, { s: sm });
    k(2180, x1 + 3, y1 + 5, { s: sm, r: 14, e: 'ease-out' }); k(2290, x1 - 2, y1 + 2, { s: sm, r: -10 }); k(2400, x1, y1, { s: sm, r: 5 }); k(2500, x1, y1, { s: sm });
    k(2800, x1, y1, { s: sm }); k(2950, x1, y1, { s: sm, sy: .88, sx: 1.07 });
    jump(2950, 3550, x1, y1, x2, y2, sm, 1, 20);
    k(3630, x2, y2, { s: 1, sx: 1.2, sy: .78 }); k(3740, x2, y2, { s: 1, sx: .95, sy: 1.06 }); k(3860, x2, y2, { s: 1 });
    k(T, x2, y2 + h * .52, { s: 1, e: 'ease-in' });
    const an = climbRef.current.animate(f, { duration: T, fill: 'forwards' });
    const ts = [setTimeout(() => setCfx('lookdown'), 350), setTimeout(() => setCfx(''), 1150), setTimeout(() => setCpose('sit'), 1250),
      setTimeout(() => setCfx('oops'), 2120), setTimeout(() => setCfx('lookdown'), 2550), setTimeout(() => setCfx(''), 2950)];
    return () => { an.cancel(); ts.forEach(clearTimeout); };
  }, [climb]);

  // taps: one tap = playing with it, several quick taps = hitting it; long press = options
  const press = useRef({});
  const taps = useRef([]);
  const [react, setReact] = useState(null); // {k:'play'|'angry', t, n}
  const [menuAt, setMenuAt] = useState(null);

  if (!pet || away) return null;
  const s = stats(pet);
  const asleep = sleeping(pet);
  const bubble = msgs > 0 ? { t: `عندك ${msgs} ${msgs > 2 && msgs < 11 ? 'رسائل' : 'رسالة'} جديدة 💬`, s: 'اضغط هنا وأوديك', to: '/chat' }
    : s.food < 30 ? { t: 'جوعانة! 🥺', s: 'اضغط هنا وأكّلني', to: '/pet' }
    : s.clean < 25 ? { t: 'أبي أتنظف 🛁', s: 'اضغط هنا', to: '/pet' } : null;
  const tidy = (msg) => { setMess(false); setFound(msg); setTimeout(() => setFound(''), 2500); };

  if (mess && hideIn) return <>
    {createPortal(
      <button className="pet-peek" onClick={() => tidy(`لقيتني! 😹 ${pet.name} رتّبت كل شي`)} aria-label="القطّة">
        <Cat pet={pet} w={pet.style === 'ghost' ? 64 : 74} pose="peek" />
      </button>, hideIn)}
    <div className="pet-toast">
      <b>🙈 {pet.name} بهدلت الشاشة وتخبّت!</b>
      <span>لقيتها؟ اضغط عليها، أو خلّها ترتّب</span>
      <div className="row" style={{ gap: 8, marginTop: 10 }}>
        <button className="btn l sm" style={{ flex: 1 }} onClick={() => tidy(`${pet.name} رتّبت الشاشة ✨`)}><Icon n="sparkle" />رتّبي يا {pet.name}</button>
        <button className="btn sm pet-dark" style={{ flex: 1 }} onClick={() => hideIn.scrollIntoView({ behavior: 'smooth', block: 'center' })}><Icon n="search" />وين راحت؟</button>
      </div>
    </div>
  </>;

  const ghost = pet.style === 'ghost';
  const PW = 74; // loaf width on the name
  const LW = ghost ? 96 : 112; // size at the bottom
  const PLAY = ['ميااو 😺', 'هههه تدغدغني 😹', 'العب معي!', 'بررر 💚', 'مرة ثانية!'];
  const ANGRY = ['😾 لا تضربني!', 'خلاص عاد! 💢', 'زعلت منك 😤', 'ششش! 🙀'];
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
    const sab = parseFloat(getComputedStyle(document.querySelector('.nav') || document.body).paddingBottom) || 0;
    const s0 = PW / LW;
    const hLoaf = LW * 250 / 220 * s0;
    const x0 = perchAt.left + PW / 2, y0 = perchAt.top + hLoaf * 0.24;
    const H = window.innerHeight;
    const card = [...document.querySelectorAll('.content > .card, .content > .hero')].map((c) => c.getBoundingClientRect()).find((r) => r.top > H * 0.3 && r.top < H * 0.62);
    const y1 = card ? card.top + 2 : H * 0.48;
    const x1 = off + W * 0.42;
    const fx = Math.max(8, Math.min(W - LW - 8, Math.round(x1 - off - 60 - LW / 2)));
    const x2 = off + fx + LW / 2, y2 = H - 56 - sab;
    const h = LW * 240 / 200;
    localStorage.removeItem(perchKey);
    setCpose('loaf'); setCfx('');
    setClimb({ x0, y0, x1, y1, x2, y2, s0, h });
    setPerched(false);
    setTimeout(() => {
      setX(fx);
      landRef.current = true; setLanded(true);
      spotRef.current = 'peek'; setSpot('peek'); setLeaving(false);
      setClimb(null);
    }, 4300);
  };

  if (climb) return (
    <div ref={climbRef} className={'pet-climb ' + cfx}>
      <Cat pet={pet} w={LW} pose={ghost ? 'sit' : cpose} tail={cpose === 'loaf' ? 'down' : undefined} />
      {cfx === 'oops' && <span className="pet-oops">😅</span>}
    </div>
  );

  if (perched) return perchAt && (
    <div className="pet-perch" style={{ top: perchAt.top + 'px', left: perchAt.left + 'px' }}>
      <button className="pet-me" onClick={comeDown} aria-label={`نزّلي ${pet.name}`}>
        <Cat pet={pet} w={ghost ? 60 : PW} pose={ghost ? 'peek' : 'loaf'} tail="down" />
      </button>
    </div>
  );

  const say = react ? <div className={'pet-bubble ' + react.k} key={react.n}>{react.t}</div>
    : found ? <div className="pet-bubble">{found}</div> : bubble ? <button className="pet-bubble" onClick={() => go(bubble.to)}>{bubble.t}<small>{bubble.s}</small></button> : null;
  if (!spot) return null;
  // options pop out of the cat in a small arc toward the middle of the screen
  const opts = [
    ...(bubble?.to === '/chat' ? [{ k: 'chat', l: 'الرسائل', do: () => go('/chat') }] : []),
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
      <div key={spot} className={'pet-edge ' + spot + (leaving ? ' out' : '') + (landed ? ' landed' : '') + (menu ? ' looking' : '') + (react ? ' r-' + react.k : '')} style={{ '--x': x + 'px', '--y': y + '%', '--look': look + 'deg', '--lookY': lookUp ? '-5px' : '4px' }}>
        {!menu && say}
        <button className="pet-me" onPointerDown={onDown} onPointerUp={onUp} onPointerLeave={onCancel} onPointerCancel={onCancel} onContextMenu={(e) => e.preventDefault()} aria-label={pet.name}>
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
