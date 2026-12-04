import { banGuard } from "../src/advice-rules.mjs";
// Whole pages carry code comments, so dashes are checked by their own assertion here.
const PAGE = { skipKinds: ["house"] };
// Sealed page: eBay ask and Rip value only when the file has them.
import { renderCard } from "../src/ui.mjs";

let fail = 0;
const t = (name, cond) => { console.log(`${cond ? "  ok " : "  FAIL"} ${name}`); if (!cond) fail++; };
const BANNED = banGuard("sealed-deep", /\b(supply)\b/i, PAGE);

const card = {
  id: "tcgcsv-2",
  name: "Phantasmal Flames Elite Trainer Box",
  kind: "sealed",
  set: "Phantasmal Flames",
  price: 80,
  asOf: "2026-10-13",
  source: "TCGplayer market",
  hist: [["2026-10-01", 70], ["2026-10-13", 80]],
};
const html = renderCard(card, "stamp", {
  ebayAsk: { amount: 159.99, count: 40, asOf: "2026-10-13", tcgListed: 140, tcgMarket: 80, cheapest: { price: 149.5, url: "https://www.ebay.com/itm/149" } },
  rip: { contentsEV: 20.03, roiPct: 36.3, beatChance: 100, sims: 10000, median: 17.05, priceSource: "TCGplayer market", asOf: "2026-10-13", sampleSize: 400, rateSource: "Example tally", rateAsOf: "2026-10-12" },
  listingSeries: [
    { date: "2026-10-12", listingCount: 40 },
    { date: "2026-10-13", listingCount: 30 },
  ],
});
t("eBay ask keeps the median and the date", html.includes("<dt>Median ask</dt>") && html.includes("$159.99") && html.includes("Middle price of 40 eBay listings counted") && html.includes("Oct 13, 2026") && html.includes("Cheapest real listing") && html.includes("TCGplayer listed median") && html.includes("Middle price of TCGplayer listings") && html.includes("recent TCGplayer sales") && !html.includes("<dt>Ask</dt>") && !html.includes("ebay-browse-api"));
t("rip value uses the file fields", html.includes("Estimated rip value") && html.includes("Average pull value") && html.includes("$20.03") && html.includes("Gross") && html.includes("36.3%") && html.includes("After 13% fees") && html.includes("18.6%") && html.includes("Chance an opening beats the price") && html.includes("10,000 of 10,000 simulated openings") && html.includes("TCGplayer market, Oct 13, 2026") && !html.includes(">100%<") && html.includes("Typical opening") && html.includes("$17.05") && html.includes("400 packs") && !html.includes(">ROI<"));
t("listings counted chart stays", html.includes("eBay listings counted") && html.includes("30 listings counted"));
const bare = renderCard(card, "stamp", {});
t("missing ask and rip stay off", !bare.includes("eBay ask $") && !bare.includes("Median ask") && !bare.includes("<h2>Rip value</h2>"));
const single = renderCard({ ...card, kind: "single", hist: [["2026-10-01", 70], ["2026-10-13", 80]] }, "stamp", {
  ebayAsk: { amount: 10, asOf: "2026-10-13", source: "ebay-browse-api" },
  rip: { contentsEV: 5, roiPct: 1, beatChance: 2, median: 4, asOf: "2026-10-13" },
});
t("a single does not take the sealed rip block", !single.includes("<h2>Rip value</h2>") && !single.includes('id="rip"') && !single.includes("eBay ask $"));
// Condition is a single-card idea. A sealed page never asks for one or talks about one.
const sealedText = html.replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<script[\s\S]*?<\/script>/g, " ");
t("a sealed page has no condition field or condition line", !/name="condition"/.test(html) && !/\bcondition\b/i.test(sealedText.replace(/<[^>]+>/g, " ")) && !/\b(NM|Near Mint)\b/.test(sealedText.replace(/<[^>]+>/g, " ")) && html.includes('id="paid-form"'));
const singleText = single.replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<script[\s\S]*?<\/script>/g, " ");
t("a single keeps its form and its condition field", singleText.includes('id="paid-form"') && /name="condition"/.test(singleText));
const main = (html.slice(html.indexOf("<main"), html.lastIndexOf("</main>"))).replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ");
t("sealed deep copy stays clean", !/[\u2014\u2013]/.test(html) && !BANNED.test(main) && !/No data/i.test(main));

if (fail) { console.log(`${fail} failed`); process.exit(1); }
console.log("sealed deep ok");
