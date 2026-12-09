// Reads visual revamp, Dec 9, 2026: pathway chips, the numbers panel,
// the layered chart strip, the teach strip, and recall choices.
// Fixture names and prices are fake.
import { renderReadShape, shapeRead, readStripHtml, recallChoicesFor, learningListCard, TEACH_LINE, textOf, LEVELS } from "../src/read-shape.mjs";
import { pathwayLabel, kindLabel } from "../src/read-pathway.mjs";
import { readCard, FEED_VIEW_CSS } from "../src/feed-views.mjs";

let fail = 0;
const t = (name, cond) => { console.log(`${cond ? "  ok " : " FAIL"} ${name}`); if (!cond) fail++; };

// A price move read with a pathway, a price series, a listings series,
// and listings counted on the read itself.
const move = {
  id: "turned-faux-1",
  kind: "turned",
  pathway: "trend-reversal",
  readType: "prices",
  name: "Faux ex #001/100",
  headline: "Up 25.4% in 7 days: Faux ex went from $4.52 to $5.67.",
  fromPrice: 4.52,
  toPrice: 5.67,
  changePct: 25.4,
  windowDays: 7,
  startDate: "2026-12-01",
  endDate: "2026-12-08",
  asOf: "2026-12-08",
  source: "TCGplayer market, Dec 1 and Dec 8",
  image: "https://images.pokemontcg.io/base1/4_hires.png",
  receipt: { n: 13, date: "2026-12-08" },
  tiles: {
    price: { spark: [4.52, 4.95, 5.35, 5.93, 5.67] },
    listings: { spark: [21, 19, 16, 15, 13], from: "2026-11-23", to: "2026-12-08" },
  },
};
const rows = [move];
const html = renderReadShape(move, { rows });

// Pathway chip and lead question on the read.
t("the pathway chip renders with its label", html.includes('class="rs-chip"') && html.includes(">The Turn<"));
t("the pathway lead question rides with the chip", html.includes("Is the turn starting?"));
t("an unstamped row renders no chip", !renderReadShape({ ...move, pathway: "", id: "plain-faux-9" }, { rows }).includes('class="rs-chip"'));
t("an object pathway names the same label", pathwayLabel({ pathway: { id: "the-anchor" } }) === "The Anchor");
t("the kind label names the five kinds", kindLabel({ readType: "demand" }) === "Demand" && kindLabel({ readType: "" }) === "");

// Numbers panel: window on the percent, supply and sold as their own rows.
t("the panel is a panel", html.includes('class="rs-block rs-panel"') && html.includes("1 The numbers"));
t("the percent wears a chip with its window", html.includes('class="rs-pct up"') && html.includes("Up 25.4% over 7 days"));
t("a down percent wears the down chip", renderReadShape({ ...move, id: "down-faux-1", headline: "Down 10.0% in 7 days: Faux ex went from $5.00 to $4.50.", fromPrice: 5, toPrice: 4.5, changePct: -10 }, { rows }).includes('class="rs-pct down"'));
t("listings counted shows with its date", html.includes("Listings counted") && html.includes("13 on Dec 8, 2026"));
const withSold = renderReadShape({ ...move, id: "sold-faux-1", sold: { n: 9, median: 5.25, date: "2026-12-08" } }, { rows });
t("eBay sold shows only when the read carries it", withSold.includes("eBay sold") && withSold.includes("9 comps counted") && withSold.includes("median $5.25"));
t("no sold row when the read carries no sold stats", !html.includes("eBay sold"));
t("listings and sold stay separate rows", withSold.indexOf("Listings counted") < withSold.indexOf("eBay sold"));

// Numbers identical across levels, panel included.
const nums = LEVELS.map((level) => shapeRead(move, level, { rows }).numbers.join("\n"));
t("numbers identical across levels", nums.every((n) => n === nums[0]));

// Level switch: one segmented control, Beginner pressed by default.
t("the level switch is one group with three buttons", html.includes('class="rs-levels" role="group"') && (html.match(/data-level="(beginner|novice|advanced)" aria-pressed/g) || []).length === 3);
t("beginner is pressed by default", html.includes('data-level="beginner" aria-pressed="true"'));

