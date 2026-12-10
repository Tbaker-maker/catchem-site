// Stage 2, Collection visual revamp. The overview chart and the per-item
// breakdown read the same published price buckets the stage 1 payload reads,
// so the chart total on the last day equals the payload total, the breakdown
// moves equal the payload moves, and the shell leads with the product, not
// with sign-in. Fixture rows only; the price file below is the only source.
import { readFileSync } from "node:fs";
import { signSession } from "../src/quota.mjs";
import { resetJsonCache } from "../src/data.mjs";
import { handleMe, handleCollectionSeries, handleCollectionItem, renderCollection } from "../src/member.mjs";

let fail = 0;
const t = (name, ok, detail) => {
  console.log((ok ? "ok   " : "FAIL ") + name);
  if (!ok) {
    fail++;
    console.log("::error::collection-stage2 " + name + (detail ? " " + detail : ""));
  }
};

const PRICE_DAY = "2026-12-08";
const STALE_DAY = "2026-12-02";

const bucket73 = JSON.stringify([
  {
    id: "tcgcsv-223073", name: "Charizard VMAX (Secret)", kind: "single", price: 160.33, asOf: PRICE_DAY,
    hist: [["2026-09-09", 140], ["2026-11-08", 150], ["2026-12-01", 145], ["2026-12-08", 160.33]],
  },
]);
const bucket99 = JSON.stringify([
  {
    id: "tcgcsv-712099", name: "Champion's Path Elite Trainer Box", kind: "sealed", price: 20.5, asOf: PRICE_DAY,
    hist: [["2026-12-01", 20], ["2026-12-08", 20.5]],
  },
]);
const FILES = {
  "counts.json": { asOf: PRICE_DAY, source: "TCGplayer market", updatedAt: "2026-12-08T08:00:00Z" },
  "search-lite.json": [["tcgcsv-223073", "Charizard VMAX (Secret)", "Champion's Path", "093/073", "", "single", 160.33]],
  "listings-counted.json": { asOf: PRICE_DAY, products: [{ id: "tcgcsv-712099", listingsCounted: { n: 87, date: "2026-12-07", prev: { n: 85, date: "2026-12-06" } } }] },
  "catalogue-images.json": { images: {} },
  "buckets/73.json": bucket73,
  "buckets/99.json": bucket99,
};
const dataFetch = async (url) => {
  const rel = (String(url).split("/research/assets/public/")[1] || "").split("?")[0];
  if (Object.prototype.hasOwnProperty.call(FILES, rel)) {
    const body = FILES[rel];
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  }
  return new Response("no", { status: 404 });
};
globalThis.fetch = dataFetch;

function mem() {
  const box = new Map();
  return {
    async get(key, type) {
      if (!box.has(key)) return null;
      const value = box.get(key);
      return type === "json" ? JSON.parse(value) : value;
    },
    async put(key, value) { box.set(key, String(value)); },
    async delete(key) { box.delete(key); },
  };
}

const STALE = [
  { id: "tcgcsv-223073", name: "Charizard VMAX (Secret)", kind: "single", condition: "NM", qty: 1, price: 165.47, asOf: STALE_DAY, source: "TCGplayer market price", change7: 99, change30: 99, change90: 99, listings: null, listingsAsOf: "", set: "Champion's Path", setSlug: "", num: "093/073", href: "/c/tcgcsv-223073" },
  { id: "tcgcsv-712099", name: "Champion's Path Elite Trainer Box", kind: "sealed", condition: null, qty: 2, price: 10, asOf: STALE_DAY, source: "TCGplayer market price", change7: -50, change30: null, change90: null, listings: 3, listingsAsOf: STALE_DAY, set: "Champion's Path", setSlug: "", num: "", href: "/p/tcgcsv-712099" },
  { id: "tcgcsv-999999", name: "Ghost Card", kind: "single", condition: "NM", qty: 1, price: 50, asOf: STALE_DAY, source: "TCGplayer market price", change7: 5, change30: 5, change90: 5, listings: null, listingsAsOf: "", set: "Nowhere", setSlug: "", num: "", href: "/c/tcgcsv-999999" },
];

const secret = "collection-stage2-secret";
const store = mem();
await store.put("collection:d:7", JSON.stringify(STALE));
const env = { SESSION_SECRET: secret, FEED_KV: store };
const cookie = "ce_session=" + encodeURIComponent(await signSession({ sub: "d:7", premium: false, name: "Blu", avatar: "abc" }, secret));

resetJsonCache();
const me = await (await handleMe(new Request("https://catchemtcg.com/api/me", { headers: { cookie } }), env)).json();
const byId = Object.fromEntries((me.collection || []).map((row) => [row.id, row]));
t("payload rows carry their price history depth", byId["tcgcsv-223073"]?.histPoints === 4 && byId["tcgcsv-712099"]?.histPoints === 2,
  "h73=" + byId["tcgcsv-223073"]?.histPoints + " h99=" + byId["tcgcsv-712099"]?.histPoints);
t("a row with no price file has zero history points", byId["tcgcsv-999999"]?.histPoints === 0, "h=" + byId["tcgcsv-999999"]?.histPoints);

