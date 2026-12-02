// Lets a house admin add members directly (creates their login) and reset a
// member's password to a temporary one. Runs with the service role.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const DOMAIN = "phone.sakn-kw.app";
const PERMS = ["add_expense", "pay_for_others", "edit_bills", "manage_fund", "upload_docs"];
const cleanPerms = (p: any) => Object.fromEntries(PERMS.map((k) => [k, !!(p && p[k])]));
// 8 characters, no look-alikes (0/O, 1/l/I), easy to type from a WhatsApp message
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const tempPassword = () => Array.from(crypto.getRandomValues(new Uint32Array(8)), (n) => ALPHABET[n % ALPHABET.length]).join("");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const jwt = (req.headers.get("Authorization") || "").replace("Bearer ", "");
    const { data: { user }, error: uErr } = await admin.auth.getUser(jwt);
    if (uErr || !user) return json({ error: "not signed in" }, 401);

    const body = await req.json();
    const { action, house_id } = body;

    // Any signed-in user may change their own login phone number
    if (action === "change_phone") {
      const phone = String(body.phone || "");
      if (!/^[0-9]{10,15}$/.test(phone)) return json({ error: "invalid phone" }, 400);
      const email = `${phone}@${DOMAIN}`;
      if (user.email === email) return json({ ok: true });
      const { data: taken } = await admin.rpc("user_id_by_email", { e: email });
      if (taken) return json({ error: "phone taken" }, 409);
      const { error } = await admin.auth.admin.updateUserById(user.id, { email, email_confirm: true, user_metadata: { ...user.user_metadata, phone } });
      if (error) return json({ error: error.message }, 400);
      await admin.from("members").update({ phone }).eq("user_id", user.id);
      return json({ ok: true });
    }

    // Owner only: clear the house. mode "data" = all records, keep house + members;
    // "house" = delete the house and its members; "all" = also delete the members' accounts
    // (anyone who isn't in another house), so the house can be created again from zero.
    if (action === "wipe") {
      const mode = body.mode;
      if (!["data", "house", "all"].includes(mode)) return json({ error: "bad mode" }, 400);
      const { data: h } = await admin.from("houses").select("id, name, created_by").eq("id", house_id).maybeSingle();
      if (!h || h.created_by !== user.id) return json({ error: "owner only" }, 403);
      const { data: own } = await admin.from("members").select("active").eq("house_id", house_id).eq("user_id", user.id).maybeSingle();
      if (!own?.active) return json({ error: "owner only" }, 403);
      if (String(body.confirm || "").trim() !== String(h.name).trim()) return json({ error: "confirm_mismatch" }, 400);

      // files: everything under the house folder in storage
      const bucket = admin.storage.from("receipts");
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
      await walk(house_id, 0);
      for (let i = 0; i < files.length; i += 100) await bucket.remove(files.slice(i, i + 100));

      const { data: mems } = await admin.from("members").select("user_id").eq("house_id", house_id);
      const uids = [...new Set((mems || []).map((m: any) => m.user_id))];

      if (mode === "data") {
        for (const t of ["pet_events", "pets", "chore_done", "chores", "chat_reactions", "poll_votes", "chat_messages", "period_payments",
          "settle_periods", "settlements", "expenses", "recurring_bills", "funds", "rent_payments", "house_docs"]) {
          const { error } = await admin.from(t).delete().eq("house_id", house_id);
          if (error) return json({ error: `${t}: ${error.message}` }, 400);
        }
        return json({ ok: true, files: files.length });
      }

      const { error: dErr } = await admin.from("houses").delete().eq("id", house_id);
      if (dErr) return json({ error: dErr.message }, 400);
      if (mode === "house") return json({ ok: true, files: files.length });

      // accounts: only people with no other house, and who didn't create another house
      let deleted = 0; const kept: string[] = [];
      for (const uid of uids) {
        const [{ data: other }, { data: owns }] = await Promise.all([
          admin.from("members").select("house_id").eq("user_id", uid).limit(1),
          admin.from("houses").select("id").eq("created_by", uid).limit(1),
        ]);
        if (other?.length || owns?.length) { kept.push(uid); continue; }
        await admin.from("push_subscriptions").delete().eq("user_id", uid);
        const { error } = await admin.auth.admin.deleteUser(uid);
        if (error) kept.push(uid); else deleted++;
      }
      return json({ ok: true, files: files.length, deleted, kept: kept.length, me_deleted: !kept.includes(user.id) });
    }

    const { data: me } = await admin.from("members").select("role, active").eq("house_id", house_id).eq("user_id", user.id).maybeSingle();
    if (!me || !me.active || me.role !== "admin") return json({ error: "admin only" }, 403);

    if (action === "add") {
      const phone = String(body.phone || "");
      const name = String(body.display_name || "").trim();
      if (!/^[0-9]{10,15}$/.test(phone)) return json({ error: "invalid phone" }, 400);
      if (!name) return json({ error: "name required" }, 400);
      const email = `${phone}@${DOMAIN}`;
      const { data: existing } = await admin.rpc("user_id_by_email", { e: email });
      // Never attach someone's existing account to a house without their consent:
      // they must join themselves with the invite link (and the admin approves).
      if (existing) return json({ error: "phone has account", code: "has_account" }, 409);
      let uid: string;
      let temp: string;
      {
        temp = tempPassword();
        const { data, error } = await admin.auth.admin.createUser({
          email, password: temp, email_confirm: true, user_metadata: { phone, email: body.email || null },
        });
        if (error) return json({ error: error.message }, 400);
        uid = data.user.id;
      }
      const { error } = await admin.from("members").upsert({
        house_id, user_id: uid, display_name: name, phone, email: body.email || null, room: body.room || null, active: true,
        role: body.role === "admin" ? "admin" : "member", perms: cleanPerms(body.perms),
        // A brand-new account stays unverified until its owner signs in and sets a password.
        verified_at: null, pending: false,
      }, { onConflict: "house_id,user_id" });
      if (error) return json({ error: error.message }, 400);
      return json({ user_id: uid, temp_password: temp, existed: false });
    }

    if (action === "reset_password") {
      const { data: target } = await admin.from("members").select("user_id").eq("house_id", house_id).eq("user_id", body.user_id).maybeSingle();
      if (!target) return json({ error: "not a member" }, 404);
      if (body.user_id === user.id) return json({ error: "use account page" }, 400);
      // nobody can reset the owner's (house creator's) password
      const { data: owned } = await admin.from("houses").select("id").eq("created_by", body.user_id).limit(1);
      if (owned?.length) return json({ error: "owner", code: "owner" }, 403);
      // An admin may only reset a password if they are admin of EVERY house the member belongs to.
      // Otherwise an admin of one house could take over an account that also belongs to other houses.
      const { data: theirs } = await admin.from("members").select("house_id").eq("user_id", body.user_id).or("active.eq.true,pending.eq.true");
      const { data: mine } = await admin.from("members").select("house_id").eq("user_id", user.id).eq("active", true).eq("role", "admin");
      const mineSet = new Set((mine || []).map((x: any) => x.house_id));
      if ((theirs || []).some((x: any) => !mineSet.has(x.house_id))) return json({ error: "member of other houses", code: "other_houses" }, 403);
      const temp = tempPassword();
      const { error } = await admin.auth.admin.updateUserById(body.user_id, { password: temp });
      if (error) return json({ error: error.message }, 400);
      // make them choose their own password again on next sign-in
      await admin.from("members").update({ verified_at: null }).eq("user_id", body.user_id);
      return json({ temp_password: temp });
    }
    return json({ error: "unknown action" }, 400);
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
