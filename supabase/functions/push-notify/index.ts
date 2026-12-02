// Sends a Web Push notification to the other members of a house when someone
// posts in the house chat. Called by the sender's app right after inserting a message.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

function preview(m: any) {
  if (m.kind === "poll") return "📊 تصويت: " + (m.body || "");
  if (m.kind === "image") return "📷 صورة" + (m.body ? ": " + m.body : "");
  if (m.kind === "file" && (m.mime || "").startsWith("audio/")) return "🎤 رسالة صوتية";
  if (m.kind === "file") return "📄 " + (m.file_name || "مستند");
  return (m.body || "").slice(0, 140);
}

// Tell the receiver that someone recorded a payment to them and it waits for their confirmation.
async function settlePush(admin: any, uid: string, id: string) {
  const { data: s } = await admin.from("settlements").select("*").eq("id", id).maybeSingle();
  if (!s || s.created_by !== uid || s.confirmed) return json({ error: "not yours" }, 403);
  const [{ data: cfg }, { data: house }, { data: members }, { data: subs }] = await Promise.all([
    admin.rpc("push_config"),
    admin.from("houses").select("name").eq("id", s.house_id).single(),
    admin.from("members").select("user_id, display_name").eq("house_id", s.house_id),
    admin.from("push_subscriptions").select("*").eq("user_id", s.to_user),
  ]);
  webpush.setVapidDetails(cfg.vapid_subject, cfg.vapid_public, cfg.vapid_private);
  const from = members?.find((x: any) => x.user_id === s.from_user)?.display_name || "عضو";
  const amt = Number(s.amount).toFixed(3);
  const payload = JSON.stringify({ title: `💸 ${from} يقول إنه دفع لك · ${house?.name || "سكني"}`, body: `${amt} د.ك ${s.method === "cash" ? "كاش" : "تحويل"} · أكّد الاستلام`, url: "/#/settle", tag: "settle-" + s.id });
  let sent = 0;
  await Promise.all((subs || []).map(async (x: any) => {
    try { await webpush.sendNotification({ endpoint: x.endpoint, keys: { p256dh: x.p256dh, auth: x.auth } }, payload, { TTL: 86400, urgency: "high" }); sent++; }
    catch (e: any) { if (e?.statusCode === 404 || e?.statusCode === 410) await admin.from("push_subscriptions").delete().eq("endpoint", x.endpoint); }
  }));
  return json({ sent });
}

// Pool settlement: a member paid -> tell the managers; a manager decided -> tell the member.
async function periodPush(admin: any, uid: string, id: string) {
  const { data: x } = await admin.from("period_payments").select("*").eq("id", id).maybeSingle();
  if (!x || x.kind !== "pay") return json({ error: "not found" }, 404);
  const { data: members } = await admin.from("members").select("user_id, display_name, role, active").eq("house_id", x.house_id);
  const { data: house } = await admin.from("houses").select("name, created_by").eq("id", x.house_id).single();
  const isMgr = (u: string) => (members || []).some((m: any) => m.user_id === u && m.active && m.role === "admin") || house?.created_by === u;
  const name = (u: string) => members?.find((m: any) => m.user_id === u)?.display_name || "عضو";
  const amt = Number(x.amount).toFixed(3) + " د.ك";
  let targets: string[] = [], payload = "";
  if (x.status === "pending" && x.user_id === uid) {
    targets = (members || []).filter((m: any) => m.user_id !== uid && isMgr(m.user_id)).map((m: any) => m.user_id);
    payload = JSON.stringify({ title: `💸 ${name(uid)} دفع حصته · ${house?.name || "سكني"}`, body: `${amt} ${x.method === "cash" ? "كاش" : "تحويل"} · راجع وأكّد`, url: "/#/settle", tag: "pp-" + x.id });
  } else if (x.status !== "pending" && x.decided_by === uid && isMgr(uid)) {
    targets = [x.user_id];
    payload = JSON.stringify({ title: x.status === "confirmed" ? `✅ ${name(uid)} أكّد دفعتك` : `❌ ${name(uid)} رفض دفعتك`, body: `${amt} · ${house?.name || "سكني"}`, url: "/#/settle", tag: "pp-" + x.id });
  } else return json({ error: "not allowed" }, 403);
  if (!targets.length) return json({ sent: 0 });
  const [{ data: cfg }, { data: subs }] = await Promise.all([admin.rpc("push_config"), admin.from("push_subscriptions").select("*").in("user_id", targets)]);
  webpush.setVapidDetails(cfg.vapid_subject, cfg.vapid_public, cfg.vapid_private);
  let sent = 0;
  await Promise.all((subs || []).map(async (s: any) => {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400, urgency: "high" }); sent++; }
    catch (e: any) { if (e?.statusCode === 404 || e?.statusCode === 410) await admin.from("push_subscriptions").delete().eq("endpoint", s.endpoint); }
  }));
  return json({ sent });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const jwt = (req.headers.get("Authorization") || "").replace("Bearer ", "");
    const { data: { user } } = await admin.auth.getUser(jwt);
    if (!user) return json({ error: "not signed in" }, 401);

    const body = await req.json();
    if (body.settlement_id) return await settlePush(admin, user.id, body.settlement_id);
    if (body.period_payment_id) return await periodPush(admin, user.id, body.period_payment_id);
    const { message_id } = body;
    const { data: m } = await admin.from("chat_messages").select("*").eq("id", message_id).maybeSingle();
    if (!m || m.user_id !== user.id) return json({ error: "not your message" }, 403);

    const [{ data: cfg }, { data: house }, { data: members }] = await Promise.all([
      admin.rpc("push_config"),
      admin.from("houses").select("name").eq("id", m.house_id).single(),
      admin.from("members").select("user_id, display_name, active").eq("house_id", m.house_id),
    ]);
    webpush.setVapidDetails(cfg.vapid_subject, cfg.vapid_public, cfg.vapid_private);
    const sender = members?.find((x: any) => x.user_id === user.id)?.display_name || "عضو";
    // A private message goes only to its recipient; a group message to everyone else in the house.
    const targets = (members || []).filter((x: any) => x.active && x.user_id !== user.id && (!m.to_user || x.user_id === m.to_user)).map((x: any) => x.user_id);
    if (!targets.length) return json({ sent: 0 });
    const { data: subs } = await admin.from("push_subscriptions").select("*").in("user_id", targets);

    const hname = house?.name || "سكني";
    const mentioned = new Set<string>(m.mentions || []);
    const normal = m.to_user
      ? JSON.stringify({ title: `🔒 ${sender} · رسالة خاصة`, body: preview(m), url: "/#/chat/" + user.id, tag: "dm-" + m.house_id + "-" + user.id })
      : JSON.stringify({ title: `${sender} · ${hname}`, body: preview(m), url: "/#/chat", tag: "chat-" + m.house_id });
    const ping = JSON.stringify({ title: `📣 ${sender} ذكرك · ${hname}`, body: preview(m), url: "/#/chat", tag: "mention-" + m.id });
    let sent = 0;
    await Promise.all((subs || []).map(async (s: any) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, !m.to_user && mentioned.has(s.user_id) ? ping : normal, { TTL: 86400, urgency: "high" });
        sent++;
      } catch (e: any) {
        if (e?.statusCode === 404 || e?.statusCode === 410) await admin.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
      }
    }));
    return json({ sent });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
