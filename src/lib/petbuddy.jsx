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
  const [x, setX] = useState(16);
  const [walking, setWalking] = useState(false);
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

  // wander along the bottom; go stand by the chat tab when there are new messages
  useEffect(() => {
    if (!pet || away || mess) return;
    const place = () => {
      const chat = document.querySelector('.nav a[href="#/chat"]');
      const W = Math.min(window.innerWidth, 480);
      let nx;
      if (msgs > 0 && chat) { const r = chat.getBoundingClientRect(); nx = r.left + r.width / 2 - 20 - (window.innerWidth - W) / 2; }
      else nx = 12 + Math.random() * (W - 110);
      setWalking(true); setX(Math.round(nx));
      setTimeout(() => setWalking(false), 1600);
    };
    place();
    timer.current = setInterval(() => { if (!msgs && !sleeping(pet)) place(); }, 9000);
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

  return (
    <div className="pet-buddy" style={{ '--x': x + 'px' }}>
      {bubble && !walking && <button className="pet-bubble" onClick={() => go(bubble.to)}>{bubble.t}<small>{bubble.s}</small></button>}
      {found && <div className="pet-bubble">{found}</div>}
      <button className={'pet-me' + (walking ? ' walk' : '')} onClick={() => go(bubble?.to || '/pet')} aria-label={pet.name}>
        <Cat pet={pet} w={pet.style === 'ghost' ? 62 : 70} pose={asleep && !msgs ? 'loaf' : 'sit'} closed={asleep && !msgs} wave={msgs > 0} happy={s.fun > 70} />
      </button>
    </div>
  );
}
