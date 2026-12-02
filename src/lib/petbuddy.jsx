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
  const msgs = unread + dmUnread;
  const away = pet && pet.visiting && house.pets_mode === 'each';

  // once a day (and the first time) it may mess up the screen and hide
  useEffect(() => {
    if (!pet || away || !house.pets_mess) return;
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
    if (!pet || away || mess) return;
    const pick = () => {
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
  }, [pet?.id, away, mess, msgs]);

  // ring the chat tab while the cat points at it
  const pointing = !!pet && !away && !mess && msgs > 0 && !walking;
  useEffect(() => {
    const chat = document.querySelector('.nav a[href="#/chat"]');
    chat?.classList.toggle('pet-point', pointing);
    return () => chat?.classList.remove('pet-point');
  }, [pointing]);

  if (!pet || away) return null;
  const s = stats(pet);
  const asleep = sleeping(pet);
  const bubble = msgs > 0 ? { t: `عندك ${msgs} ${msgs > 2 && msgs < 11 ? 'رسائل' : 'رسالة'} جديدة 💬`, s: 'اضغط عليّ وأوديك', to: '/chat' }
    : s.food < 30 ? { t: 'جوعانة! 🥺', s: 'اضغط وأكّلني', to: '/pet' }
    : s.clean < 25 ? { t: 'أبي أتنظف 🛁', s: 'اضغط عليّ', to: '/pet' } : null;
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
  const tap = () => go(bubble?.to || '/pet');
  const say = found ? <div className="pet-bubble">{found}</div> : bubble ? <button className="pet-bubble" onClick={() => go(bubble.to)}>{bubble.t}<small>{bubble.s}</small></button> : null;
  if (!spot) return null;
  return (
    <div key={spot} className={'pet-edge ' + spot + (leaving ? ' out' : '')} style={{ '--x': x + 'px', '--y': y + '%' }}>
      {say}
      <button className="pet-me" onClick={tap} aria-label={pet.name}>
        {spot === 'nap' && !ghost
          ? <Cat pet={pet} w={132} pose="loaf" closed />
          : <Cat pet={pet} w={spot.startsWith('side') ? (ghost ? 110 : 124) : ghost ? 96 : 112} pose="peek" happy={s.fun > 70} />}
      </button>
      {spot === 'nap' && <span className="pet-zz">z<small>z</small></span>}
    </div>
  );
}
