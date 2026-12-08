// Account sign-in. Off unless ACCOUNTS_ON is "on".
// Email uses a password hash in FEED_KV. No hosted auth service.
// Confirm mail stays off until EMAIL_API_URL and EMAIL_API_TOKEN are set.
import { signSession } from "./quota.mjs";
import { ROOT_CSS } from "./design.mjs";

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

export const HASH_ROUNDS = 600000;

export const AUTH_LIMITS = Object.freeze({
  maxTries: 8,
  windowMs: 15 * 60 * 1000,
});

export async function hashPassword(password, saltB64 = "", iterations = HASH_ROUNDS) {
  const iter = Number(iterations);
  const rounds = Number.isInteger(iter) && iter > 0 && iter <= 2000000 ? iter : HASH_ROUNDS;
  const salt = saltB64 ? b64ToBytes(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(String(password)),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: rounds },
    key,
    256,
  );
  return { salt: bytesToB64(salt), hash: bytesToB64(new Uint8Array(bits)), iter: rounds };
}

export async function verifyPassword(password, row) {
  if (!row || !row.salt || !row.hash) return false;
  const iter = Number(row.iter) > 0 ? Number(row.iter) : 100000;
  const next = await hashPassword(password, row.salt, iter);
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
const AUTH_LIMIT_MSG = "Too many tries. Try again in a few minutes.";
const AUTH_ORIGIN_MSG = "That sign-in did not start on Catch'em.";

const AUTH_CSS = `*{box-sizing:border-box}
html,body{margin:0;background:var(--paper);color:var(--ink)}
body{font:17px/1.5 var(--sans);padding:24px}
.auth{max-width:28rem;margin:0 auto;display:flex;flex-direction:column;gap:14px}
h1{margin:0;font:600 28px/1.2 var(--display);color:var(--ink)}
p{margin:0;color:var(--ink)}
form{display:flex;flex-direction:column;gap:12px}
label{display:flex;flex-direction:column;gap:6px;font:600 15px/1.3 var(--sans);color:var(--ink)}
input,button{min-height:44px;min-width:44px;border-radius:12px;font:600 16px/1 var(--sans)}
input{width:100%;background:var(--surface);color:var(--ink);border:1px solid var(--line);padding:0 12px}
button{width:100%;border:1px solid var(--ink);background:var(--brand);color:var(--brand-ink);padding:0 16px}
a,a:visited,a:hover,a:active{color:var(--ink)}
.auth-error{padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--surface);color:var(--ink)}`;

function json(obj, status, extra) {
  const headers = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  if (extra) extra.forEach((value, key) => headers.append(key, value));
  return new Response(JSON.stringify(obj), { status, headers });
}

function esc(value) {
  return String(value || "")
    .replace(/&/g, "&" + "amp;")
    .replace(/</g, "&" + "lt;")
    .replace(/>/g, "&" + "gt;")
    .replace(/"/g, "&" + "quot;");
}

function cookieValue(header, name) {
  const raw = String(header || "").split(";").map((part) => part.trim()).find((part) => part.startsWith(name + "="));
  if (!raw) return "";
  try { return decodeURIComponent(raw.slice(name.length + 1)); } catch { return ""; }
}

export function siteOrigin(env) {
  const raw = String(env?.SITE_ORIGIN || "https://catchemtcg.com").trim();
  try { return new URL(raw).origin; } catch { return "https://catchemtcg.com"; }
}

export function sameSiteRequest(request, env) {
  const raw = request.headers.get("origin") || request.headers.get("referer") || "";
  if (!raw) return false;
  try { return new URL(raw).origin === siteOrigin(env); } catch { return false; }
}

function csrfMatch(request, body) {
  const saved = cookieValue(request.headers.get("cookie"), "ce_csrf");
  const sent = String((body && body.csrf) || request.headers.get("x-csrf") || "");
  if (!saved || saved.length !== sent.length || saved.length < 8) return false;
  let diff = 0;
  for (let i = 0; i < saved.length; i++) diff |= saved.charCodeAt(i) ^ sent.charCodeAt(i);
  return diff === 0;
}

export function newCsrfToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  return bytesToB64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function csrfSetCookie(token) {
  return `ce_csrf=${token}; Secure; SameSite=Lax; Path=/; Max-Age=7200`;
}

function authNow(env) {
  const n = Number(env && env.AUTH_NOW);
  return Number.isFinite(n) && n > 0 ? n : Date.now();
}

function clientIp(request) {
  const raw = String(request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "");
  const ip = raw.split(",")[0].trim().replace(/[^A-Za-z0-9:.]/g, "").slice(0, 80);
  return ip || "unknown";
}

async function limitState(store, key, now) {
  const row = await store.get(key, "json");
  if (row && Number.isFinite(Number(row.start)) && now - Number(row.start) < AUTH_LIMITS.windowMs) {
    return { n: Number(row.n) || 0, start: Number(row.start) };
  }
  return { n: 0, start: now };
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
    csrf: params.get("csrf") || "",
  };
}

export function accountsSignInDocument(env, opts = {}) {
  const discord = env && env.SESSION_SECRET && env.DISCORD_CLIENT_ID && env.DISCORD_CLIENT_SECRET
    ? `<p><a href="/auth/discord?next=/collection">Sign in with Discord</a></p>`
    : `<p>Discord sign-in is not turned on yet.</p>`;
  const token = esc(opts.csrf || "");
  const csrf = token ? `<input type="hidden" name="csrf" value="${token}">` : "";
  const error = opts.error ? `<p class="auth-error" role="alert">${esc(opts.error)}</p>` : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="description" content="Sign in to Catch'em with email or Discord."><link rel="icon" href="/favicon.ico"><title>Sign in · Catch'em</title><style>${ROOT_CSS}
${AUTH_CSS}</style></head><body><main class="auth"><h1>Sign in</h1><p>Email or Discord. Saves stay on the account. They are private to that account.</p>${error}<form method="post" action="/auth/email">${csrf}<label for="email">Email<input id="email" name="email" type="email" autocomplete="username" required></label><label for="password">Password<input id="password" name="password" type="password" autocomplete="current-password" required minlength="8"></label><button type="submit" name="action" value="sign-in">Sign in</button><button type="submit" name="action" value="sign-up">Sign up</button></form>${discord}<p><a href="/">Back to Catch'em</a></p></main></body></html>`;
}

export function accountsSignInResponse(env, error = "", status = 200) {
  const token = newCsrfToken();
  const headers = new Headers({
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-store",
  });
  headers.append("set-cookie", csrfSetCookie(token));
  return new Response(accountsSignInDocument(env, { csrf: token, error }), { status: error ? status : 200, headers });
}

function failAuth(request, env, error, status) {
  const type = request.headers.get("content-type") || "";
  if (type.includes("application/json")) return json({ ok: false, error }, status);
  return accountsSignInResponse(env, error, status);
}

export async function handleEmailAuth(request, env) {
  if (!accountsOn(env)) return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
  if (!env?.SESSION_SECRET || !env?.FEED_KV) {
    return json({ ok: false, error: "Account saves are not open yet." }, 503);
  }
  const body = await readBody(request);
  if (!sameSiteRequest(request, env) || !csrfMatch(request, body)) {
    return failAuth(request, env, AUTH_ORIGIN_MSG, 403);
  }
  const action = body.action === "sign-up" || body.action === "sign-in" ? body.action : "";
  const email = normalizeEmail(body.email);
  const password = String(body.password || "");
  if (!action || !emailOk(email) || password.length < 8 || password.length > 200) {
    return failAuth(request, env, "Use an email and a password of 8 or more characters.", 400);
  }
  const sub = await emailSub(email);
  const store = env.FEED_KV;
  const now = authNow(env);
  const ipKey = `authtry:ip:${clientIp(request)}`;
  const mailKey = `authtry:mail:${sub}`;
  const ip = await limitState(store, ipKey, now);
  const mail = await limitState(store, mailKey, now);
  if (ip.n >= AUTH_LIMITS.maxTries || mail.n >= AUTH_LIMITS.maxTries) {
    return failAuth(request, env, AUTH_LIMIT_MSG, 429);
  }
  await store.put(ipKey, JSON.stringify({ n: ip.n + 1, start: ip.start }));
  await store.put(mailKey, JSON.stringify({ n: mail.n + 1, start: mail.start }));
  const key = `login:${sub}`;
  const existing = await store.get(key, "json");
  if (action === "sign-up") {
    if (existing) {
      if (existing.private === true && existing.salt && existing.hash) await verifyPassword(password, existing);
      else await hashPassword(password);
      return failAuth(request, env, AUTH_MISMATCH, 401);
    }
    const pass = await hashPassword(password);
    await store.put(key, JSON.stringify({ sub, email, salt: pass.salt, hash: pass.hash, iter: pass.iter, ver: 1, private: true }));
    const sent = await sendConfirm(env, email, env.PUBLIC_FETCH || fetch);
    return sessionResponse(request, env, sub, sent.sent ? "sent" : "off", 1);
  }
  if (!existing || existing.private !== true) {
    await hashPassword(password);
    return failAuth(request, env, AUTH_MISMATCH, 401);
  }
  if (!(await verifyPassword(password, existing))) return failAuth(request, env, AUTH_MISMATCH, 401);
  const ver = Number(existing.ver) || 1;
  if (Number(existing.iter) !== HASH_ROUNDS || !existing.ver) {
    const pass = await hashPassword(password);
    existing.salt = pass.salt;
    existing.hash = pass.hash;
    existing.iter = pass.iter;
    existing.ver = ver;
    await store.put(key, JSON.stringify(existing));
  }
  return sessionResponse(request, env, sub, "off", ver);
}

async function sessionResponse(request, env, sub, mail, ver) {
  const session = await signSession({ sub, premium: false, ver, site: 1 }, env.SESSION_SECRET);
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


