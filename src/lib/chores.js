import { isoDate } from './money';

export const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export const DAYS_SHORT = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
export const CHORE_ICONS = [['broom', 'تنظيف'], ['pan', 'طبخ'], ['utensils', 'صحون'], ['trash', 'زبالة'], ['cart', 'مقاضي'], ['drop', 'غسيل'], ['bottle', 'ماي'], ['snow', 'مكيف'], ['wrench', 'صيانة'], ['home', 'عام']];

const day0 = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

// Who's on a chore on a date (a list, a chore can take several people at once).
// Schedule: chosen weekdays, or every N days from the start. Each time, the next
// per_turn members in the rotation take it.
export function turnOn(chore, date) {
  const ms = chore.members || [];
  if (!ms.length) return [];
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const start = day0(chore.start_date);
  if (d < start) return [];
  const span = Math.round((d - start) / 864e5); // days after start
  let n; // which occurrence this is, from 0
  if (chore.every_days) {
    if (span % chore.every_days) return [];
    n = span / chore.every_days;
  } else {
    if (!chore.days?.length || !chore.days.includes(d.getDay())) return [];
    if (chore.rotate === 'week') n = Math.floor((span + start.getDay()) / 7); // old weekly rotation
    else {
      const weeks = Math.floor(span / 7);
      n = weeks * chore.days.length - 1;
      for (let i = weeks * 7; i <= span; i++) if (chore.days.includes((start.getDay() + i) % 7)) n++;
    }
  }
  const k = Math.min(chore.per_turn || 1, ms.length);
  return Array.from({ length: k }, (_, j) => ms[(n * k + j) % ms.length]);
}

// the next date the chore happens, from a date (inclusive)
export function nextOn(chore, from = new Date()) {
  for (let i = 0; i < 120; i++) { const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i); if (turnOn(chore, d).length) return d; }
  return null;
}

export function scheduleText(c) {
  if (c.every_days) return c.every_days === 1 ? 'كل يوم' : c.every_days === 7 ? 'مرة كل أسبوع' : c.every_days === 14 ? 'مرة كل أسبوعين' : `كل ${c.every_days} يوم`;
  return c.days?.length === 7 ? 'كل يوم' : (c.days || []).map((x) => DAYS_SHORT[x]).join('، ');
}

export const doneOn = (done, chore, date) => done.find((x) => x.chore_id === chore.id && x.due_date === isoDate(date));
export const nextDays = (n = 7, from = new Date()) => Array.from({ length: n }, (_, i) => new Date(from.getFullYear(), from.getMonth(), from.getDate() + i));
