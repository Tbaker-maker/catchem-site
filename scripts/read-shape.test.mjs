// Read shape: 8 structural points, three levels, Learning filter, wrapping chips.
import { readFileSync } from "node:fs";
import { renderFeed } from "../src/ui.mjs";
import { rowsForView, switcherHtml, viewListHtml } from "../src/feed-views.mjs";
import { learningType, lessonPath, readSlug as readSlugOf, renderReadShape, scoreRead, shapeRead, TEACH_LINE, textOf } from "../src/read-shape.mjs";

let fail = 0;
const t = (name, cond) => { console.log(`${cond ? "  ok " : " FAIL"} ${name}`); if (!cond) fail++; };

const move = {
  id: "deep-printings-sample",
  deep: "printings",
  name: "Samplemon",
  headline: "Every Samplemon card we price: 4 cards, from $2.00 to $9.00 tonight.",
  image: "https://images.pokemontcg.io/base1/4_hires.png",
  asOf: "2026-12-01",
  changePct: 99999,
  source: "TCGplayer market, Dec 1",
  lines: ["Samplemon Star: $9.00."],
  countRule: { count: 4, leftOut: { "under the $2 floor": 1 } },
};
const grading = {
  id: "grade-sample",
  name: "Sample ex",
  sku: "tcgcsv-100",
  image: "",
  grading: { raw: 10, psa9: 20, psa10: 40, gemRate: 12, pop: 8, fee: 25, breakEven: 30, source: "grade file" },
};
const market = {
  id: "breadth-sample",
  name: "Chase cards this week",
  image: "https://catchemtcg.com/og.png",
  receipt: { priced: 10, up: 2, down: 1, flat: 4, start: "2026-11-24", end: "2026-12-01" },
  source: "TCGplayer market",
};
const destruction = {
  id: "pack-sample",
  name: "Sample box",
  destruction: { graded: 3, pulled: 10, packsPerPull: 36, floor: 4, average: 8, ceiling: 20, gradingRate: 0.3 },
};
const lesson = {
  id: "lesson-sample",
  kind: "learning",
  name: "Open market",
  lesson: true,
  source: "TCGplayer market",
  headline: "Prices come from the open market.",
};
const fact = { id: "fact-sample", kind: "pokemon", view: "facts", name: "Fact", headline: "A fact." };

const rows = [move, grading, market, destruction, lesson, fact];

for (const row of [move, grading, market, destruction, lesson, fact]) {
  const scored = scoreRead(row, { rows });
  t(`${row.id} scores 8`, scored.score === 8 && scored.miss.length === 0);
}

t("numbers box is the same at every level", ["beginner", "novice", "advanced"].map((level) => shapeRead(move, level, { rows }).numbers.join("|")).every((line, _, all) => line === all[0]));

t("Learning keeps only real learning rows, never other views' reads", rowsForView(rows, "learning").map((r) => r.id).join() === "lesson-sample");
t("an empty Learning view says what belongs there", viewListHtml([move, grading], "learning").includes("Learning reads teach the numbers behind the prices. The first ones are on the way."));
t("a zero-count view gets no pill", !switcherHtml({ learning: { count: 0, ship: true } }, "top").includes('data-feed-view="learning"'));
t("a partial destruction read is not a destruction lesson", learningType({ id: "x", destruction: { floor: 4 } }) === "");
t("the switcher lists Learning", switcherHtml({}, "learning").includes(">Learning<") && switcherHtml({}, "top").includes('href="/feed?v=learning"'));

