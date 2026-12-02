// Scheduled (pg_cron) reminder: tells whoever has a chore today. Morning: "your turn today";
// evening: only those who haven't marked it done. Called with the shared cron secret.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });

// same rotation as the app (src/lib/chores.js): weekdays or every N days, per_turn people each time
function turnOn(c: any, d: Date): string[] {
  const ms: string[] = c.members || [];
  if (!ms.length) return [];
  const [y, m, dd] = c.start_date.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1, dd));
  if (d < start) return [];
  const span = Math.round((d.getTime() - start.getTime()) / 864e5);
  let n: number;
  if (c.every_days) {
    if (span % c.every_days) return [];
    n = span / c.every_days;
  } else {
    if (!c.days?.length || !c.days.includes(d.getUTCDay())) return [];
    if (c.rotate === "week") n = Math.floor((span + start.getUTCDay()) / 7);
    else {
      const weeks = Math.floor(span / 7);
      n = weeks * c.days.length - 1;
      for (let i = weeks * 7; i <= span; i++) if (c.days.includes((start.getUTCDay() + i) % 7)) n++;
    }
  }
  const k = Math.min(c.per_turn || 1, ms.length);
  return Array.from({ length: k }, (_, j) => ms[(n * k + j) % ms.length]);
}

Deno.serve(async (req) => {
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: ok } = await admin.rpc("check_cron_secret", { s: req.headers.get("x-cron-secret") || "" });
    if (!ok) return json({ error: "forbidden" }, 403);
    const { slot = "morning" } = await req.json().catch(() => ({}));

    // today in Kuwait (UTC+3), as a UTC-midnight date
    const k = new Date(Date.now() + 3 * 36e5);
    const today = new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate()));
    const iso = today.toISOString().slice(0, 10);

    const { data: houses } = await admin.from("houses").select("id, name").eq("show_chores", true);
    if (!houses?.length) return json({ sent: 0 });
    const ids = houses.map((h: any) => h.id);
    const [{ data: chores }, { data: done }, { data: members }] = await Promise.all([
      admin.from("chores").select("*").in("house_id", ids).eq("active", true),
      admin.from("chore_done").select("chore_id").in("house_id", ids).eq("due_date", iso),
      admin.from("members").select("house_id, user_id, active").in("house_id", ids),
    ]);
    const doneSet = new Set((done || []).map((x: any) => x.chore_id));
    const isActive = (h: string, u: string) => (members || []).some((m: any) => m.house_id === h && m.user_id === u && m.active);

    const todo = new Map<string, { house: string; names: string[] }>(); // user|house -> chores
    for (const c of chores || []) {
      if (slot === "evening" && doneSet.has(c.id)) continue;
      for (const who of turnOn(c, today)) {
        if (!isActive(c.house_id, who)) continue;
        const key = who + "|" + c.house_id;
        if (!todo.has(key)) todo.set(key, { house: c.house_id, names: [] });
        todo.get(key)!.names.push(c.name);
      }
    }
    if (!todo.size) return json({ sent: 0 });

    const { data: cfg } = await admin.rpc("push_config");
    webpush.setVapidDetails(cfg.vapid_subject, cfg.vapid_public, cfg.vapid_private);
    const users = [...new Set([...todo.keys()].map((k) => k.split("|")[0]))];
    const { data: subs } = await admin.from("push_subscriptions").select("*").in("user_id", users);
    let sent = 0;
    for (const [key, v] of todo) {
      const uid = key.split("|")[0];
      const hn = houses.find((h: any) => h.id === v.house)?.name || "سكني";
      const list = v.names.join("، ");
      const payload = JSON.stringify(slot === "evening"
        ? { title: `⏰ لسه ما خلّصت: ${list}`, body: `${hn} · لما تخلّص اضغط خلّصت`, url: "/#/chores", tag: "chore-" + iso }
        : { title: `🧹 دورك اليوم: ${list}`, body: `${hn} · افتح المهام`, url: "/#/chores", tag: "chore-" + iso });
      for (const s of (subs || []).filter((x: any) => x.user_id === uid)) {
        try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 6 * 3600, urgency: "normal" }); sent++; }
        catch (e: any) { if (e?.statusCode === 404 || e?.statusCode === 410) await admin.from("push_subscriptions").delete().eq("endpoint", s.endpoint); }
      }
    }
    return json({ sent });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
