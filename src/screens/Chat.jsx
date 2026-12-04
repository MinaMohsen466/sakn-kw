import { useEffect, useMemo, useRef, useState } from 'react';
import { go, useHouse } from '../App';
import { supabase } from '../lib/supabase';
import { Avatar, Header, Icon, Sheet } from '../lib/ui';
import { ask, notify } from '../lib/dialog';
import { signedUrl, uploadErrorText } from '../lib/receipts';
import { enablePush, notifyChat, pushState } from '../lib/push';
import { LINKS } from '../lib/remind';
import EmojiPicker, { pushRecent } from '../lib/emoji';

const ALL = '__all__';
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const time = (s) => { const d = new Date(s); return d.toLocaleTimeString('ar-KW-u-nu-latn', { hour: 'numeric', minute: '2-digit' }); };
const dayKey = (s) => new Date(s).toDateString();
function dayLabel(s) {
  const d = new Date(s); const t = new Date(); const y = new Date(); y.setDate(t.getDate() - 1);
  if (d.toDateString() === t.toDateString()) return 'اليوم';
  if (d.toDateString() === y.toDateString()) return 'أمس';
  return d.toLocaleDateString('ar-KW-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' });
}
const isAudio = (m) => m.kind === 'file' && (m.mime || '').startsWith('audio/');
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const kb = (b) => !b ? '' : b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';

async function compress(file, max = 1600) {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82));
}

