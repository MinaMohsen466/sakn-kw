import { supabase } from './supabase';
import { notifyChat } from './push';
import { go } from '../App';
import { ask, notify } from './dialog';

// Reminders now go into the in-app chat instead of WhatsApp.
// to: a member's user id for a private reminder, or null for the house group.
// link: an in-app route ('/rent', '/settle') shown as a button under the message.
export async function sendReminder({ house, me, to = null, body, link, mentions = [], toName }) {
  const { data, error } = await supabase.from('chat_messages')
    .insert({ house_id: house.id, user_id: me.user_id, to_user: to, kind: 'reminder', body, link, mentions: to ? [] : mentions })
    .select('id').single();
  if (error) { notify('ما انرسل التذكير: ' + error.message); return false; }
  notifyChat(data.id);
  const where = to ? `بالخاص إلى ${toName || 'العضو'}` : 'في جروب السكن';
  if (await ask(`انرسل التذكير ${where} داخل التطبيق ✓`, { ok: 'افتح الشات' })) go(to ? '/chat/' + to : '/chat');
  return true;
}

export const LINKS = { '/rent': 'افتح الإيجار', '/settle': 'افتح التسويات', '/chores': 'افتح المهام', '/expenses': 'افتح المصاريف' };
