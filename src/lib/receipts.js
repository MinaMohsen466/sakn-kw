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
  if (error) { w && w.close(); alert('تعذر فتح الإيصال'); return; }
  if (w) w.location = data.signedUrl; else location.href = data.signedUrl;
}
