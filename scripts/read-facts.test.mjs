// Read pages join the per-read facts file. Fixed fixture.
import { banGuard } from "../src/advice-rules.mjs";
// Whole pages carry code comments, so dashes are checked by their own assertion here.
const PAGE = { skipKinds: ["house"] };
import { readSheet, cleanTitle } from "../src/read-sheet.mjs";
import { historyChart } from "../src/history-chart.mjs";
let fail = 0;
const t = (n, c) => { if (c) console.log("ok  ", n); else { fail++; console.error("FAIL", n); } };
const read = { id: "backto-tcgcsv-1", name: "Misty's Psyduck - 193/182", set: "SV10: Destined Rivals", number: "193/182", tags: ["Illustration Rare"], prices: [{ amount: 84.45, source: "tcgplayer", label: "Near Mint", date: "" }] };
const facts = {
  id: "backto-tcgcsv-1", asOf: "2026-10-14",
  item: { kind: "single", price: 47.36, priceAsOf: "2026-10-14", rarity: "Illustration Rare", artist: "Okacheke", number: "193/182" },
  listings: { n: 12, date: "2026-10-14", prev: 10, prevDate: "2026-10-07", pct: 20, span: 7 },
  change: { d30: { pct: -22.3, from: "2026-09-14", to: "2026-10-14" }, y1: { pct: -30.8, from: "2025-10-09", to: "2026-10-14" } },
  range: { from: "2025-05-29", high: { price: 84.54, date: "2025-05-29" }, low: { price: 42.12, date: "2026-01-08" }, daysSinceHigh: 503, fromHighPct: -44, now: { price: 47.36, date: "2026-10-14" } },
  rank: { rank: 8, of: 244, set: "SV10: Destined Rivals" },
  gap: { tcg: 47.36, tcgDate: "2026-10-14", ebay: 50, ebayDate: "2026-10-14", diff: 2.64, pct: 5.6 },
  setMomentum: { pct: 0.6, from: "2026-09-14", to: "2026-10-14", set: "SV10: Destined Rivals", kind: "singles" },
  rarityBand: { n: 23, median: -21.2, up: 0, down: 23, from: "2026-09-14", to: "2026-10-14", set: "SV10: Destined Rivals", rarity: "Illustration Rare" },
  artistBand: { n: 71, median: -1.3, up: 27, down: 41, from: "2026-09-09", to: "2026-10-14", artist: "Okacheke" },
  variants: [{ name: "Normal", price: 41, asOf: "2026-10-14" }, { name: "Reverse Holofoil", price: 55, asOf: "2026-10-14" }],
  pattern: { rate: 25, base: 20.8, n: 3503, horizon: 7, keys: ["set_age=1_to_3y", "rotation_stage=previous"], asOf: "2026-10-14" },
  similar: [{ name: "Team Rocket's Mewtwo ex - 240/182", number: "240/182", price: 50.04, image: "/img/sv10/240", href: "/c/tcgcsv-2" }],
};
const h = readSheet(read, { facts, reads: [], rotation: { mark: "I", status: "Standard", asOf: "2026-08-24" } });
const cellOf = (html, label) => ((html.match(new RegExp('<th scope="row">' + label + '</th><td>([^<]*)</td>')) || [])[1] || "");
t("numbers table rows are fixed, in the stated order", (h.match(/<th scope="row">([^<]+)<\/th>/g) || []).map((x) => x.replace(/<[^>]+>/g, "")).join("|") === "Price|Change|Period|Start price|Start date|Listings counted|Median|Fee note|Chart");
t("listings counted with 7-day count change", cellOf(h, "Listings counted") === "12 on Oct 14, 2026. 7-day count change +20.0% (10 on Oct 7, 2026)");
t("listings and price windows are not repeated as chips", !h.includes("listings counted on Oct 14") && !h.includes("30-day price -22.3%"));
t("change, period and start date come from one window", cellOf(h, "Change") === "-22.3%" && cellOf(h, "Period") === "30 days" && cellOf(h, "Start date") === "Sep 14, 2026" && cellOf(h, "Start price") === "-" && cellOf(h, "Fee note") === "-");
t("eBay vs TCGplayer gap", h.includes("eBay ask $50.00 vs TCGplayer $47.36 (+5.6%)"));
t("the price shows once, dated, in the table; the sheet hero has no name or price", cellOf(h, "Price") === "$47.36, TCGplayer market, Oct 14, 2026" && (h.match(/\$47\.36, TCGplayer/g) || []).length === 1 && !h.includes("NM $47.36") && !h.includes("$84.45 TCGplayer") && !h.includes("<h2>"));
const withStart = readSheet({ ...read, startDate: "2026-09-14", endDate: "2026-10-14", windowDays: 30, changePct: -20, fromPrice: 100, price: 47.36 }, { facts, reads: [] });
t("with a start price the table shows it and a gross and net fee note at 13%", cellOf(withStart, "Start price") === "$100.00" && cellOf(withStart, "Fee note") === "At a 13% selling fee the move is -52.6% gross and -58.8% net. Fees vary by marketplace.");
const sealedFacts = { ...facts, item: { ...facts.item, kind: "sealed" }, gap: { tcg: 47.36, tcgDate: "2026-10-14", ebay: 50, ebayDate: "2026-10-13", ebayCount: 9, diff: 2.64, pct: 5.6 } };
t("Median shows only the sealed median ask, with its listing count and date", cellOf(readSheet({ ...read, kind: "sealed" }, { facts: sealedFacts, reads: [] }), "Median") === "$50.00 median eBay ask on Oct 13, 2026, middle price of 9 listings counted" && cellOf(h, "Median") === "-");
t("high, low, days since high, rank", h.includes("High $84.54 on May 29, 2025") && h.includes("503 days since the last high, now 44% under it") && h.includes("No. 8 of 244"));
t("percent facts are not scaled twice", h.includes("singles index +0.6%"));
const hRise = readSheet({ ...read, changePct: 5 }, { facts, reads: [], rotation: { mark: "I", status: "Standard", asOf: "2026-08-24" } });
t("pattern line hidden when it contradicts a falling read", !h.includes("more likely than usual") && !h.includes("Pattern track record"));
t("pattern shows rate vs base and n", hRise.includes("1.2x more likely than usual to rise and finish above the usual move within 7 days") && hRise.includes("25% of 3,503 past cases vs 20.8% for all items.") && hRise.includes("Why it matches: set 1 to 3 years old, previous era, still in Standard.") && hRise.includes("Our nightly files, Oct 14.") && !/\bright\b/i.test(hRise.replace(/<[^>]+>/g, " ")));
t("bands, variants, similar with thumbnail", h.includes("Rarity band") && h.includes("Artist band") && h.includes("Reverse Holofoil $55.00") && h.includes('src="/data/editor/tcg/sv10/240_hires.png"') && h.includes("Illustrated by Okacheke") && h.includes("rd-ph"));
t("rotation chip", h.includes("Mark I · Standard"));
t("clean title", cleanTitle("Misty's Psyduck - 193/182") === "Misty's Psyduck" && cleanTitle("Mew ex") === "Mew ex");
t("no em dash, no banned words in sheet text", !/[\u2014\u2013]/.test(h) && !banGuard("read-facts", null, PAGE).test(h.replace(/<[^>]+>/g, " ")));
t("facts for another read are ignored", !readSheet(read, { facts: { ...facts, id: "other" }, reads: [] }).includes("High and low"));
t("empty facts hide sections", !readSheet({ id: "x", name: "X" }, { facts: { id: "x" }, reads: [] }).includes('class="rd-card"'));
const chart = historyChart([["2026-10-01", 5, "n"], ["2026-10-03", 6, "n"]]);
t("no About this chart box", !chart.includes("About this chart") && !chart.includes("hc-about"));
t("tooltip names the source", chart.includes("srcOf(p)") || !chart.includes("<script"));
// Live sweep 2, Nov 25: "1 days since the last high" on /c/tcgcsv-98146.
{
  const { factCards } = await import("../src/read-sheet.mjs");
  const one = factCards({ range: { from: "2024-02-08", high: { price: 27.36, date: "2026-11-24" }, low: { price: 13.43, date: "2024-07-04" }, daysSinceHigh: 1, fromHighPct: -2.6, now: { price: 26.65, date: "2026-11-25" } } });
  t("one day since the last high is singular", one.range.includes("1 day since the last high") && !one.range.includes("1 days"));
}
if (fail) process.exit(1);
