// Heatmap filters, shared nicknames, and the readable date.
import { readFileSync } from "node:fs";
import { brandPageFromDoc } from "../src/brand-visuals.mjs";
import { aliasExpand, didYouMean } from "../src/search-alias.mjs";
import { createRank } from "../src/catalog-rank.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

const rank = createRank();
t("rocket set resolves through the shared alias", aliasExpand("rocket set").includes("team rocket") && rank.expandQuery("rocket set").includes("team rocket"));
t("moonbreon resolves through the shared alias", aliasExpand("moonbreon").includes("umbreon") && rank.expandQuery("moonbreon").includes("215"));
t("etb resolves through the shared alias", aliasExpand("etb").includes("elite trainer box") && rank.expandQuery("etb").includes("elite trainer box"));
t("a near miss offers Did you mean", didYouMean("rokcet set") === "rocket set" && didYouMean("moonbreun") === "moonbreon" && didYouMean("moonbreon") === "");

const page = brandPageFromDoc({
  asOf: "2026-12-10",
  source: "TCGplayer market",
  marketMedian: { "2026-12": 1.2 },
  rows: [{
    id: "fx-etb",
    name: "Fixture Elite Trainer Box",
    set: "Fixture Set",
    type: "etb",
    era: "Modern",
    cells: [{ month: "2026-12", pct: 1.2, price: 40, direction: "up", priceDate: "2026-12-10" }],
  }],
});
const heatAt = page.indexOf('class="bv-heat"');
const medianAt = page.indexOf('id="heat-median"');
t("the page title, kicker, and nav say Heatmap", page.includes("<title>Heatmap</title>") && page.includes('<p class="bv-kicker">Heatmap</p>') && page.includes('aria-current="page">Heatmap</a>') && !page.includes("Sealed Market Pulse"));
t("the median line sits above the grid", medianAt >= 0 && heatAt > medianAt && page.includes("Dec 2026 so far, sealed market median"));
t("the data date is a readable date", page.includes("Dec 10, 2026") && page.includes('data-as-of="2026-12-10"') && !page.includes(">2026-12-10<") && !page.includes("Data date</span> 2026-12-10"));
t("filters open from one button with chip groups, pills, and clear all", page.includes('id="heat-filters"') && page.includes('id="heat-filter-panel"') && page.includes('id="heat-pills"') && page.includes(">Clear all<") && page.includes("Product type") && page.includes("data-filter=\"era\"") && page.includes("data-filter=\"move\""));
t("hide empty is a switch and grid chart stays a segment", page.includes('id="heat-hide-empty"') && page.includes('role="switch"') && page.includes('aria-checked="true"') && page.includes('id="heat-view-grid"') && page.includes('id="heat-view-chart"'));
t("search is a slim field with a catalogue image list and Did you mean", page.includes('id="heat-q"') && page.includes('class="bv-q"') && page.includes('id="heat-finder"') && page.includes("/api/card-img?pid=") && page.includes("Did you mean") && page.includes("@media (max-width:390px)") && page.includes("@media (min-width:1280px)") && page.includes("min-height:44px"));
const tools = readFileSync(new URL("../src/tools.mjs", import.meta.url), "utf8");
const explorer = readFileSync(new URL("../src/explorer.mjs", import.meta.url), "utf8");
const finder = readFileSync(new URL("../src/home-finder.mjs", import.meta.url), "utf8");
t("search, heatmap, and explore import the same alias module", tools.includes("Heatmap") && explorer.includes('search-alias.mjs') && finder.includes("aliasExpand") && page.includes("function aliasExpand"));
t("no em or en dash in the new heatmap copy", !/[\u2013\u2014]/.test(page));

if (fail) { console.log("heatmap filters: " + fail + " failed"); process.exit(1); }
console.log("heatmap filters ok");
