// The cat on the home screen: walks along the bottom, points at new chat messages,
// and sometimes messes up the quick buttons and hides behind a card.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useHouse, go } from '../App';
import { Icon } from './ui';
import { Cat, CatBack, CatFace, myPet, stats, sleeping, usePets } from './pets';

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
    const one = !mess && tidyStyle.current === 'one';
    items.forEach((e, i) => { e.style.transition = 'transform .6s cubic-bezier(.3,1.4,.5,1)'; e.style.transitionDelay = one ? i * 0.32 + 's' : '0s'; e.style.transform = mess ? tf[i % 4] : ''; });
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

  // climbing down like a person: turns its back, hangs from the name, steps down hand over hand,
  // looks back at you halfway, then turns around and hops to the bottom
  const climbRef = useRef();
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
    let t = 0;
    k(0, x0, yl, { s: s0 }); pose(350, 'loaf', 'lookdown');
    k(900, x0, yl, { s: s0 }); k(1000, x0, yl, { s: s0, sx: .08 });
    pose(1000, 'b0', ''); k(1001, x0, yb(ledge) - 6, { s: s0, sx: .08 }); k(1150, x0, yb(ledge), { s: s0 });
    const dist = (y2 - hb * 0.95) - yb(ledge), n = Math.max(3, Math.ceil(dist / 62)), d = dist / n;
    let y = yb(ledge); t = 1250;
    // dressed up: fixes the agal first, then hitches up the dishdasha
    if (climb.ghutra) { pose(t, 'fix', 'fixing'); k(t, x0, y, { s: s0 }); k(t + 500, x0, y, { s: s0, r: -3 }); k(t + 1000, x0, y, { s: s0 }); t += 1100; }
    if (climb.dish) { pose(t, 'lift', ''); k(t, x0, y, { s: s0 }); k(t + 250, x0, y - 4, { s: s0, sy: 1.03 }); k(t + 500, x0, y, { s: s0 }); ps.push([t + 600, 'lifted']); t += 900; }
    for (let i = 1; i <= n; i++) {
      pose(t, i % 2 ? 'b1' : 'b0', '');
      k(t, x0, y, { s: s0, r: 0 });
      k(t + 140, x0 + (i % 2 ? 2 : -2), y + d * 0.35, { s: s0, r: i % 2 ? 3 : -3 });
      y += d;
      k(t + 330, x0, y, { s: s0, r: 0, e: 'ease-out' });
      t += 420;
      if (i === Math.ceil(n / 2)) { pose(t, 'look', 'oops'); k(t + 200, x0, y + 3, { s: s0, r: 4 }); k(t + 1300, x0, y, { s: s0 }); t += 1450; }
    }
    // turn around and hop down
    k(t, x0, y, { s: s0 }); k(t + 120, x0, y, { s: s0, sx: .08 });
    pose(t + 120, 'sit', '');
    const sitTop = y - hb * 0.87; // paws line ~ where the head will be
    const ys = sitTop + LW * 240 / 200 * s0 * 0.96;
    k(t + 121, x0, ys, { s: s0, sx: .08 }); k(t + 260, x0, ys, { s: s0, sy: .9, sx: 1.06 });
    for (let i = 1; i <= 8; i++) { const u = i / 8; k(t + 260 + 420 * u, x0, ys + (y2 - ys) * u * u - 4 * 22 * u * (1 - u), { s: s0 + (1 - s0) * u, sy: 1.05, sx: .97, e: 'linear' }); }
    t += 680;
    k(t + 80, x0, y2, { s: 1, sx: 1.2, sy: .78 }); k(t + 190, x0, y2, { s: 1, sx: .95, sy: 1.06 }); k(t + 300, x0, y2, { s: 1 });
    k(t + 700, x0, y2 + h * .52, { s: 1, e: 'ease-in' });
    const T = t + 700;
    const frames = f.map(({ t: ft, x, y: fy, o }) => ({ offset: ft / T, transform: `translate(${x}px,${fy}px) translate(-50%,-100%) rotate(${o.r || 0}deg) scale(${(o.s || 1) * (o.sx || 1)},${(o.s || 1) * (o.sy || 1)})`, easing: o.e || 'ease-in-out' }));
    const an = climbRef.current.animate(frames, { duration: T, fill: 'forwards' });
    const ts = ps.map(([pt, v, fx]) => setTimeout(() => { if (v === 'lifted') { setLifted(true); return; } setCpose(v); setCfx(fx); }, pt));
    ts.push(setTimeout(() => setCfx(''), 1000));
    ts.push(setTimeout(climb.done, T));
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
  const req = pets.find((x) => x.visit_req === me.user_id);
  const bubble = msgs > 0 ? { t: `عندك ${msgs} ${msgs > 2 && msgs < 11 ? 'رسائل' : 'رسالة'} جديدة 💬`, s: 'اضغط هنا وأوديك', to: '/chat' }
    : req ? { t: `${req.name} تبي تزورك`, e: 'happy', face: req, s: 'اضغط هنا ووافق أو ارفض', to: '/pet' }
    : s.food < 30 ? { t: 'جوعانة!', e: 'cry', s: 'اضغط هنا وأكّلني', to: '/pet' }
    : s.clean < 25 ? { t: 'أبي أتنظف', e: 'oops', s: 'اضغط هنا', to: '/pet' } : null;
  const tidy = (msg, e = 'happy') => { tidyStyle.current = ''; setMess(false); setFound([msg, e]); setTimeout(() => setFound(''), 2500); };
  // "tidy up" scene: walks in annoyed, does the job (smoke / spin / one by one), then stands at attention
  const ANNOYED = [['أوف… طيب طيب', 'pout'], ['يعني لازم أنا؟', 'weary'], ['حاضر… بس آخر مرة', 'pout'], ['ما في أحد غيري؟', 'cry']];
  const DONE = [['لا تشكرني على ذلك، فأنا في خدمتك', 'grin'], ['تم الترتيب يا معلّم', 'happy'], ['المرة الجاية رتّبها بنفسك', 'smirk'], ['نظيف ولامع', 'joy'], ['طلباتك أوامر', 'kiss'], ['خلصت! وين مكافأتي؟', 'love']];
  const pick1 = (a) => a[Math.floor(Math.random() * a.length)];
  const tidyShow = () => {
    const qa = document.querySelector('.content .qa');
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
      <b><CatFace pet={pet} expr="smirk" size={24} />{pet.name} بهدلت الشاشة وتخبّت!</b>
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
    const fx = Math.max(8, Math.min(W - LW - 8, Math.round(perchAt.left + PW / 2 - off - LW / 2)));
    const x0 = off + fx + LW / 2;
    localStorage.removeItem(perchKey);
    setCpose('loaf'); setCfx(''); setLifted(false);
    const wear = pet.wear || [];
    setClimb({ ghutra: wear.includes('ghutra'), dish: wear.includes('dishdasha'), x0, ledge: perchAt.top, y2: window.innerHeight - 56 - sab, s0, LW, h: LW * 240 / 200, done: () => {
      setX(fx);
      landRef.current = true; setLanded(true);
      spotRef.current = 'peek'; setSpot('peek'); setLeaving(false);
      setClimb(null);
    } });
    setPerched(false);
  };

  if (climb) return (
    <div ref={climbRef} className={'pet-climb ' + cfx}>
      {cpose === 'sit' || cpose === 'loaf'
        ? <Cat pet={pet} w={ghost ? LW * 0.9 : LW} pose={ghost ? 'sit' : cpose} tail={cpose === 'loaf' ? 'down' : undefined} happy={cpose === 'sit'} />
        : <CatBack pet={pet} w={LW} step={cpose === 'b1' ? 1 : 0} look={cpose === 'look'} act={cpose === 'fix' || cpose === 'lift' ? cpose : undefined} lifted={lifted && cpose !== 'lift'} />}
      {cfx === 'oops' && <span className="pet-oops"><CatFace pet={pet} expr="oops" size={30} /></span>}
    </div>
  );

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
