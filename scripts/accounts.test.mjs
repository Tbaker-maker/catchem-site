// Accounts stay off until ACCOUNTS_ON is on. Email and Discord only.
import { readFileSync } from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { signInDocument, handleSignIn } from "../src/auth.mjs";
import { handleEmailAuth, mergeHoldings, sendConfirm, accountsSignInDocument, HASH_ROUNDS, AUTH_LIMITS, hashPassword, verifyPassword, emailSub } from "../src/accounts.mjs";
import { handleMe, renderCollection, renderAccount } from "../src/member.mjs";
import { renderPath } from "../src/index.mjs";
import { signSession } from "../src/quota.mjs";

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
  };
}

function cookieOf(res) {
  return String(res.headers.get("set-cookie") || "").split(";")[0];
}

const CSRF = "csrf-test-token";
function authReq(body, headers) {
  return new Request("https://catchemtcg.com/auth/email", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://catchemtcg.com",
      cookie: "ce_csrf=" + CSRF,
      "x-csrf": CSRF,
      ...(headers || {}),
    },
    body: JSON.stringify({ csrf: CSRF, ...body }),
  });
}

const banned = (html) => /Facebook|Apple ID|Sign in with Apple|appleid|facebook\.com/i.test(html);
const secret = "accounts-test-secret";
const store = mem();
const base = { ACCOUNTS_ON: "on", SESSION_SECRET: secret, FEED_KV: store };
let mailCalls = 0;
const noMail = async () => { mailCalls += 1; return new Response("no", { status: 500 }); };

const offPage = signInDocument({});
t("flag off keeps the Discord sign-in line and no button", offPage.includes("Discord sign-in is not turned on yet") && offPage.includes("Sign in with Discord to save your picks. Free.") && !offPage.includes("<button") && !offPage.includes("/auth/discord") && !banned(offPage));

const onPage = accountsSignInDocument({});
t("flag on offers email and Discord only", onPage.includes('type="email"') && onPage.includes(">Sign up<") && onPage.includes(">Sign in<") && onPage.includes("Discord sign-in is not turned on yet") && onPage.includes("Email or Discord") && !onPage.includes("/auth/discord") && !banned(onPage));
const onDiscord = accountsSignInDocument({ SESSION_SECRET: "s", DISCORD_CLIENT_ID: "id", DISCORD_CLIENT_SECRET: "sec" });
t("Discord is a link only when it is configured", onDiscord.includes('href="/auth/discord?next=/collection"') && onDiscord.includes("Sign in with Discord") && !banned(onDiscord));
t("the live sign-in page uses the accounts document when the flag is on", signInDocument({ ACCOUNTS_ON: "on" }).includes(">Sign up<") && !banned(signInDocument({ ACCOUNTS_ON: "on" })));

t("flag on page uses the site colors and a tall control", onPage.includes("#161616") && onPage.includes("#F7F5F0") && onPage.includes("#FFD23F") && onPage.includes("min-height:44px") && onPage.includes("var(--paper)") && !/color:\s*blue/i.test(onPage));

const src = readFileSync(new URL("../src/accounts.mjs", import.meta.url), "utf8");
const indexSrc = readFileSync(new URL("../src/index.mjs", import.meta.url), "utf8");
t("new account source has no Facebook or Apple sign-in", !banned(src) && indexSrc.includes('pathname === "/auth/email"') && !/[\u2014\u2013]/.test(src));

const offAuth = await handleEmailAuth(new Request("https://catchemtcg.com/auth/email", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ action: "sign-up", email: "you@example.com", password: "longpass1" }),
}), { SESSION_SECRET: secret, FEED_KV: store });
const offText = await offAuth.text();
t("email route is hidden while the flag is off", offAuth.status === 404 && offText === "Not found");

const short = await handleEmailAuth(authReq({ action: "sign-up", email: "you@example.com", password: "short" }), { ...base, PUBLIC_FETCH: noMail });
t("a short password is refused", short.status === 400);

const email = "you@example.com";
const mixed = email.slice(0, 1).toUpperCase() + email.slice(1);
const created = await handleEmailAuth(authReq({ action: "sign-up", email: mixed, password: "longpass1" }), { ...base, PUBLIC_FETCH: noMail });
const createdBody = await created.json();
const cookie = cookieOf(created);
t("sign up works without sending mail", created.status === 200 && createdBody.ok === true && createdBody.private === true && createdBody.mail === "off" && cookie.startsWith("ce_session=") && mailCalls === 0);

