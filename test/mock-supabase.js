// In-memory mock of the subset of supabase-js used by the app, for UI smoke tests.
const U1 = 'u1', U2 = 'u2', U3 = 'u3', H = 'h1';
const db = {
  houses: [{ id: H, settle_mode: localStorage.getItem('mockPool') ? 'pool' : 'direct', show_chores: true, pets_mode: localStorage.getItem('petsMode') || 'each', pets_visits: true, pets_mess: true, close_by: 'admins', require_proof: true, name: 'شقة السالمية', invite_code: 'abc12345', rent_amount: 850, rent_due_day: 1, rent_collector: U1, created_by: U1 }],
  members: [
    { house_id: H, user_id: U1, display_name: 'مينا', role: 'admin', phone: '96550001111', rent_weight: 1, room: '1', active: true, joined_at: '1' },
    { house_id: H, user_id: U2, display_name: 'أحمد', role: 'member', phone: '96550002222', rent_weight: 1, room: '2', active: true, joined_at: '2' },
    { house_id: H, user_id: 'u9', display_name: 'خالد', role: 'member', phone: '96550009999', rent_weight: 1, room: null, active: false, pending: true, joined_at: '4' },
    { house_id: H, user_id: U3, display_name: 'يوسف', role: 'member', phone: '96550003333', rent_weight: 1, room: null, active: true, joined_at: '3' },
  ],
  expenses: [
    { id: 'e1', house_id: H, amount: 24.75, category: 'groceries', title: 'مشتريات الجمعية', paid_by: U2, spent_on: new Date().toISOString().slice(0, 10), created_by: U2, created_at: '2026-11-20T10:00:00Z' },
    { id: 'e2', house_id: H, amount: 12, category: 'cleaning', title: 'منظفات', paid_by: U1, spent_on: new Date().toISOString().slice(0, 10), created_by: U1, created_at: '2026-11-21T10:00:00Z' },
    { id: 'e3', house_id: H, amount: 35, category: 'maintenance', title: 'تصليح المكيف', paid_by: U3, spent_on: new Date().toISOString().slice(0, 10), created_by: U3, created_at: '2026-11-22T10:00:00Z' },
  ],
  expense_splits: [
    { expense_id: 'e1', user_id: U1, share: 8.25 }, { expense_id: 'e1', user_id: U2, share: 8.25 }, { expense_id: 'e1', user_id: U3, share: 8.25 },
    { expense_id: 'e2', user_id: U1, share: 4 }, { expense_id: 'e2', user_id: U2, share: 4 }, { expense_id: 'e2', user_id: U3, share: 4 },
    { expense_id: 'e3', user_id: U1, share: 11.667 }, { expense_id: 'e3', user_id: U2, share: 11.667 }, { expense_id: 'e3', user_id: U3, share: 11.666 },
  ], recurring_bills: [{ id: 'b1', house_id: H, name: 'إنترنت زين', category: 'internet', amount: 18, variable: false, day_of_month: 5, payer: U2, active: true }],
  rent_exemptions: JSON.parse(localStorage.getItem('mockExempt') || '[]'),
  rent_changes: [{ id: 'rc0', house_id: H, from_month: '2000-01-01', amount: 850 }, { id: 'rc1', house_id: H, from_month: (() => { const d = new Date(); d.setMonth(d.getMonth() + 1, 1); return d.toISOString().slice(0, 8) + '01'; })(), amount: 900, note: 'تجديد العقد' }],
  house_docs: [{ id: 'd1', house_id: H, title: 'عقد الإيجار 2026', path: 'h/docs/a.pdf', mime: 'application/pdf', size_bytes: 482000, uploaded_by: U1, created_at: new Date().toISOString() }, { id: 'd2', house_id: H, title: 'بطاقة الكهرباء', path: 'h/docs/b.jpg', mime: 'image/jpeg', size_bytes: 120000, uploaded_by: U2, created_at: new Date().toISOString() }],
  chat_messages: [
    { id: 'c1', house_id: H, user_id: U2, kind: 'text', body: 'السلام عليكم شباب، الجمعة مين يطبخ؟', created_at: new Date(Date.now() - 3600e3).toISOString() },
    { id: 'c2', house_id: H, user_id: U1, kind: 'poll', pinned_at: new Date().toISOString(), body: 'وش نطبخ الجمعة؟', poll: { options: ['برياني', 'مكبوس', 'باستا'], multi: false }, created_at: new Date(Date.now() - 3000e3).toISOString() },
    { id: 'c3', house_id: H, user_id: U3, kind: 'file', file_path: 'h/chat/x.pdf', file_name: 'فاتورة الكهرباء نوفمبر.pdf', size_bytes: 220000, created_at: new Date(Date.now() - 1200e3).toISOString() },
    { id: 'c5', house_id: H, user_id: U2, kind: 'file', mime: 'audio/mp4', file_path: 'h/chat/v.m4a', file_name: 'رسالة صوتية 0:07', size_bytes: 40000, created_at: new Date(Date.now() - 900e3).toISOString() },
    { id: 'c6', house_id: H, user_id: U3, kind: 'text', body: '@مينا الفاتورة وصلت، @الكل حوّلوا قبل الخميس', mentions: [U1, U2], edited_at: new Date().toISOString(), created_at: new Date(Date.now() - 800e3).toISOString() },
    { id: 'd1', house_id: H, user_id: U2, to_user: U1, kind: 'text', body: 'مينا، أقدر أحوّل لك حصتي الأسبوع الجاي؟', created_at: new Date(Date.now() - 500e3).toISOString() },
    { id: 'd2', house_id: H, user_id: U3, to_user: U2, kind: 'text', body: 'سر بين يوسف وأحمد', created_at: new Date(Date.now() - 400e3).toISOString() },
    { id: 'c4', house_id: H, user_id: U1, kind: 'text', body: 'تمام، صوّتوا 👆', created_at: new Date(Date.now() - 600e3).toISOString() },
  ],
  dm_seed: null,
  poll_votes: [{ message_id: 'c2', user_id: U2, option_idx: 0, house_id: H }, { message_id: 'c2', user_id: U3, option_idx: 0, house_id: H }],
  settlements: [{ id: 's1', house_id: H, from_user: U3, to_user: U1, amount: 5, confirmed: false, created_by: U3, created_at: new Date().toISOString() }], settle_periods: [], period_payments: [], chat_reactions: [], chores: [], chore_done: [], shopping_items: [
    { id: 'sh1', house_id: H, name: 'غاز', added_by: U2, created_at: new Date(Date.now() - 864e5).toISOString() },
    { id: 'sh2', house_id: H, name: 'ماي', added_by: U3, created_at: new Date(Date.now() - 4e6).toISOString() },
    { id: 'sh3', house_id: H, name: 'كلوركس', added_by: U1, created_at: new Date(Date.now() - 3e6).toISOString(), bought_by: U1, bought_at: new Date().toISOString() },
    { id: 'sh4', house_id: H, name: 'أكياس زبالة', added_by: U2, created_at: new Date(Date.now() - 2e6).toISOString(), bought_by: U3, bought_at: new Date().toISOString() },
  ], pets: JSON.parse(localStorage.getItem('mockPets') || '[]'), pet_events: [], funds: [], fund_txns: [], rent_payments: [{ id: 'r1', house_id: H, month: new Date().toISOString().slice(0, 8) + '01', user_id: U2, amount: 283.334, status: 'pending', receipt_path: 'x.jpg', submitted_at: new Date().toISOString() }],
};
if (localStorage.getItem('noChat')) db.chat_messages = [];
// past months of expenses, for the stats screen
if (localStorage.getItem('mockHistory')) {
  const now = new Date(); db.houses[0].created_at = new Date(now.getFullYear(), now.getMonth() - 7, 1).toISOString();
  const cats = ['groceries', 'food', 'bills', 'internet', 'cleaning', 'maintenance'], who = [U1, U2, U3];
  for (let m = 1; m <= 7; m++) for (let k = 0; k < 6; k++) {
    const d = new Date(now.getFullYear(), now.getMonth() - m, 2 + k * 4), amt = Math.round((8 + ((m * 7 + k * 13) % 30)) * 1000) / 1000, id = `hx${m}_${k}`;
    db.expenses.push({ id, house_id: H, amount: amt, category: cats[k], title: null, paid_by: who[(m + k) % 3], spent_on: d.toISOString().slice(0, 10), created_by: U1, created_at: d.toISOString() });
    who.forEach((u) => db.expense_splits.push({ expense_id: id, user_id: u, share: Math.round(amt / 3 * 1000) / 1000 }));
  }
}
// long chat with photos that load late, to test opening on the latest message
if (localStorage.getItem('longChat')) for (let i = 0; i < 40; i++) db.chat_messages.push(i % 9 === 4
  ? { id: 'l' + i, house_id: H, user_id: [U1, U2, U3][i % 3], kind: 'image', file_path: 'h/chat/p' + i + '.jpg', created_at: new Date(Date.now() - (300 - i * 7) * 1e3).toISOString() }
  : { id: 'l' + i, house_id: H, user_id: [U1, U2, U3][i % 3], kind: 'text', body: 'رسالة رقم ' + (i + 1) + (i % 4 ? '' : ' وفيها كلام أطول شوي عشان تاخذ سطرين في الشاشة'), created_at: new Date(Date.now() - (300 - i * 7) * 1e3).toISOString() });
