// Accounts stay off until ACCOUNTS_ON is on. Email and Discord only.
import { readFileSync } from "node:fs";
import { signInDocument } from "../src/auth.mjs";
import { handleEmailAuth, mergeHoldings, sendConfirm, accountsSignInDocument } from "../src/accounts.mjs";
import { handleMe, renderCollection, renderAccount } from "../src/member.mjs";
import { renderPath } from "../src/index.mjs";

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

const src = readFileSync(new URL("../src/accounts.mjs", import.meta.url), "utf8");
const indexSrc = readFileSync(new URL("../src/index.mjs", import.meta.url), "utf8");
t("new account source has no Facebook or Apple sign-in", !banned(src) && indexSrc.includes('pathname === "/auth/email"') && !/[\u2014\u2013]/.test(src));

const offAuth = await handleEmailAuth(new Request("https://catchemtcg.com/auth/email", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ action: "sign-up", email: "you@example.com", password: "longpass1" }),
}), { SESSION_SECRET: secret, FEED_KV: store });
t("email route is hidden while the flag is off", offAuth.status === 404 && !(await offAuth.text()).includes("Sign up"));

const short = await handleEmailAuth(new Request("https://catchemtcg.com/auth/email", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ action: "sign-up", email: "you@example.com", password: "short" }),
}), { ...base, PUBLIC_FETCH: noMail });
t("a short password is refused", short.status === 400);

const email = "you@example.com";
const mixed = email.slice(0, 1).toUpperCase() + email.slice(1);
const created = await handleEmailAuth(new Request("https://catchemtcg.com/auth/email", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ action: "sign-up", email: mixed, password: "longpass1" }),
}), { ...base, PUBLIC_FETCH: noMail });
const createdBody = await created.json();
const cookie = cookieOf(created);
t("sign up works without sending mail", created.status === 200 && createdBody.ok === true && createdBody.private === true && createdBody.mail === "off" && cookie.startsWith("ce_session=") && mailCalls === 0);

const again = await handleEmailAuth(new Request("https://catchemtcg.com/auth/email", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ action: "sign-in", email, password: "longpass1" }),
}), base);
const cookie2 = cookieOf(again);
t("the same email signs in on another request", again.status === 200 && cookie2.startsWith("ce_session=") && cookie2 !== "");

const bad = await handleEmailAuth(new Request("https://catchemtcg.com/auth/email", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ action: "sign-in", email, password: "longpass2" }),
}), base);
const badText = await bad.text();
const missing = await handleEmailAuth(new Request("https://catchemtcg.com/auth/email", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ action: "sign-in", email: "you@email.com", password: "longpass2" }),
}), base);
const missingText = await missing.text();
const neutral = "That email and password don't match an account.";
t("a wrong password does not sign in", bad.status === 401 && !cookieOf(bad).includes("ce_session=") && badText.includes(neutral));
t("wrong email and wrong password return the same status and body", bad.status === missing.status && badText === missingText && badText === JSON.stringify({ ok: false, error: neutral }) && !cookieOf(missing).includes("ce_session="));

const taken = await handleEmailAuth(new Request("https://catchemtcg.com/auth/email", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ action: "sign-up", email, password: "longpass2" }),
}), base);
const takenText = await taken.text();
t("sign up does not say that an email already has an account", taken.status === bad.status && takenText === badText && !takenText.includes("already") && !takenText.includes("exist") && !cookieOf(taken).includes("ce_session="));

const merged = await handleMe(new Request("https://catchemtcg.com/api/me", {
  method: "POST",
  headers: { cookie, "content-type": "application/json" },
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
  headers: { cookie: cookie2, "content-type": "application/json" },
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

const other = await handleEmailAuth(new Request("https://catchemtcg.com/auth/email", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ action: "sign-up", email: "keep@example.com", password: "longpass9" }),
}), base);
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

if (fail) process.exit(1);
console.log("accounts ok");
