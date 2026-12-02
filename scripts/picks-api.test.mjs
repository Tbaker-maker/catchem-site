import { readFileSync } from "node:fs";
import { signSession } from "../src/quota.mjs";
import { handlePicks } from "../src/picks-api.mjs";
import { defaultPicks } from "../src/picks.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

function mem() {
  const box = new Map();
  return {
    async get(key, type) {
      if (!box.has(key)) return null;
      const value = box.get(key);
      return type === "json" ? JSON.parse(value) : value;
    },
    async put(key, value) { box.set(key, String(value)); },
    async delete(key) { box.delete(key); },
    has(key) { return box.has(key); },
  };
}

const secret = "picks-secret";
const discord = { SESSION_SECRET: secret, DISCORD_CLIENT_ID: "id", DISCORD_CLIENT_SECRET: "sec" };
const cookie = "ce_session=" + encodeURIComponent(await signSession({ sub: "d:7", premium: false, name: "Blu" }, secret));
const store = mem();
const env = { ...discord, FEED_KV: store };
const now = Date.parse("2026-12-02T18:00:00Z");

function call(path, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  return handlePicks(new Request("https://catchemtcg.com" + path, { method: opts.method || "GET", headers, body: opts.body }), env, opts.now ?? now);
}

const open = await call("/api/picks");
const openBody = await open.json();
t("signed out GET is device only", open.status === 200 && openBody.ok === true && openBody.signedIn === false && openBody.ready === true && openBody.deviceOnly === true && openBody.picks.product === "both" && open.headers.get("cache-control") === "no-store");

const unsigned = await call("/api/picks", {
  method: "POST",
  headers: { cookie: "ce_session=not-a-session", "content-type": "application/json" },
  body: JSON.stringify({ action: "save", picks: defaultPicks() }),
});
t("unsigned cookie is 401", unsigned.status === 401);

const fat = await call("/api/picks", {
  method: "POST",
  headers: { cookie, "content-type": "application/json" },
  body: "x".repeat(5000),
});
t("oversize body is 400", fat.status === 400);

const cross = await call("/api/picks", {
  method: "POST",
  headers: { cookie, "content-type": "application/json", origin: "https://evil.example" },
  body: JSON.stringify({ action: "save", picks: { sets: ["sv-black-bolt"] } }),
});
t("cross-site origin is 403", cross.status === 403);

const plain = await call("/api/picks", {
  method: "POST",
  headers: { cookie, "content-type": "text/plain", origin: "https://catchemtcg.com" },
  body: JSON.stringify({ action: "save", picks: { sets: ["sv-black-bolt"] } }),
});
t("wrong content type is 403", plain.status === 403);

const saved = await call("/api/picks", {
  method: "POST",
  headers: { cookie, "content-type": "application/json", origin: "https://catchemtcg.com" },
  body: JSON.stringify({ action: "save", picks: { sets: ["SV-Black-Bolt", "bad slug"], product: "sealed", views: { facts: "more" } } }),
});
const savedBody = await saved.json();
t("valid save returns the normalized body", saved.status === 200 && savedBody.picks.sets[0] === "sv-black-bolt" && savedBody.picks.product === "sealed" && savedBody.picks.views.facts === "more" && savedBody.picks.updatedAt === "2026-12-02T18:00:00.000Z");
const again = await call("/api/picks");
const againBody = await again.json();
t("signed out GET stays on defaults", again.status === 200 && againBody.signedIn === false && againBody.picks.sets.length === 0);

const authedGet = await call("/api/picks", { headers: { cookie } });
const authedBody = await authedGet.json();
t("signed in GET returns the normalized save", authedGet.status === 200 && authedBody.signedIn === true && authedBody.picks.sets[0] === "sv-black-bolt" && authedBody.deviceOnly === false);

const fast = await call("/api/picks", {
  method: "POST",
  headers: { cookie, "content-type": "application/json" },
  now: now + 1000,
  body: JSON.stringify({ action: "save", picks: { sets: ["sv-black-bolt"], product: "single" } }),
});
const fastBody = await fast.json();
t("a second write inside 10 seconds is 429", fast.status === 429 && fastBody.error === "Saved a moment ago. Try again in a few seconds.");

const raw = await store.get("picks:d:7", "json");
raw.updatedAt = "2026-12-02T17:00:00.000Z";
await store.put("picks:d:7", JSON.stringify(raw));
const merged = await call("/api/picks", {
  method: "POST",
  headers: { cookie, "content-type": "application/json" },
  now: now + 3600000,
  body: JSON.stringify({
    action: "merge",
    picks: { updatedAt: "2026-12-02T19:00:00Z", sets: ["me-ascended-heroes"], product: "single", views: { facts: "off" } },
  }),
});
const mergedBody = await merged.json();
t("merge unions lists and keeps the newer scalar", merged.status === 200 && mergedBody.picks.sets.includes("sv-black-bolt") && mergedBody.picks.sets.includes("me-ascended-heroes") && mergedBody.picks.product === "single" && mergedBody.picks.views.facts === "off");

await store.delete("picks:d:9");
const other = "ce_session=" + encodeURIComponent(await signSession({ sub: "d:9", premium: false, name: "Ada" }, secret));
await store.put("reads:d:9", JSON.stringify({
  sets: ["sv-black-bolt"],
  eras: ["Scarlet and Violet", "ME"],
  product: "sealed",
  sealed: true,
}));
const derived = await handlePicks(new Request("https://catchemtcg.com/api/picks", { headers: { cookie: other } }), env, now);
const derivedBody = await derived.json();
t("a stored letter plan fills sets, eras, and product", derived.status === 200 && derivedBody.picks.sets[0] === "sv-black-bolt" && derivedBody.picks.eras.includes("SV") && derivedBody.picks.eras.includes("ME") && derivedBody.picks.product === "sealed" && store.has("picks:d:9") === false);

const index = readFileSync(new URL("../src/index.mjs", import.meta.url), "utf8");
t("the picks route sits next to the account route", index.includes('url.pathname === "/api/me" || url.pathname === "/api/me/export"') && index.includes('url.pathname === "/api/picks"'));
const src = readFileSync(new URL("../src/picks-api.mjs", import.meta.url), "utf8");
t("picks api has no em or en dash and does not log the body", !/[\u2014\u2013]/.test(src) && !src.includes("console."));

if (fail) process.exit(1);
console.log("picks api ok");
