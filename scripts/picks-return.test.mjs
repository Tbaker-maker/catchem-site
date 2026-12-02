import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { beginDiscord, finishDiscord, logout } from "../src/auth.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

const env = { SESSION_SECRET: "return-secret", DISCORD_CLIENT_ID: "id", DISCORD_CLIENT_SECRET: "sec" };

function cookiePart(res) {
  return decodeURIComponent(String(res.headers.get("set-cookie") || "").split(";")[0].slice("ce_oauth=".length));
}

const begin = beginDiscord(new Request("https://catchemtcg.com/auth/discord?next=/feed?merge=1"), env);
const location = new URL(begin.headers.get("location"));
t("the authorize URL asks only for identify", begin.status === 302 && location.searchParams.get("scope") === "identify" && !location.search.includes("email"));
t("merge return is stored on the oauth cookie", cookiePart(begin).endsWith("|/feed?merge=1"));

async function callback(next) {
  const start = beginDiscord(new Request("https://catchemtcg.com/auth/discord?next=" + encodeURIComponent(next)), env);
  const state = new URL(start.headers.get("location")).searchParams.get("state");
  const oauth = start.headers.get("set-cookie").split(";")[0];
  const fake = async (url) => {
    const u = String(url);
    if (u.includes("oauth2/token")) return Response.json({ access_token: "t", email: "hidden@example.com" });
    if (u.includes("/users/@me")) return Response.json({ id: "42", username: "blu", global_name: "Blu", avatar: "abc", email: "hidden@example.com" });
    return new Response("no", { status: 500 });
  };
  return finishDiscord(new Request("https://catchemtcg.com/auth/discord/callback?code=c&state=" + state, { headers: { cookie: oauth } }), env, fake);
}

const back = await callback("/feed?merge=1");
t("callback sets the session and returns to the feed merge", back.status === 302 && back.headers.get("location") === "/feed?merge=1" && String(back.headers.get("set-cookie")).includes("ce_session="));
const view = await callback("/feed?v=patterns&merge=1");
t("a known feed view may return with merge", view.headers.get("location") === "/feed?v=patterns&merge=1");

for (const bad of ["//x.com", "/\\x.com", "https://x.com", "/feed\n", "/feed?v=hidden-gem&merge=1"]) {
  const res = await callback(bad);
  t("bad return falls back (" + JSON.stringify(bad) + ")", res.status === 302 && res.headers.get("location") === "/");
}

const office = await callback("/post-office");
const collection = await callback("/collection");
t("office and collection returns still work", office.headers.get("location") === "/post-office" && collection.headers.get("location") === "/collection");

const out = logout(new Request("https://catchemtcg.com/auth/logout?next=/feed"), env);
const evil = logout(new Request("https://catchemtcg.com/auth/logout?next=https://x.com"), env);
t("logout keeps a feed return and drops an off-site one", out.headers.get("location") === "/feed" && evil.headers.get("location") === "/");

function readsEmail(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (readsEmail(path)) return true;
    } else if (name.endsWith(".mjs") && readFileSync(path, "utf8").includes("me.email")) return true;
  }
  return false;
}
t("nothing reads me.email", readsEmail(new URL("../src", import.meta.url).pathname) === false);
const auth = readFileSync(new URL("../src/auth.mjs", import.meta.url), "utf8");
t("return changes have no em or en dash", !/[\u2014\u2013]/.test(auth));

if (fail) process.exit(1);
console.log("picks return ok");