const again = await handleEmailAuth(authReq({ action: "sign-in", email, password: "longpass1" }), base);
const cookie2 = cookieOf(again);
t("the same email signs in on another request", again.status === 200 && cookie2.startsWith("ce_session=") && cookie2 !== "");

const bad = await handleEmailAuth(authReq({ action: "sign-in", email, password: "longpass2" }), base);
const badText = await bad.text();
const missing = await handleEmailAuth(authReq({ action: "sign-in", email: "you@email.com", password: "longpass2" }), base);
const missingText = await missing.text();
const neutral = "That email and password don't match an account.";
t("a wrong password does not sign in", bad.status === 401 && !cookieOf(bad).includes("ce_session=") && badText.includes(neutral));
t("wrong email and wrong password return the same status and body", bad.status === missing.status && badText === missingText && badText === JSON.stringify({ ok: false, error: neutral }) && !cookieOf(missing).includes("ce_session="));

const taken = await handleEmailAuth(authReq({ action: "sign-up", email, password: "longpass2" }), base);
const takenText = await taken.text();
t("sign up does not say that an email already has an account", taken.status === bad.status && takenText === badText && !takenText.includes("already") && !takenText.includes("exist") && !cookieOf(taken).includes("ce_session="));

const foreign = await handleEmailAuth(new Request("https://catchemtcg.com/auth/email", {
  method: "POST",
  headers: { "content-type": "application/json", origin: "https://evil.example", cookie: "ce_csrf=" + CSRF, "x-csrf": CSRF },
  body: JSON.stringify({ action: "sign-up", email: "keep@example.com", password: "longpass9", csrf: CSRF }),
}), base);
const foreignText = await foreign.text();
t("a foreign origin sign-in is refused", foreign.status === 403 && foreignText.includes("did not start on Catch'em") && !cookieOf(foreign).includes("ce_session="));

const merged = await handleMe(new Request("https://catchemtcg.com/api/me", {
  method: "POST",
  headers: { cookie, "content-type": "application/json", origin: "https://catchemtcg.com" },
  body: JSON.stringify({ action: "merge", rows: [
    { sku: "tcgcsv-1", name: "Alpha", kind: "single", qty: 1, price: 4 },
    { sku: "tcgcsv-1", name: "Alpha", kind: "single", qty: 1, price: 4 },
    { sku: "tcgcsv-2", name: "Box", kind: "sealed", qty: 2, price: 10 },
  ] }),
}), base);
const mergedBody = await merged.json();
const ids = (mergedBody.collection || []).map((row) => row.id);
t("first sign-in merge keeps each card once", merged.status === 200 && mergedBody.private === true && ids.filter((id) => id === "tcgcsv-1").length === 1 && ids.includes("tcgcsv-2"));

const second = await handleMe(new Request("https://catchemtcg.com/api/me", {
  method: "POST",
  headers: { cookie: cookie2, "content-type": "application/json", origin: "https://catchemtcg.com" },
  body: JSON.stringify({ action: "merge", rows: [
    { sku: "tcgcsv-1", name: "Alpha", kind: "single", qty: 4, price: 4 },
    { sku: "tcgcsv-2", name: "Box", kind: "sealed", qty: 1, price: 10 },
    { sku: "tcgcsv-3", name: "Gamma", kind: "single", qty: 1, price: 3 },
  ] }),
}), base);
const rows = (await second.json()).collection || [];
const byId = Object.fromEntries(rows.map((row) => [row.id, row]));
t("merge keeps the higher quantity and does not drop a side", second.status === 200 && rows.length === 3 && byId["tcgcsv-1"].qty === 4 && byId["tcgcsv-2"].qty === 2 && byId["tcgcsv-3"].qty === 1);

const seen = await handleMe(new Request("https://catchemtcg.com/api/me", { headers: { cookie: cookie2 } }), base);
const seenText = JSON.stringify(await seen.json());
t("the other device reads the same private collection", seen.status === 200 && seenText.includes("tcgcsv-1") && seenText.includes("tcgcsv-3") && !seenText.includes("longpass1"));