// realtime: tests call window.__emit('chat_messages', 'INSERT', row) to fake an incoming message
const subs = [];
window.__emit = (table, event, row) => { if (event === 'INSERT') db[table].push(row); subs.filter((x) => x.f.table === table && (x.f.event === '*' || x.f.event === event)).forEach((x) => x.cb({ new: row, old: row })); };
if (localStorage.getItem('mockAway')) db.members.find((m) => m.user_id === U3).away_since = localStorage.getItem('mockAway');
window.__db = db;
let n = 0; const id = () => 'id' + (++n);
function q(table) {
  let rows = null, filters = [], op = 'select', payload = null, single = false, sel = '*';
  const api = {
    select(s, o) { if (o && o.head) { api._head = true; } if (op === 'select') sel = s || '*'; else sel = s || '*'; return api; },
    eq(k, v) { filters.push((r) => r[k] === v); return api; },
    is(k, v) { filters.push((r) => (r[k] ?? null) === v); return api; },
    neq(k, v) { filters.push((r) => r[k] !== v); return api; },
    gt(k, v) { filters.push((r) => r[k] > v); return api; },
    gte(k, v) { filters.push((r) => r[k] >= v); return api; },
    limit(k) { api._limit = k; return api; },
    in(k, vs) { filters.push((r) => vs.includes(r[k])); return api; },
    order(k, o) { api._order = [k, o?.ascending !== false]; return api; },
    single() { single = true; return api; },
    insert(p) { op = 'insert'; payload = p; return api; },
    upsert(p, o) { const keys = (o?.onConflict || 'id').split(','); const arr = Array.isArray(p) ? p : [p]; db[table] = db[table].filter((r) => !arr.some((x) => keys.every((k) => r[k] === x[k]))); op = 'insert'; payload = p; return api; },
    update(p) { op = 'update'; payload = p; return api; },
    delete() { op = 'delete'; return api; },
    then(res, rej) { return Promise.resolve(run()).then(res, rej); },
  };
  function run() {
    const t = db[table];
    if (op === 'insert') {
      const arr = (Array.isArray(payload) ? payload : [payload]).map((p) => ({ id: id(), created_at: new Date().toISOString(), created_by: U1, by_user: U1, ...p }));
      if (table === 'chores') arr.forEach((r) => { r.active = r.active ?? true; });
      if (table === 'pets') arr.forEach((r) => { const n = new Date().toISOString(); Object.assign(r, { fed_at: n, played_at: n, bathed_at: n, wear: r.wear || [] }); });
      if (table === 'chore_done') arr.forEach((r) => { r.user_id = r.user_id || U1; });
      if (table === 'period_payments') arr.forEach((r) => { r.user_id = r.user_id || U1; r.status = r.kind === 'pay' ? 'pending' : 'confirmed'; });
      t.push(...arr); return { data: single ? arr[0] : arr, error: null };
    }
    let out = t.filter((r) => filters.every((f) => f(r)));
    if (op === 'update') { out.forEach((r) => Object.assign(r, payload)); return { data: out, error: null }; }
    if (op === 'delete') { db[table] = t.filter((r) => !out.includes(r)); if (table === 'expenses') db.expense_splits = db.expense_splits.filter((s) => db.expenses.some((e) => e.id === s.expense_id)); return { data: null, error: null }; }
    out = out.map((r) => {
      const x = { ...r };
      if (table === 'expenses' && sel.includes('expense_splits')) x.expense_splits = db.expense_splits.filter((s) => s.expense_id === r.id);
      if (table === 'members' && sel.includes('houses')) x.houses = db.houses.find((h) => h.id === r.house_id);
      return x;
    });
    if (api._order) { const [k, asc] = api._order; out.sort((a, b) => String(a[k] ?? '').localeCompare(String(b[k] ?? '')) * (asc ? 1 : -1)); }
    if (api._limit) out = out.slice(0, api._limit);
    if (api._head) return { count: out.length, data: null, error: null };
    return { data: single ? out[0] : out, error: single && !out[0] ? { message: 'not found' } : null };
  }
  return api;
}
const AS = localStorage.getItem('asUser') === '2';
if (localStorage.getItem('mockWamd')) db.members.find((m) => m.user_id === U1).wamd_phone = localStorage.getItem('mockWamd');
if (localStorage.getItem('noRentPay')) db.rent_payments.length = 0;
if (localStorage.getItem('unverified')) db.members.find((m) => m.user_id === U2).verified_at = null;
const session = AS ? { user: { id: U2, email: '96550002222@phone.sakn-kw.app', user_metadata: {} } } : { user: { id: U1, email: '96550001111@phone.sakn-kw.app', user_metadata: {} } };
export const SUPABASE_URL = 'mock';
export const supabase = {
  from: q,
  rpc: async (fn, a) => {
    if (fn === 'pet_off') {
      const h = db.houses.find((x) => x.id === a.p_house), uid = session.user.id;
      if (a.p_off && h.pets_mode === 'each') { db.pets = db.pets.filter((p) => !(p.owner === uid)); db.pets.forEach((p) => { if (p.visiting === uid) p.visiting = null; if (p.visit_req === uid) p.visit_req = null; }); localStorage.setItem('mockPets', JSON.stringify(db.pets)); }
      db.members.find((m) => m.user_id === uid).pet_off = a.p_off && h.pets_mode === 'house';
      return { data: null, error: null };
    }
    if (fn === 'pet_action') {
      const p = db.pets.find((x) => x.id === a.p_pet), now = new Date().toISOString(); let note = 'تمام', other = null;
      if (a.p_kind === 'feed') { p.fed_at = now; note = 'أكلت وشبعت'; } else if (a.p_kind === 'play') { p.played_at = now; note = 'لعبت وانبسطت'; }
      else if (a.p_kind === 'bath') { p.bathed_at = now; note = 'تنظفت وصارت تلمع'; } else if (a.p_kind === 'sleep') { p.slept_at = now; note = 'نامت'; }
      else if (a.p_kind === 'visit') { p.visit_req = a.p_host; note = 'تبي تزور'; } else if (a.p_kind === 'accept') { p.visiting = p.visit_req; p.visit_req = null; note = 'راحت زيارة'; } else if (a.p_kind === 'decline' || a.p_kind === 'cancel') { p.visit_req = null; note = 'انرفضت زيارتها'; } else if (a.p_kind === 'return') { p.visiting = null; note = 'رجعت البيت'; }
      else { other = db.pets.find((x) => x.owner === p.visiting); note = { together: 'لعبوا بالكورة ساعة كاملة', fight: 'تهاوشوا على الكورة، وفاز ' + other.name, share: 'أكلوا سمك مع بعض', makeup: 'تصالحوا وصاروا أصحاب' }[a.p_kind]; }
      db.pet_events.unshift({ id: 'pe' + Date.now(), house_id: H, pet_id: p.id, other_pet: other?.id, actor: session.user.id, kind: a.p_kind, note, created_at: now });
      return { data: note, error: null };
    }
    if (fn === 'open_settle_period') {
      const last = db.settle_periods.reduce((m, p) => (!m || p.end_at > m ? p.end_at : m), null); const cut = new Date().toISOString();
      const win = db.expenses.filter((e) => e.house_id === a.p_house && (!last || e.created_at > last)); const b = {};
      win.forEach((e) => { b[e.paid_by] = (b[e.paid_by] || 0) + Number(e.amount); db.expense_splits.filter((x) => x.expense_id === e.id).forEach((x) => { b[x.user_id] = (b[x.user_id] || 0) - Number(x.share); }); });
      db.settlements.filter((x) => x.confirmed !== false && (!last || x.created_at > last)).forEach((x) => { b[x.from_user] = (b[x.from_user] || 0) + Number(x.amount); b[x.to_user] = (b[x.to_user] || 0) - Number(x.amount); });
      Object.keys(b).forEach((k) => { b[k] = Math.round(b[k] * 1000) / 1000; if (!b[k]) delete b[k]; });
      const id = 'p' + Date.now(); db.settle_periods.unshift({ id, house_id: a.p_house, start_at: last, end_at: cut, balances: b, status: 'open', created_by: session.user.id }); return { data: id, error: null };
    }
    if (fn === 'close_settle_period') { const p = db.settle_periods.find((x) => x.id === a.p_id); p.status = 'closed'; p.closed_at = new Date().toISOString(); p.closed_by = session.user.id; return { data: null, error: null }; } if (fn === 'add_expense') { const id = 'e' + Date.now(); db.expenses.unshift({ id, house_id: a.p_house, amount: a.p_amount, category: a.p_category, title: a.p_title, paid_by: a.p_paid_by, spent_on: a.p_spent_on, receipt_path: a.p_receipt, created_by: session.user.id, created_at: new Date().toISOString() }); a.p_splits.forEach((x) => db.expense_splits.push({ expense_id: id, ...x })); return { data: id, error: null }; } if (fn === 'leave_house') { const h = db.houses.find((x) => x.id === a.p_house); if (h.created_by === a.p_user) return { data: null, error: { message: 'owner' } }; if (h.rent_collector === a.p_user) return { data: null, error: { message: 'rent_collector' } }; const m = db.members.find((x) => x.user_id === a.p_user); Object.assign(m, { active: false, role: 'member', left_at: new Date().toISOString(), final_balance: a.p_final, rent_due: a.p_rent_due }); return { data: null, error: null }; } if (fn === 'verify_me') { const m = db.members.find((x) => x.user_id === session.user.id); if (m) m.verified_at = new Date().toISOString(); return { data: null, error: null }; } return { data: H, error: null }; },
  channel: () => { const mine = []; const c = { on: (_t, f, cb) => { const x = { f, cb }; mine.push(x); subs.push(x); return c; }, subscribe: () => c, mine }; return c; }, removeChannel: (c) => { (c?.mine || []).forEach((x) => subs.splice(subs.indexOf(x), 1)); },
  functions: { invoke: async (_n, { body }) => { if (_n === 'push-notify') return { data: { sent: 0 }, error: null }; if (body.action === 'add') db.members.push({ house_id: H, user_id: 'u' + (++n), display_name: body.display_name, phone: body.phone, role: 'member', rent_weight: 1, active: true, joined_at: '9', verified_at: null }); return { data: { temp_password: '482913' }, error: null }; } },
  auth: {
    getSession: async () => ({ data: { session: localStorage.getItem('loggedout') ? null : session } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    signOut: async () => {}, refreshSession: async () => ({}), updateUser: async () => ({ error: null }), signInWithPassword: async () => ({ data: {}, error: null }), signUp: async () => ({ data: {}, error: null }),
  },
  storage: { from: () => ({ upload: async () => ({ error: null }), remove: async () => ({ error: null }), createSignedUrl: async (path) => { if (!/\.jpg$/.test(path || '') || !localStorage.getItem('longChat')) return { data: { signedUrl: 'about:blank' } }; await new Promise((r) => setTimeout(r, 700)); return { data: { signedUrl: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="320"><rect width="300" height="320" fill="#9cc9b0"/><text x="150" y="170" font-size="28" text-anchor="middle" fill="#fff">' + path.split('/').pop() + '</text></svg>') } }; } }) },
};