// The portfolio series: one line built from the same bucket histories.
const seriesRes = await handleCollectionSeries(new Request("https://catchemtcg.com/api/collection/series", {
  method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ rows: [{ id: "tcgcsv-223073", qty: 1 }, { id: "tcgcsv-712099", qty: 2 }, { id: "tcgcsv-999999", qty: 1 }] }),
}), dataFetch);
const series = await seriesRes.json();
t("series covers the days the price file covers", series.ok === true && series.from === "2026-09-09" && series.to === PRICE_DAY && series.points.length === 4,
  JSON.stringify(series.points || []));
t("series starts before the sealed item has a price", series.points?.[0]?.[1] === 140, "first=" + JSON.stringify(series.points?.[0] || null));
t("series carries each holding forward at its quantity", series.points?.[2]?.[1] === 185, "third=" + JSON.stringify(series.points?.[2] || null));
t("series last day equals the payload total", series.points?.[3]?.[1] === 201.33 && me.summary?.value === 201.33,
  "last=" + JSON.stringify(series.points?.[3] || null) + " total=" + me.summary?.value);
t("series counts only holdings with history", series.priced === 2, "priced=" + series.priced);
const emptySeries = await (await handleCollectionSeries(new Request("https://catchemtcg.com/api/collection/series", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ rows: [] }),
}), dataFetch)).json();
t("an empty collection has an empty series", emptySeries.ok === true && emptySeries.points.length === 0);

// The per-item breakdown: the same history, read one item at a time.
const detail = await (await handleCollectionItem(new Request("https://catchemtcg.com/api/collection/item?id=tcgcsv-223073"), dataFetch)).json();
t("breakdown returns the item history", detail.ok === true && detail.points === 4 && detail.from === "2026-09-09" && detail.to === PRICE_DAY);
t("breakdown moves match the payload moves", detail.facts?.change7 === 10.6 && detail.facts?.change30 === 6.9 && detail.facts?.change90 === 14.5,
  "c7=" + detail.facts?.change7 + " c30=" + detail.facts?.change30 + " c90=" + detail.facts?.change90);
t("breakdown high and low come from the same history", detail.facts?.high === 160.33 && detail.facts?.highOn === PRICE_DAY && detail.facts?.low === 140 && detail.facts?.lowOn === "2026-09-09",
  JSON.stringify(detail.facts || null));
t("a single carries no listings line", detail.listings === null);
const sealedDetail = await (await handleCollectionItem(new Request("https://catchemtcg.com/api/collection/item?id=tcgcsv-712099"), dataFetch)).json();
t("sealed breakdown carries listings counted with the product's own date", sealedDetail.listings === 87 && sealedDetail.listingsAsOf === "2026-12-07",
  "listings=" + sealedDetail.listings + " at " + sealedDetail.listingsAsOf);
const badItem = await handleCollectionItem(new Request("https://catchemtcg.com/api/collection/item?id=nope"), dataFetch);
t("a bad item id is a 404, not a made up breakdown", badItem.status === 404);

// The shell: product first, sign-in quiet, chart and grid chrome present.
const shell = renderCollection("");
const h1At = shell.indexOf("<h1>My collection</h1>");
const ledeAt = shell.indexOf('<p class="col-lede">');
const signAt = shell.indexOf('id="sign-picks"');
const ovwAt = shell.indexOf('id="ovw-h"');
t("the header leads with the product, sign-in sits below the overview", h1At > 0 && ledeAt > h1At && ovwAt > ledeAt && signAt > ovwAt);
const pcAt = shell.indexOf('class="pc-ledger"');
t("the price check panel stays off the collection page", pcAt === -1);
t("the lede is a hook, not the old explainer", shell.includes("Know exactly what your collection is doing.") && !shell.includes("tracked together in one place"));
t("no disclaimer lines render on the page", !shell.includes("A take is our read of the numbers, not advice.") && !shell.includes("Not financial advice.") && !shell.includes("listings are counted as listings, not sales"));
t("the old form-like header line is gone", !shell.includes("Pick one goal. Your score and Morning Brief follow it."));
t("overview carries the big total and the chart", shell.includes('id="total" class="ovw-total"') && shell.includes('id="chart-svg"') && shell.includes('data-range="90"') && shell.includes("Value over time"));
t("the sample banner is in the overview, hidden until the preview loads", shell.includes('id="sample-banner" class="sample-banner" hidden') && shell.includes("Sample collection."));
t("the grid, kind switch and count line are on the page", shell.includes('id="saved-count"') && shell.includes('data-kfilter="sealed"') && shell.includes('data-kfilter="single"') && shell.includes("Your collection"));
t("add controls stay folded until a hit is picked", shell.includes('id="add-controls" hidden') && shell.includes("Set filter"));
t("the client wires the chart, the filter and the breakdown", shell.includes("/api/collection/series") && shell.includes("/api/collection/item?id=") && shell.includes("startPreview") && shell.includes("toggleDetail"));
t("stage 2 copy keeps the rules", !/[\u2014\u2013]/.test(shell) && !shell.includes("No data") && !shell.includes("hidden gem"));
const source = readFileSync(new URL("../src/member.mjs", import.meta.url), "utf8");
t("no second price source crept back in", !source.includes("withLivePrices") && !source.includes("paint.asked"));

if (fail) { console.log("collection-stage2: " + fail + " failed"); process.exit(1); }
console.log("collection-stage2 tests passed");