const html = renderReadShape(move, { rows });
t("teach line is exact", textOf(html).includes(TEACH_LINE));
const body = textOf(html);
const recall = shapeRead(move, "beginner", { rows }).recall;
t("shape order ends with the teach line, then the recall", body.indexOf("1 The numbers") < body.indexOf("In plain words:") && body.indexOf("In plain words:") < body.indexOf("2 What this means") && body.indexOf("2 What this means") < body.indexOf("3 The example") && body.indexOf("3 The example") < body.indexOf(TEACH_LINE) && body.indexOf(TEACH_LINE) < body.indexOf(recall));
t("the take line is not on the read", !html.includes("A take is our read") && !body.includes("A take is our read") && !html.includes("rs-take"));
t("beginner is the default", html.includes('data-level="beginner" aria-pressed="true"'));
t("a printing spread does not print the stray percent", !html.includes("99999") && !html.includes("Up "));
t("a market read with a site mark shows its split, not a tile or a guide", renderReadShape(market, { rows }).includes('class="rs-dist"') && !renderReadShape(market, { rows }).includes('class="em-guide"') && !renderReadShape(market, { rows }).includes('class="rs-tile"') && !renderReadShape(market, { rows }).includes('class="rs-face"'));
const bareMark = { id: "mark-sample", name: "Quiet week", image: "https://catchemtcg.com/og.png", source: "TCGplayer market" };
t("a site mark with nothing to chart is one paper guide, not a yellow tile", renderReadShape(bareMark, { rows }).includes('class="em-guide"') && renderReadShape(bareMark, { rows }).includes("background:#F7F5F0") && !renderReadShape(bareMark, { rows }).includes('class="rs-tile"') && !renderReadShape(bareMark, { rows }).includes('class="rs-face"') && (renderReadShape(bareMark, { rows }).match(/class="em-guide"/g) || []).length === 1);
t("catalogue image stays, with no white box", html.includes('class="rs-face"') && html.includes("background:transparent"));
t("save is 1, 3, or 7 days and uses the collection save", html.includes('data-return="1"') && html.includes('data-return="3"') && html.includes('data-return="7"') && html.includes("/api/me") && html.includes("catchem-collection") && !/streak/i.test(html));
t("path and next stay in one place", html.includes("Read 1 of 5") && html.includes(">Next read<"));
t("previous sits before position and next, and falls back to the feed", html.includes('class="rs-prev" href="/feed"') && html.indexOf('class="rs-prev"') < html.indexOf("Read 1 of 5") && html.indexOf("Read 1 of 5") < html.indexOf('class="rs-next"'));
const path = lessonPath(rows, move.id);
t("path length is 3 to 5", path.total >= 3 && path.total <= 5 && path.next && path.next.id);
t("a market read names the part left out of the buckets", renderReadShape(market, { rows }).includes("3 not in those counts"));
const broken = scoreRead({ id: "broken-sample", name: "Broken week", receipt: { priced: 5, up: 4, down: 3, flat: 1 } }, { rows });
t("buckets past the counted total are withheld", broken.score === 8 && broken.html.includes("so the total is withheld"));

const src = readFileSync(new URL("../src/read-shape.mjs", import.meta.url), "utf8");
t("chips wrap at 1280 and 1920", src.includes("overflow-x:hidden") && src.includes("max-width:100%") && src.includes("overflow-wrap:anywhere") && src.includes("white-space:normal") && !src.includes("white-space:nowrap") && !src.includes("min-width:1280") && !src.includes("min-width:1920") && !src.includes("$152.98 30.8% 7d") && !src.includes("$3,010.39 569.7% 1y"));
t("no em dash and no empty-data phrase", !/[\u2014\u2013]/.test(src) && !/No data|hidden gem/i.test(src));

const page = renderFeed({ reads: rows }, move.id, "Updated", { page: "read" });
t("the read page leads with the shape and has no legacy sheet or duplicate numbers in the html", page.includes('id="read-shape"') && !page.includes('id="read-sheet"') && !page.includes('class="rs-numbers"') && !page.includes('<div class="skel-card"') && page.includes("In plain words:") && page.includes('document.getElementById("read-shape")'));

const feed = renderFeed({ reads: rows, viewRows: rows }, "", "Updated", { view: "learning" });
t("the Learning filter renders only the learning card", (feed.match(/data-row-view="learning"/g) || []).length === 1);

const cut = {
  ...move,
  lines: ["Samplemon Star (EX Holon Phantoms) 103/110: $9.00.", "Samplemon (EX Ruby and Sapphire): $4.00."],
  chart: { label: "Top Samplemon cards, $", bars: [["EX Holon Phantom", 9200], ["EX Ruby and Sapphire", 12]] },
};
const chartHtml = renderReadShape(cut, { rows });
t("a long chart label is the full name with a title", chartHtml.includes(">EX Holon Phantoms<") && chartHtml.includes('title="EX Holon Phantoms"') && chartHtml.includes(">EX Ruby and Sapphire<") && chartHtml.includes('title="EX Ruby and Sapphire"') && !chartHtml.includes(">EX Holon Phantom<"));

const noExample = {
  id: "turned-card-1",
  kind: "turned",
  name: "Solgaleo GX",
  headline: "Up 10.2% in 7 days: Solgaleo GX went from $14.06 to $15.50.",
  fromPrice: 14.06,
  toPrice: 15.5,
  changePct: 10.2,
  windowDays: 7,
  asOf: "2026-12-08",
  source: "TCGplayer market, Dec 8",
};
for (const level of ["beginner", "novice", "advanced"]) {
  const shaped = shapeRead(noExample, level, { rows });
  t(`a read with no example line builds one from its own numbers (${level})`, shaped.example.join(" ").includes("15.50") && !shaped.example.join(" ").includes("has no separate example line"));
}
t("the leak sentence is gone from the source", !src.includes("has no separate example line"));
t("a stamped slug is used and a code-bearing id is cleaned", readSlugOf(noExample) === "turned-card-1");