export default function Chat() {
  const { house, me, isAdmin: houseAdmin, memberOf, nameOf, members, markChatRead, unread, dmUnread } = useHouse();
  // '#/chat' is the house group; '#/chat/<user id>' is a private chat with one member
  const peer = (location.hash.match(/^#\/chat\/([\w-]+)/) || [])[1] || null;
  const isAdmin = houseAdmin && !peer; // admin powers (pin, delete others) only apply in the group
  const belongs = (m) => peer ? ((m.user_id === me.user_id && m.to_user === peer) || (m.user_id === peer && m.to_user === me.user_id)) : !m.to_user;
  const [msgs, setMsgs] = useState(null);
  const [votes, setVotes] = useState([]);
  const [reacts, setReacts] = useState([]);
  const loadReacts = () => supabase.from('chat_reactions').select('message_id, user_id, emoji').eq('house_id', house.id).then(({ data }) => setReacts(data || []));
  const [urls, setUrls] = useState({});
  const [text, setText] = useState('');
  const [editing, setEditing] = useState(null);
  const [picked, setPicked] = useState({}); // name -> user_id chosen from the @ list
  const [push, setPush] = useState(pushState());
  const taRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [poll, setPoll] = useState(false);
  const [menu, setMenu] = useState(false);
  const [sheet, setSheet] = useState(null); // { m, rect, html }: message whose long-press menu is open
  const [replyTo, setReplyTo] = useState(null);
  const [drag, setDrag] = useState(null); // { id, dx } while swiping a message to reply
  const press = useRef(null);
  const openMenu = (m, el) => { navigator.vibrate?.(15); const r = el.getBoundingClientRect(); setSheet({ m, rect: { top: r.top, left: r.left, width: r.width, height: r.height }, html: el.outerHTML }); };
  const startReply = (m) => { setEditing(null); setReplyTo(m); setTimeout(() => taRef.current?.focus(), 50); };
  const longPress = (m) => ({
    onPointerDown: (e) => { if (e.target.closest('button,audio,a')) return; const el = e.currentTarget, x = e.clientX, y = e.clientY; press.current = { x, y, id: m.id, t: setTimeout(() => { press.current = null; setDrag(null); openMenu(m, el); }, 420) }; },
    onPointerMove: (e) => {
      const p = press.current; if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (Math.hypot(dx, dy) > 10) clearTimeout(p.t);
      if (Math.abs(dy) > 30 && !p.swipe) { press.current = null; setDrag(null); return; }
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) { p.swipe = true; setDrag({ id: m.id, dx: Math.max(-80, Math.min(80, dx)) }); }
    },
    onPointerUp: () => { const p = press.current; if (p) { clearTimeout(p.t); if (p.swipe && drag && Math.abs(drag.dx) >= 55) { navigator.vibrate?.(10); startReply(m); } } press.current = null; setDrag(null); },
    onPointerCancel: () => { if (press.current) clearTimeout(press.current.t); press.current = null; setDrag(null); },
    onContextMenu: (e) => { e.preventDefault(); openMenu(m, e.currentTarget); },
  });
  const [rec, setRec] = useState(null); // { secs }
  const recRef = useRef(null);
  const endRef = useRef(null); const fileRef = useRef(null); const imgRef = useRef(null);

  // one reaction per person per message, like WhatsApp: same emoji again removes it
  async function react(m, emoji) {
    pushRecent(emoji);
    const cur = reacts.find((r) => r.message_id === m.id && r.user_id === me.user_id);
    setReacts((l) => [...l.filter((r) => !(r.message_id === m.id && r.user_id === me.user_id)), ...(cur?.emoji === emoji ? [] : [{ message_id: m.id, user_id: me.user_id, emoji }])]);
    const { error } = cur?.emoji === emoji
      ? await supabase.from('chat_reactions').delete().eq('message_id', m.id).eq('user_id', me.user_id)
      : await supabase.from('chat_reactions').upsert({ message_id: m.id, user_id: me.user_id, house_id: house.id, emoji }, { onConflict: 'message_id,user_id' });
    if (error) loadReacts();
  }
  async function load() {
    const base = () => supabase.from('chat_messages').select('*').eq('house_id', house.id);
    const parts = peer
      ? await Promise.all([base().eq('user_id', me.user_id).eq('to_user', peer).order('created_at', { ascending: false }).limit(200), base().eq('user_id', peer).eq('to_user', me.user_id).order('created_at', { ascending: false }).limit(200)])
      : [await base().is('to_user', null).order('created_at', { ascending: false }).limit(200)];
    setMsgs(parts.flatMap((x) => x.data || []).filter(belongs).sort((a, b) => a.created_at.localeCompare(b.created_at)).slice(-200));
    const { data: v } = await supabase.from('poll_votes').select('*').eq('house_id', house.id);
    setVotes(v || []);
    loadReacts();
  }
  useEffect(() => {
    load();
    const ch = supabase.channel('chat-' + house.id + (peer || ''))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `house_id=eq.${house.id}` }, (p) => belongs(p.new) && setMsgs((l) => l && !l.some((x) => x.id === p.new.id) ? [...l, p.new] : l))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'chat_messages', filter: `house_id=eq.${house.id}` }, (p) => setMsgs((l) => l && l.map((x) => x.id === p.new.id ? { ...x, ...p.new } : x)))
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'chat_messages' }, (p) => setMsgs((l) => l && l.filter((x) => x.id !== p.old.id)))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_reactions', filter: `house_id=eq.${house.id}` }, loadReacts)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'poll_votes', filter: `house_id=eq.${house.id}` }, () => supabase.from('poll_votes').select('*').eq('house_id', house.id).then(({ data }) => setVotes(data || [])))
      .subscribe();
    window.addEventListener('app:refresh', load);
    return () => { supabase.removeChannel(ch); window.removeEventListener('app:refresh', load); };
  }, [house.id, peer]);

  // Scrolling like WhatsApp: open on the latest message and stay pinned to the bottom while
  // images/voice notes load; if you scrolled up to read, new messages don't yank you down,
  // they show as a count on the arrow button instead.
  const listRef = useRef(null);
  const atBottom = useRef(true); // was the view at the bottom before the last change?
  const settleUntil = useRef(0); // keep forcing the bottom while the first screen loads
  const seen = useRef(null); // created_at of the newest message already handled
  const [away, setAway] = useState(false); // scrolled up far enough to show the arrow
  const [fresh, setFresh] = useState(0); // messages that arrived while scrolled up
  const gap = () => document.documentElement.scrollHeight - window.scrollY - window.innerHeight;
  const toBottom = (smooth) => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: smooth ? 'smooth' : 'instant' });
  useEffect(() => {
    const onScroll = () => {
      const g = gap();
      atBottom.current = g < 80;
      setAway(g > 240);
      if (atBottom.current) setFresh(0);
    };
    // touching or wheeling means the reader took over, so stop forcing the bottom
    const takeOver = () => { settleUntil.current = 0; };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('touchstart', takeOver, { passive: true });
    addEventListener('wheel', takeOver, { passive: true });
    // content grew (image or voice note loaded, reaction added): stay at the bottom if we were there
    const ro = new ResizeObserver(() => { if (atBottom.current || Date.now() < settleUntil.current) toBottom(false); });
    if (listRef.current) ro.observe(listRef.current);
    return () => { removeEventListener('scroll', onScroll); removeEventListener('touchstart', takeOver); removeEventListener('wheel', takeOver); ro.disconnect(); };
  }, []);
  useEffect(() => {
    if (!msgs) return;
    const last = msgs[msgs.length - 1];
    if (seen.current === null) { // first load: jump straight to the latest message
      settleUntil.current = Date.now() + 2500;
      atBottom.current = true;
      if (msgs.length) { toBottom(false); requestAnimationFrame(() => toBottom(false)); } else window.scrollTo(0, 0);
    } else if (last && last.created_at > seen.current) { // something new arrived (not an edit or delete)
      const added = msgs.filter((m) => m.created_at > seen.current);
      if (last.user_id === me.user_id || atBottom.current) requestAnimationFrame(() => toBottom(last.user_id !== me.user_id));
      else setFresh((n) => n + added.filter((m) => m.user_id !== me.user_id).length);
    }
    if (!last || seen.current === null || last.created_at > seen.current) seen.current = last ? last.created_at : '';
    markChatRead(peer);
    const need = msgs.filter((m) => (m.kind === 'image' || isAudio(m)) && m.file_path && !urls[m.file_path]);
    if (need.length) Promise.all(need.map((m) => signedUrl(m.file_path).then((u) => [m.file_path, u]).catch(() => null)))
      .then((r) => setUrls((o) => ({ ...o, ...Object.fromEntries(r.filter(Boolean)) })));
  }, [msgs]);

  async function insert(row) {
    const reply = replyTo && !row.reply_to ? { reply_to: replyTo.id } : {};
    const { data, error } = await supabase.from('chat_messages').insert({ house_id: house.id, user_id: me.user_id, to_user: peer, ...reply, ...row }).select().single();
    if (reply.reply_to) setReplyTo(null);
    if (error) throw error;
    setMsgs((l) => l.some((x) => x.id === data.id) ? l : [...l, data]);
    notifyChat(data.id);
    return data;
  }
  const active = members.filter((x) => x.active);
  function mentionsIn(t) {
    const ids = new Set();
    if (t.includes('@الكل')) active.forEach((x) => x.user_id !== me.user_id && ids.add(x.user_id));
    active.forEach((x) => { if (x.user_id !== me.user_id && new RegExp('@' + escRe(x.display_name) + '(?![\\p{L}\\p{N}])', 'u').test(t)) ids.add(x.user_id); });
    Object.entries(picked).forEach(([n, id]) => { if (t.includes('@' + n) && id !== ALL) ids.add(id); });
    return [...ids];
  }
  async function send() {
    const t = text.trim(); if (!t || busy) return;
    setBusy(true);
    try {
      if (editing) {
        if (!canEditMsg(editing)) { setEditing(null); setBusy(false); return notify(`ما تقدر تعدل الرسالة: التعديل لآخر رسالة لك بس، وخلال ${EDIT_MIN} دقيقة، وقبل ما يكتب أحد بعدها`); }
        const { error } = await supabase.from('chat_messages').update({ body: t, mentions: mentionsIn(t) }).eq('id', editing.id);
        if (error) throw error;
        setMsgs((l) => l.map((x) => x.id === editing.id ? { ...x, body: t, edited_at: new Date().toISOString() } : x));
        setEditing(null);
      } else await insert({ kind: 'text', body: t, mentions: mentionsIn(t) });
      setText(''); setPicked({});
    } catch (e) { notify('ما انرسلت الرسالة: ' + e.message); }
    setBusy(false);
  }
  // Edit like WhatsApp but stricter: only your latest text message, only while nobody wrote after it, within 15 minutes
  const EDIT_MIN = 15;
  const canEditMsg = (m) => m.user_id === me.user_id && m.kind === 'text' && msgs?.length && msgs[msgs.length - 1].id === m.id && Date.now() - new Date(m.created_at).getTime() < EDIT_MIN * 60e3;
  function startEdit(m) { setReplyTo(null); setEditing(m); setText(m.body || ''); setMenu(false); setTimeout(() => taRef.current?.focus(), 50); }
  // @mention suggestions: active when the text ends with "@something"
  const mq = peer ? undefined : (text.match(/(?:^|\s)@([^\s@]*)$/u) || [])[1];
  const suggestions = mq === undefined ? [] : [{ user_id: ALL, display_name: 'الكل' }, ...active.filter((x) => x.user_id !== me.user_id)].filter((x) => x.display_name.includes(mq));
  function pick(x) {
    setText(text.replace(/@([^\s@]*)$/u, '@' + x.display_name + ' '));
    setPicked({ ...picked, [x.display_name]: x.user_id });
    taRef.current?.focus();
  }
  function renderBody(m) {
    const names = ['الكل', ...members.map((x) => x.display_name)].filter(Boolean).sort((a, b) => b.length - a.length).map(escRe);
    if (!m.body || !m.body.includes('@')) return m.body;
    const re = new RegExp('(@(?:' + names.join('|') + '))', 'gu');
    return m.body.split(re).map((part, i) => {
      if (i % 2 === 0) return part;
      const n = part.slice(1);
      const isMe = n === me.display_name || (n === 'الكل' && m.user_id !== me.user_id);
      return <span key={i} className={'mention' + (isMe ? ' me' : '')}>{part}</span>;
    });
  }
  async function turnOnPush() {
    try { setPush(await enablePush()); } catch (e) { notify('ما قدرنا نفعّل الإشعارات: ' + e.message); }
  }
  async function sendFile(file, asImage) {
    if (!file) return;
    if (file.size > 20 * 1048576) return notify('الملف أكبر من 20 ميجا');
    setBusy(true); setMenu(false);
    try {
      const isImg = asImage && file.type.startsWith('image/');
      const blob = isImg ? await compress(file) : file;
      const ext = isImg ? 'jpg' : ((file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6) || 'bin');
      const path = `${house.id}/chat/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from('receipts').upload(path, blob, { contentType: isImg ? 'image/jpeg' : (file.type || 'application/octet-stream') });
      if (error) throw error;
      await insert({ kind: isImg ? 'image' : 'file', file_path: path, file_name: file.name, mime: isImg ? 'image/jpeg' : file.type, size_bytes: blob.size, body: text.trim() || null });
      setText('');
    } catch (e) { notify('ما انرفع الملف: ' + uploadErrorText(e)); }
    setBusy(false);
  }
  // voice notes: MediaRecorder (Safari records audio/mp4, Chrome audio/webm)
  async function startRec() {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return notify('جهازك ما يدعم تسجيل الصوت من المتصفح');
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return notify('لازم تسمح للتطبيق يستخدم المايك من إعدادات الجوال'); }
    const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
    const mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const chunks = []; const started = Date.now();
    mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const timer = setInterval(() => setRec({ secs: (Date.now() - started) / 1000 }), 250);
    recRef.current = { mr, stream, chunks, timer, started, cancel: false };
    mr.onstop = async () => {
      const r = recRef.current; recRef.current = null;
      clearInterval(r.timer); r.stream.getTracks().forEach((t) => t.stop()); setRec(null);
      const secs = (Date.now() - r.started) / 1000;
      if (r.cancel || secs < 0.8) return;
      const mime = (mr.mimeType || type || 'audio/webm').split(';')[0];
      const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
      const blob = new Blob(r.chunks, { type: mime });
      setBusy(true);
      try {
        const path = `${house.id}/chat/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from('receipts').upload(path, blob, { contentType: mime });
        if (error) throw error;
        await insert({ kind: 'file', file_path: path, file_name: `رسالة صوتية ${mmss(secs)}`, mime, size_bytes: blob.size });
      } catch (e) { notify('ما انرسلت الرسالة الصوتية: ' + e.message); }
      setBusy(false);
    };
    mr.start(250); setRec({ secs: 0 });
  }
  function stopRec(cancel) { const r = recRef.current; if (!r) return; r.cancel = cancel; r.mr.stop(); }
  useEffect(() => () => { const r = recRef.current; if (r) { r.cancel = true; r.mr.stop(); } }, []);

  async function vote(m, i) {
    const mine = votes.filter((v) => v.message_id === m.id && v.user_id === me.user_id);
    const had = mine.some((v) => v.option_idx === i);
    let next = votes.filter((v) => !(v.message_id === m.id && v.user_id === me.user_id && (had ? v.option_idx === i : !m.poll?.multi)));
    if (!had) next = [...next, { message_id: m.id, user_id: me.user_id, option_idx: i, house_id: house.id }];
    setVotes(next);
    if (had) await supabase.from('poll_votes').delete().eq('message_id', m.id).eq('user_id', me.user_id).eq('option_idx', i);
    else {
      if (!m.poll?.multi && mine.length) await supabase.from('poll_votes').delete().eq('message_id', m.id).eq('user_id', me.user_id);
      const { error } = await supabase.from('poll_votes').insert({ message_id: m.id, user_id: me.user_id, option_idx: i, house_id: house.id });
      if (error) notify(error.message);
    }
  }
  async function remove(m) {
    if (!await ask('حذف هذه الرسالة؟', { danger: true, ok: 'حذف' })) return;
    if (m.file_path) await supabase.storage.from('receipts').remove([m.file_path]);
    const { error } = await supabase.from('chat_messages').delete().eq('id', m.id);
    if (error) return notify(error.message);
    setMsgs((l) => l.filter((x) => x.id !== m.id));
  }
  async function togglePin(m) {
    const pinned_at = m.pinned_at ? null : new Date().toISOString();
    const { error } = await supabase.from('chat_messages').update({ pinned_at, pinned_by: pinned_at ? me.user_id : null }).eq('id', m.id);
    if (error) return notify(error.message);
    setMsgs((l) => l.map((x) => x.id === m.id ? { ...x, pinned_at } : x));
  }
  function jumpTo(id) {
    const el = document.getElementById('msg-' + id); if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1400);
  }
  const preview = (m) => m.kind === 'reminder' ? '🔔 ' + (m.body || '') : m.kind === 'poll' ? 'تصويت: ' + m.body : m.kind === 'image' ? 'صورة' + (m.body ? ': ' + m.body : '') : isAudio(m) ? 'رسالة صوتية' : m.kind === 'file' ? 'مستند: ' + (m.file_name || '') : m.body;
  async function openFile(m) { try { window.open(await signedUrl(m.file_path), '_blank'); } catch { notify('تعذر فتح الملف'); } }

  const [pinIdx, setPinIdx] = useState(0);
  const pins = useMemo(() => (msgs || []).filter((m) => m.pinned_at).sort((a, b) => b.pinned_at.localeCompare(a.pinned_at)), [msgs]);
  const activeCount = useMemo(() => members.filter((x) => x.active).length, [members]);

  return (
    <div className="chat">
      {peer
        ? <Header title={nameOf(peer)} onBack={() => go('/dms')} sub={<span className="row" style={{ gap: 4, justifyContent: 'flex-start' }}><Icon n="lock" size={12} />محادثة خاصة، ما يشوفها غيركم</span>} />
        : <Header title="دردشة السكن" icon="chat" sub={`${house.name} · ${activeCount} أعضاء`}
        right={push === 'default' ? <button className="btn l sm" onClick={turnOnPush}><Icon n="bell" />فعّل الإشعارات</button> : push === 'granted' ? <span className="pill pg"><Icon n="bell" />الإشعارات مفعّلة</span> : null} />}
      {!peer && <ChatTabs dmUnread={dmUnread} />}
      {push === 'need-install' && <div className="banner info" style={{ margin: '8px 12px 0' }}><Icon n="bell" />عشان توصلك الإشعارات على الآيفون: ثبّت التطبيق على الشاشة الرئيسية من Safari وافتحه من الأيقونة.</div>}
      {push === 'denied' && <div className="banner pa" style={{ margin: '8px 12px 0' }}><Icon n="bell" />الإشعارات مقفولة. فعّلها من إعدادات الجوال ← الإشعارات ← سكني.</div>}
      {pins.length > 0 && (() => { const k = pinIdx % pins.length, p = pins[k]; return (
        <div className="pin-bar">
          {pins.length > 1 && <div className="pin-steps">{pins.map((_, n) => <i key={n} className={n === k ? 'on' : ''} />)}</div>}
          <button className="pin-main" onClick={() => { jumpTo(p.id); setPinIdx((n) => n + 1); }}>
            <span className="pin-ico"><Icon n="pin" /></span>
            <span className="grow" style={{ minWidth: 0 }}>
              <span className="pin-ttl">رسالة مثبتة{pins.length > 1 ? ` · ${k + 1} من ${pins.length}` : ''}</span>
              <span className="pin-txt"><b>{nameOf(p.user_id)}:</b> {preview(p)}</span>
            </span>
          </button>
          {isAdmin && <button className="pin-x" onClick={() => togglePin(p)} aria-label="إلغاء التثبيت"><Icon n="x" /></button>}
        </div>); })()}
      <div className="chat-list" ref={listRef}>
        {msgs === null && <div className="empty">...</div>}
        {msgs?.length === 0 && <div className="card empty chat-empty"><Icon n="chat" /><div>{peer ? `ابدأ محادثة خاصة مع ${nameOf(peer)}. ما يشوفها غيركم.` : 'ابدأ الكلام مع الشباب: رسالة، صورة، مستند، أو تصويت.'}</div></div>}
        {msgs?.map((m, i) => {
          const mine = m.user_id === me.user_id;
          const prev = msgs[i - 1];
          const newDay = !prev || dayKey(prev.created_at) !== dayKey(m.created_at);
          const showName = !peer && !mine && (newDay || prev.user_id !== m.user_id);
          const canDel = mine || isAdmin;
          return (
            <div key={m.id}>
              {newDay && <div className="chat-day"><span>{dayLabel(m.created_at)}</span></div>}
              <div className={'bubble-row' + (mine ? ' mine' : '')} id={'msg-' + m.id}>
                {drag?.id === m.id && <span className={'swipe-ico' + (Math.abs(drag.dx) >= 55 ? ' on' : '')} style={{ opacity: Math.min(1, Math.abs(drag.dx) / 55) }}><Icon n="reply" /></span>}
                <div className={'bubble' + (mine ? ' mine' : '') + (m.kind === 'poll' ? ' wide' : '') + (m.kind === 'reminder' ? ' reminder' : '')} {...longPress(m)}
                  style={drag?.id === m.id ? { transform: `translateX(${drag.dx}px)`, transition: 'none' } : undefined}>
                  {showName && <div className="b-name">{memberOf(m.user_id)?.display_name || 'عضو'}{memberOf(m.user_id)?.role === 'admin' && <span>مشرف</span>}</div>}
                  {m.reply_to && (() => { const q = msgs.find((x) => x.id === m.reply_to); return (
                    <button className="b-quote" onClick={() => q && jumpTo(q.id)}>
                      <b>{q ? (q.user_id === me.user_id ? 'أنت' : nameOf(q.user_id)) : ''}</b>
                      <span>{q ? preview(q) : 'رسالة محذوفة'}</span>
                    </button>); })()}
                  {m.kind === 'reminder' && <div className="b-remind-h"><Icon n="bell" />تذكير</div>}
                  {m.kind === 'image' && <button className="b-img" onClick={() => openFile(m)}>{urls[m.file_path] ? <img src={urls[m.file_path]} alt="" /> : <div className="b-img-ph"><Icon n="camera" /></div>}</button>}
                  {isAudio(m) && <div className="b-voice"><Icon n="mic" />{urls[m.file_path] ? <audio controls preload="metadata" src={urls[m.file_path]} /> : <span className="s">...</span>}</div>}
                  {m.kind === 'file' && !isAudio(m) && <button className="b-file" onClick={() => openFile(m)}><div className="ico"><Icon n="file" /></div><div className="grow" style={{ textAlign: 'right', minWidth: 0 }}><div className="t" style={{ fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.file_name || 'مستند'}</div><div className="s">{kb(m.size_bytes)} · اضغط للفتح</div></div></button>}
                  {m.kind === 'poll' && <Poll m={m} votes={votes.filter((v) => v.message_id === m.id)} me={me} nameOf={nameOf} total={activeCount} onVote={(idx) => vote(m, idx)} />}
                  {m.body && m.kind !== 'poll' && <div className="b-text">{renderBody(m)}</div>}
                  {m.kind === 'reminder' && m.link && LINKS[m.link] && <button className="b-remind-go" onClick={() => go(m.link)}>{LINKS[m.link]}<Icon n="chevL" size={16} /></button>}
                  <div className="b-meta">{m.pinned_at && <Icon n="pin" />}{m.edited_at && <span>معدّلة ·</span>}{time(m.created_at)}</div>
                </div>
                {(() => { const rs = reacts.filter((r) => r.message_id === m.id); if (!rs.length) return null;
                  const g = [...new Set(rs.map((r) => r.emoji))].map((e) => [e, rs.filter((r) => r.emoji === e)]);
                  return <div className="b-reacts">{g.map(([e, l]) => <button key={e} className={l.some((r) => r.user_id === me.user_id) ? 'me' : ''} onClick={() => react(m, e)} title={l.map((r) => nameOf(r.user_id)).join('، ')}>{e}{l.length > 1 && <b>{l.length}</b>}</button>)}</div>; })()}
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {(away || fresh > 0) && msgs?.length > 0 && (
        <button className="chat-down" onClick={() => { setFresh(0); toBottom(true); }} aria-label={fresh ? `${fresh} رسائل جديدة، انزل لآخر رسالة` : 'انزل لآخر رسالة'}>
          {fresh > 0 && <span className="chat-down-n">{fresh > 99 ? '99+' : fresh}</span>}
          <Icon n="chevD" />
        </button>
      )}
      {sheet && <MsgMenu {...sheet} mine={sheet.m.user_id === me.user_id} canEdit={canEditMsg(sheet.m)} isAdmin={isAdmin} myReact={reacts.find((r) => r.message_id === sheet.m.id && r.user_id === me.user_id)?.emoji}
        onReact={(e) => { react(sheet.m, e); setSheet(null); }} onClose={() => setSheet(null)}
        onReply={() => { startReply(sheet.m); setSheet(null); }}
        onCopy={async () => { try { await navigator.clipboard.writeText(sheet.m.body || ''); } catch {} setSheet(null); }}
        onEdit={() => { startEdit(sheet.m); setSheet(null); }} onPin={() => { togglePin(sheet.m); setSheet(null); }} onDelete={() => { const m = sheet.m; setSheet(null); remove(m); }} />}
      <div className="composer">
        {replyTo && !editing && <div className="edit-bar reply-bar"><Icon n="reply" /><div className="grow" style={{ minWidth: 0 }}><b>الرد على {replyTo.user_id === me.user_id ? 'نفسك' : nameOf(replyTo.user_id)}</b><span>{preview(replyTo)}</span></div><button onClick={() => setReplyTo(null)} aria-label="إلغاء الرد"><Icon n="x" /></button></div>}
        {editing && <div className="edit-bar"><Icon n="edit" /><span className="grow s" style={{ fontWeight: 700 }}>تعديل الرسالة</span><button onClick={() => { setEditing(null); setText(''); }} aria-label="إلغاء التعديل"><Icon n="x" /></button></div>}
        {suggestions.length > 0 && <div className="mention-list card">{suggestions.map((x) => <button key={x.user_id} onClick={() => pick(x)}>{x.user_id === ALL ? <span className="av sm">@الكل</span> : <Avatar m={x} size="sm" />}<span className="s">{x.user_id === ALL ? 'تنبيه كل الأعضاء' : 'إشارة'}</span></button>)}</div>}
        <button className="ic icl" onClick={() => setMenu(!menu)} aria-label="إرفاق" disabled={busy}><Icon n={menu ? 'x' : 'plus'} /></button>
        <textarea ref={taRef} className="inp" rows={1} placeholder={busy ? 'جاري الإرسال...' : peer ? 'اكتب رسالة خاصة...' : 'اكتب رسالة... (@ للإشارة)'} value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
        {rec && <div className="rec-bar"><span className="rec-dot" /><b>{mmss(rec.secs)}</b><span className="s">جاري التسجيل...</span><button className="s" style={{ marginRight: 'auto', color: 'var(--red)', fontWeight: 700 }} onClick={() => stopRec(true)}>إلغاء</button></div>}
        {text.trim() || busy ? <button className="ic send" onClick={send} disabled={busy || !text.trim()} aria-label="إرسال"><Icon n="send" /></button>
          : rec ? <button className="ic send rec" onClick={() => stopRec(false)} aria-label="إيقاف وإرسال"><Icon n="send" /></button>
          : <button className="ic send" onClick={startRec} aria-label="تسجيل رسالة صوتية"><Icon n="mic" /></button>}
        {menu && (
          <div className="attach card">
            <button onClick={() => imgRef.current.click()}><div className="ico"><Icon n="camera" /></div>صورة</button>
            <button onClick={() => fileRef.current.click()}><div className="ico"><Icon n="file" /></div>مستند</button>
            {!peer && <button onClick={() => { setMenu(false); setPoll(true); }}><div className="ico hl"><Icon n="chart" /></div>تصويت</button>}
          </div>
        )}
        <input ref={imgRef} type="file" accept="image/*" hidden onChange={(e) => { sendFile(e.target.files[0], true); e.target.value = ''; }} />
        <input ref={fileRef} type="file" hidden onChange={(e) => { sendFile(e.target.files[0], false); e.target.value = ''; }} />
      </div>
      {poll && <NewPoll onClose={() => setPoll(false)} onSend={async (p) => { await insert({ kind: 'poll', body: p.question, poll: { options: p.options, multi: p.multi } }); setPoll(false); }} />}
    </div>
  );
}

function Poll({ m, votes, me, nameOf, total, onVote }) {
  const opts = m.poll?.options || [];
  const voters = new Set(votes.map((v) => v.user_id));
  const max = Math.max(1, ...opts.map((_, i) => votes.filter((v) => v.option_idx === i).length));
  return (
    <div className="poll">
      <div className="t" style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}><Icon n="chart" />{m.body}</div>
      <div className="s" style={{ margin: '2px 0 8px' }}>{m.poll?.multi ? 'تقدر تختار أكثر من خيار' : 'اختر خيار واحد'}</div>
      {opts.map((o, i) => {
        const vs = votes.filter((v) => v.option_idx === i);
        const mineV = vs.some((v) => v.user_id === me.user_id);
        return (
          <button key={i} className={'poll-opt' + (mineV ? ' on' : '')} onClick={() => onVote(i)}>
            <div className="row" style={{ position: 'relative', zIndex: 1 }}>
              <span className="t" style={{ fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}><span className="poll-chk">{mineV && <Icon n="check" />}</span>{o}</span>
              <b>{vs.length}</b>
            </div>
            {vs.length > 0 && <div className="s" style={{ position: 'relative', zIndex: 1, marginTop: 2, textAlign: 'right' }}>{vs.map((v) => nameOf(v.user_id)).join('، ')}</div>}
            <i style={{ width: `${(vs.length / max) * 100}%` }} />
          </button>
        );
      })}
      <div className="s" style={{ marginTop: 6 }}>صوّت {voters.size} من {total}</div>
    </div>
  );
}

function NewPoll({ onClose, onSend }) {
  const [q, setQ] = useState(''); const [opts, setOpts] = useState(['', '']); const [multi, setMulti] = useState(false);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function send() {
    const options = opts.map((o) => o.trim()).filter(Boolean);
    if (!q.trim()) return setErr('اكتب السؤال');
    if (options.length < 2) return setErr('لازم خيارين على الأقل');
    setBusy(true);
    try { await onSend({ question: q.trim(), options, multi }); } catch (e) { setErr(e.message); setBusy(false); }
  }
  return (
    <Sheet title="تصويت جديد" onClose={onClose}>
      <div><span className="lbl">السؤال</span><input className="inp" value={q} onChange={(e) => setQ(e.target.value)} placeholder="مثلاً: وش نطبخ الجمعة؟" /></div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span className="lbl" style={{ margin: 0 }}>الخيارات</span>
        {opts.map((o, i) => (
          <div className="row" key={i} style={{ gap: 8 }}>
            <input className="inp" value={o} onChange={(e) => setOpts(opts.map((x, j) => j === i ? e.target.value : x))} placeholder={`خيار ${i + 1}`} />
            {opts.length > 2 && <button className="ic icl" onClick={() => setOpts(opts.filter((_, j) => j !== i))} aria-label="حذف الخيار"><Icon n="x" /></button>}
          </div>
        ))}
        {opts.length < 8 && <button className="btn o sm" style={{ width: '100%' }} onClick={() => setOpts([...opts, ''])}><Icon n="plus" />إضافة خيار</button>}
      </div>
      <label className="row card" style={{ padding: 12 }}><span className="t">السماح بأكثر من خيار</span><input type="checkbox" className="chk" checked={multi} onChange={(e) => setMulti(e.target.checked)} /></label>
      {err && <div className="err">{err}</div>}
      <button className="btn l" disabled={busy} onClick={send}>{busy ? '...' : 'نشر التصويت'}</button>
    </Sheet>
  );
}

const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

// WhatsApp-style long-press: the message stays where it was, lifted above a dimmed
// screen, with a quick reactions row (+ for any emoji) above it and actions below.
function MsgMenu({ m, rect, html, mine, canEdit, isAdmin, myReact, onReact, onClose, onReply, onCopy, onEdit, onPin, onDelete }) {
  const [more, setMore] = useState(false);
  const canDel = mine || isAdmin;
  const actions = [
    ['reply', 'رد', onReply],
    m.body && m.kind !== 'poll' && ['copy', 'نسخ', onCopy],
    canEdit && ['edit', 'تعديل', onEdit],
    isAdmin && ['pin', m.pinned_at ? 'إلغاء التثبيت' : 'تثبيت', onPin],
    canDel && ['trash', 'حذف', onDelete, true],
  ].filter(Boolean);
  const vw = window.innerWidth, vh = window.innerHeight;
  const barH = 56, gap = 8, actH = actions.length * 48 + 12;
  const bubbleH = Math.min(rect.height, vh * 0.42);
  const total = barH + gap + bubbleH + gap + actH;
  const top = Math.max(12, Math.min(rect.top - barH - gap, vh - total - 16));
  const side = mine ? { left: Math.max(10, rect.left) } : { right: Math.max(10, vw - rect.left - rect.width) };
  const quick = myReact && !REACTIONS.includes(myReact) ? [...REACTIONS.slice(0, 5), myReact] : REACTIONS;
  if (more) return <EmojiPicker current={myReact} onPick={onReact} onClose={onClose} />;
  return (
    <div className="mm-bg" onClick={onClose}>
      <div className={"mm" + (mine ? " mine" : "")} style={{ top, ...side }} onClick={(e) => e.stopPropagation()}>
        <div className="mm-react">
          {quick.map((e) => <button key={e} className={myReact === e ? 'on' : ''} onClick={() => onReact(e)} aria-label={'تفاعل ' + e}>{e}</button>)}
          <button className="mm-plus" onClick={() => setMore(true)} aria-label="إيموجي أكثر"><Icon n="plus" /></button>
        </div>
        <div className="mm-bubble" style={{ width: rect.width, maxHeight: bubbleH }} dangerouslySetInnerHTML={{ __html: html }} />
        <div className="mm-acts">
          {actions.map(([ic, label, fn, danger]) => <button key={ic} className={danger ? 'danger' : ''} onClick={fn}><span>{label}</span><Icon n={ic} /></button>)}
        </div>
      </div>
    </div>
  );
}

export function ChatTabs({ dmUnread = 0, unread = 0, dms = false }) {
  return (
    <div className="chat-tabs"><div className="seg">
      <button className={dms ? '' : 'on'} onClick={() => go('/chat')}><Icon n="users" size={16} />الجروب{dms && unread > 0 && <span className="tab-badge">{unread}</span>}</button>
      <button className={dms ? 'on' : ''} onClick={() => go('/dms')}><Icon n="lock" size={16} />خاص{!dms && dmUnread > 0 && <span className="tab-badge">{dmUnread}</span>}</button>
    </div></div>
  );
}
