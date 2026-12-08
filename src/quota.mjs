// Sign-in caps. A browser cookie that is not a signed session does not count.
import { openAccess, entitled } from "./open-access.mjs";

export function ideasSignInLine(ready, env) {
  const cap = openAccess(env) ? LIMITS.ideas.premium : LIMITS.ideas.free;
  if (ready) return `Sign in with Discord to use Ideas. Ideas are ${cap} a day.`;
  return `Ideas need Discord sign-in. Ideas are ${cap} a day. Discord sign-in is not turned on yet.`;
}

export const LIMITS = {
  ideas: { free: 3, premium: 50 },
  "post-text": { free: 3, premium: 100 },
  video: { freeDay: 1, premiumDay: 5, freeWeek: 2, premiumWeek: 35 },
};

const usage = new Map();

export function pacificDay(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function b64url(text) {
  return btoa(text).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function fromB64url(s) {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
  return atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
}

async function hmac(secret, body) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function signSession(user, secret, now = Date.now()) {
  const payload = {
    sub: String(user.sub || ""),
    premium: user.premium === true,
    exp: now + 30 * 86400000,
  };
  const name = String(user.name || "").trim().slice(0, 32);
  const avatar = String(user.avatar || "").trim().slice(0, 64);
  if (name) payload.name = name;
  if (avatar && /^[A-Za-z0-9_]+$/.test(avatar)) payload.avatar = avatar;
  if (Number.isInteger(user.ver) && user.ver > 0) payload.ver = user.ver;
  if (user.site === 1) payload.site = 1;
  const body = b64url(JSON.stringify(payload));
  return body + "." + await hmac(secret, body);
}

export function avatarUrl(user) {
  const sub = String(user?.sub || "");
  const id = sub.startsWith("d:") ? sub.slice(2) : "";
  const hash = String(user?.avatar || "");
  if (!/^\d+$/.test(id) || !/^[A-Za-z0-9_]+$/.test(hash)) return "";
  return `https://cdn.discordapp.com/avatars/${id}/${hash}.png`;
}

export async function readUser(request, env) {
  const secret = env && env.SESSION_SECRET;
  if (!secret) return null;
  const header = request.headers.get("cookie") || "";
  const raw = header.split(";").map((p) => p.trim()).find((p) => p.startsWith("ce_session="));
  if (!raw) return null;
  const token = decodeURIComponent(raw.slice("ce_session=".length));
  const dot = token.lastIndexOf(".");
  if (dot < 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expect = await hmac(secret, body);
  if (expect.length !== sig.length) return null;
  let diff = 0;
  for (let i = 0; i < expect.length; i++) diff |= expect.charCodeAt(i) ^ sig.charCodeAt(i);
  if (diff) return null;
  let payload;
  try {
    payload = JSON.parse(fromB64url(body));
  } catch {
    return null;
  }
  if (!payload || !payload.sub || Number(payload.exp) < Date.now()) return null;
  const user = {
    sub: String(payload.sub),
    premium: payload.premium === true,
    name: typeof payload.name === "string" ? payload.name.slice(0, 32) : "",
    avatar: typeof payload.avatar === "string" ? payload.avatar.slice(0, 64) : "",
    ver: Number.isInteger(payload.ver) ? payload.ver : 0,
    site: payload.site === 1,
  };
  if (user.sub.startsWith("e:")) {
    const store = env && env.FEED_KV;
    if (!store || typeof store.get !== "function") return null;
    let row = null;
    try { row = await store.get("login:" + user.sub, "json"); } catch { return null; }
    const ver = Number(row && row.ver) || 0;
    if (!row || row.private !== true || ver < 1 || user.ver !== ver) return null;
  }
  return user;
}

function bucket(sub, feature) {
  const key = sub + ":" + feature;
  const now = Date.now();
  const recent = (usage.get(key) || []).filter((t) => now - t < 7 * 86400000);
  usage.set(key, recent);
  const day = pacificDay();
  const dayUsed = recent.filter((t) => pacificDay(new Date(t)) === day).length;
  return { recent, dayUsed, weekUsed: recent.length };
}

export function signInCard(feature, env) {
  const open = openAccess(env);
  if (feature === "video") {
    const day = open ? LIMITS.video.premiumDay : LIMITS.video.freeDay;
    const week = open ? LIMITS.video.premiumWeek : LIMITS.video.freeWeek;
    return {
      title: "Sign in to export",
      body: `Export is tied to your Discord sign-in. A browser cookie is not a pass. Export is ${day} a day and ${week} a week.`,
    };
  }
  if (feature === "ideas") {
    const cap = open ? LIMITS.ideas.premium : LIMITS.ideas.free;
    return {
      title: "Sign in for Ideas",
      body: `Ideas are ${cap} a day. A browser cookie is not a pass.`,
    };
  }
  const cap = open ? LIMITS["post-text"].premium : LIMITS["post-text"].free;
  return {
    title: "Sign in for post text",
    body: `Post text is ${cap} a day. A browser cookie is not a pass.`,
  };
}

export function limitCard(feature, cap) {
  if (feature === "video") {
    return { title: "Export limit", body: `The export limit is reached. It resets on the Pacific day, and the week cap still applies.` };
  }
  if (feature === "ideas") {
    return { title: "Ideas limit", body: `Ideas are capped at ${cap} a day. The count resets at midnight Pacific.` };
  }
  return { title: "Post text limit", body: `Post text is capped at ${cap} a day. The count resets at midnight Pacific.` };
}

export function usageOf(user, feature, env) {
  if (!user) return null;
  const spec = LIMITS[feature];
  if (!spec || feature === "video") return null;
  const { dayUsed } = bucket(user.sub, feature);
  const cap = entitled({ user, env }) ? spec.premium : spec.free;
  return { used: dayUsed, cap, left: Math.max(0, cap - dayUsed) };
}

export function peek(user, feature, env) {
  if (!user) return { ok: false, status: 401, signedIn: false, card: signInCard(feature, env) };
  const spec = LIMITS[feature];
  const { dayUsed, weekUsed } = bucket(user.sub, feature);
  const paid = entitled({ user, env });
  if (feature === "video") {
    const dayCap = paid ? spec.premiumDay : spec.freeDay;
    const weekCap = paid ? spec.premiumWeek : spec.freeWeek;
    if (dayUsed >= dayCap || weekUsed >= weekCap) {
      return { ok: false, status: 429, signedIn: true, premium: paid, dayUsed, weekUsed, dayCap, weekCap, card: limitCard(feature, dayCap) };
    }
    return { ok: true, status: 200, signedIn: true, premium: paid, dayUsed, weekUsed, dayCap, weekCap };
  }
  const cap = paid ? spec.premium : spec.free;
  if (dayUsed >= cap) {
    return { ok: false, status: 429, signedIn: true, premium: paid, used: dayUsed, cap, card: limitCard(feature, cap) };
  }
  return { ok: true, status: 200, signedIn: true, premium: paid, used: dayUsed, cap };
}

export function commit(user, feature) {
  const key = user.sub + ":" + feature;
  const { recent } = bucket(user.sub, feature);
  recent.push(Date.now());
  usage.set(key, recent);
}

export function resetQuota() {
  usage.clear();
}