// Numbers panel: lead price with a percent pill, label-over-value grid,
// and listings/sold filled from the item's data when the read lacks them.
const panelMove = {
  id: "turned-panel-1",
  kind: "turned",
  name: "Panelmon ex",
  headline: "Up 10.0% in 7 days: Panelmon ex went from $10.00 to $11.00.",
  fromPrice: 10,
  toPrice: 11,
  changePct: 10,
  windowDays: 7,
  startDate: "2026-12-01",
  endDate: "2026-12-08",
  asOf: "2026-12-08",
  source: "TCGplayer market",
  sku: "tcgcsv-424242",
};
const panelHtml = renderReadShape(panelMove, { rows });
t("the panel lead shows the price large and the percent as a pill with its period", panelHtml.includes('class="rs-price">$11.00<') && panelHtml.includes('class="rs-pct up">Up 10% over 7 days<'));
t("the panel is a label-over-value grid, never space-between rows", panelHtml.includes('class="rs-grid"') && panelHtml.includes('class="rs-cell-k">Listings available<') && !panelHtml.includes("rs-data-row"));
t("listings available with no data anywhere says Not on file", panelHtml.includes('class="rs-cell-k">Listings available</span><span class="rs-cell-v">Not on file<'));
t("no sold cell when no sold stats exist anywhere", !panelHtml.includes("eBay sold"));
const filledHtml = renderReadShape(panelMove, { rows, item: { listings: { n: 22, day: "2026-12-08" }, sold: { n: 9, median: 10.5, first: "2026-11-20", last: "2026-12-07" } } });
t("listings available fills from the item data with its date", filledHtml.includes('class="rs-cell-k">Listings available</span><span class="rs-cell-v">22 on Dec 8, 2026<'));
t("sold fills from the item data with comp count, median, and last date", filledHtml.includes('class="rs-cell-k">eBay sold</span><span class="rs-cell-v">9 comps counted, median $10.50, Dec 7, 2026<'));
t("thin item sold stats stay off the panel, as on the item page", !renderReadShape(panelMove, { rows, item: { sold: { n: 3, median: 10.5, first: "2026-11-20", last: "2026-12-07" } } }).includes("eBay sold"));
t("the panel source and as-of cells ride along", panelHtml.includes('class="rs-cell-k">Source</span><span class="rs-cell-v">TCGplayer market<') && panelHtml.includes('class="rs-cell-k">As of</span><span class="rs-cell-v">Dec 8, 2026<'));

const layered = {
  id: "layered-sample",
  name: "Layeredmon",
  headline: "Layeredmon is $11.00 tonight.",
  asOf: "2026-12-08",
  source: "TCGplayer market",
  price: 11,
  plain: "Layeredmon climbed to $11.00 over the year on file.",
  meaning: "The climb is the story because the price now sits above where the year started.",
  teach: "A percent is meaningless without its window and its starting price.",
  recall: "What is tonight's price: $11.00 or $9.00?",
  watch: "Watch the top at $11.00.",
  shape: "Climb",
};
const layeredHtml = renderReadShape(layered, { rows });
t("a layered read shows plain, meaning, teach, recall, watch, and shape", layeredHtml.includes("Layeredmon climbed to $11.00") && layeredHtml.includes("The climb is the story because") && layeredHtml.includes("A percent is meaningless without its window") && layeredHtml.includes("What is tonight") && layeredHtml.includes("$11.00 or $9.00?") && layeredHtml.includes("Watch the top at $11.00.") && layeredHtml.includes(">Climb<"));
t("a layered read keeps one numbers box across levels", ["beginner", "novice", "advanced"].map((level) => shapeRead(layered, level, { rows }).numbers.join("|")).every((line, _, all) => line === all[0]));
const bare = { id: "unlayered-sample", name: "Plainmon", headline: "Plainmon is $4.00 tonight.", asOf: "2026-12-08", source: "TCGplayer market", price: 4 };
const bareHtml = renderReadShape(bare, { rows });
t("an unlayered read has no empty watch or shape slot", !bareHtml.includes("What to watch") && !bareHtml.includes('class="rs-story"') && !bareHtml.includes("The lesson") && bareHtml.includes("In plain words:"));
const badRecall = { ...bare, id: "bad-recall", recall: "This is not a question", shape: "Not a shape" };
t("a recall that does not end in a question and an unknown shape stay off", !renderReadShape(badRecall, { rows }).includes("This is not a question") && !renderReadShape(badRecall, { rows }).includes("Not a shape"));

if (fail) { console.log(fail + " failed"); process.exit(1); }
console.log("read shape ok");
