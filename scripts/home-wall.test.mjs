// Home hero product wall: real movers rows only, held prices left out, fail closed under three cards.
import { pickWall, wallHtml, paintHomeWall, HOME_WALL_MARK, emSlotIndex, fanOrder, cardText } from "../src/home-wall.mjs";
import { flagLine } from "../src/advice-rules.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

const row = (id, name, price, changePct, kind = "single", windowDays = 30) => ({
  id, name, set: "Fake Set", price, changePct, windowDays, href: (kind === "sealed" ? "/p/" : "/c/") + id, image: "",
});
const doc = {
  asOf: "2026-12-02",
  singlesRising: [row("tcgcsv-101", "Fake Card A", 2667.74, 22), row("tcgcsv-102", "Fake <Card> & B", 307.5, 99.1, "single", 7), row("tcgcsv-103", "Fake Card C", 440.48, 49), row("tcgcsv-104", "Fake Card D", 10, 5)],
  singlesFalling: [row("tcgcsv-201", "Fake <Card> & F", 521.46, -26.8, "single", 7)],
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
t("the chip sign matches the change", /chip mv-up"[^>]*>\u25B2 22%/.test(html) && /chip mv-down"[^>]*>\u25BC 26\.8%/.test(html));
t("the wall stamp carries the year", html.includes("TCGplayer market, Dec 2, 2026."));
t("names are escaped", html.includes("Fake &lt;Card&gt; &amp; F") && !html.includes("<Card>"));
t("the fan prints three cards, two eager and one lazy, with one Em on the highest shown move", (html.match(/class="fan-card"/g) || []).length === 3 && html.includes('class="fan-slot fan-l em-home"') && html.includes('class="fan-slot fan-c"') && html.includes('class="fan-slot fan-r"') && (html.match(/fetchpriority="high"/g) || []).length === 2 && (html.match(/loading="lazy"/g) || []).length === 1 && (html.match(/class="em-fan"/g) || []).length === 1 && html.indexOf('class="fan-slot fan-l em-home"') < html.indexOf("em-cutout-face.png") && html.indexOf("em-cutout-face.png") < html.indexOf('class="fan-slot fan-c"') && !html.includes("has-em-fan") && !html.includes("tcgcsv-303") && !html.includes("$532.29"));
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
// Card rows as the product page reads them. tcgcsv-301 is the Generations case: no current price, so the page says "Price being checked".
const allRows = [...doc.singlesRising, ...doc.singlesFalling, ...doc.sealedRising].map((r) => ({ id: r.id, name: r.name, price: r.id === "tcgcsv-301" ? null : r.price, kind: r.href.startsWith("/p/") ? "sealed" : "single" }));
const makeFetch = (rows) => async (url) => {
  const name = Object.keys(files).find((n) => String(url).endsWith("/" + n));
  if (name) return new Response(JSON.stringify(files[name]), { status: 200, headers: { "content-type": "application/json" } });
  if (/buckets\/\d+\.json$/.test(String(url))) return new Response(JSON.stringify(rows), { status: 200, headers: { "content-type": "application/json" } });
  return new Response("no", { status: 404 });
};
const painted = await paintHomeWall(page, makeFetch(allRows));
t("a price the product page is holding back never shows on the wall", !painted.includes("$4,050.00") && painted.includes("$2,667.74"));
const priced = new Map(allRows.map((r) => [r.id, { ...r, price: doc.sealedRising.concat(doc.singlesRising, doc.singlesFalling).find((x) => x.id === r.id).price }]));
const full = wallHtml(doc, cut, null, priced);
t("with every card row priced, pick keeps the case and the second box, and the fan prints the first three", pickWall(doc, cut, null, priced).some((p) => p.id === "tcgcsv-301") && pickWall(doc, cut, null, priced).some((p) => p.id === "tcgcsv-303") && full.includes("$2,667.74") && full.includes("$4,050.00") && !full.includes("$2,838.93"));
t("a card row at a different price than movers.json is left out", !pickWall(doc, cut, null, new Map(allRows.map((r) => [r.id, { ...r, price: 1 }]))).length);
t("a good read fills the slot", painted.includes('class="fan-slot fan-l"') && painted.includes('class="fan-slot fan-c em-home"') && painted.includes('class="fan-slot fan-r"') && painted.includes("wall-src") && (painted.match(/class="em-fan"/g) || []).length === 1);

function fanOf(pcts) {
  const [a, b, c] = pcts;
  return wallHtml({
    asOf: "2026-12-02",
    singlesRising: [row("tcgcsv-101", "Left Long Name", 10, a), row("tcgcsv-102", "Mid", 10, b), row("tcgcsv-103", "Right Long Name", 10, c)],
  }, null, null);
}
function emHome(html) {
  const m = String(html).match(/class="(fan-slot [^"]*em-home[^"]*)"/);
  return m ? m[1] : "";
}
t("the left card gets the only Em when its move is the highest", emHome(fanOf([12, 4, -3])) === "fan-slot fan-l em-home" && (fanOf([12, 4, -3]).match(/class="em-fan"/g) || []).length === 1 && !fanOf([12, 4, -3]).includes("fan-c em-home") && !fanOf([12, 4, -3]).includes("fan-r em-home"));
t("the middle card gets the only Em when its move is the highest", emHome(fanOf([4, 12, -3])) === "fan-slot fan-c em-home" && (fanOf([4, 12, -3]).match(/class="em-fan"/g) || []).length === 1);
t("the right card gets the only Em when its move is the highest", emHome(fanOf([-3, 4, 12])) === "fan-slot fan-r em-home" && (fanOf([-3, 4, 12]).match(/class="em-fan"/g) || []).length === 1);
t("a tie or no finite move falls back to the middle card", emSlotIndex([{ pct: 9 }, { pct: 9 }, { pct: 1 }]) === 1 && emSlotIndex([{ pct: Number.NaN }, { pct: Number.NaN }, { pct: Number.NaN }]) === 1 && emHome(fanOf([9, 9, 1])) === "fan-slot fan-c em-home" && (fanOf([9, 9, 1]).match(/class="em-fan"/g) || []).length === 1);

const fo = (names) => fanOrder(names.map((name) => ({ name }))).map((r) => r.name).join("|");
t("fan order puts the shortest name in the middle, from any rank", fo(["Long Name One", "Tiny", "Long Name Two"]) === "Long Name One|Tiny|Long Name Two" && fo(["Tiny", "Long Name One", "Long Name Two"]) === "Long Name One|Tiny|Long Name Two" && fo(["Long Name One", "Long Name Two", "Tiny"]) === "Long Name One|Tiny|Long Name Two");
t("fan order tie for shortest goes to the higher ranked card", fo(["Abcd", "Longer Name", "Wxyz"]) === "Longer Name|Abcd|Wxyz");
t("fan order measures the trimmed name", fo(["  Ab  ", "Longer Name", "Medium Name"]) === "Longer Name|  Ab  |Medium Name");
const nameOrder = (h) => [...String(h).matchAll(/<div class="nm">([^<]*)<\/div>/g)].map((m) => m[1]).join("|");
const fanNames = (rows) => wallHtml({ asOf: "2026-12-02", singlesRising: rows }, null, null);
t("the card with the least text prints in the middle slot and the others keep mover order on the sides", nameOrder(fanNames([row("tcgcsv-101", "A Very Long Card Name Here", 10, 30), row("tcgcsv-102", "Short", 10, 20), row("tcgcsv-103", "Medium Name", 10, 10)])) === "A Very Long Card Name Here|Short|Medium Name" && nameOrder(fanNames([row("tcgcsv-101", "Tiny", 10, 30), row("tcgcsv-102", "A Longer Name", 10, 20), row("tcgcsv-103", "Another Long Name", 10, 10)])) === "A Longer Name|Tiny|Another Long Name");
t("Em follows the highest move into the middle when the shortest name carries it", emHome(fanNames([row("tcgcsv-101", "Longest Name Of All", 10, 5), row("tcgcsv-102", "Middle Length", 10, 4), row("tcgcsv-103", "Tiny", 10, 40)])) === "fan-slot fan-c em-home" && (fanNames([row("tcgcsv-101", "Longest Name Of All", 10, 5), row("tcgcsv-102", "Middle Length", 10, 4), row("tcgcsv-103", "Tiny", 10, 40)]).match(/class="em-fan"/g) || []).length === 1);

t("card text is the price, the name, and the move line under the name", cardText({ name: "Fake Card A", price: 2667.74, pct: 22, win: 30 }) === "$2,667.74 Fake Card A \u25B2 22% 30d" && cardText({ name: "Fake Card F", price: 521.46, pct: -26.8, win: 7 }) === "$521.46 Fake Card F \u25BC 26.8% 7d" && cardText({ name: "  Ab  " }) === "Ab");
const foFull = (rows) => fanOrder(rows).map((r) => r.name).join("|");
t("fan order measures the combined text, not the name alone", foFull([{ name: "Ab", price: 4050, pct: 1024.6, win: 90 }, { name: "Medium Name", price: 5, pct: 1, win: 7 }, { name: "Another Longer Name", price: 5, pct: 2, win: 7 }]) === "Ab|Medium Name|Another Longer Name");
t("fan order tie on combined text goes to the higher ranked card", foFull([{ name: "Abcd", price: 5, pct: 1, win: 7 }, { name: "Longer Name", price: 5, pct: 1, win: 7 }, { name: "Wxyz", price: 5, pct: 1, win: 7 }]) === "Longer Name|Abcd|Wxyz");
t("the card with the least combined text prints in the middle even when its name is not the shortest", nameOrder(fanNames([row("tcgcsv-101", "Ab", 4050, 1024.6, "single", 90), row("tcgcsv-102", "Medium Name", 5, 1, "single", 7), row("tcgcsv-103", "Another Longer Name", 5, 2, "single", 7)])) === "Ab|Medium Name|Another Longer Name");

if (fail) process.exit(1);
console.log("home-wall ok");
