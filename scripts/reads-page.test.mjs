// Reads note, Dec 2, 2026: read page copy, source once, fees, definitions, feed scroll, copy-fact pool, sealed similar.
import { readFileSync } from "node:fs";
import { renderFeed, renderDefinitions, DEFINITIONS, premiumFlagLine } from "../src/ui.mjs";
import { readSheet, factCards, readMove, patternContradicts, scanSrc } from "../src/read-sheet.mjs";
import { itemReadBlock } from "../src/item-read.mjs";
import { signalRowHtml } from "../src/signal-chips.mjs";
import { historyChart } from "../src/history-chart.mjs";

let fail = 0;
const t = (n, c) => { if (c) console.log("  ok ", n); else { fail++; console.error("  FAIL", n); } };

const src = readFileSync(new URL("../src/ui.mjs", import.meta.url), "utf8");
const code = src.slice(src.indexOf("const NUM_LABELS="), src.indexOf("function productIdOf(card){"));
const html = (s) => String(s ?? "");
const money = (n) => (Number(n) > 0 ? "$" + Number(n).toFixed(2) : "");
const { numbersBlock } = new Function("html", "money", code + "\nreturn { numbersBlock: numbersBlock };")(html, money);

// Numbers block: labelled start price row with its date, one plain source, price lag, fee note, definitions link.
const card = { id: "high-tcgcsv-1", readKind: "high", fromPrice: 449.54, toPrice: 3010.39, price: 3010.39, startDate: "2025-12-04", endDate: "2026-12-02", asOf: "2026-12-02",
  source: "TCGplayer market (tcgcsv daily archive and our nightly days), Dec 4, 2025 and Dec 2", sourceLine: "tcgcsv-1", take: "dip" };
