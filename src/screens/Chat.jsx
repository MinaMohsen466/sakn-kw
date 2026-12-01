import { useEffect, useMemo, useRef, useState } from 'react';
import { useHouse } from '../App';
import { supabase } from '../lib/supabase';
import { Avatar, Header, Icon, Sheet } from '../lib/ui';
import { ask, notify } from '../lib/dialog';
import { signedUrl } from '../lib/receipts';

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
  const { house, me, isAdmin, memberOf, nameOf, members, markChatRead } = useHouse();
  const [msgs, setMsgs] = useState(null);
  const [votes, setVotes] = useState([]);
  const [urls, setUrls] = useState({});
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [poll, setPoll] = useState(false);
  const [menu, setMenu] = useState(false);
  const [rec, setRec] = useState(null); // { secs }
  const recRef = useRef(null);
  const endRef = useRef(null); const fileRef = useRef(null); const imgRef = useRef(null);

  async function load() {
    const { data } = await supabase.from('chat_messages').select('*').eq('house_id', house.id).order('created_at', { ascending: false }).limit(200);
    setMsgs((data || []).slice().sort((a, b) => a.created_at.localeCompare(b.created_at)));
    const { data: v } = await supabase.from('poll_votes').select('*').eq('house_id', house.id);
    setVotes(v || []);
  }
  useEffect(() => {
    load();
    const ch = supabase.channel('chat-' + house.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `house_id=eq.${house.id}` }, (p) => setMsgs((l) => l && !l.some((x) => x.id === p.new.id) ? [...l, p.new] : l))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'chat_messages', filter: `house_id=eq.${house.id}` }, (p) => setMsgs((l) => l && l.map((x) => x.id === p.new.id ? { ...x, ...p.new } : x)))
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'chat_messages' }, (p) => setMsgs((l) => l && l.filter((x) => x.id !== p.old.id)))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'poll_votes', filter: `house_id=eq.${house.id}` }, () => supabase.from('poll_votes').select('*').eq('house_id', house.id).then(({ data }) => setVotes(data || [])))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [house.id]);

  useEffect(() => {
    if (!msgs) return;
    setTimeout(() => window.scrollTo(0, document.documentElement.scrollHeight), 60);
    markChatRead();
    const need = msgs.filter((m) => (m.kind === 'image' || isAudio(m)) && m.file_path && !urls[m.file_path]);
    if (need.length) Promise.all(need.map((m) => signedUrl(m.file_path).then((u) => [m.file_path, u]).catch(() => null)))
      .then((r) => setUrls((o) => ({ ...o, ...Object.fromEntries(r.filter(Boolean)) })));
  }, [msgs]);

  async function insert(row) {
    const { data, error } = await supabase.from('chat_messages').insert({ house_id: house.id, user_id: me.user_id, ...row }).select().single();
    if (error) throw error;
    setMsgs((l) => l.some((x) => x.id === data.id) ? l : [...l, data]);
  }
  async function send() {
    const t = text.trim(); if (!t || busy) return;
    setBusy(true);
    try { await insert({ kind: 'text', body: t }); setText(''); } catch (e) { notify('ما انرسلت الرسالة: ' + e.message); }
    setBusy(false);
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
    } catch (e) { notify('ما انرفع الملف: ' + e.message); }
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
  const preview = (m) => m.kind === 'poll' ? 'تصويت: ' + m.body : m.kind === 'image' ? 'صورة' + (m.body ? ': ' + m.body : '') : isAudio(m) ? 'رسالة صوتية' : m.kind === 'file' ? 'مستند: ' + (m.file_name || '') : m.body;
  async function openFile(m) { try { window.open(await signedUrl(m.file_path), '_blank'); } catch { notify('تعذر فتح الملف'); } }

  const [pinIdx, setPinIdx] = useState(0);
  const pins = useMemo(() => (msgs || []).filter((m) => m.pinned_at).sort((a, b) => b.pinned_at.localeCompare(a.pinned_at)), [msgs]);
  const activeCount = useMemo(() => members.filter((x) => x.active).length, [members]);

  return (
    <div className="chat">
      <Header title="دردشة السكن" icon="chat" sub={`${house.name} · ${activeCount} أعضاء`} />
      {pins.length > 0 && (
        <button className="pin-bar" onClick={() => { const p = pins[pinIdx % pins.length]; jumpTo(p.id); setPinIdx((i) => i + 1); }}>
          <Icon n="pin" />
          <div className="grow" style={{ minWidth: 0, textAlign: 'right' }}>
            <div className="s" style={{ fontWeight: 800, color: 'var(--g7)' }}>رسالة مثبتة{pins.length > 1 ? ` ${(pinIdx % pins.length) + 1} من ${pins.length}` : ''}</div>
            <div className="t" style={{ fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nameOf(pins[pinIdx % pins.length].user_id)}: {preview(pins[pinIdx % pins.length])}</div>
          </div>
          {isAdmin && <span role="button" className="s" onClick={(e) => { e.stopPropagation(); togglePin(pins[pinIdx % pins.length]); }} style={{ color: 'var(--muted)' }}><Icon n="x" /></span>}
        </button>
      )}
      <div className="chat-list">
        {msgs === null && <div className="empty">...</div>}
        {msgs?.length === 0 && <div className="card empty"><Icon n="chat" /><div>ابدأ الكلام مع الشباب: رسالة، صورة، مستند، أو تصويت.</div></div>}
        {msgs?.map((m, i) => {
          const mine = m.user_id === me.user_id;
          const prev = msgs[i - 1];
          const newDay = !prev || dayKey(prev.created_at) !== dayKey(m.created_at);
          const showName = !mine && (newDay || prev.user_id !== m.user_id);
          const canDel = mine || isAdmin;
          return (
            <div key={m.id}>
              {newDay && <div className="chat-day"><span>{dayLabel(m.created_at)}</span></div>}
              <div className={'bubble-row' + (mine ? ' mine' : '')} id={'msg-' + m.id}>
                <div className={'bubble' + (mine ? ' mine' : '') + (m.kind === 'poll' ? ' wide' : '')} onContextMenu={(e) => { if (canDel) { e.preventDefault(); remove(m); } }}>
                  {showName && <div className="b-name"><Avatar m={memberOf(m.user_id) || { display_name: '؟' }} size="sm" /></div>}
                  {m.kind === 'image' && <button className="b-img" onClick={() => openFile(m)}>{urls[m.file_path] ? <img src={urls[m.file_path]} alt="" /> : <div className="b-img-ph"><Icon n="camera" /></div>}</button>}
                  {isAudio(m) && <div className="b-voice"><Icon n="mic" />{urls[m.file_path] ? <audio controls preload="metadata" src={urls[m.file_path]} /> : <span className="s">...</span>}</div>}
                  {m.kind === 'file' && !isAudio(m) && <button className="b-file" onClick={() => openFile(m)}><div className="ico"><Icon n="file" /></div><div className="grow" style={{ textAlign: 'right', minWidth: 0 }}><div className="t" style={{ fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.file_name || 'مستند'}</div><div className="s">{kb(m.size_bytes)} · اضغط للفتح</div></div></button>}
                  {m.kind === 'poll' && <Poll m={m} votes={votes.filter((v) => v.message_id === m.id)} me={me} nameOf={nameOf} total={activeCount} onVote={(idx) => vote(m, idx)} />}
                  {m.body && m.kind !== 'poll' && <div className="b-text">{m.body}</div>}
                  <div className="b-meta">{m.pinned_at && <Icon n="pin" />}{time(m.created_at)}{isAdmin && <button onClick={() => togglePin(m)} aria-label={m.pinned_at ? 'إلغاء التثبيت' : 'تثبيت'} style={m.pinned_at ? { color: 'var(--g7)', opacity: 1 } : {}}><Icon n="pin" /></button>}{canDel && <button onClick={() => remove(m)} aria-label="حذف"><Icon n="trash" /></button>}</div>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <div className="composer">
        <button className="ic icl" onClick={() => setMenu(!menu)} aria-label="إرفاق" disabled={busy}><Icon n={menu ? 'x' : 'plus'} /></button>
        <textarea className="inp" rows={1} placeholder={busy ? 'جاري الإرسال...' : 'اكتب رسالة...'} value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
        {rec && <div className="rec-bar"><span className="rec-dot" /><b>{mmss(rec.secs)}</b><span className="s">جاري التسجيل...</span><button className="s" style={{ marginRight: 'auto', color: 'var(--red)', fontWeight: 700 }} onClick={() => stopRec(true)}>إلغاء</button></div>}
        {text.trim() || busy ? <button className="ic send" onClick={send} disabled={busy || !text.trim()} aria-label="إرسال"><Icon n="send" /></button>
          : rec ? <button className="ic send rec" onClick={() => stopRec(false)} aria-label="إيقاف وإرسال"><Icon n="send" /></button>
          : <button className="ic send" onClick={startRec} aria-label="تسجيل رسالة صوتية"><Icon n="mic" /></button>}
        {menu && (
          <div className="attach card">
            <button onClick={() => imgRef.current.click()}><div className="ico"><Icon n="camera" /></div>صورة</button>
            <button onClick={() => fileRef.current.click()}><div className="ico"><Icon n="file" /></div>مستند</button>
            <button onClick={() => { setMenu(false); setPoll(true); }}><div className="ico hl"><Icon n="chart" /></div>تصويت</button>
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
