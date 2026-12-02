import { supabase } from './supabase';
export const VAPID_PUBLIC = 'BLVUVS2MA701nvSNhpOUpSY0O3SsQp73LFAxuUhTl7zI5b6EC5sMegqcpgtl_TWBHjbxgzKjR6cEjVi_6OxvhZw';
const b64 = (s) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
export function pushState() {
  if (!pushSupported()) return isIOS() && !isStandalone() ? 'need-install' : 'unsupported';
  return Notification.permission; // 'default' | 'granted' | 'denied'
}
async function save(sub) {
  const j = sub.toJSON();
  const { data: { user } } = await supabase.auth.getUser();
  await supabase.from('push_subscriptions').upsert({ endpoint: j.endpoint, user_id: user.id, p256dh: j.keys.p256dh, auth: j.keys.auth, user_agent: navigator.userAgent.slice(0, 200) });
}
// Must be called from a tap (iOS requires a user gesture)
export async function enablePush() {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return perm;
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID_PUBLIC) });
  await save(sub);
  return 'granted';
}
// Re-save the subscription silently on app start (keeps it linked to the signed-in user)
export async function refreshPush() {
  try {
    if (pushState() !== 'granted') return;
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) await save(sub);
  } catch { /* ignore */ }
}
export async function disablePush() {
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (sub) { await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
}
export const notifyChat = (message_id) => supabase.functions.invoke('push-notify', { body: { message_id } }).catch(() => {});
export const notifySettle = (settlement_id) => supabase.functions.invoke('push-notify', { body: { settlement_id } }).catch(() => {});
export const notifyPeriodPay = (period_payment_id) => supabase.functions.invoke('push-notify', { body: { period_payment_id } }).catch(() => {});
// Stop this device's notifications for the signed-in user, then sign out.
// The browser subscription is kept, so signing in again resumes notifications.
export async function signOut() {
  try {
    if (pushSupported()) {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
    }
  } catch { /* ignore */ }
  await supabase.auth.signOut();
}
