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
const tempPassword = () => String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));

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

    const { data: me } = await admin.from("members").select("role, active").eq("house_id", house_id).eq("user_id", user.id).maybeSingle();
    if (!me || !me.active || me.role !== "admin") return json({ error: "admin only" }, 403);

    if (action === "add") {
      const phone = String(body.phone || "");
      const name = String(body.display_name || "").trim();
      if (!/^[0-9]{10,15}$/.test(phone)) return json({ error: "invalid phone" }, 400);
      if (!name) return json({ error: "name required" }, 400);
      const email = `${phone}@${DOMAIN}`;
      let { data: uid } = await admin.rpc("user_id_by_email", { e: email });
      let temp: string | null = null;
      if (!uid) {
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
        ...(temp ? { verified_at: null } : {}),
      }, { onConflict: "house_id,user_id" });
      if (error) return json({ error: error.message }, 400);
      return json({ user_id: uid, temp_password: temp, existed: !temp });
    }

    if (action === "reset_password") {
      const { data: target } = await admin.from("members").select("user_id").eq("house_id", house_id).eq("user_id", body.user_id).maybeSingle();
      if (!target) return json({ error: "not a member" }, 404);
      const temp = tempPassword();
      const { error } = await admin.auth.admin.updateUserById(body.user_id, { password: temp });
      if (error) return json({ error: error.message }, 400);
      return json({ temp_password: temp });
    }
    return json({ error: "unknown action" }, 400);
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
