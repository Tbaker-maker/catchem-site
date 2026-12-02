// GET and POST /api/picks. One KV key per Discord id: picks:<sub>.
// Saves happen only on an explicit POST. Bodies are not logged.

import { discordReady } from "./auth.mjs";
import { readUser } from "./quota.mjs";
import { defaultPicks, mergePicks, normalizePicks, planToPicks } from "./picks.mjs";

const MAX_BYTES = 4096;
const QUIET = "Saved a moment ago. Try again in a few seconds.";

function json(obj, status = 200, extra = {}) {
  const headers = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  for (const [key, value] of Object.entries(extra)) headers.set(key, value);
  return new Response(JSON.stringify(obj), { status, headers });
}

function byteLength(text) {
  return new TextEncoder().encode(String(text || "")).length;
}

function badOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin !== new URL(request.url).origin;
  } catch {
    return true;
  }
}

function tooSoon(stored, now) {
  const at = Date.parse(stored?.updatedAt || "");
  if (!Number.isFinite(at)) return false;
  return now - at < 10000;
}

function closed(request) {
  if (request.method === "POST") return json({ ok: false, deviceOnly: true }, 503);
  return json({ ok: true, deviceOnly: true, ready: false });
}

export async function handlePicks(request, env, now = Date.now()) {
  const ready = discordReady(env);
  const store = env?.FEED_KV;
  if (!ready || !store) return closed(request);
  try { await store.get("picks:ok", "json"); } catch { return closed(request); }

  let user = null;
  try { user = await readUser(request, env); } catch { return closed(request); }

  if (request.method === "GET") {
    if (!user?.sub) return json({ ok: true, signedIn: false, ready, deviceOnly: true, picks: defaultPicks() });
    try {
      const key = `picks:${user.sub}`;
      const stored = await store.get(key, "json");
      if (stored && typeof stored === "object") {
        return json({ ok: true, signedIn: true, ready: true, deviceOnly: false, picks: normalizePicks(stored) });
      }
      const plan = await store.get(`reads:${user.sub}`, "json");
      if (plan && typeof plan === "object") {
        return json({ ok: true, signedIn: true, ready: true, deviceOnly: false, picks: planToPicks(plan) });
      }
      return json({ ok: true, signedIn: true, ready: true, deviceOnly: false, picks: defaultPicks() });
    } catch {
      return json({ ok: true, deviceOnly: true, ready: false });
    }
  }

  if (request.method !== "POST") return json({ ok: false, error: "Use GET or POST." }, 405);
  if (badOrigin(request)) return json({ ok: false, error: "That origin is not this site." }, 403);
  const type = String(request.headers.get("content-type") || "");
  if (!type.includes("application/json")) return json({ ok: false, error: "Use JSON." }, 403);
  if (!user?.sub) return json({ ok: false, error: "Sign in with Discord to save Feed picks." }, 401);

  let text = "";
  try { text = await request.text(); } catch { return closed(request); }
  if (byteLength(text) > MAX_BYTES) return json({ ok: false, error: "That save is too big." }, 400);

  let body = {};
  try { body = JSON.parse(text); } catch { return json({ ok: false, error: "Bad Feed picks." }, 400); }

  const key = `picks:${user.sub}`;
  let stored = null;
  try { stored = await store.get(key, "json"); } catch { return closed(request); }
  if (tooSoon(stored, now)) return json({ ok: false, error: QUIET }, 429);

  const action = String(body?.action || "");
  let picks;
  if (action === "save") picks = normalizePicks(body.picks);
  else if (action === "merge") picks = mergePicks(stored, body.picks);
  else return json({ ok: false, error: "Bad Feed picks." }, 400);
  picks.updatedAt = new Date(now).toISOString();
  const saved = JSON.stringify(picks);
  if (byteLength(saved) > MAX_BYTES) return json({ ok: false, error: "That save is too big." }, 400);
  try {
    await store.put(key, saved);
  } catch {
    return closed(request);
  }
  return json({ ok: true, signedIn: true, ready: true, deviceOnly: false, picks });
}
