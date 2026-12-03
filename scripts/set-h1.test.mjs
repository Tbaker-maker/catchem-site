// A set page names the set in its h1 on first paint. Dec 2 review: the h1 read "Set" because the name
// was only written by the page script after a data fetch.
import { renderSetShell } from "../src/ui.mjs";
import { renderPath } from "../src/index.mjs";
import { resetJsonCache } from "../src/data.mjs";

let fail = 0;
const t = (name, ok, extra = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : " " + extra}`); if (!ok) fail++; };
const h1Of = (html) => (String(html).match(/<h1 id="title">([^<]*)<\/h1>/) || [])[1];

t("the h1 is the set name", h1Of(renderSetShell("sv-shrouded-fable", "", { title: "SV: Shrouded Fable" })) === "SV: Shrouded Fable");
t("the name is escaped", h1Of(renderSetShell("x", "", { title: "A & B <i>" })) === "A &amp; B &lt;i&gt;");
t("with no name on file the old word is the only fallback", h1Of(renderSetShell("x", "", {})) === "Set");

const doc = { slug: "sv-shrouded-fable", name: "SV: Shrouded Fable", items: [] };
const fetchImpl = async (url) => {
  const u = String(url);
  if (u.endsWith("/research/assets/public/sets/sv-shrouded-fable.json")) return new Response(JSON.stringify(doc), { status: 200 });
  return new Response("no", { status: 404 });
};
resetJsonCache();
const res = await renderPath("/sets/sv-shrouded-fable", fetchImpl, {});
const html = await res.text();
t("the route prints the set name in the h1", res.status === 200 && h1Of(html) === "SV: Shrouded Fable", String(h1Of(html)));
if (fail) { console.log(fail + " failed"); process.exit(1); }
console.log("set h1 ok");
