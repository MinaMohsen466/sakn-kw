import { useEffect, useRef, useState } from 'react';

const MAX = 120, TRIGGER = 70, HOLD = 60;

// Native-style pull to refresh: the whole screen slides down with the finger,
// and a spinner sits in the gap above it while the app reloads its data.
export function PullToRefresh({ onRefresh, children }) {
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
        s.busy = true; setBusy(true); setPull(HOLD); navigator.vibrate?.(10);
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
  const off = busy ? HOLD : pull;
  const shown = off > 0;
  return (
    <>
      <div className={'ptr' + (shown ? ' on' : '') + (dragging(pull, busy) ? ' drag' : '')} style={{ transform: `translate(-50%, ${shown ? Math.max(0, off / 2 - 21) : -50}px) scale(${busy ? 1 : 0.6 + 0.4 * p})` }} aria-hidden={!shown}>
        <svg viewBox="0 0 26 26" className={'ptr-ring' + (busy ? ' spin' : '')}>
          <circle className="bg" cx="13" cy="13" r="10" />
          <circle className="fg" cx="13" cy="13" r="10" strokeDasharray="62.8" strokeDashoffset={busy ? 44 : 62.8 * (1 - p)} />
        </svg>
      </div>
      <div className={'ptr-body' + (dragging(pull, busy) ? ' drag' : '')} style={shown ? { transform: `translateY(${off}px)` } : undefined}>{children}</div>
    </>
  );
}

const dragging = (pull, busy) => pull > 0 && !busy;