const other = await handleEmailAuth(authReq({ action: "sign-up", email: "keep@example.com", password: "longpass9" }), base);
const otherCookie = cookieOf(other);
const otherMe = await handleMe(new Request("https://catchemtcg.com/api/me", { headers: { cookie: otherCookie } }), base);
const otherText = JSON.stringify(await otherMe.json());
t("another account cannot read the first collection", other.status === 200 && !otherText.includes("tcgcsv-1") && !otherText.includes("longpass1"));

const anon = await handleMe(new Request("https://catchemtcg.com/api/me"), base);
t("signed out cannot read an account", anon.status === 401);

const exported = await handleMe(new Request("https://catchemtcg.com/api/me/export", { headers: { cookie } }), base);
const exportText = await exported.text();
t("export leaves out the password", exportText.includes("tcgcsv-1") && !exportText.includes("longpass1"));

const quiet = await sendConfirm({}, email, noMail);
t("confirm mail stays off without a sender", quiet.sent === false && mailCalls === 0);

const pure = mergeHoldings(
  [{ id: "tcgcsv-1", qty: 2, name: "A" }],
  [{ id: "tcgcsv-1", qty: 2, name: "A" }, { id: "tcgcsv-4", qty: 1, name: "D" }],
);
t("pure merge does not duplicate a tie", pure.length === 2 && pure.filter((row) => row.id === "tcgcsv-1").length === 1);

const collection = await (await renderPath("/collection", async () => new Response("no", { status: 404 }), { feed: true })).text();
t("signed-out collection is unchanged while the flag is off", collection.includes("Sign in with Discord to save your picks. Free.") && collection.includes('href="/auth/discord?next=/collection"') && !collection.includes(">Sign up<") && !banned(collection));
const accountsCollection = renderCollection("", { accounts: true });
t("collection offers email or Discord only when accounts are on", accountsCollection.includes('href="/signin"') && accountsCollection.includes("email or Discord") && accountsCollection.includes("stay private") && !banned(accountsCollection));
const accountOff = renderAccount("");
const accountOn = renderAccount("", { accounts: true });
t("account page stays the Discord copy until the flag is on", accountOff.includes("Catch'em stores the Discord id") && !accountOff.includes(">Sign up<") && accountOn.includes("email or Discord") && accountOn.includes("private") && !banned(accountOn));

const sneak = await handleMe(new Request("https://catchemtcg.com/api/me", {
  method: "POST",
  headers: { cookie, "content-type": "application/json", origin: "https://evil.example" },
  body: JSON.stringify({ action: "merge", rows: [{ sku: "tcgcsv-9", name: "Nope", kind: "single", qty: 1, price: 1 }] }),
}), base);
const afterSneak = JSON.stringify(await (await handleMe(new Request("https://catchemtcg.com/api/me", { headers: { cookie } }), base)).json());
t("a foreign origin merge is refused and does not write", sneak.status === 403 && !afterSneak.includes("tcgcsv-9"));

const sub = await emailSub(email);
const bare = "ce_session=" + encodeURIComponent(await signSession({ sub, premium: false, ver: 1 }, secret));
const unstarted = await handleMe(new Request("https://catchemtcg.com/api/me", {
  method: "POST",
  headers: { cookie: bare, "content-type": "application/json", origin: "https://catchemtcg.com" },
  body: JSON.stringify({ action: "merge", rows: [{ sku: "tcgcsv-8", name: "Off", kind: "single", qty: 1, price: 1 }] }),
}), base);
const afterBare = JSON.stringify(await (await handleMe(new Request("https://catchemtcg.com/api/me", { headers: { cookie } }), base)).json());
t("merge waits for a sign-in started on our page", unstarted.status === 403 && !afterBare.includes("tcgcsv-8"));

