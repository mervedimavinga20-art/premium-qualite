// Notifications de vente (Web Push). Désactiver « Verify JWT » : la fonction contrôle elle-même les accès.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ??
  JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default;
const db = createClient(Deno.env.get("SUPABASE_URL")!, key, { auth: { persistSession: false } });
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const out = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS });

// Lit la configuration et crée les clés VAPID au premier appel.
async function conf() {
  const read = async () => {
    const { data, error } = await db.from("notif_conf").select("*").eq("id", 1).single();
    if (error) throw error;
    return data;
  };
  let c = await read();
  if (!c.vapid_public) {
    const k = webpush.generateVAPIDKeys();
    await db.from("notif_conf").update({ vapid_public: k.publicKey, vapid_private: k.privateKey })
      .eq("id", 1).is("vapid_public", null);
    c = await read();
  }
  return c;
}

async function send(c: any, subs: any[], message: unknown, table = "push_subs") {
  let sent = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(message),
        { vapidDetails: { subject: "https://mervedimavinga20-art.github.io", publicKey: c.vapid_public, privateKey: c.vapid_private }, TTL: 86400, urgency: "high" },
      );
      sent++;
    } catch (e: any) {
      if (e.statusCode === 404 || e.statusCode === 410) await db.from(table).delete().eq("endpoint", s.endpoint);
      else console.error("push", e.statusCode, e.body ?? e.message);
    }
  }
  return sent;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const b = await req.json();
    const c = await conf();
    if (b.action === "key") return out({ key: c.vapid_public });

    if (b.action === "test") {
      const { data } = await db.auth.getUser((req.headers.get("authorization") ?? "").replace("Bearer ", ""));
      if (!data?.user) return out({ error: "interdit" }, 401);
      const { data: subs } = await db.from("push_subs").select("*").eq("user_id", data.user.id).eq("endpoint", String(b.endpoint));
      return out({ sent: await send(c, subs ?? [], { title: "🔔 Kin Brute", body: "Les notifications de vente fonctionnent." }) });
    }

    // alerte de test pour l'administrateur
    if (b.action === "admintest") {
      const { data } = await db.auth.getUser((req.headers.get("authorization") ?? "").replace("Bearer ", ""));
      if (!data?.user) return out({ error: "interdit" }, 401);
      const { data: subs } = await db.from("admin_subs").select("*").eq("user_id", data.user.id).eq("endpoint", String(b.endpoint));
      return out({ sent: await send(c, subs ?? [], { title: "🔔 Kin Brute Admin", body: "Tu seras prévenu à chaque inscription." }, "admin_subs") });
    }

    if (req.headers.get("x-hook-secret") !== c.hook_secret) return out({ error: "interdit" }, 401);
    if (b.action === "signup") {
      const { data: subs } = await db.from("admin_subs").select("*");
      return out({ sent: await send(c, subs ?? [], { title: "🎉 Nouvel utilisateur", body: String(b.email ?? "").slice(0, 80) }, "admin_subs") });
    }
    const { data: owners } = await db.from("members").select("user_id").eq("shop_id", b.shop).eq("role", "owner");
    const { data: subs } = await db.from("push_subs").select("*").eq("shop_id", b.shop)
      .in("user_id", (owners ?? []).map((o) => o.user_id));
    const money = (v: number) => (b.currency === "$" ? `$${v}` : `${v} FC`);
    // message d'un client sur le Marché
    if (b.action === "msg") {
      return out({ sent: await send(c, subs ?? [], {
        title: `💬 ${String(b.name ?? "Client").slice(0, 40)}`,
        body: String(b.text ?? "").slice(0, 80),
      }) });
    }
    // commande passée par un client sur le Marché
    if (b.action === "order") {
      return out({ sent: await send(c, subs ?? [], {
        title: `📦 Nouvelle commande : ${money(b.total)}`,
        body: `${String(b.name ?? "").slice(0, 40)} · ${b.n} article(s). Ouvrir pour répondre.`,
      }) });
    }
    const title = b.n > 1 ? `🛒 ${b.n} ventes : ${money(b.total)}` : `🛒 Nouvelle vente : ${money(b.total)}`;
    const body = (b.n > 1 ? "Ouvrir pour voir le détail" : `${b.qty} × ${b.item ?? "article"}`) + (b.by ? `, par ${b.by}` : "");
    return out({ sent: await send(c, subs ?? [], { title, body }) });
  } catch (e: any) {
    console.error(e);
    return out({ error: "erreur" }, 500);
  }
});
