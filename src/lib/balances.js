import { toFils } from './money';
export function computeBalances(members, expenses, splits, settlements) {
  const b = {}; const paid = {};
  members.forEach((m) => { b[m.user_id] = 0; paid[m.user_id] = 0; });
  expenses.forEach((e) => { b[e.paid_by] = (b[e.paid_by] || 0) + toFils(e.amount); paid[e.paid_by] = (paid[e.paid_by] || 0) + toFils(e.amount); });
  splits.forEach((s) => { b[s.user_id] = (b[s.user_id] || 0) - toFils(s.share); });
  settlements.filter((s) => s.confirmed !== false).forEach((s) => { b[s.from_user] = (b[s.from_user] || 0) + toFils(s.amount); b[s.to_user] = (b[s.to_user] || 0) - toFils(s.amount); });
  return { balances: b, paid };
}
export function minimalTransfers(balances) {
  const cred = [], debt = [];
  Object.entries(balances).forEach(([u, f]) => { if (f > 0) cred.push([u, f]); else if (f < 0) debt.push([u, -f]); });
  const out = [];
  while (cred.length && debt.length) {
    cred.sort((a, b) => b[1] - a[1]); debt.sort((a, b) => b[1] - a[1]);
    const amt = Math.min(cred[0][1], debt[0][1]);
    out.push({ from: debt[0][0], to: cred[0][0], fils: amt });
    cred[0][1] -= amt; debt[0][1] -= amt;
    if (!cred[0][1]) cred.shift(); if (!debt[0][1]) debt.shift();
  }
  return out;
}
