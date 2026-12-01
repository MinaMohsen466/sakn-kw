import { useEffect, useState } from 'react';

// A sand timer for the rest of the day: the top holds what is left until midnight,
// the bottom what has passed. Updates every 30 seconds.
export function DayHourglass() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30e3); return () => clearInterval(t); }, []);
  const start = new Date(now); start.setHours(0, 0, 0, 0);
  const left = Math.max(0, 864e5 - (now - start)); // ms until midnight
  const r = left / 864e5;
  const h = Math.floor(left / 36e5), m = Math.floor((left % 36e5) / 6e4);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const daysLeft = monthEnd.getDate() - now.getDate();
  const day = now.toLocaleDateString('ar-KW-u-nu-latn', { weekday: 'long' });
  const H = 36; // height of each bulb in the drawing
  return (
    <div className="card hg">
      <svg viewBox="0 0 64 96" className="hg-svg" aria-hidden="true">
        <defs>
          <clipPath id="hgTop"><path d="M12 10 H52 C52 30 38 38 33.5 46 H30.5 C26 38 12 30 12 10 Z" /></clipPath>
          <clipPath id="hgBot"><path d="M30.5 50 H33.5 C38 58 52 66 52 86 H12 C12 66 26 58 30.5 50 Z" /></clipPath>
          <linearGradient id="hgSand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#D9FF8F" /><stop offset="1" stopColor="#A8E04A" /></linearGradient>
        </defs>
        <rect x="6" y="4" width="52" height="6" rx="3" className="hg-cap" />
        <rect x="6" y="86" width="52" height="6" rx="3" className="hg-cap" />
        <g clipPath="url(#hgTop)"><rect x="0" y={46 - H * r} width="64" height={H * r + 1} fill="url(#hgSand)" /></g>
        <g clipPath="url(#hgBot)"><rect x="0" y={86 - H * (1 - r)} width="64" height={H * (1 - r) + 1} fill="url(#hgSand)" /></g>
        {r > 0 && <line x1="32" y1="46" x2="32" y2={86 - H * (1 - r)} className="hg-stream" />}
        <path d="M12 10 H52 C52 30 38 38 33.5 46 V50 C38 58 52 66 52 86 H12 C12 66 26 58 30.5 50 V46 C26 38 12 30 12 10 Z" className="hg-glass" />
      </svg>
      <div className="grow">
        <div className="s">باقي على نهاية {day}</div>
        <div className="hg-time">{h > 0 && <>{h}<small>{h === 1 ? 'ساعة' : h <= 10 ? 'ساعات' : 'ساعة'}</small></>}{h > 0 && m > 0 && <small>و</small>}{(m > 0 || h === 0) && <>{m}<small>دقيقة</small></>}</div>
        <div className="hg-bar"><i style={{ width: `${(1 - r) * 100}%` }} /></div>
        <div className="s" style={{ marginTop: 6 }}>{daysLeft === 0 ? 'اليوم آخر يوم في الشهر' : `وباقي ${daysLeft} ${daysLeft === 1 ? 'يوم' : daysLeft <= 10 ? 'أيام' : 'يوم'} على نهاية الشهر`}</div>
      </div>
    </div>
  );
}
