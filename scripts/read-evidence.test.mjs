// Read evidence: one snapshot, sold stays sold, listings stay listings.
import { renderAll, renderFeed, soldSafeText } from "../src/ui.mjs";
import { renderReadShape, shapeRead } from "../src/read-shape.mjs";
import { readEvidence } from "../src/read-evidence.mjs";
import { listingsWording } from "../src/feed-rank.mjs";

let fail = 0;
const t = (name, cond) => { console.log(`${cond ? "  ok " : " FAIL"} ${name}`); if (!cond) fail++; };

const grading = {
  id: "grading-fixture",
  name: "Fixture Mewtwo",
  kind: "grading",
  readKind: "grading",
  view: "reads",
  sku: "tcgcsv-1",
  headline: "Fixture Mewtwo: raw $10.00 in eBay sold comps, across 8 eBay sold comps, 12 listings available on Dec 9.",
  plain: "Fixture Mewtwo in plain words: raw $10.00 in eBay sold comps, across 8 eBay sold comps, 12 listings available on Dec 9.",
  meaning: "The published grading meaning names the fee beside the sold comps.",
  teach: "The published teach line names break-even beside the sold comps.",
  source: "eBay sold comps via PkmnPrices",
  asOf: "2026-12-09",
  sold: { n: 8, median: 10, first: "2026-12-01", last: "2026-12-08" },
  thin: { listingsCounted: 12, listingsDate: "2026-12-09" },
  grading: { raw: 10, psa9: 20, psa10: 40 },
  lines: ["Raw: median $10.00 across 8 eBay sold comps, first Dec 1, last Dec 8."],
  image: "https://images.pokemontcg.io/base1/4_hires.png",
  tiles: {
    price: { dir: "up", pct: 6.3, days: 7, from: 9.4, fromDate: "2026-12-11", spark: [9.4, 10], source: "eBay asks", asOf: "2026-12-18" },
  },
};
const deep = {
  id: "deep-fixture",
  board: "v3",
  kind: "deep",
  readKind: "deep",
  view: "reads",
  name: "Fixture Charizard",
  headline: "Fixture Charizard across 6 eBay sold comps, median $50.00, first Nov 1, last Dec 2.",
  plain: "Fixture Charizard in plain words, across 6 eBay sold comps.",
  meaning: "The published deep meaning stays with the sold comps.",
  source: "eBay sold comps via PkmnPrices",
  asOf: "2026-12-09",
  price: 50,
  priceAsOf: "2026-12-09",
  sold: { n: 6, median: 50, first: "2026-11-01", last: "2026-12-02" },
  thin: { listingsCounted: 4, listingsDate: "2026-12-09" },
  lines: ["Across 6 eBay sold comps, median $50.00, first Nov 1, last Dec 2."],
  image: "https://images.pokemontcg.io/base1/4_hires.png",
};
const listed = {
  id: "listed-fixture",
  name: "Fixture Box",
  kind: "sealed",
  readKind: "sealed",
  view: "reads",
  headline: "Fixture Box: 12 sold on Dec 9.",
  price: 9,
  asOf: "2026-12-09",
  source: "eBay listings",
  thin: { listingsCounted: 12, listingsDate: "2026-12-09" },
  image: "https://images.pokemontcg.io/base1/4_hires.png",
};
const gap = {
  id: "gap-fixture",
  name: "Gap Pack",
  kind: "sealed",
  headline: "Gap Pack has its prices in the lines.",
  lines: ["$9.45 on Sep 26 to $11.89 on Dec 18."],
  source: "TCGplayer market",
  asOf: "2026-12-18",
  image: "https://images.pokemontcg.io/base1/4_hires.png",
};

const needle = "in eBay sold comps, across 8 eBay sold comps, 12 listings available on Dec 9";
const evidence = readEvidence(grading);
t("snapshot keeps the published sold wording", evidence.headline.includes("eBay sold comps") && !evidence.headline.includes("listings counted") && evidence.sold.n === 8 && evidence.sold.median === 10 && evidence.sold.last === "2026-12-08" && evidence.listings.n === 12 && evidence.listings.date === "2026-12-09" && evidence.grading.psa10 === 40);

const feed = renderFeed({ reads: [grading, deep], viewRows: [grading, deep] }, "", "Updated", { view: "reads" });
const page = renderFeed({ reads: [grading] }, grading.id, "Updated", { page: "read" });
const all = renderAll({ reads: [grading] }, "Updated");
const deepPage = renderFeed({ reads: [deep] }, deep.id, "Updated", { page: "read" });

t("grading feed list says eBay sold comps", feed.includes(needle) && !feed.includes("listings counted comps"));
t("deep feed list says eBay sold comps", feed.includes("across 6 eBay sold comps") && !feed.includes("listings counted comps"));
t("read page headline, plain words, numbers, and example agree", page.includes("<h1>Fixture Mewtwo: raw $10.00 " + needle + ".</h1>") && page.includes("In plain words:") && page.includes(needle) && page.includes("across 8 eBay sold comps, first Dec 1, last Dec 8") && page.includes("8 comps counted, median $10.00, Dec 8, 2026") && page.includes("12 on Dec 9, 2026") && !page.includes("listings counted comps"));
t("deep read page headline and plain words say eBay sold comps", deepPage.includes("across 6 eBay sold comps") && deepPage.includes("In plain words:") && !deepPage.includes("listings counted comps"));
t("all reads uses the same sold headline", all.includes(needle) && !all.includes("listings counted comps"));
t("the same sold and listings figures are on the feed, the read page, and all reads", [feed, page, all].every((html) => html.includes("across 8 eBay sold comps") && html.includes("12 listings available on Dec 9")));

t("a listing count is never rendered as sold", soldSafeText(listed, listed.headline) === "Fixture Box: 12 listings counted on Dec 9." && !/\bsold\b/i.test(soldSafeText(listed, listed.headline)) && listingsWording("12 sold on Dec 9.") === "12 listings counted on Dec 9.");
const listedPage = renderReadShape(listed, {});
t("the listings cell shows thin.listingsCounted with its date", listedPage.includes('class="rs-cell-k">Listings available</span><span class="rs-cell-v">12 on Dec 9, 2026<') && !listedPage.includes("eBay sold"));
t("thin listings win before the item count", renderReadShape(listed, { item: { listings: { n: 99, day: "2026-12-01" } } }).includes(">12 on Dec 9, 2026<") && !renderReadShape(listed, { item: { listings: { n: 99, day: "2026-12-01" } } }).includes(">99 on"));

const gapPage = renderReadShape(gap, {});
t("the price line never prints the missing-price sentence", !gapPage.includes("A price figure is not on this read.") && gapPage.includes("$9.45 on Sep 26 to $11.89 on Dec 18") && !renderReadShape({ id: "empty-price", name: "Empty", headline: "Empty read.", image: "https://images.pokemontcg.io/base1/4_hires.png" }, {}).includes("A price figure is not on this read."));
t("meaningFor returns the published meaning when present", shapeRead(grading, "beginner").meaning.join(" ").includes(grading.meaning) && shapeRead(grading, "advanced").meaning.join(" ").includes(grading.teach));
t("numbers stay the same at every level", ["beginner", "novice", "advanced"].map((level) => shapeRead(grading, level).numbers.join("|")).every((line, _, allLines) => line === allLines[0]));
t("the tile header carries a day and eBay asks stay asks", page.includes("Since Dec 11") && page.includes("eBay asks, Dec 18, 2026") && !page.includes("Since Dec 2026"));

if (fail) { console.log(fail + " failed"); process.exit(1); }
console.log("read evidence ok");
