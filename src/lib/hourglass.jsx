import { useEffect, useRef, useState } from 'react';

// Small header hourglass: the sand runs out over each hour, then it flips and starts again.
export function DayChip({ onClick }) {
  const [now, setNow] = useState(() => new Date());
  const [flip, setFlip] = useState(false);
  const hour = useRef(now.getHours());
  useEffect(() => {
    const t = setInterval(() => {
      const d = new Date();
      if (d.getHours() !== hour.current) { hour.current = d.getHours(); setFlip(true); setTimeout(() => setFlip(false), 900); }
      setNow(d);
    }, 10e3);
    return () => clearInterval(t);
  }, []);
  const r = 1 - (now.getMinutes() * 60 + now.getSeconds()) / 3600; // share of the hour left
  const H = 15, top = H * r, bot = H * (1 - r);
  return (
    <button className={'day-chip' + (flip ? ' flip' : '')} onClick={onClick} aria-label="يومك في السكن">
      <svg viewBox="0 0 28 40" className="day-hg">
        <defs>
          <clipPath id="dcT"><path d="M6 5 H22 C22 13 16 16 14.6 20 H13.4 C12 16 6 13 6 5 Z" /></clipPath>
          <clipPath id="dcB"><path d="M13.4 20 H14.6 C16 24 22 27 22 35 H6 C6 27 12 24 13.4 20 Z" /></clipPath>
        </defs>
        <rect x="3" y="2" width="22" height="3" rx="1.5" fill="#0E3B2E" />
        <rect x="3" y="35" width="22" height="3" rx="1.5" fill="#0E3B2E" />
        <g clipPath="url(#dcT)"><rect x="0" y={20 - top} width="28" height={top + 0.5} fill="#B8EC5A" /></g>
        <g clipPath="url(#dcB)"><rect x="0" y={35 - bot} width="28" height={bot + 0.5} fill="#A8E04A" /></g>
        <line x1="14" y1="20" x2="14" y2={35 - bot} className="day-stream" />
        <path d="M6 5 H22 C22 13 16 16 14.6 20 C16 24 22 27 22 35 H6 C6 27 12 24 13.4 20 C12 16 6 13 6 5 Z" fill="none" stroke="#1F5A45" strokeWidth="1.4" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
