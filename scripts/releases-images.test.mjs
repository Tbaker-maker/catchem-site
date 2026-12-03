// /releases: a real product photo where the file names a priced product, a plain labeled box otherwise,
// and never a set-logo placeholder tile or a broken-looking image. Dec 2 review: a blank grey pill (Flowing Fists),
// a black "ME: 30th Celebration" box, and a release with no image at all.
import { releasesBody } from "../src/features.mjs";
import { renderPath } from "../src/index.mjs";
import { resetJsonCache } from "../src/data.mjs";

let fail = 0;
const t = (name, ok, extra = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : " " + extra}`); if (!ok) fail++; };

const doc = { checked: "2026-12-02", releases: [
  { name: "30th Celebration: Binder Collection", date: "2026-12-04", type: "product", source: "pokemon.com/a", market: { id: "tcgcsv-704169", name: "30th Celebration Binder Collection", price: 89.43, date: "2026-12-02" } },
  { name: "Flowing Fists", date: "2027-02-06", type: "main-set", source: "pokemon.com/b", market: { id: "tcgcsv-735045", name: "Flowing Fists Booster Box", price: 206.74, date: "2026-12-02" } },
  { name: "Mega Rayquaza ex Premium Tournament Collection", date: "2027-02-12", type: "product", source: "pokemon.com/c" },
] };
const sets = [{ name: "ME: 30th Celebration", logo: "/img/me55/logo.png" }, { name: "ME07: Flowing Fists", logo: "/img/me07flowingfists/logo.png" }];
const html = releasesBody(doc, "2026-12-01", sets, {});
const items = html.split('<li class="rel">').slice(1);

t("three releases", items.length === 3);
t("a priced product shows its photo", items[0].includes('class="rel-photo"') && items[0].includes("/api/card-img?pid=704169") && items[1].includes("/api/card-img?pid=735045"));
t("the photo reserves its box", items.slice(0, 2).every((i) => i.includes('width="96" height="96"')));
t("no set-logo placeholder tile anywhere", !html.includes("/logo.png") && !html.includes("rel-logo"));
t("a release with no photo gets the labeled box, not an image", !items[2].includes("<img") && items[2].includes('class="rel-none"') && !/class="rel-none" hidden/.test(items[2]) && items[2].includes(">Product<"));
t("a broken photo swaps to the labeled box", items[0].includes("this.hidden=true;this.nextElementSibling.hidden=false") && /class="rel-none" hidden/.test(items[0]));
t("the box has the same size as the photo", html.includes(".rel-none{display:flex") && html.includes("width:96px;height:96px"));
t("no em or en dash, no banned words", !/[\u2014\u2013]/.test(html.replace(/<style>[\s\S]*?<\/style>/, "")) && !/No data|hidden gem|\bsold\b/i.test(html));

const catalogue = { "tcgcsv-704169": "/img/me55/704169.png" };
t("a catalogue photo wins over the proxy", releasesBody(doc, "2026-12-01", sets, catalogue).includes('src="/data/editor/tcg/me55/704169.png"'));

const fetchImpl = async (url) => {
  const u = String(url);
  const send = (b) => new Response(JSON.stringify(b), { status: 200 });
  if (u.endsWith("/research/assets/public/releases.json")) return send(doc);
  if (u.endsWith("/research/assets/public/sets.json")) return send({ sets });
  return new Response("no", { status: 404 });
};
resetJsonCache();
const page = await (await renderPath("/releases", fetchImpl, { today: "2026-12-01" })).text();
t("the route draws the photo and the box", page.includes("/api/card-img?pid=735045") && page.includes('class="rel-none"'));
if (fail) { console.log(fail + " failed"); process.exit(1); }
console.log("releases images ok");
