import { ask, notify } from './dialog';
import { supabase } from './supabase';
async function compress(file, max = 1600) {
  if (!file.type.startsWith('image/')) return file;
  const img = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82));
}
export async function uploadReceipt(houseId, kind, file) {
  const blob = await compress(file);
  const path = `${houseId}/${kind}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from('receipts').upload(path, blob, { contentType: 'image/jpeg' });
  if (error) throw error;
  return path;
}
export async function openReceipt(path) {
  const w = window.open('', '_blank');
  const { data, error } = await supabase.storage.from('receipts').createSignedUrl(path, 600);
  if (error) { w && w.close(); notify('تعذر فتح الإيصال'); return; }
  if (w) w.location = data.signedUrl; else location.href = data.signedUrl;
}

// House documents: keep the original file (PDF, image, Word...) so it can be printed
export async function uploadDoc(houseId, file) {
  const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6) || 'bin';
  const path = `${houseId}/docs/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from('receipts').upload(path, file, { contentType: file.type || 'application/octet-stream' });
  if (error) throw error;
  return path;
}
export async function signedUrl(path, opts) {
  const { data, error } = await supabase.storage.from('receipts').createSignedUrl(path, 900, opts);
  if (error) throw error;
  return data.signedUrl;
}

// Friendly Arabic text for storage upload errors (type/size limits on the bucket)
export function uploadErrorText(e) {
  const m = String(e?.message || e || '');
  if (/mime|type/i.test(m)) return 'نوع الملف غير مسموح. المسموح: صور، صوت، PDF، Word، Excel، ونص.';
  if (/size|large|exceed/i.test(m)) return 'الملف أكبر من 20 ميجا';
  return m;
}
