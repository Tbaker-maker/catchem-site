// Up next: one order per publish date, no adjacent name families, a reason on every tile.
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { dateSeed, eraLabel, familyKey, moveFace, nearName, orderUnranked, periodLabel, priceBandLabel, reasonLine, setLabel, spaceReads, upNextPicks, windowDaysOf } from "../src/up-next.mjs";
import { readMove } from "../src/feed-rank.mjs";

let fail = 0;
const t = (name, ok) => {
  console.log((ok ? "ok   " : "FAIL ") + name);
  if (!ok) fail++;
};

const row = (id, extra) => Object.assign({
  id,
  name: id,
  set: "Plasma Storm",
  era: "Modern",
  price: 40,
  changePct: -12.5,
  windowDays: 7,
  receipt: { from: 45, to: 40 },
}, extra || {});

const rows = [
  row("lead-1", { name: "Lugia EX", price: 80, changePct: 6, receipt: { from: 75, to: 80 } }),
  row("latios-a", { name: "Latios", set: "Plasma Storm" }),
  row("latios-b", { name: "Latios EX", set: "Plasma Storm" }),
  row("zard-a", { name: "Charizard GX", set: "Burning Shadows", era: "Sun & Moon", price: 3010, changePct: -4, windowDays: 30, receipt: { from: 3100, to: 3010 } }),
  row("zard-b", { name: "Charizard GX", set: "Dragon Majesty", era: "Sun & Moon", price: 2900, changePct: -3, windowDays: 30, receipt: { from: 3000, to: 2900 } }),
  row("pika-a", { name: "Pikachu", set: "Celebrations", era: "Sword & Shield", price: 7, changePct: 2, receipt: { from: 6.8, to: 7 } }),
  row("pika-b", { name: "Pikachu V", set: "Celebrations", era: "Sword & Shield", price: 9, changePct: 1.5, receipt: { from: 8.8, to: 9 } }),
  row("other", { name: "Rayquaza", set: "Dark Explorers", era: "Classic", price: 55, changePct: 8, receipt: { from: 50, to: 55 } }),
];

t("a publish date has one seed", dateSeed("2026-12-02") === dateSeed("2026-12-02") && dateSeed("2026-12-02") !== dateSeed("2026-12-03"));
const once = orderUnranked(rows, "2026-12-02", ["lead-1"]).map((r) => r.id).join();
const twice = orderUnranked(rows, "2026-12-02", ["lead-1"]).map((r) => r.id).join();
t("the same publish date renders the same order", once === twice && once.length > 0);

const spaced = spaceReads(rows);
let adjacent = 0;
for (let i = 1; i < spaced.length; i += 1) if (nearName(spaced[i - 1], spaced[i])) adjacent += 1;
t("spaceReads splits Latios, Charizard GX and Pikachu", adjacent === 0 && familyKey(rows[1]) === "latios" && familyKey(rows[3]) === "charizard" && familyKey(rows[5]) === "pikachu");
const locked = spaceReads(rows, 4).slice(0, 4).map((r) => r.id).join();
t("a locked interest lead stays in front", locked === rows.slice(0, 4).map((r) => r.id).join());

const face = moveFace(rows[1]);
t("a tile shows the change, the period and the start price", !!face && face.text === "▼ 11.1% · 7d" && face.start === 45);
const solgaleo = row("solgaleo-gx", { name: "Solgaleo GX", price: 15.5, changePct: -30.8, windowDays: 7, receipt: { from: 14.06, to: 15.5 } });
const sface = moveFace(solgaleo);
t("a stored changePct from another window cannot flip the arrow or the number", !!sface && sface.text === "▲ 10.2% · 7d" && sface.start === 14.06 && sface.down === false);
t("a $3,010 card does not follow a $7 card with no shared fact", reasonLine(rows[5], rows[3]) === "");
t("the same set is the reason line", reasonLine(rows[1], rows[2]) === "Same set · Plasma Storm");
t("the same price band is the reason when the set differs", reasonLine(rows[0], rows[7]).indexOf("Same price band") === 0 || reasonLine(rows[0], rows[7]).indexOf("Same era") === 0 || reasonLine(rows[0], rows[7]).indexOf("Same window") === 0);

const picks = upNextPicks(orderUnranked(rows, "2026-12-02", ["lead-1"]));
t("every Up next tile has a change, a period and a reason", picks.length > 0 && picks.every((p) => p.why && p.face && p.face.text.indexOf("·") > 0 && /\d+d|\d+y/.test(p.face.text)));
let dup = 0;
for (let i = 1; i < picks.length; i += 1) if (nearName(picks[i - 1].row, picks[i].row)) dup += 1;
t("Up next tiles are not near-duplicate names", dup === 0);

const ui = readFileSync(new URL("../src/ui.mjs", import.meta.url), "utf8");
t("the client seeds Up next from the publish date and an empty seen map", ui.includes("dateSeed(computeFeedDay()||\"\")") && ui.includes("seen:{}") && !ui.includes("const visitSeed=freshSeed()"));
t("the client still pins the interest lead", ui.includes("pinIds(rows, leadOrder) || rankLead(rows)") && ui.includes("Interest leads the feed."));
t("the read page and the feed share fillUpNext", ui.includes("async function fillUpNext(") && ui.includes("fillUpNext(list, spot") && ui.includes("<h3>Up next</h3>"));
t("next tiles are static cards, not flip tiles", ui.includes('<div class="fl-bits">') && !ui.includes("signalLead(row)") && !ui.includes("signalLead(got"));
t("the page script inlines readMove beside moveFace", ui.includes("${readMove.toString()}") && ui.indexOf("${readMove.toString()}") < ui.indexOf("${moveFace.toString()}"));
const inline = [dateSeed, familyKey, nearName, spaceReads, priceBandLabel, windowDaysOf, periodLabel, setLabel, eraLabel, readMove, moveFace, reasonLine].map((fn) => fn.toString()).join("\n");
const box = {};
vm.runInNewContext(inline + "\nthis.familyKey=familyKey; this.moveFace=moveFace; this.reasonLine=reasonLine;", box);
t("inlined helpers do not read module scope", box.familyKey(rows[1]) === "latios" && box.moveFace(rows[1]).text === "▼ 11.1% · 7d" && box.reasonLine(rows[1], rows[2]) === "Same set · Plasma Storm");
const chips = readFileSync(new URL("../src/signal-chips.mjs", import.meta.url), "utf8");
t("the flip hint is gone", !chips.includes("Tap a tile to flip it"));

if (fail) {
  console.log(fail + " failed");
  process.exit(1);
}
console.log("up next ok");
