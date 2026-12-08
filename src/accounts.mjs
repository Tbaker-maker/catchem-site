// Account sign-in. Off unless ACCOUNTS_ON is "on".
// Email uses a password hash in FEED_KV. No hosted auth service.
// Confirm mail stays off until EMAIL_API_URL and EMAIL_API_TOKEN are set.
import { signSession } from "./quota.mjs";

export function accountsOn(env) {
  return String(env?.ACCOUNTS_ON || "") === "on";
}

export function emailDeliveryOn(env) {
  return !!(env && env.EMAIL_API_URL && env.EMAIL_API_TOKEN);
}

export function normalizeEmail(raw) {
  return String(raw || "").trim().toLowerCase();
}

export function emailOk(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 120;
}

function bytesToB64(bytes) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

function b64ToBytes(s) {
  const bin = atob(String(s || ""));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function sameText(a, b) {
  const left = String(a || "");
  const right = String(b || "");
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}

export async function emailSub(email) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(normalizeEmail(email)));
  const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return "e:" + hex.slice(0, 24);
}

export async function hashPassword(password, saltB64 = "") {
  const salt = saltB64 ? b64ToBytes(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(String(password)),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 100000 },
    key,
    256,
  );
  return { salt: bytesToB64(salt), hash: bytesToB64(new Uint8Array(bits)), iter: 100000 };
}

export async function verifyPassword(password, row) {
  if (!row || !row.salt || !row.hash) return false;
  const next = await hashPassword(password, row.salt);
  return sameText(next.hash, row.hash);
}

// One row per product id. Quantity is the higher of the two, so a save is not
// dropped and the same card is not stored twice.
export function mergeHoldings(accountRows, deviceRows) {
  const out = [];
  const at = new Map();
  const take = (row) => {
    if (!row || !row.id) return;
    const qty = Math.max(1, Math.min(99, Math.round(Number(row.qty) || 1)));
    const hit = at.get(row.id);
    if (hit == null) {
      at.set(row.id, out.length);
      out.push({ ...row, qty });
      return;
    }
    const cur = out[hit];
    const nextQty = Math.max(cur.qty, qty);
    const base = qty > cur.qty ? row : cur;
    out[hit] = { ...base, qty: nextQty };
  };
  for (const row of accountRows || []) take(row);
  for (const row of deviceRows || []) take(row);
  return out;
}

export async function sendConfirm(env, email, fetchImpl = fetch) {
  if (!emailDeliveryOn(env)) return { sent: false };
  const res = await fetchImpl(String(env.EMAIL_API_URL), {
    method: "POST",
    signal: AbortSignal.timeout(20000),
    headers: {
      authorization: "Bearer " + String(env.EMAIL_API_TOKEN),
      "content-type": "application/json",
    },
    body: JSON.stringify({ to: email, kind: "confirm" }),
  });
  return { sent: !!(res && res.ok) };
}

const AUTH_MISMATCH = "That email and password don't match an account.";

function json(obj, status, extra) {
  const headers = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  if (extra) extra.forEach((value, key) => headers.append(key, value));
  return new Response(JSON.stringify(obj), { status, headers });
}

function mismatch() {
  return json({ ok: false, error: AUTH_MISMATCH }, 401);
}

async function readBody(request) {
  const type = request.headers.get("content-type") || "";
  if (type.includes("application/json")) {
    try { return await request.json(); } catch { return {}; }
  }
  const params = new URLSearchParams(await request.text());
  return {
    action: params.get("action") || "",
    email: params.get("email") || "",
    password: params.get("password") || "",
  };
}

export function accountsSignInDocument(env) {
  const discord = env && env.SESSION_SECRET && env.DISCORD_CLIENT_ID && env.DISCORD_CLIENT_SECRET
    ? `<p><a href="/auth/discord?next=/collection">Sign in with Discord</a></p>`
    : `<p>Discord sign-in is not turned on yet.</p>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="description" content="Sign in to Catch'em with email or Discord."><link rel="icon" href="/favicon.ico"><title>Sign in · Catch'em</title></head><body style="margin:24px;font:16px/1.5 sans-serif;background:var(--paper);color:var(--ink)"><h1>Sign in</h1><p>Email or Discord. Saves stay on the account. They are private to that account.</p><form method="post" action="/auth/email"><label for="email">Email<input id="email" name="email" type="email" autocomplete="username" required></label><label for="password">Password<input id="password" name="password" type="password" autocomplete="current-password" required minlength="8"></label><button type="submit" name="action" value="sign-in">Sign in</button><button type="submit" name="action" value="sign-up">Sign up</button></form>${discord}<p><a href="/">Back to Catch'em</a></p></body></html>`;
}

export async function handleEmailAuth(request, env) {
  if (!accountsOn(env)) return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
  if (!env?.SESSION_SECRET || !env?.FEED_KV) {
    return json({ ok: false, error: "Account saves are not open yet." }, 503);
  }
  const body = await readBody(request);
  const action = body.action === "sign-up" || body.action === "sign-in" ? body.action : "";
  const email = normalizeEmail(body.email);
  const password = String(body.password || "");
  if (!action || !emailOk(email) || password.length < 8 || password.length > 200) {
    return json({ ok: false, error: "Use an email and a password of 8 or more characters." }, 400);
  }
  const sub = await emailSub(email);
  const store = env.FEED_KV;
  const key = `login:${sub}`;
  const existing = await store.get(key, "json");
  if (action === "sign-up") {
    if (existing) {
      if (existing.private === true && existing.salt && existing.hash) await verifyPassword(password, existing);
      else await hashPassword(password);
      return mismatch();
    }
    const pass = await hashPassword(password);
    await store.put(key, JSON.stringify({ sub, email, salt: pass.salt, hash: pass.hash, iter: pass.iter, private: true }));
    const mail = await sendConfirm(env, email, env.PUBLIC_FETCH || fetch);
    return sessionResponse(request, env, sub, mail.sent ? "sent" : "off");
  }
  if (!existing || existing.private !== true) {
    await hashPassword(password);
    return mismatch();
  }
  if (!(await verifyPassword(password, existing))) return mismatch();
  return sessionResponse(request, env, sub, "off");
}

async function sessionResponse(request, env, sub, mail) {
  const session = await signSession({ sub, premium: false }, env.SESSION_SECRET);
  const cookie = `ce_session=${encodeURIComponent(session)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000`;
  const type = request.headers.get("content-type") || "";
  if (!type.includes("application/json")) {
    const headers = new Headers({ location: "/collection", "cache-control": "no-store" });
    headers.append("set-cookie", cookie);
    return new Response(null, { status: 302, headers });
  }
  const headers = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  headers.append("set-cookie", cookie);
  return new Response(JSON.stringify({ ok: true, private: true, mail }), { status: 200, headers });
}
