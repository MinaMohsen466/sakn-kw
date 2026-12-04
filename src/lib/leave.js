import { directTransfers, houseState } from './balances';
import { isoDate, monthStart, toFils } from './money';
import { exemptIn, rentShares } from './away';

// The final statement for a member who is leaving the house.
// - balance: their expenses/settlements balance in fils (+ the house owes them, - they owe)
// - transfers: in direct mode, who exactly they pay or get paid by
// - pendingSettle: transfers involving them still waiting for the receiver to confirm
// - rent: every month since they joined (or since the house started recording rent) that
//   has no confirmed rent payment from them, with their share for that month
export function leaveStatement({ uid, house, members, active, data, rentPays, rentFor, rentExempt = [], now = new Date() }) {
  const st = houseState(members, data);
  const balance = st.balances[uid] || 0;
  const transfers = house.settle_mode === 'pool' ? [] : directTransfers(st.expenses, st.splits, st.settlements).filter((t) => t.from === uid || t.to === uid);
  const pendingSettle = st.settlements.filter((s) => s.confirmed === false && (s.from_user === uid || s.to_user === uid));

  const m = members.find((x) => x.user_id === uid);
  const housePays = rentPays.filter((p) => p.house_id === house.id || !p.house_id);
  const firstRec = housePays.reduce((a, p) => (!a || p.month < a ? p.month : a), null);
  const cur = monthStart(now);
  const joined = m?.joined_at && !Number.isNaN(Date.parse(m.joined_at)) ? monthStart(new Date(m.joined_at)) : cur;
  const recStart = firstRec ? monthStart(new Date(firstRec + 'T00:00:00')) : cur;
  let d = joined > recStart ? joined : recStart;
  if (d > cur) d = cur;
  const idx = active.findIndex((x) => x.user_id === uid);
  const rent = [];
  for (; d <= cur; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
    const month = isoDate(d);
    const p = rentPays.find((x) => x.user_id === uid && x.month === month && x.status !== 'rejected');
    if (p?.status === 'confirmed') continue;
    if (exemptIn(rentExempt, month).has(uid)) continue; // exempted from this month's rent
    const share = idx < 0 ? 0 : rentShares(toFils(rentFor(d)), active, month, rentExempt)[idx] || 0;
    if (!share && !p) continue;
    rent.push({ month: d, share, status: p ? p.status : 'unpaid' });
  }
  const rentDue = rent.reduce((a, r) => a + r.share, 0);
  return { balance, transfers, pendingSettle, rent, rentDue, clean: balance === 0 && rentDue === 0 && !pendingSettle.length };
}
