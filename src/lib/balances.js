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

// Direct debts: each member owes the person who actually paid for what they shared.
// Debts between the same two people cancel out, and confirmed settlements pay them down.
// This keeps every transfer between people who really shared something.
export function directTransfers(expenses, splits, settlements) {
  const paidBy = Object.fromEntries(expenses.map((e) => [e.id, e.paid_by]));
  const net = {}; // key "a|b" with a<b: positive means a owes b
  const add = (from, to, f) => {
    if (!from || !to || from === to || !f) return;
    const [a, b, s] = from < to ? [from, to, 1] : [to, from, -1];
    net[a + '|' + b] = (net[a + '|' + b] || 0) + s * f;
  };
  splits.forEach((s) => add(s.user_id, paidBy[s.expense_id], toFils(s.share)));
  settlements.filter((s) => s.confirmed !== false).forEach((s) => add(s.to_user, s.from_user, toFils(s.amount)));
  return Object.entries(net).filter(([, f]) => f).map(([k, f]) => {
    const [a, b] = k.split('|');
    return f > 0 ? { from: a, to: b, fils: f } : { from: b, to: a, fils: -f };
  }).sort((x, y) => y.fils - x.fils);
}
