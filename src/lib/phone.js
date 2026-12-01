// Sign-in is by phone number + password. Supabase Auth gets a synthetic email
// built from the number, so no SMS provider is needed.
const DOMAIN = 'phone.sakn-kw.app';
export function normalizePhone(input) {
  let d = String(input || '').replace(/[٠-٩]/g, (c) => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 8) d = '965' + d; // Kuwait local number
  return /^[0-9]{10,15}$/.test(d) ? d : null;
}
export const phoneToEmail = (d) => `${d}@${DOMAIN}`;
export const emailToPhone = (email = '') => (email.endsWith('@' + DOMAIN) ? email.split('@')[0] : '');
export function prettyPhone(d = '') {
  if (d.startsWith('965') && d.length === 11) return `+965 ${d.slice(3, 7)} ${d.slice(7)}`;
  return d ? '+' + d : '';
}
