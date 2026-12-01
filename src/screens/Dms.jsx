import { useEffect, useState } from 'react';
import { go, useHouse } from '../App';
import { supabase } from '../lib/supabase';
import { Header, Icon } from '../lib/ui';
import { ChatTabs } from './Chat';

const preview = (m) => m.kind === 'image' ? '📷 صورة' : m.kind === 'file' ? ((m.mime || '').startsWith('audio/') ? '🎤 رسالة صوتية' : '📄 ' + (m.file_name || 'مستند')) : (m.body || '');
const when = (s) => {
  const d = new Date(s), t = new Date();
  return d.toDateString() === t.toDateString() ? d.toLocaleTimeString('ar-KW-u-nu-latn', { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString('ar-KW-u-nu-latn', { day: 'numeric', month: 'short' });
};

// List of private chats: one row per active housemate, latest conversation first.
export default function Dms() {
  const { house, me, active, unread } = useHouse();
  const [last, setLast] = useState(null); // peer id -> { m, unread }
  const peers = active.filter((x) => x.user_id !== me.user_id);

  useEffect(() => {
    (async () => {
      const base = () => supabase.from('chat_messages').select('id, user_id, to_user, kind, body, mime, file_name, created_at').eq('house_id', house.id).order('created_at', { ascending: false }).limit(500);
      const [a, b] = await Promise.all([base().eq('to_user', me.user_id), base().eq('user_id', me.user_id).in('to_user', peers.map((x) => x.user_id))]);
      const out = {};
      for (const m of [...(a.data || []), ...(b.data || [])]) {
        const p = m.user_id === me.user_id ? m.to_user : m.user_id;
        const o = out[p] || (out[p] = { m: null, unread: 0 });
        if (!o.m || m.created_at > o.m.created_at) o.m = m;
        const read = localStorage.getItem(`dmRead:${house.id}:${p}`) || '1970';
        if (m.user_id === p && m.created_at > read) o.unread++;
      }
      setLast(out);
    })();
  }, [house.id]);

  const rows = peers.slice().sort((x, y) => (last?.[y.user_id]?.m?.created_at || '').localeCompare(last?.[x.user_id]?.m?.created_at || ''));
  return (
    <div className="chat">
      <Header title="دردشة السكن" icon="chat" sub={`${house.name} · رسائل خاصة`} />
      <ChatTabs dms unread={unread} />
      <div className="banner info" style={{ margin: '10px 12px 0' }}><Icon n="lock" />الرسائل الخاصة بينك وبين العضو بس، حتى المشرف ما يشوفها.</div>
      <div className="card" style={{ margin: 12, padding: 6 }}>
        {!peers.length && <div className="empty">ما في أعضاء غيرك للحين</div>}
        {rows.map((x) => { const o = last?.[x.user_id]; return (
          <button key={x.user_id} className="dm-row" onClick={() => go('/chat/' + x.user_id)}>
            <span className="dm-av">{(x.display_name || '؟').trim().charAt(0)}</span>
            <span className="grow" style={{ minWidth: 0 }}>
              <span className="dm-top"><b>{x.display_name}</b>{o?.m && <span className="s">{when(o.m.created_at)}</span>}</span>
              <span className="dm-bot"><span className="s dm-prev">{o?.m ? (o.m.user_id === me.user_id ? 'أنت: ' : '') + preview(o.m) : 'ابدأ محادثة'}</span>{o?.unread > 0 && <span className="tab-badge">{o.unread}</span>}</span>
            </span>
          </button>); })}
      </div>
    </div>
  );
}