t("auth limits stay in config", AUTH_LIMITS.maxTries === 8 && AUTH_LIMITS.windowMs === 15 * 60 * 1000 && HASH_ROUNDS === 600000);
const limitStore = mem();
let stamp = 1700000000000;
const limitEnv = () => ({ ACCOUNTS_ON: "on", SESSION_SECRET: secret, FEED_KV: limitStore, AUTH_NOW: stamp });
let under = true;
for (let i = 0; i < AUTH_LIMITS.maxTries; i++) {
  const res = await handleEmailAuth(authReq({ action: "sign-in", email: "you@email.com", password: "longpass2" }, { "cf-connecting-ip": "203.0.113.8" }), limitEnv());
  if (res.status === 429) under = false;
  await res.text();
}
t("tries inside the window are not locked", under);
const blocked = await handleEmailAuth(authReq({ action: "sign-in", email: "you@email.com", password: "longpass2" }, { "cf-connecting-ip": "203.0.113.8" }), limitEnv());
const blockedText = await blocked.text();
t("the next try is refused", blocked.status === 429 && blockedText === JSON.stringify({ ok: false, error: "Too many tries. Try again in a few minutes." }));
const otherHop = await handleEmailAuth(authReq({ action: "sign-in", email: "you@email.com", password: "longpass2" }, { "cf-connecting-ip": "203.0.113.9" }), limitEnv());
const otherHopText = await otherHop.text();
t("the same email stays limited from another address", otherHop.status === 429 && otherHopText === blockedText);
const otherMail = await handleEmailAuth(authReq({ action: "sign-in", email: "keep@example.com", password: "longpass2" }, { "cf-connecting-ip": "203.0.113.8" }), limitEnv());
t("the same address stays limited for another email", otherMail.status === 429);
await otherMail.text();
stamp += AUTH_LIMITS.windowMs;
const later = await handleEmailAuth(authReq({ action: "sign-up", email: "you@email.com", password: "longpass2" }, { "cf-connecting-ip": "203.0.113.8" }), limitEnv());
t("a later try after the window works", later.status === 200 && cookieOf(later).startsWith("ce_session="));

const oldStore = mem();
const oldPass = await hashPassword("longpass1", "", 100000);
t("an old hash records 100000 rounds", oldPass.iter === 100000);
const oldEmail = "complaint@example.com";
const oldSub = await emailSub(oldEmail);
await oldStore.put("login:" + oldSub, JSON.stringify({ sub: oldSub, email: oldEmail, salt: oldPass.salt, hash: oldPass.hash, iter: 100000, ver: 1, private: true }));
const oldIn = await handleEmailAuth(authReq({ action: "sign-in", email: oldEmail, password: "longpass1" }), { ACCOUNTS_ON: "on", SESSION_SECRET: secret, FEED_KV: oldStore });
const upgraded = await oldStore.get("login:" + oldSub, "json");
t("an old 100000 hash still signs in and is rehashed", oldIn.status === 200 && cookieOf(oldIn).startsWith("ce_session=") && upgraded.iter === HASH_ROUNDS && upgraded.hash !== oldPass.hash && await verifyPassword("longpass1", upgraded));

const endStore = mem();
const endEnv = { ACCOUNTS_ON: "on", SESSION_SECRET: secret, FEED_KV: endStore };
const doomed = await handleEmailAuth(authReq({ action: "sign-up", email: "bounce@example.com", password: "longpass1" }), endEnv);
const doomedCookie = cookieOf(doomed);
const alive = await handleMe(new Request("https://catchemtcg.com/api/me", { headers: { cookie: doomedCookie } }), endEnv);
const doomedSub = await emailSub("bounce@example.com");
const doomedRow = await endStore.get("login:" + doomedSub, "json");
doomedRow.ver = 2;
await endStore.put("login:" + doomedSub, JSON.stringify(doomedRow));
const bumped = await handleMe(new Request("https://catchemtcg.com/api/me", { headers: { cookie: doomedCookie } }), endEnv);
const renewed = await handleEmailAuth(authReq({ action: "sign-in", email: "bounce@example.com", password: "longpass1" }), endEnv);
const renewedCookie = cookieOf(renewed);
const back = await handleMe(new Request("https://catchemtcg.com/api/me", { headers: { cookie: renewedCookie } }), endEnv);
const removed = await handleMe(new Request("https://catchemtcg.com/api/me", {
  method: "POST",
  headers: { cookie: renewedCookie, "content-type": "application/json", origin: "https://catchemtcg.com" },
  body: JSON.stringify({ action: "delete" }),
}), endEnv);
const gone = await handleMe(new Request("https://catchemtcg.com/api/me", { headers: { cookie: renewedCookie } }), endEnv);
t("a new account can be read", alive.status === 200 && doomedRow.ver === 2);
t("an old session ends when the account version changes", bumped.status === 401);
t("a new sign-in works after the version change", renewed.status === 200 && back.status === 200);
t("an old session gets 401 after delete", removed.status === 200 && gone.status === 401);

