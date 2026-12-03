// Home hero product wall: real movers rows only, held prices left out, fail closed under three cards.
import { pickWall, wallHtml, paintHomeWall, HOME_WALL_MARK } from "../src/home-wall.mjs";
import { flagLine } from "../src/advice-rules.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

const row = (id, name, price, changePct, kind = "single", windowDays = 30) => ({
  id, name, set: "Fake Set", price, changePct, windowDays, href: (kind === "sealed" ? "/p/" : "/c/") + id, image: "",
});
const doc = {
  asOf: "2026-12-02",
  singlesRising: [row("tcgcsv-101", "Fake Card A", 2667.74, 22), row("tcgcsv-102", "Fake Card B", 307.5, 99.1, "single", 7), row("tcgcsv-103", "Fake <Card> & C", 440.48, 49), row("tcgcsv-104", "Fake Card D", 10, 5)],
  singlesFalling: [row("tcgcsv-201", "Fake Faller", 521.46, -26.8)],
  sealedRising: [row("tcgcsv-301", "Fake Box One", 4050, 29.6, "sealed"), row("tcgcsv-302", "Fake Box No Cutout", 90, 4, "sealed"), row("tcgcsv-303", "Fake Box Two", 2838.93, 7.5, "sealed")],
};
const cut = { products: [{ id: "x1", siteId: "tcgcsv-301", pass: true, file: "cutouts/tcgcsv-301.webp" }, { id: "x3", siteId: "tcgcsv-303", pass: true, file: "cutouts/fake-two.webp" }] };

const picks = pickWall(doc, cut, null);
t("six cards in a fixed mix of singles and boxes, no repeat", picks.length === 6 && new Set(picks.map((p) => p.id)).size === 6 && picks[0].id === "tcgcsv-101" && picks[1].id === "tcgcsv-301" && picks[3].id === "tcgcsv-303" && picks[4].id === "tcgcsv-201");
t("a sealed row with no passed cutout is skipped, never given a studio photo", !picks.some((p) => p.id === "tcgcsv-302"));
t("singles use the small card photo by product id, boxes use the cutout", picks[0].src === "/api/card-img?pid=101" && picks[1].src === "/data/cutouts/tcgcsv-301.webp" && !picks.some((p) => /_hires/.test(p.src)));

const held = pickWall(doc, cut, { ids: { "tcgcsv-101": 1 } });
t("a held price is left out", !held.some((p) => p.id === "tcgcsv-101") && held.length === 6 && held[0].id === "tcgcsv-102");

const html = wallHtml(doc, cut, null);
t("each card shows its price in cents and its own window", html.includes("$2,667.74") && html.includes("$4,050.00") && html.includes("<small>7d</small>") && html.includes("<small>30d</small>"));
t("the chip sign matches the change", /chip up"[^>]*>\u25B2 22%/.test(html) && /chip down"[^>]*>\u25BC 26\.8%/.test(html));
t("the wall names its source and day", html.includes("TCGplayer market, Dec 2."));
t("names are escaped", html.includes("Fake &lt;Card&gt; &amp; C") && !html.includes("<Card>"));
t("first two photos load eagerly and the rest lazily", (html.match(/fetchpriority="high"/g) || []).length === 2 && (html.match(/loading="lazy"/g) || []).length === 4);
const visible = html.replace(/<[^>]+>/g, " ");
t("no dash, no sold, no advice, no condition label", !/[\u2014\u2013]/.test(visible) && !/\bsold\b/i.test(visible) && flagLine(visible).length === 0 && !/\bNM\b/.test(visible));
t("no hex color or rgb value in the markup", !/#[0-9A-Fa-f]{6}\b/.test(html) && !/rgba?\(/.test(html));

t("under three usable rows draws nothing and invents nothing", wallHtml({ asOf: "2026-12-02", singlesRising: [doc.singlesRising[0]] }, cut, null) === HOME_WALL_MARK);
t("a missing day draws nothing", wallHtml({ ...doc, asOf: "" }, cut, null) === HOME_WALL_MARK);
t("a row with no change or window is skipped", pickWall({ asOf: "2026-12-02", singlesRising: [{ ...row("tcgcsv-1", "A", 5, 1), changePct: null }, { ...row("tcgcsv-2", "B", 5, 1), windowDays: 0 }, row("tcgcsv-3", "C", 5, 1)] }, null, null).length === 0);

const page = `<header>${HOME_WALL_MARK}</header>`;
const miss = await paintHomeWall(page, async () => { throw new Error("offline"); });
t("a failed read leaves the empty slot, so the page still renders", miss === page);
const files = { "movers.json": doc, "sealed-cutouts.json": cut, "price-hold.json": { ids: {} } };
const fakeFetch = async (url) => {
  const name = Object.keys(files).find((n) => String(url).endsWith("/" + n));
  return name ? new Response(JSON.stringify(files[name]), { status: 200, headers: { "content-type": "application/json" } }) : new Response("no", { status: 404 });
};
const painted = await paintHomeWall(page, fakeFetch);
t("a good read fills the slot", painted.includes('class="wc wc1 side"') && painted.includes('class="wc wc3 side r"') && painted.includes("wall-src"));

if (fail) process.exit(1);
console.log("home-wall ok");
