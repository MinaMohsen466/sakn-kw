// Scheduled (pg_cron, hourly): tells a cat's people when it is hungry, dirty or bored.
// One notification per need per episode: after the cat is cared for, the next time it needs it
// we notify again. A need counts as notified only after it reached a phone. Quiet hours in Kuwait (11pm-8am) wait until the morning run.
// Who gets it: "each" mode -> the cat's owner (plus the host if it's visiting someone);
// "house" mode -> every active member who hasn't turned the cat off.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });

// same as the app (src/lib/pets.jsx): a stat falls from 100 to 0 over these hours; under 30 = needs care
const H = 36e5;
const NEEDS = [
  { k: "food", col: "fed_at", hours: 24, title: (n: string) => `🍽️ ${n} جوعانة!`, body: "افتح سكني وأكّلها" },
  { k: "clean", col: "bathed_at", hours: 72, title: (n: string) => `🛁 ${n} تبي تتنظف`, body: "حمّمها عشان ترجع تلمع" },
  { k: "fun", col: "played_at", hours: 36, title: (n: string) => `🧶 ${n} زهقانة`, body: "العب معها شوي" },
];
// send one push; returns "ok" or the push service's error, and drops dead subscriptions
async function push(admin: any, s: any, payload: string) {
  try {
    await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 6 * 3600, urgency: "high" });
    return "ok";
  } catch (e: any) {
    if (e?.statusCode === 404 || e?.statusCode === 410) await admin.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
    const err = `${e?.statusCode || ""} ${e?.body || e?.message || e}`.trim().slice(0, 200);
    console.error("pet-remind push failed", new URL(s.endpoint).host, err);
    return err;
  }
}

const level = (at: string, hours: number) => Math.max(0, Math.min(100, Math.round(100 - ((Date.now() - new Date(at).getTime()) / H / hours) * 100)));

Deno.serve(async (req) => {
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: ok } = await admin.rpc("check_cron_secret", { s: req.headers.get("x-cron-secret") || "" });
    if (!ok) return json({ error: "forbidden" }, 403);

    const body = await req.json().catch(() => ({}));
    // probe: send one test notification to a user and return what each push service answered
    if (body.probe) {
      const { data: cfg } = await admin.rpc("push_config");
      webpush.setVapidDetails(cfg.vapid_subject, cfg.vapid_public, cfg.vapid_private);
      const { data: subs } = await admin.from("push_subscriptions").select("*").eq("user_id", body.probe);
      const payload = JSON.stringify({ title: "🐱 تجربة إشعار القطّة", body: "إذا وصلك هذا، إشعارات القطّة شغّالة", url: "/#/pet", tag: "pet-test" });
      const out = await Promise.all((subs || []).map((s: any) => push(admin, s, payload)));
      return json({ results: out });
    }

    const kh = new Date(Date.now() + 3 * H).getUTCHours(); // Kuwait hour
    if (kh >= 23 || kh < 8) return json({ sent: 0, quiet: true });

    const { data: houses } = await admin.from("houses").select("id, name, pets_mode").neq("pets_mode", "off");
    if (!houses?.length) return json({ sent: 0 });
    const ids = houses.map((h: any) => h.id);
    const [{ data: pets }, { data: members }, { data: alerts }] = await Promise.all([
      admin.from("pets").select("*").in("house_id", ids),
      admin.from("members").select("house_id, user_id, active, pet_off").in("house_id", ids),
      admin.from("pet_alerts").select("*"),
    ]);
    const sentFor = new Map((alerts || []).map((a: any) => [a.pet_id + "|" + a.need, new Date(a.care_at).getTime()]));
    const active = (h: string, u: string) => (members || []).find((m: any) => m.house_id === h && m.user_id === u && m.active);

    const jobs: { uid: string; pet: string; payload: string }[] = [];
    const marks: { pet_id: string; need: string; care_at: string; sent_at: string }[] = [];
    for (const p of pets || []) {
      if (p.slept_at && Date.now() - new Date(p.slept_at).getTime() < 2 * H) continue; // sleeping
      const house = houses.find((h: any) => h.id === p.house_id)!;
      let who: string[];
      if (house.pets_mode === "house" && !p.owner) who = (members || []).filter((m: any) => m.house_id === p.house_id && m.active && !m.pet_off).map((m: any) => m.user_id);
      else if (p.owner && active(p.house_id, p.owner)) who = [p.owner, ...(p.visiting && active(p.house_id, p.visiting) ? [p.visiting] : [])];
      else continue;
      if (!who.length) continue;
      // the most urgent need only, so one cat sends at most one notification per run
      const need = NEEDS.find((n) => p[n.col] && level(p[n.col], n.hours) < 30 && sentFor.get(p.id + "|" + n.k) !== new Date(p[n.col]).getTime());
      if (!need) continue;
      const payload = JSON.stringify({ title: need.title(p.name || "قطتك"), body: `${need.body} · ${house.name || "سكني"}`, url: "/#/pet", tag: "pet-" + p.id });
      for (const uid of who) jobs.push({ uid, pet: p.id, payload });
      marks.push({ pet_id: p.id, need: need.k, care_at: p[need.col], sent_at: new Date().toISOString() });
    }
    if (!jobs.length) return json({ sent: 0 });

    const { data: cfg } = await admin.rpc("push_config");
    webpush.setVapidDetails(cfg.vapid_subject, cfg.vapid_public, cfg.vapid_private);
    const { data: subs } = await admin.from("push_subscriptions").select("*").in("user_id", [...new Set(jobs.map((j) => j.uid))]);
    // a need counts as notified only once it reached at least one phone; otherwise retry next hour
    let sent = 0;
    const errors: string[] = [];
    const reached = new Set<string>();
    for (const j of jobs) {
      for (const s of (subs || []).filter((x: any) => x.user_id === j.uid)) {
        const r = await push(admin, s, j.payload);
        if (r === "ok") { sent++; reached.add(j.pet); } else errors.push(r);
      }
    }
    const done = marks.filter((m) => reached.has(m.pet_id));
    if (done.length) await admin.from("pet_alerts").upsert(done, { onConflict: "pet_id,need" });
    return json({ sent, cats: marks.length, errors });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
