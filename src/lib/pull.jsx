import { useEffect, useRef, useState } from 'react';

const MAX = 110, TRIGGER = 70;

// Small hourglass that drops in from the top when the page is pulled down at the top,
// and keeps flipping while the app reloads its data.
export function PullToRefresh({ onRefresh }) {
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const st = useRef({ y0: null, pull: 0, busy: false });

  useEffect(() => {
    const s = st.current;
    const blocked = (t) => t.closest?.('.sheet, .msg-sheet, textarea, input, .mention-list, audio');
    const down = (e) => { if (s.busy || window.scrollY > 0 || blocked(e.target)) { s.y0 = null; return; } s.y0 = e.touches[0].clientY; };
    const move = (e) => {
      if (s.y0 == null) return;
      const dy = e.touches[0].clientY - s.y0;
      if (dy <= 0 || window.scrollY > 0) { if (s.pull) { s.pull = 0; setPull(0); } return; }
      s.pull = Math.min(MAX, dy * 0.5);
      setPull(s.pull);
      if (e.cancelable) e.preventDefault();
    };
    const up = async () => {
      if (s.y0 == null) return;
      s.y0 = null;
      if (s.pull >= TRIGGER) {
        s.busy = true; setBusy(true); setPull(TRIGGER); navigator.vibrate?.(10);
        const t0 = Date.now();
        try { await onRefresh(); } catch { /* ignore */ }
        window.dispatchEvent(new Event('app:refresh'));
        await new Promise((r) => setTimeout(r, Math.max(0, 900 - (Date.now() - t0)))); // let it flip at least once
        s.busy = false; setBusy(false);
      }
      s.pull = 0; setPull(0);
    };
    window.addEventListener('touchstart', down, { passive: true });
    window.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('touchend', up);
    window.addEventListener('touchcancel', up);
    return () => {
      window.removeEventListener('touchstart', down); window.removeEventListener('touchmove', move);
      window.removeEventListener('touchend', up); window.removeEventListener('touchcancel', up);
    };
  }, [onRefresh]);

  const p = Math.min(1, pull / TRIGGER);
  const shown = pull > 0 || busy;
  return (
    <div className={'ptr' + (shown ? ' on' : '') + (busy ? ' busy' : '')} style={{ transform: `translate(-50%, ${shown ? Math.max(pull, busy ? TRIGGER : 0) - 50 : -60}px)` }} aria-hidden={!shown}>
      <div className="ptr-pill">
        <MiniHourglass level={busy ? 0.5 : 1 - p * 0.6} spin={busy} />
        {(busy || p >= 1) && <span>{busy ? 'جاري التحديث' : 'اترك للتحديث'}</span>}
      </div>
    </div>
  );
}

function MiniHourglass({ level, spin }) {
  const H = 15, top = H * level, bot = H * (1 - level);
  return (
    <svg viewBox="0 0 28 40" className={'ptr-hg' + (spin ? ' spin' : '')}>
      <defs>
        <clipPath id="ptrT"><path d="M6 5 H22 C22 13 16 16 14.6 20 H13.4 C12 16 6 13 6 5 Z" /></clipPath>
        <clipPath id="ptrB"><path d="M13.4 20 H14.6 C16 24 22 27 22 35 H6 C6 27 12 24 13.4 20 Z" /></clipPath>
      </defs>
      <rect x="3" y="2" width="22" height="3" rx="1.5" fill="#0E3B2E" />
      <rect x="3" y="35" width="22" height="3" rx="1.5" fill="#0E3B2E" />
      <g clipPath="url(#ptrT)"><rect x="0" y={20 - top} width="28" height={top + 0.5} fill="#B8EC5A" /></g>
      <g clipPath="url(#ptrB)"><rect x="0" y={35 - bot} width="28" height={bot + 0.5} fill="#A8E04A" /></g>
      <path d="M6 5 H22 C22 13 16 16 14.6 20 C16 24 22 27 22 35 H6 C6 27 12 24 13.4 20 C12 16 6 13 6 5 Z" fill="none" stroke="#1F5A45" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}
