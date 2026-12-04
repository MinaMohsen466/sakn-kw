import { isoDate, splitFils } from './money';

// A member is traveling from away_since until they come back (away_since cleared).
// An expense dated before they left still splits on them.
export const isAway = (m, date = isoDate(new Date())) => !!m?.away_since && String(date).slice(0, 10) >= m.away_since;

// Rent exemptions for one month (month is 'YYYY-MM-01').
export const exemptIn = (exempt, month) => new Set((exempt || []).filter((x) => x.month === month).map((x) => x.user_id));

// Each active member's rent share for a month, in fils, in the same order as `active`.
// Exempt members pay nothing that month and their share is spread over the others by weight.
export function rentShares(totalFils, active, month, exempt) {
  const ex = exemptIn(exempt, month);
  return splitFils(totalFils, active.map((x) => (ex.has(x.user_id) ? 0 : Number(x.rent_weight) || 0)));
}