const nb = numbersBlock(card);
const onReadPage = new Function("html", "money", 'const pageMode = "read";\n' + code + "\nreturn { numbersBlock: numbersBlock };")(html, money);
const rb = onReadPage.numbersBlock(card);
t("on a read page the client block leaves price, start, fee note and source to the numbers table", !rb.includes("Start price") && !rb.includes("End price") && !rb.includes("fee-note") && !rb.includes("source-line") && !rb.includes("The numbers"));
t("on a read page the card does not repeat the price row", /function priceRow\(card\)\{\s*\/\/[^\n]*\n\s*if\(typeof pageMode!=="undefined" && pageMode==="read"\) return "";/.test(src));
t("start price row is labelled with its date", nb.includes("<b>Start price</b> $449.54") && nb.includes("Dec 4, 2025") && nb.includes("<b>End price</b> $3,010.39") && nb.includes("Dec 2, 2026"));
t("no ISO dates and no separate start or end date rows when both prices show", !/\d{4}-\d{2}-\d{2}/.test(nb.replace(/data-[a-z-]+="[^"]*"/g, "")) && !nb.includes("<b>Start date</b>") && !nb.includes("<b>End date</b>"));
t("source shown once in plain words, with the price lag", (nb.match(/class="source-line"/g) || []).length === 1 && nb.includes("Source: TCGplayer market prices, published the day before the date shown.") && nb.includes("published the day before the date shown") && !/tcgcsv/i.test(nb));
t("fee note gives gross and net at 13%", nb.includes("13% selling fee") && nb.includes("+569.7% gross") && /\+\d+\.\d% net/.test(nb));
t("numbers block links to the definitions page", nb.includes('href="/definitions"'));
t("the take note is gone", !nb.includes("A take is our read of the numbers, not advice.") && !nb.includes("take-foot"));
const noStart = numbersBlock({ ...card, fromPrice: undefined, startPrice: undefined, toPrice: undefined });
t("no start price: date row is shown in words, never an invented price", noStart.includes("<b>Start date</b> Dec 4, 2025") && !noStart.includes("<b>Start price</b>") && !noStart.includes("selling fee"));

// Definitions page.
const defs = renderDefinitions("stamp", {});
for (const term of ["Listings counted", "High and low on file", "Set index", "Chain-linked", "Usual premium", "Usual move", "Cooling", "Data on file bars"]) t(`definitions page defines ${term}`, defs.includes(term));
t("definitions page: no em or en dash, no advice words", !/[\u2014\u2013]/.test(defs) && !/\b(buy now|should buy|hidden gem|No data)\b/i.test(defs) && DEFINITIONS.length >= 8);
t("a tied high is dated the first day, not the most recent", defs.includes("the low and the high are each dated the first day that price was reached") && !defs.includes("most recent day"));

// Read sheet: single, sealed, pattern contradiction.
const facts = {
  id: "high-tcgcsv-1", asOf: "2026-12-02",
  item: { kind: "single", price: 3010.39, priceAsOf: "2026-12-02", rarity: "Ultra Rare", artist: "Toyste Beach", number: "134/135" },
  range: { from: "2025-12-04", high: { price: 3010.39, date: "2026-12-02" }, low: { price: 103.71, date: "2024-07-25" }, daysSinceHigh: 0, fromHighPct: 0, now: { price: 3010.39, date: "2026-12-02" } },
  pattern: { rate: 32.2, base: 19.9, n: 2517, horizon: 7, keys: ["set_age=under_90d"], asOf: "2026-12-02" },
  similar: [{ name: "Blastoise", number: "137/135", price: 1099.98, image: "/img/bw8/137", href: "/c/tcgcsv-2" }],
};
const sheet = readSheet({ id: "high-tcgcsv-1", name: "Lugia", set: "Plasma Storm" }, { facts, reads: [] });
t("artist is labelled", sheet.includes("Illustrated by Toyste Beach"));
t("high and low heading carries both years", sheet.includes("High and low, Dec 4, 2025 to Dec 2, 2026"));
t("every read carries the price lag and the definitions link, and no take note", sheet.includes("published the day before the date shown") && !sheet.includes("A take is our read of the numbers, not advice.") && sheet.includes('href="/definitions"'));
t("similar card pictures use the served path and a tidy fallback tile", sheet.includes("/data/editor/tcg/bw8/137_hires.png") && sheet.includes("rd-ph") && scanSrc("/img/bw8/137") === "/data/editor/tcg/bw8/137_hires.png" && scanSrc("https://x.test/a.png") === "https://x.test/a.png");
t("a rising read keeps the pattern with its definition", sheet.includes("Pattern track record") && sheet.includes("This describes a group, not this product."));
const fallSheet = readSheet({ id: "high-tcgcsv-1", name: "Lugia", set: "Plasma Storm", changePct: -41.2 }, { facts, reads: [] });
t("a falling read hides a rise pattern", !fallSheet.includes("Pattern track record") && !fallSheet.includes("more likely than usual"));
t("readMove and patternContradicts", readMove({ changePct: -3 }, {}) === -3 && readMove({}, { change: { d30: { pct: 4 } } }) === 4 && patternContradicts("up", -1) && !patternContradicts("up", 2) && patternContradicts("down", 2) && !patternContradicts("up", null));
const sealedFacts = { ...facts, kind: "sealed", item: { kind: "sealed", price: 422.86, priceAsOf: "2026-12-02" }, similar: [
  { name: "Box A", number: "", price: 300, image: "https://tcgplayer-cdn.tcgplayer.com/product/1_in_400x400.jpg", href: "/p/tcgcsv-3" },
  { name: "Card", number: "012/100", price: 10, image: "/img/x1/12", href: "/c/tcgcsv-4" } ] };
const sealedSheet = readSheet({ id: "high-tcgcsv-1", name: "Case", set: "ME", kind: "sealed" }, { facts: sealedFacts, reads: [] });
t("sealed similar says products, shows price and picture, no card number, no cards", sealedSheet.includes("Similar products by price in this set") && sealedSheet.includes("Box A") && sealedSheet.includes("$300.00") && !sealedSheet.includes("012/100") && !sealedSheet.includes("Similar cards"));
const noPeers = readSheet({ id: "z", name: "Case", set: "ME: 30th Celebration", kind: "sealed" }, { facts: null, reads: [{ id: "y", name: "A Card 157/128", set: "ME: 30th Celebration", number: "157/128", price: 3, image: "/img/me/157", href: "/c/y" }] });
t("a sealed read never borrows a single card as similar", !noPeers.includes("157/128") && !noPeers.includes("Similar"));

// Card and sealed pages use the same chips, in the same order.
const row = { item: { id: "tcgcsv-1", kind: "single", price: 10, priceAsOf: "2026-12-02" }, change: { d7: { pct: 1, from: "2026-11-25", to: "2026-12-02" }, d30: { pct: 2, from: "2026-11-02", to: "2026-12-02" } }, listings: { n: 1, date: "2026-12-01", prev: 2, prevDate: "2026-11-24", pct: -50, span: 7 }, rotation: { mark: "J", status: "Standard", asOf: "2026-12-01" } };
const block = itemReadBlock(row);
const order = ["Listings counted", "Mark J"].map((x) => block.indexOf(x));
t("card page: listings counted in the table, count change labelled, rotation chip after it", order.every((x) => x >= 0) && order.every((x, i) => i === 0 || x > order[i - 1]) && block.includes("1 on Dec 1, 2026. 7-day count change -50.0% (2 on Nov 24, 2026)") && block.includes('href="/definitions"'));
t("card page says the source once", (block.match(/Source: /g) || []).length === 1);

// Data on file bars say how many bars out of how many, with a label.
const bars = signalRowHtml({ tiles: { data: { bars: 3, of: 5, prices: 118, recent: 27, since: "2024-02-08", through: "2026-12-02", span: "3 yrs", source: "TCGplayer market" } } });
t("data on file bars are labelled N of 5", bars.includes("Data on file") && bars.includes("3 of 5 bars") && bars.includes("118 prices on file"));

// The premium pill carries a plain legend and links to its definition.
const pill = premiumFlagLine({ premiumFlag: "below" });
t("premium pill has a legend and a definitions link", pill.includes("Below its usual premium") && pill.includes("compared with its own usual price") && pill.includes('href="/definitions#usual-premium"') && defs.includes('id="usual-premium"'));

// Feed: no scroll-driven advance; copy-fact pool hidden and one fact per read.
t("wheel scrolling no longer advances the feed", !src.includes('addEventListener("wheel"') && !src.includes("wheelAt"));
t("arrow keys and swipe stay as explicit moves", src.includes('ev.key!=="ArrowLeft"') && src.includes("stepRead(dx<0?1:-1)"));
const mk = (id, name) => ({ id, name, href: `/c/${id}`, price: 10, source: "TCGplayer market", asOf: "2026-12-02", readKind: "high", headline: name, path: name });
const feed = renderFeed({ asOf: "2026-12-02", reads: [mk("a-1", "Alpha"), mk("b-2", "Beta")] }, "a-1", "stamp", { page: "read" });
t("copy-fact pool is hidden", /id="copy-fact-pool" hidden/.test(feed));
t("an opened read has one copy-fact row in the pool, not two", (feed.match(/data-fact-for="a-1"/g) || []).length === 1);
t("poll shows the number of votes", src.includes('" votes"') && src.includes('" so far"') && src.includes('+" votes so far"') === false);

t("the flagged line gives its date in words", src.includes('const on=dayWords(f.on)||String(f.on||"")') && !src.includes('return "Flagged "+html(f.on)'));
t("copy-fact pool waits for the page before placing facts (the feed host is created after the pool)", /id="copy-fact-pool"[\s\S]*document\.addEventListener\("DOMContentLoaded",init\)/.test(feed));
const idx = readFileSync(new URL("../src/index.mjs", import.meta.url), "utf8");
t("a product with no read block still gets the price lag and definitions link", idx.includes("item-read-foot") && idx.includes("READ_FOOT"));
const chartHtml = historyChart([["2024-02-08", 100], ["2024-03-01", 120], ["2026-12-02", 3000]], { unit: "$" });
t("chart summary uses words for dates, never ISO", (/Price from Feb 8, 2024 to Dec 2, 2026\./.test(chartHtml) && !/class="hc-sum">[^<]*\d{4}-\d{2}-\d{2}/.test(chartHtml)));

if (fail) process.exit(1); else console.log("reads page ok");
