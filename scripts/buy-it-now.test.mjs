import { buyItNowLine, compareBuyRank } from "../src/buy-it-now.mjs";
import { renderCard } from "../src/ui.mjs";

let fail = 0;
const t = (name, ok) => { console.log(`${ok ? "  ok " : "  FAIL"} ${name}`); if (!ok) fail++; };

const row = { price: 12.99, shipping: 2, total: 14.99, url: "https://www.ebay.com/itm/12", date: "2026-12-04", listingsCounted: 56 };
t("the line shows the price plus shipping split", buyItNowLine(row, "2026-12-04") === "Cheapest Buy It Now on eBay: $12.99 + $2.00 shipping = $14.99, dated Dec 4, 56 listings counted");
t("a stale date hides the line", buyItNowLine(row, "2026-12-05") === "");
t("a total that is not price plus shipping hides the line", buyItNowLine({ ...row, total: 20 }, "2026-12-04") === "");
t("no qualifying row hides the line", buyItNowLine(null, "2026-12-04") === "" && buyItNowLine({ ...row, listingsCounted: 0 }, "2026-12-04") === "");

const lowPrice = { price: 10, buyItNow: { price: 10, shipping: 8, total: 18 } };
const lowTotal = { price: 12, buyItNow: { price: 12, shipping: 0, total: 12 } };
t("buy list sort uses total, not the item price", [lowPrice, lowTotal].sort(compareBuyRank)[0] === lowTotal);

const card = {
  id: "tcgcsv-1", name: "Test Card", kind: "single", set: "Test", price: 5, asOf: "2026-12-04",
  source: "TCGplayer market", hist: [["2026-12-03", 4], ["2026-12-04", 5]],
};
const page = renderCard(card, "stamp", { buyItNow: row, today: "2026-12-04" });
t("the card page shows the split", page.includes("Cheapest Buy It Now on eBay: $12.99 + $2.00 shipping = $14.99, dated Dec 4, 56 listings counted"));
t("a card page with no row hides the line", !renderCard(card, "stamp", { today: "2026-12-04" }).includes("Cheapest Buy It Now"));
const sealed = renderCard({ ...card, id: "tcgcsv-2", name: "Test Box", kind: "sealed" }, "stamp", { buyItNow: row, today: "2026-12-04" });
const line = (sealed.match(/<p class="bin-line"[^>]*>[\s\S]*?<\/p>/) || [""])[0];
t("sealed line has no condition and says listings counted", line.includes("listings counted") && !/\b(NM|Near Mint|Condition|sold)\b/i.test(line));
t("the line fits a narrow price block", line.includes("overflow-wrap:anywhere") && line.includes("max-width:100%"));
t("no em or en dashes", !/[\u2014\u2013]/.test(page + sealed + buyItNowLine(row, "2026-12-04")));

if (fail) process.exit(1);
console.log("buy it now line ok");
