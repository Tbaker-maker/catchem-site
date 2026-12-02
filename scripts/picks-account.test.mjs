import { signSession } from "../src/quota.mjs";
import { handleMe, renderAccount } from "../src/member.mjs";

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

const secret = "account-secret";
const cookie = "ce_session=" + encodeURIComponent(await signSession({ sub: "d:7", premium: false, name: "Blu" }, secret));
const store = mem();
await store.put("picks:d:7", JSON.stringify({
  v: 1,
  sets: ["sv-black-bolt"],
  product: "sealed",
  views: { facts: "more" },
}));
await store.put("reads:d:7", JSON.stringify({ sets: ["sv-black-bolt"], product: "sealed" }));
const env = { SESSION_SECRET: secret, FEED_KV: store };

const exported = await handleMe(new Request("https://catchemtcg.com/api/me/export", { headers: { cookie } }), env);
const exportBody = await exported.json();
t("export contains picks", exported.status === 200 && exportBody.picks.sets[0] === "sv-black-bolt" && exportBody.picks.product === "sealed" && exportBody.picks.views.facts === "more");

const deleted = await handleMe(new Request("https://catchemtcg.com/api/me", {
  method: "POST",
  headers: { cookie, "content-type": "application/json" },
  body: JSON.stringify({ action: "delete" }),
}), env);
t("wipe deletes picks and the letter plan", deleted.status === 200 && (await deleted.json()).deleted === true && store.has("picks:d:7") === false && store.has("reads:d:7") === false);

const html = renderAccount("");
t("the account page names Feed picks", html.includes("Feed picks") && html.includes("Delete") && !/[\u2014\u2013]/.test(html));

if (fail) process.exit(1);
console.log("picks account ok");
