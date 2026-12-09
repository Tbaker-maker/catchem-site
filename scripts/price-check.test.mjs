import { readFileSync } from "node:fs";
import {
  FETCH_ALLOWLIST,
  SOURCE_VERDICTS,
  gapMath,
  money,
  priceLedger,
  priceLedgerHtml,
  priceLedgerPublicHtml,
  selfCheckItem,
} from "../src/price-check.mjs";

let fail = 0;
const t = (name, ok, extra = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : " " + extra}`); if (!ok) fail++; };

const rules = {
  soldMinN: 3,
  confidence: {
    start: 5,
    floor: 1,
    lower: [
      { id: "old", when: "olderThan", days: 2, by: 1 },
      { id: "thin", when: "listingsUnder", n: 4, by: 1 },
      { id: "disagree", when: "gapOver", pct: 0.5, by: 1 },
    ],
  },
};

const full = {
  id: "fixture-1",
  name: "Fixture card",
  catchem: { price: 100, date: "2026-12-01", n: null, label: "TCGplayer market" },
  collectr: { price: 118, date: "2026-12-01", n: 8 },
  shiny: { price: 110, date: "2026-12-01", n: 8 },
  ebaySold: { price: 115, date: "2026-12-01", n: 6, low: 100, high: 130, from: "2026-11-25", to: "2026-12-01", licensed: true },
  ebayListings: { price: 112, date: "2026-12-01", n: 15 },
};

const all = priceLedger(full, rules, "2026-12-01");
t("all five sources are present in order", all.rows.map((row) => row.key).join(",") === "catchem,collectr,shiny,ebaySold,ebayListings" && all.rows.every((row) => row.price != null || row.n != null));
t("Catch'em is the TCGplayer market price and date", all.rows[0].price === 100 && all.rows[0].date === "2026-12-01" && all.rows[0].label === "TCGplayer market");

const missing = priceLedger({ ...full, shiny: null }, rules, "2026-12-01");
t("a missing source names the gap", missing.rows.find((row) => row.key === "shiny").missing === "Shiny price not on file");

const stale = priceLedger({ ...full, collectr: { price: 118, date: "2026-11-28", n: 8 } }, rules, "2026-12-01");
const staleRow = stale.rows.find((row) => row.key === "collectr");
t("a 3 day old price is stale", staleRow.stale === true && staleRow.warnings.includes("Price is 3 days old."));
const twoDays = priceLedger({ ...full, collectr: { price: 118, date: "2026-11-29", n: 8 } }, rules, "2026-12-01");
t("a price 2 days old is not over the line", twoDays.rows.find((row) => row.key === "collectr").stale === false);

const math = gapMath(100, 118);
t("hand-worked gap is $18 and 18%", math.gapDollar === 18 && Math.round(math.gapPct * 1000) === 180 && money(math.gapDollar) === "$18.00");
t("a large price keeps its thousands comma", money(3010.39) === "$3,010.39");
t("hand-worked proceeds keep 87%", math.proceedsOther === 102.66 && math.proceedsCatch === 87 && math.gapAfterFees === 15.66);
const collectrGap = all.gaps.find((gap) => gap.key === "collectr");
t("the plain line matches the fixture", collectrGap.line === "Collectr is 18% above our price, dated Dec 1.");
t("80% of Collectr is plain arithmetic", all.ofCollectr.price === 94.4 && all.ofCollectr.line === "80% of Collectr is $94.40, dated Dec 1.");

const thinSold = priceLedger({ ...full, ebaySold: { ...full.ebaySold, n: 2 } }, rules, "2026-12-01");
t("a thin sold row fails closed", thinSold.sold.text === "Not enough sales on file." && thinSold.sold.shown === false && thinSold.rows.find((row) => row.key === "ebaySold").price == null);

const unlicensed = priceLedger({ ...full, ebaySold: { ...full.ebaySold, licensed: false } }, rules, "2026-12-01");
t("an unlicensed sold row stays off", unlicensed.rows.find((row) => row.key === "ebaySold").missing === "eBay sold not on file" && !unlicensed.sold.text.includes("$"));

const thinList = priceLedger({ ...full, ebayListings: { price: 112, date: "2026-12-01", n: 9 } }, rules, "2026-12-01");
const enoughList = priceLedger({ ...full, ebayListings: { price: 112, date: "2026-12-01", n: 10 } }, rules, "2026-12-01");
t("under 10 listings counted warns", thinList.rows.find((row) => row.key === "ebayListings").thin === true && thinList.warnings.includes("9 listings counted."));
t("10 listings counted does not warn", enoughList.rows.find((row) => row.key === "ebayListings").thin === false);

const sold30 = priceLedger({ ...full, ebaySold: { ...full.ebaySold, to: "2026-11-01", date: "2026-11-01" } }, rules, "2026-12-01");
const sold31 = priceLedger({ ...full, ebaySold: { ...full.ebaySold, to: "2026-10-31", date: "2026-10-31" } }, rules, "2026-12-01");
t("last sold at 30 days does not warn", !sold30.warnings.includes("Last sold is over 30 days old."));
t("last sold at 31 days warns", sold31.warnings.includes("Last sold is over 30 days old."));

for (const [flag, line] of [["vintage", "Vintage is on this row."], ["japanese", "Japanese is on this row."], ["played", "Played is on this row."]]) {
  const hit = priceLedger({ ...full, [flag]: true }, rules, "2026-12-01");
  t(`${flag} warning fires`, hit.itemNotes.includes(line));
}
t("played stays off a sealed row", !priceLedger({ ...full, sealed: true, played: true }, rules, "2026-12-01").itemNotes.includes("Played is on this row."));

const oldOnly = priceLedger({ ...full, collectr: { price: 100, date: "2026-11-27", n: 8 } }, { ...rules, confidence: { start: 5, floor: 1, lower: [{ when: "olderThan", days: 2, by: 1 }] } }, "2026-12-01");
t("an old price lowers confidence in plain words", oldOnly.confidence.score === 4 && oldOnly.confidence.text.includes("Collectr price is 4 days old."));
const thinOnly = priceLedger({ ...full, ebayListings: { price: 100, date: "2026-12-01", n: 2 } }, { ...rules, confidence: { start: 5, floor: 1, lower: [{ when: "listingsUnder", n: 4, by: 1 }] } }, "2026-12-01");
t("a thin count lowers confidence in plain words", thinOnly.confidence.score === 4 && thinOnly.confidence.text.includes("eBay listings counted has 2 listings counted."));
const far = priceLedger({ ...full, collectr: { price: 200, date: "2026-12-01", n: 8 } }, { ...rules, confidence: { start: 5, floor: 1, lower: [{ when: "gapOver", pct: 0.5, by: 1 }] } }, "2026-12-01");
t("a wide gap lowers confidence in plain words", far.confidence.score === 4 && far.confidence.text.includes("Collectr is 100% away from our price."));
t("missing rules do not invent a score", priceLedger(full, null, "2026-12-01").confidence.text === "Confidence rules are not on file.");

const html = priceLedgerHtml(full, { rules, asOf: "2026-12-01" });
t("the view carries neither the take line nor the disclaimer", !html.includes("A take is our read of the numbers, not advice.") && !html.includes("Not financial advice. We are not a fiduciary. Past prices are not a forecast.") && html.includes("$100.00") && html.includes("dated Dec 1"));
t("the view does not say No data", !/No data/i.test(html) && !/[\u2013\u2014]/.test(html));
const empty = priceLedgerHtml(null);
t("an empty view still names each missing source", ["Catch'em price not on file", "Collectr price not on file", "Shiny price not on file", "eBay sold not on file", "eBay listings counted not on file"].every((line) => empty.includes(line)));

const pub = priceLedgerPublicHtml({
  id: "pub",
  name: "Public card",
  catchem: { price: 10, date: "2026-12-01", label: "TCGplayer market" },
}, { asOf: "2026-12-01" });
t("a public product hides blocked missing lines", !pub.includes("Shiny price not on file") && !pub.includes("Collectr price not on file") && !pub.includes("eBay sold not on file"));
t("the About control names the hidden sources", pub.includes("About these prices") && pub.includes("Collectr, Shiny and eBay sold prices aren't shown because their terms don't allow automated reading."));
t("one source has no gap and no empty confidence line", pub.includes("$10.00") && !pub.includes("<h3>Gaps</h3>") && !pub.includes("Confidence rules are not on file"));
const quietPub = priceLedgerPublicHtml({
  id: "quiet",
  name: "Quiet card",
  catchem: { price: 10, date: "2026-12-01", label: "TCGplayer market" },
}, { asOf: "2026-12-01", quiet: true });
t("a quiet public view drops the take line and the disclaimer", !quietPub.includes("A take is our read of the numbers, not advice.") && !quietPub.includes("Not financial advice. We are not a fiduciary. Past prices are not a forecast.") && quietPub.includes("Price check") && quietPub.includes("$10.00"));
t("the default public view drops the take line and the disclaimer too", !pub.includes("A take is our read of the numbers, not advice.") && !pub.includes("Not financial advice. We are not a fiduciary. Past prices are not a forecast."));
const both = priceLedgerPublicHtml({
  id: "both",
  catchem: { price: 100, date: "2026-12-01", label: "TCGplayer market" },
  ebayListings: { price: 112, date: "2026-12-01", n: 15 },
}, { asOf: "2026-12-01" });
t("Catch'em and listings counted show the gap", both.includes("$100.00") && both.includes("$112.00") && both.includes("eBay listings counted is 12% above our price"));
const countOnly = priceLedgerPublicHtml({
  id: "count",
  catchem: { price: 10, date: "2026-12-01", label: "TCGplayer market" },
  ebayListings: { date: "2026-12-01", n: 4 },
}, { asOf: "2026-12-01" });
t("a count without a price is a line and not a gap", countOnly.includes("4 listings counted") && !countOnly.includes("<h3>Gaps</h3>"));
const shinyHidden = priceLedgerPublicHtml({
  id: "shiny",
  catchem: { price: 10, date: "2026-12-01", label: "TCGplayer market" },
  shiny: { price: 9, date: "2026-12-01" },
}, { asOf: "2026-12-01" });
t("Shiny never renders on the public view", !shinyHidden.includes("$9.00"));
const publicCollectr = priceLedgerPublicHtml({
  id: "pubc",
  catchem: { price: 100, date: "2026-12-01", label: "TCGplayer market" },
  collectr: { price: 118, date: "2026-12-01" },
}, { asOf: "2026-12-01" });
t("a public page does not render a Collectr price", !publicCollectr.includes("$118.00") && !publicCollectr.includes("80% of Collectr"));
const imported = priceLedgerPublicHtml({
  id: "own",
  collectrImported: true,
  catchem: { price: 100, date: "2026-12-01", label: "TCGplayer market" },
  collectr: { price: 118, date: "2026-12-01" },
}, { asOf: "2026-12-01" });
t("Collectr stays off until the item is the user's own import", imported.includes("$118.00") && imported.includes("80% of Collectr is $94.40"));

const src = readFileSync(new URL("../src/price-check.mjs", import.meta.url), "utf8");
t("verdicts stay blocked or needs a key", SOURCE_VERDICTS.collectr === "blocked" && SOURCE_VERDICTS.shiny === "blocked" && SOURCE_VERDICTS.ebaySold === "needs-a-key");
t("the fetch allowlist is empty", FETCH_ALLOWLIST.length === 0 && !/\bfetch\s*\(/.test(src));

const okRow = selfCheckItem({ id: "a", price: 10, date: "2026-12-01", source: "TCGplayer market" }, rules);
const badRow = selfCheckItem({ id: "b", price: null, date: "" }, rules);
t("a file row that matches is OK", okRow.status === "OK" && okRow.catchem === 10);
t("a file row with no price fails the check", badRow.status === "FAIL" && badRow.failures.includes("price is not on the file"));

if (fail) { console.log(fail + " failed"); process.exit(1); }
console.log("price check ok");
