import { useState } from 'react';
import { Icon } from './icons';

// A small built-in emoji picker (no extra download), grouped like the phone keyboard.
const GROUPS = [
  ['😀', 'وجوه', '😀 😃 😄 😁 😆 😅 🤣 😂 🙂 🙃 😉 😊 😇 🥰 😍 🤩 😘 😗 😋 😛 😜 🤪 😝 🤑 🤗 🤭 🤫 🤔 🤐 🤨 😐 😑 😶 😏 😒 🙄 😬 😮‍💨 🤥 😌 😔 😪 🤤 😴 😷 🤒 🤕 🤢 🤮 🥵 🥶 🥴 😵 🤯 🤠 🥳 😎 🤓 🧐 😕 😟 🙁 😮 😯 😲 😳 🥺 😦 😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 😈 💀 💩 🤡 👻 👽 🤖 😺 😸 😹 😻 😼 😽 🙀 😿 😾'],
  ['👋', 'إيدين', '👍 👎 👌 🤌 🤏 ✌️ 🤞 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ ✋ 🤚 🖐️ 🖖 👋 👏 🙌 👐 🤲 🤝 🙏 ✍️ 💪 🦾 🫶 🫡 🫠 🫣 🫢 👀 🧠 🙋 🙆 🙅 🤷 🤦 🙇 💁 🧏'],
  ['❤️', 'قلوب', '❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❣️ 💕 💞 💓 💗 💖 💘 💝 💯 💢 💥 💫 💦 💨 🔥 ✨ ⭐ 🌟 ⚡ 🎉 🎊 🎈 🎁 🏆 🥇 ✅ ❌ ⚠️ ❗ ❓ 💤 🔔 📣'],
  ['🍕', 'أكل', '🍏 🍎 🍐 🍊 🍋 🍌 🍉 🍇 🍓 🍒 🍑 🥭 🍍 🥥 🥝 🍅 🥑 🍆 🥔 🥕 🌽 🌶️ 🥒 🥬 🧄 🧅 🍞 🥐 🧀 🥚 🍳 🥞 🥓 🍗 🍖 🌭 🍔 🍟 🍕 🥪 🌮 🌯 🥗 🍝 🍜 🍲 🍛 🍣 🍱 🥟 🍤 🍚 🍰 🎂 🧁 🍩 🍪 🍫 🍬 🍿 ☕ 🍵 🧃 🥤 🧋 🍽️'],
  ['🏠', 'البيت', '🏠 🏡 🏢 🛋️ 🛏️ 🚪 🪟 🚿 🛁 🚽 🧻 🧼 🧽 🧹 🧺 🧴 🪣 🔑 🗝️ 💡 🔌 🔋 📺 📱 💻 ⌨️ 🖨️ 📦 🛒 💰 💵 💳 🧾 📄 📌 📎 ✂️ 🔧 🔨 🪛 🧰 🧯 🌡️ ❄️ ☀️ 🌙 ⏰ 📅 🚗 🚕 🚌 ✈️ 🕌 🕋 ⚽ 🎮 🎧 🎵 🐈 🐕 🐟'],
];
const KEY = 'recentEmoji';
export function recent() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } }
export function pushRecent(e) { try { localStorage.setItem(KEY, JSON.stringify([e, ...recent().filter((x) => x !== e)].slice(0, 16))); } catch { /* ignore */ } }

export default function EmojiPicker({ current, onPick, onClose }) {
  const rec = recent();
  const [tab, setTab] = useState(rec.length ? -1 : 0);
  const list = tab === -1 ? rec : GROUPS[tab][2].split(' ');
  return (
    <div className="sheet-bg" style={{ zIndex: 70 }} onClick={onClose}>
      <div className="sheet emoji-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ marginBottom: 8 }}><h2>اختر إيموجي</h2><button className="ic icl" onClick={onClose} aria-label="إغلاق"><Icon n="x" /></button></div>
        <div className="emoji-tabs">
          {rec.length > 0 && <button className={tab === -1 ? 'on' : ''} onClick={() => setTab(-1)} aria-label="الأخيرة">🕘</button>}
          {GROUPS.map(([ico, label], i) => <button key={i} className={tab === i ? 'on' : ''} onClick={() => setTab(i)} aria-label={label}>{ico}</button>)}
        </div>
        <div className="emoji-grid">{list.map((e) => <button key={e} className={current === e ? 'on' : ''} onClick={() => onPick(e)}>{e}</button>)}</div>
      </div>
    </div>
  );
}
