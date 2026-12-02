import { signSession } from "../src/quota.mjs";
import { handleSession } from "../src/auth.mjs";
import { handlePicks } from "../src/picks-api.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

function throwingKv() {
  return {
    async get() { throw new Error("kv down"); },
    async put() { throw new Error("kv down"); },
  };
}

async function pair(env, headers = {}) {
  const get = await handlePicks(new Request("https://catchemtcg.com/api/picks", { headers }), env);
  const post = await handlePicks(new Request("https://catchemtcg.com/api/picks", {
    method: "POST",
    headers: { ...headers, "content-type": "application/json" },
    body: JSON.stringify({ action: "save", picks: { product: "sealed" } }),
  }), env);
  return { get, post, getBody: await get.json(), postBody: await post.json() };
}

function shapes(row) {
  return row.get.status === 200
    && row.getBody.ok === true
    && row.getBody.deviceOnly === true
    && row.getBody.ready === false
    && row.post.status === 503
    && row.postBody.ok === false
    && row.postBody.deviceOnly === true
    && row.get.status !== 500
    && row.post.status !== 500;
}

const bare = await pair({});
t("no secrets stays off the server", shapes(bare));

const noKv = await pair({ SESSION_SECRET: "s", DISCORD_CLIENT_ID: "id", DISCORD_CLIENT_SECRET: "sec" });
t("missing KV stays on this device", shapes(noKv));

const secret = "fail-secret";
const cookie = "ce_session=" + encodeURIComponent(await signSession({ sub: "d:7", premium: false, name: "Blu" }, secret));
const down = await pair({
  SESSION_SECRET: secret,
  DISCORD_CLIENT_ID: "id",
  DISCORD_CLIENT_SECRET: "sec",
  FEED_KV: throwingKv(),
}, { cookie });
t("a KV throw stays on this device", shapes(down));

const session = await handleSession(new Request("https://catchemtcg.com/api/session"), {});
const sessionBody = await session.json();
t("session reports ready false when Discord is off", session.status === 200 && sessionBody.ready === false && sessionBody.signedIn === false);

if (fail) process.exit(1);
console.log("picks fail ok");