const form = await handleEmailAuth(new Request("https://catchemtcg.com/auth/email", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded", origin: "https://catchemtcg.com", cookie: "ce_csrf=" + CSRF },
  body: "action=sign-in&email=you%40email.com&password=longpass2&csrf=" + encodeURIComponent(CSRF),
}), base);
const formHtml = await form.text();
t("a failed form shows the message on the page", form.status === 401 && formHtml.includes('class="auth-error"') && formHtml.includes(neutral) && !formHtml.trim().startsWith("{") && !formHtml.includes('"ok":false'));

const live = await handleSignIn(new Request("https://catchemtcg.com/signin"), { ACCOUNTS_ON: "on" });
const liveHtml = await live.text();
const csrfVal = (String(live.headers.get("set-cookie") || "").match(/ce_csrf=([^;]+)/) || [])[1] || "";
t("the sign-in page sets a matching token", live.status === 200 && csrfVal.length >= 8 && liveHtml.includes('value="' + csrfVal + '"'));
const offLive = await handleSignIn(new Request("https://catchemtcg.com/signin"), {});
const offLiveHtml = await offLive.text();
t("flag off sign-in stays the Discord page", offLive.status === 200 && offLiveHtml.includes("Discord sign-in is not turned on yet") && offLiveHtml.includes("Sign in with Discord to save your picks. Free.") && !offLiveHtml.includes('action="/auth/email"') && !String(offLive.headers.get("set-cookie") || "").includes("ce_csrf"));

function chromePath() {
  const found = [];
  const walk = (dir) => {
    let names = [];
    try { names = readdirSync(dir); } catch { return; }
    for (const name of names) {
      const p = join(dir, name);
      let st;
      try { st = statSync(p); } catch { continue; }
      if (st.isDirectory()) walk(p);
      else if (st.isFile() && (name === "chrome" || name.startsWith("chrome-headless"))) found.push(p);
    }
  };
  if (existsSync("/opt/pw-browsers")) walk("/opt/pw-browsers");
  return [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser", ...found].filter(Boolean).find((p) => existsSync(p)) || "";
}
async function loadChromium() {
  try { return (await import("playwright-core")).chromium; } catch { /* next */ }
  const require = createRequire("/workspace/package.json");
  try { return require("playwright-core").chromium; } catch { return null; }
}
const chromium = await loadChromium();
const exe = chromePath();
t("Chrome is available for the sign-in layout", Boolean(chromium) && Boolean(exe));
if (chromium && exe) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(url.pathname === "/fail" ? formHtml : liveHtml);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
  for (const width of [390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.goto("http://127.0.0.1:" + server.address().port + "/fail", { waitUntil: "load" });
    const box = await page.evaluate(() => {
      const nodes = [...document.querySelectorAll("input:not([type=hidden]), button")];
      const body = getComputedStyle(document.body);
      const btn = getComputedStyle(document.querySelector("button"));
      const link = getComputedStyle(document.querySelector("a"));
      const err = document.querySelector(".auth-error");
      return {
        scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        heights: nodes.map((node) => Math.round(node.getBoundingClientRect().height)),
        bg: body.backgroundColor,
        fg: body.color,
        btn: btn.backgroundColor,
        link: link.color,
        font: parseFloat(body.fontSize),
        error: err ? err.textContent : "",
      };
    });
    console.log("layout " + width + " " + JSON.stringify(box));
    const tall = box.heights.length >= 4 && box.heights.every((h) => h >= 44);
    t("sign-in at " + width + " stays on the page and uses the site colors", box.scroll <= 0 && tall && box.bg === "rgb(247, 245, 240)" && box.fg === "rgb(22, 22, 22)" && box.btn === "rgb(255, 210, 63)" && box.link === "rgb(22, 22, 22)" && box.font >= 16 && box.error.includes(neutral));
    await page.close();
  }
  await browser.close();
  server.close();
}

if (fail) process.exit(1);
console.log("accounts ok");
