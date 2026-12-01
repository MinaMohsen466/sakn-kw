export const toFils = (v) => Math.round(Number(v || 0) * 1000);
export const fromFils = (f) => f / 1000;
export function fmt(v, { sign = false, cur = true } = {}) {
  const f = toFils(v);
  const abs = Math.abs(f) / 1000;
  let s = abs.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  if (sign && f > 0) s = '+' + s;
  if (f < 0) s = (sign ? '−' : '-') + s;
  return cur ? s + ' د.ك' : s;
}
export function splitFils(totalFils, weights) {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (!sum) return weights.map(() => 0);
  const raw = weights.map((w) => Math.floor((totalFils * w) / sum));
  let rem = totalFils - raw.reduce((a, b) => a + b, 0);
  for (let i = 0; rem > 0; i = (i + 1) % raw.length) { if (weights[i] > 0) { raw[i]++; rem--; } }
  return raw;
}
export const monthStart = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), 1);
export const isoDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
export const monthLabel = (d) => `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
export function shortDate(s) { const d = new Date(s); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; }
