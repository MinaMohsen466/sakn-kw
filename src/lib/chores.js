import { isoDate } from './money';

export const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export const DAYS_SHORT = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
export const CHORE_ICONS = [['broom', 'تنظيف'], ['pan', 'طبخ'], ['utensils', 'صحون'], ['trash', 'زبالة'], ['cart', 'مقاضي'], ['drop', 'غسيل'], ['bottle', 'ماي'], ['snow', 'مكيف'], ['wrench', 'صيانة'], ['home', 'عام']];

const day0 = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

// Whose turn a chore is on a date: count the chore's days from its start, then rotate through members.
export function turnOn(chore, date) {
  if (!chore.members?.length || !chore.days?.length) return null;
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (!chore.days.includes(d.getDay())) return null;
  const start = day0(chore.start_date);
  if (d < start) return null;
  const span = Math.round((d - start) / 864e5); // days after start
  if (chore.rotate === 'week') { // one person for the whole week (weeks start on Sunday)
    const wk = Math.floor((span + start.getDay()) / 7);
    return chore.members[wk % chore.members.length];
  }
  const weeks = Math.floor(span / 7);
  let n = weeks * chore.days.length;
  for (let i = weeks * 7; i <= span; i++) if (chore.days.includes((start.getDay() + i) % 7)) n++;
  return chore.members[(n - 1) % chore.members.length];
}

export const doneOn = (done, chore, date) => done.find((x) => x.chore_id === chore.id && x.due_date === isoDate(date));
export const nextDays = (n = 7, from = new Date()) => Array.from({ length: n }, (_, i) => new Date(from.getFullYear(), from.getMonth(), from.getDate() + i));
