// Platform owner dashboard (all houses). Only the platform owner's account may call it:
// the account must have app_metadata.platform_owner = true (users can't edit app_metadata)
// and the owner email below. Runs with the service role.
import { createClient } from "npm:@supabase/supabase-js@2";

const OWNER_EMAIL = "minamohsen466@gmail.com";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const BAN = "876000h"; // ~100 years

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const jwt = (req.headers.get("Authorization") || "").replace("Bearer ", "");
    const { data: { user }, error: uErr } = await admin.auth.getUser(jwt);
    if (uErr || !user) return json({ error: "not signed in" }, 401);
    if (user.app_metadata?.platform_owner !== true || (user.email || "").toLowerCase() !== OWNER_EMAIL) return json({ error: "forbidden" }, 403);

    const body = await req.json().catch(() => ({}));
    const { action } = body;
    const bucket = admin.storage.from("receipts");

    const removeFiles = async (paths: (string | null | undefined)[]) => {
      const p = [...new Set(paths.filter(Boolean) as string[])];
      for (let i = 0; i < p.length; i += 100) await bucket.remove(p.slice(i, i + 100));
      return p.length;
    };
    const houseFiles = async (houseId: string) => {
      const files: string[] = [];
      const walk = async (dir: string, depth: number) => {
        for (let off = 0; ; off += 1000) {
          const { data } = await bucket.list(dir, { limit: 1000, offset: off });
          if (!data?.length) break;
          for (const f of data) {
            const path = `${dir}/${f.name}`;
            if (f.id) files.push(path); else if (depth < 3) await walk(path, depth + 1);
          }
          if (data.length < 1000) break;
        }
      };
      await walk(houseId, 0);
      return removeFiles(files);
    };
    const deleteHouse = async (houseId: string) => {
      const files = await houseFiles(houseId);
      const { error } = await admin.from("houses").delete().eq("id", houseId);
      if (error) throw new Error(`house: ${error.message}`);
      return files;
    };
    const ck = (r: { error: any }, what: string) => { if (r.error) throw new Error(`${what}: ${r.error.message}`); return r; };

    if (action === "overview") {
      const users: any[] = [];
      for (let page = 1; ; page++) {
        const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
        if (error) return json({ error: error.message }, 400);
        users.push(...data.users);
        if (data.users.length < 1000) break;
      }
      const [{ data: houses }, { data: members }] = await Promise.all([
        admin.from("houses").select("id, name, created_by, created_at, invite_code").order("created_at", { ascending: false }),
        admin.from("members").select("house_id, user_id, display_name, phone, role, active, pending, joined_at, room").order("joined_at"),
      ]);
      // per-house summary: expenses (count, total), chat messages, rent payments, last activity
      const stats: Record<string, any> = {};
      await Promise.all((houses || []).map(async (h: any) => {
        const [ex, chat, rent, lastEx, lastMsg] = await Promise.all([
          admin.from("expenses").select("amount").eq("house_id", h.id).limit(10000),
          admin.from("chat_messages").select("id", { count: "exact", head: true }).eq("house_id", h.id),
          admin.from("rent_payments").select("id", { count: "exact", head: true }).eq("house_id", h.id),
          admin.from("expenses").select("created_at").eq("house_id", h.id).order("created_at", { ascending: false }).limit(1),
          admin.from("chat_messages").select("created_at").eq("house_id", h.id).order("created_at", { ascending: false }).limit(1),
        ]);
        const last = [lastEx.data?.[0]?.created_at, lastMsg.data?.[0]?.created_at].filter(Boolean).sort().pop() || null;
        stats[h.id] = {
          expenses: ex.data?.length || 0,
          total: (ex.data || []).reduce((a: number, r: any) => a + Number(r.amount || 0), 0),
          messages: chat.count || 0, rent: rent.count || 0, last,
        };
      }));
      return json({
        stats,
        houses: houses || [],
        members: members || [],
        users: users.filter((u) => u.id !== user.id).map((u) => ({
          id: u.id, email: u.email, phone: u.user_metadata?.phone || (u.email || "").split("@")[0],
          created_at: u.created_at, last_sign_in_at: u.last_sign_in_at,
          banned: !!u.banned_until && new Date(u.banned_until) > new Date(),
        })),
      });
    }

    if (action === "ban") {
      const uid = String(body.user_id || "");
      if (!uid || uid === user.id) return json({ error: "bad user" }, 400);
      const { data: { user: u } } = await admin.auth.admin.getUserById(uid);
      const { error } = await admin.auth.admin.updateUserById(uid, { ban_duration: body.on ? BAN : "none", user_metadata: { ...(u?.user_metadata || {}), blocked: !!body.on } });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    if (action === "delete_house") {
      const files = await deleteHouse(String(body.house_id || ""));
      return json({ ok: true, files });
    }

    // Removes everything a person left in houses (not houses they created) and their files.
    const wipeUser = async (uid: string) => {
      // 2) everything they left in other houses (and their files)
      const paths: (string | null)[] = [];
      const grab = async (t: string, col: string, filter: (q: any) => any) => {
        const { data } = await filter(admin.from(t).select(col));
        for (const r of data || []) paths.push(r[col]);
      };
      await grab("chat_messages", "file_path", (q) => q.eq("user_id", uid));
      await grab("expenses", "receipt_path", (q) => q.or(`paid_by.eq.${uid},created_by.eq.${uid}`));
      await grab("settlements", "receipt_path", (q) => q.or(`from_user.eq.${uid},to_user.eq.${uid},created_by.eq.${uid}`));
      await grab("rent_payments", "receipt_path", (q) => q.eq("user_id", uid));
      await grab("period_payments", "receipt_path", (q) => q.eq("user_id", uid));
      await grab("house_docs", "path", (q) => q.eq("uploaded_by", uid));
      await grab("fund_txns", "receipt_path", (q) => q.eq("by_user", uid));
      const { data: theirFunds } = await admin.from("funds").select("id").or(`custodian.eq.${uid},created_by.eq.${uid}`);
      const fundIds = (theirFunds || []).map((f: any) => f.id);
      if (fundIds.length) await grab("fund_txns", "receipt_path", (q) => q.in("fund_id", fundIds));

      const D = (t: string, f: (q: any) => any) => f(admin.from(t).delete()).then((r: any) => ck(r, t));
      const N = (t: string, col: string) => admin.from(t).update({ [col]: null }).eq(col, uid).then((r: any) => ck(r, `${t}.${col}`));

      await D("chat_reactions", (q) => q.eq("user_id", uid));
      await D("poll_votes", (q) => q.eq("user_id", uid));
      await D("chat_messages", (q) => q.eq("user_id", uid));
      await N("chat_messages", "pinned_by");
      await D("chore_done", (q) => q.eq("user_id", uid));
      await N("chores", "created_by");
      await D("pet_events", (q) => q.eq("actor", uid));
      await D("pets", (q) => q.eq("owner", uid));
      await N("pets", "visit_req");
      await N("pets", "visiting");
      await D("expense_splits", (q) => q.eq("user_id", uid));
      await D("expenses", (q) => q.or(`paid_by.eq.${uid},created_by.eq.${uid}`));
      await N("recurring_bills", "payer");
      await D("settlements", (q) => q.or(`from_user.eq.${uid},to_user.eq.${uid},created_by.eq.${uid}`));
      await D("fund_txns", (q) => q.eq("by_user", uid));
      if (fundIds.length) await D("funds", (q) => q.in("id", fundIds));
      await D("house_docs", (q) => q.eq("uploaded_by", uid));
      await D("period_payments", (q) => q.eq("user_id", uid));
      await N("period_payments", "to_user");
      await N("period_payments", "decided_by");
      await N("settle_periods", "created_by");
      await N("settle_periods", "closed_by");
      await D("rent_payments", (q) => q.eq("user_id", uid));
      await N("rent_payments", "decided_by");
      await N("rent_changes", "created_by");
      await D("rent_exemptions", (q) => q.eq("user_id", uid));
      await N("rent_exemptions", "created_by");
      await N("houses", "rent_collector");
      await D("push_subscriptions", (q) => q.eq("user_id", uid));
      await D("members", (q) => q.eq("user_id", uid));
      return removeFiles(paths);
    };
    // Keep the login but banned, so the number stays taken and can't sign up again.
    const blockLogin = async (uid: string) => {
      const { data: { user: u } } = await admin.auth.admin.getUserById(uid);
      const { error } = await admin.auth.admin.updateUserById(uid, { ban_duration: BAN, user_metadata: { ...(u?.user_metadata || {}), blocked: true } });
      if (error) throw new Error(error.message);
    };

    if (action === "delete_user") {
      const uid = String(body.user_id || "");
      if (!uid || uid === user.id) return json({ error: "bad user" }, 400);
      // houses this person created go completely
      const { data: owned } = await admin.from("houses").select("id").eq("created_by", uid);
      let files = 0;
      for (const h of owned || []) files += await deleteHouse(h.id);
      files += await wipeUser(uid);
      if (body.block) { await blockLogin(uid); return json({ ok: true, houses: (owned || []).length, files, blocked: true }); }
      const { error } = await admin.auth.admin.deleteUser(uid);
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true, houses: (owned || []).length, files });
    }

    // Ban a whole house: every member can't sign in, and their numbers stay taken.
    // With delete: the house and all its data go too (the banned logins stay).
    if (action === "ban_house") {
      const hid = String(body.house_id || "");
      const { data: mems } = await admin.from("members").select("user_id").eq("house_id", hid);
      const uids = [...new Set((mems || []).map((m: any) => m.user_id))].filter((id) => id !== user.id);
      let files = 0;
      if (body.on && body.delete) {
        files += await deleteHouse(hid);
      }
      for (const uid of uids) {
        if (body.on) await blockLogin(uid);
        else {
          const { data: { user: u } } = await admin.auth.admin.getUserById(uid);
          await admin.auth.admin.updateUserById(uid, { ban_duration: "none", user_metadata: { ...(u?.user_metadata || {}), blocked: false } });
        }
      }
      return json({ ok: true, users: uids.length, files });
    }

    return json({ error: "unknown action" }, 400);
  } catch (e) {
    return json({ error: String((e as Error)?.message || e) }, 500);
  }
});