// Chart strip: price first, listings as a toggle, sold only with a series.
const strip = readStripHtml(move);
t("the strip renders with price and listings layers", strip.includes('data-layer="price"') && strip.includes('data-layer="listings"'));
t("price is the only layer on at first", strip.includes('data-layer="price" aria-pressed="true"') && strip.includes('data-layer="listings" aria-pressed="false"') && strip.includes('data-layer-g="listings" hidden'));
t("no sold toggle without a sold series", !strip.includes('data-layer="sold"'));
const stripSold = readStripHtml({ ...move, tiles: { ...move.tiles, sold: { spark: [2, 3, 1, 4, 5] } } });
t("the sold toggle appears with a sold series", stripSold.includes('data-layer="sold"') && stripSold.includes("eBay sold"));
t("no strip when the price has no second layer", readStripHtml({ ...move, tiles: { price: move.tiles.price } }) === "");
t("the strip names its own scaling", strip.includes("scaled to its own range"));

// Teach strip: a real strip, the exact line, a Teach me control.
t("the teach strip is a strip", html.includes('class="rs-teachstrip"'));
t("the teach line is exact", TEACH_LINE === "Want to learn this? Open Learning, one short lesson at a time, Teach me if you want more." && textOf(html).includes(TEACH_LINE));
t("the strip keeps its Teach me control", /<a href="[^"]*">Teach me<\/a>/.test(html));

// Recall choices: three tappable answers, one right, nothing kept score of.
for (const level of LEVELS) {
  const shape = shapeRead(move, level, { rows });
  t(`${level} recall has three choices and one right answer`, shape.recallChoices.length === 3 && shape.recallChoices.filter((c) => c.ok).length === 1);
  t(`${level} recall choices carry no invented numbers`, shape.recallChoices.every((c) => !/\$\d/.test(c.text) || c.text.includes("start and the price at the end")));
}
const beginnerBox = html.slice(html.indexOf('rs-recallbox" data-for="beginner"'), html.indexOf('rs-recallbox" data-for="novice"'));
t("the beginner recall renders three choice buttons", (beginnerBox.match(/data-choice/g) || []).length === 3 && (beginnerBox.match(/data-ok="1"/g) || []).length === 1);
t("no score, streak, or guilt in the recall markup", !/score|streak|shame|wrong answer/i.test(beginnerBox));

// Progress and next stay in their one place.
const pathRows = [move, ...[2, 3, 4, 5].map((i) => ({ ...move, id: `turned-faux-${i}`, name: `Faux ex #00${i}/100` }))];
const pathHtml = renderReadShape(move, { rows: pathRows });
t("progress and next read render", pathHtml.includes("Read 1 of 5") && pathHtml.includes(">Next read<"));

// Feed cards: pathway chip first, kind chip when there is no pathway.
const cardRow = { ...move, view: "reads" };
const card = readCard(cardRow);
t("a reads card wears the pathway chip", card.includes('class="fv-chip fv-chip-pw"') && card.includes(">The Turn<") && card.includes('data-pathway="1"'));
const kindCard = readCard({ ...move, id: "kind-faux-1", view: "reads", pathway: "" });
t("a reads card with no pathway wears its kind chip", kindCard.includes('class="fv-chip"') && kindCard.includes(">Prices<") && !kindCard.includes('data-pathway="1"'));
const learnCard = learningListCard({ ...move, kind: "learning", lesson: true, id: "learn-faux-1" });
t("a learning card wears the pathway chip too", learnCard.includes(">The Turn<"));

// No blue in the new CSS, checked the palette guard way.
function hueSat(r, g, b) {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === R) h = ((G - B) / d) % 6;
    else if (max === G) h = (B - R) / d + 2;
    else h = (R - G) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return { h, s, l };
}
function isBlue(hex) {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (h.length === 8) h = h.slice(0, 6);
  const n = Number.parseInt(h, 16);
  const { h: hue, s, l } = hueSat((n >> 16) & 255, (n >> 8) & 255, n & 255);
  if (l < 0.08 || l > 0.93 || s < 0.18) return false;
  return hue >= 180 && hue <= 260;
}
const styleText = (html.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || "";
const hexes = [...new Set([...styleText.matchAll(/#[0-9A-Fa-f]{6}\b/g)].map((m) => m[0]))];
t("no blue hex in the read shape CSS", hexes.every((hex) => !isBlue(hex)));
const feedHexes = [...new Set([...FEED_VIEW_CSS.matchAll(/#[0-9A-Fa-f]{6}\b/g)].map((m) => m[0]))];
t("no blue hex in the feed view CSS additions", feedHexes.every((hex) => !isBlue(hex)));
t("the strip colours are the locked set", strip.includes('stroke="#161616"') && strip.includes('stroke="#FFD23F"') && stripSold.includes('stroke="#0B7A43"'));

if (fail) { console.log(fail + " failed"); process.exit(1); }
console.log("read revamp ok");
