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

// Everything since the last settlement cut, plus what is still outstanding in open periods.
// Expenses and settlements created before the last cut belong to a period and are settled there.
export function houseState(members, data) {
  const periods = data.periods || [], pays = data.periodPays || [];
  const lastCut = periods.reduce((a, p) => (!a || p.end_at > a ? p.end_at : a), null);
  const after = (x) => !lastCut || x.created_at > lastCut;
  const expenses = data.expenses.filter(after);
  const ids = new Set(expenses.map((e) => e.id));
  const splits = data.splits.filter((s) => ids.has(s.expense_id));
  const settlements = data.settlements.filter(after);
  const running = computeBalances(members, expenses, splits, settlements).balances;
  const open = periods.filter((p) => p.status === 'open').map((p) => periodState(p, pays));
  const balances = { ...running };
  open.forEach((p) => Object.entries(p.left).forEach(([u, f]) => { balances[u] = (balances[u] || 0) + f; }));
  return { lastCut, expenses, splits, settlements, running, open, balances };
}

// One period: each member's balance at the cut, what they paid or received since, and what's left.
export function periodState(p, pays) {
  const mine = pays.filter((x) => x.period_id === p.id);
  const rows = Object.entries(p.balances || {}).map(([u, v]) => {
    const bal = toFils(v);
    // a member's own records, plus payments others made straight to them
    const ps = mine.filter((x) => x.user_id === u || (x.kind === 'pay' && x.to_user === u));
    const sum = (st) => ps.filter((x) => x.status === st).reduce((a, x) => a + toFils(x.amount), 0);
    const done = sum('confirmed'), waiting = sum('pending');
    const left = bal < 0 ? bal + done : bal - done; // owes: negative until paid; owed: positive until received
    return { u, bal, done, waiting, left, pays: ps };
  }).sort((a, b) => b.bal - a.bal);
  const left = Object.fromEntries(rows.map((r) => [r.u, r.left]));
  const finished = rows.every((r) => Math.abs(r.left) < 1);
  return { ...p, rows, left, finished, pending: mine.filter((x) => x.status === 'pending') };
}
