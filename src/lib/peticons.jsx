// Small filled two-tone icons for the cat screens, in the app colours (deep green + lime).
const G = '#0E3B2E', G2 = '#1B6B52', L = '#C6F36B', L2 = '#A8E04A', W = '#fff';
const ICONS = {
  food: <>
    <path d="M10 14c3-4 7-5.5 10-5.5s5.5 2 6.5 5.5c-1 3.5-3.5 5.5-6.5 5.5S13 18 10 14z" fill={L} stroke={G} strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M10 14 7.5 10.5v7z" fill={L2} stroke={G} strokeWidth="1.6" strokeLinejoin="round" />
    <circle cx="22.5" cy="12.5" r="1.2" fill={G} /><path d="M17 11.5c1 1.6 1 3.4 0 5" stroke={G} strokeWidth="1.4" fill="none" strokeLinecap="round" />
    <path d="M4 20h24l-2.2 5.5a3 3 0 0 1-2.8 2H9a3 3 0 0 1-2.8-2z" fill={G2} stroke={G} strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M8 23.5h16" stroke={L} strokeWidth="1.6" strokeLinecap="round" opacity=".7" />
  </>,
  play: <>
    <circle cx="15" cy="15" r="10" fill={L} stroke={G} strokeWidth="1.6" />
    <path d="M6 12c4 1.5 10 1 15-3.5M7 19.5c4-3.5 10-5 16.5-4M12 5.6c3 4 4 11.5 1.5 19" stroke={G2} strokeWidth="1.5" fill="none" strokeLinecap="round" />
    <path d="M24 21c3 2 4 5 2 7" stroke={G} strokeWidth="1.6" fill="none" strokeLinecap="round" />
  </>,
  bath: <>
    <path d="M3.5 16h25v2.5a7 7 0 0 1-7 7h-11a7 7 0 0 1-7-7z" fill={G2} stroke={G} strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M8 25.5 6.5 28M24 25.5l1.5 2.5" stroke={G} strokeWidth="1.6" strokeLinecap="round" />
    <circle cx="10" cy="12" r="3.6" fill={W} stroke={G} strokeWidth="1.4" /><circle cx="16.5" cy="9" r="4.4" fill={L} stroke={G} strokeWidth="1.4" /><circle cx="22.5" cy="12.5" r="3" fill={W} stroke={G} strokeWidth="1.4" />
    <circle cx="15.2" cy="7.6" r="1.1" fill={W} />
  </>,
  sleep: <>
    <path d="M24 19.5A10 10 0 0 1 12 6.5a10 10 0 1 0 12 13z" fill={L} stroke={G} strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M19 4h5l-5 5h5" stroke={G} strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="26" cy="12" r="1.2" fill={G2} /><circle cx="22" cy="25" r="1" fill={G2} />
  </>,
  fight: <>
    <path d="M16 3l2.6 6.4 6.6-2-3 6.2 6 3.4-6.8 1.6 1.4 6.8-5.6-4-4.2 5.6-.8-6.9-6.9.4 4.9-4.9L4.6 9.4l6.7 1.2z" fill={L} stroke={G} strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M13 14l6 4M19 13.5l-5.5 5" stroke={G} strokeWidth="1.8" strokeLinecap="round" />
  </>,
  makeup: <>
    <path d="M16 27S4 20 4 12a6 6 0 0 1 12-1.5A6 6 0 0 1 28 12c0 8-12 15-12 15z" fill={L} stroke={G} strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M9 11.5a3 3 0 0 1 3-2.5" stroke={W} strokeWidth="1.8" fill="none" strokeLinecap="round" />
  </>,
  closet: <>
    <path d="M11 4 4.5 7.5 3 14l4 1.5L8.5 13v14h15V13l1.5 2.5 4-1.5-1.5-6.5L21 4c-.6 2.5-2.6 4-5 4s-4.4-1.5-5-4z" fill={G2} stroke={G} strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M12.5 17h7" stroke={L} strokeWidth="2" strokeLinecap="round" /><circle cx="16" cy="21.5" r="1.4" fill={L} />
  </>,
  visit: <>
    <path d="M4 15 16 5l12 10v11a1.5 1.5 0 0 1-1.5 1.5h-21A1.5 1.5 0 0 1 4 26z" fill={G2} stroke={G} strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M12.5 27.5V20h7v7.5" fill={L} stroke={G} strokeWidth="1.6" strokeLinejoin="round" />
    <ellipse cx="16" cy="14.5" rx="2.6" ry="2.2" fill={L} />
  </>,
  home: <>
    <path d="M4 15 16 5l12 10v11a1.5 1.5 0 0 1-1.5 1.5h-21A1.5 1.5 0 0 1 4 26z" fill={L} stroke={G} strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M12.5 27.5V20h7v7.5" fill={G2} stroke={G} strokeWidth="1.6" strokeLinejoin="round" />
  </>,
  paw: <>
    <ellipse cx="16" cy="20.5" rx="6.5" ry="5.5" fill={L} stroke={G} strokeWidth="1.6" />
    <circle cx="7.5" cy="13.5" r="2.8" fill={G2} /><circle cx="12.5" cy="8" r="2.8" fill={G2} /><circle cx="19.5" cy="8" r="2.8" fill={G2} /><circle cx="24.5" cy="13.5" r="2.8" fill={G2} />
  </>,
};
export const PET_KIND_ICON = { feed: 'food', share: 'food', play: 'play', together: 'play', bath: 'bath', sleep: 'sleep', fight: 'fight', makeup: 'makeup', visit: 'visit', accept: 'visit', decline: 'home', cancel: 'home', return: 'home' };
export function PetIcon({ n, size = 30 }) {
  return <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">{ICONS[n] || ICONS.paw}</svg>;
}
