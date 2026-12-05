import { readFileSync } from "node:fs";
import { BUY_IT_NOW_PUBLIC, buyItNowLine, compareBuyRank } from "../src/buy-it-now.mjs";
import { renderCard } from "../src/ui.mjs";

let fail = 0;
const t = (name, ok) => { console.log(`${ok ? "  ok " : "  FAIL"} ${name}`); if (!ok) fail++; };

const row = { price: 12.99, shipping: 2, total: 14.99, url: "https://www.ebay.com/itm/12", date: "2026-12-04", listingsCounted: 56 };
t("the public flag is off", BUY_IT_NOW_PUBLIC === false);
t("the line stays hidden while the flag is off", buyItNowLine(row, "2026-12-04") === "");
t("the line shows the price plus shipping split when the flag is on", buyItNowLine(row, "2026-12-04", { on: true }) === "Cheapest Buy It Now on eBay: $12.99 + $2.00 shipping = $14.99, dated Dec 4, 56 listings counted");
t("a stale date hides the line", buyItNowLine(row, "2026-12-05", { on: true }) === "");
t("a total that is not price plus shipping hides the line", buyItNowLine({ ...row, total: 20 }, "2026-12-04", { on: true }) === "");
t("no qualifying row hides the line", buyItNowLine(null, "2026-12-04", { on: true }) === "" && buyItNowLine({ ...row, listingsCounted: 0 }, "2026-12-04", { on: true }) === "");

const lowPrice = { price: 10, buyItNow: { price: 10, shipping: 8, total: 18 } };
const lowTotal = { price: 12, buyItNow: { price: 12, shipping: 0, total: 12 } };
t("buy list sort stays on market price while the flag is off", [lowPrice, lowTotal].sort(compareBuyRank)[0] === lowPrice);
t("buy list sort uses total when the flag is on", [lowPrice, lowTotal].sort((a, b) => compareBuyRank(a, b, { on: true }))[0] === lowTotal);

const card = {
  id: "tcgcsv-1", name: "Test Card", kind: "single", set: "Test", price: 5, asOf: "2026-12-04",
  source: "TCGplayer market", hist: [["2026-12-03", 4], ["2026-12-04", 5]],
};
const page = renderCard(card, "stamp", { buyItNow: row, today: "2026-12-04" });
t("the card page renders nothing while the flag is off", !page.includes("Cheapest Buy It Now") && !page.includes("bin-line"));
t("a card page with no row hides the line", !renderCard(card, "stamp", { today: "2026-12-04" }).includes("Cheapest Buy It Now"));
const sealed = renderCard({ ...card, id: "tcgcsv-2", name: "Test Box", kind: "sealed" }, "stamp", { buyItNow: row, today: "2026-12-04" });
t("sealed page renders nothing and has no condition line", !sealed.includes("Cheapest Buy It Now") && !sealed.includes("bin-line"));
const uiSrc = readFileSync(new URL("../src/ui.mjs", import.meta.url), "utf8");
const start = uiSrc.indexOf("function buyLineHtml");
const buyFn = uiSrc.slice(start, uiSrc.indexOf("function ebayAskLine", start));
t("the line template has no condition label", buyFn.includes("buyItNowLine") && buyFn.includes("bin-line") && !/\b(NM|Near Mint|Condition|sold)\b/.test(buyFn));
t("the line template fits a narrow price block", buyFn.includes("overflow-wrap:anywhere") && buyFn.includes("max-width:100%"));
const indexSrc = readFileSync(new URL("../src/index.mjs", import.meta.url), "utf8");
const fetchSrc = indexSrc.slice(indexSrc.indexOf("if (BUY_IT_NOW_PUBLIC)"), indexSrc.indexOf("if (BUY_IT_NOW_PUBLIC)") + 280);
t("the page does not fetch the file while the flag is off", indexSrc.includes("if (BUY_IT_NOW_PUBLIC)") && fetchSrc.includes("buy-it-now.json"));
const onLine = buyItNowLine(row, "2026-12-04", { on: true });
t("the on sentence says listings counted and has no condition", onLine.includes("listings counted") && !/\b(NM|Near Mint|Condition|sold)\b/i.test(onLine));
t("no em or en dashes", !/[\u2014\u2013]/.test(page + sealed + onLine + buyFn + indexSrc.slice(indexSrc.indexOf("BUY_IT_NOW_PUBLIC"), indexSrc.indexOf("BUY_IT_NOW_PUBLIC") + 400)));

if (fail) process.exit(1);
console.log("buy it now line ok");
