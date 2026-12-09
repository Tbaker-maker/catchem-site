// Stage 2, Collection visual rebuild. The page leads with an overview: a big
// total, a value over time chart built from the same dated price history the
// moves come from, then one search bar, then the saved items as a visual
// grid with an All / Sealed / Singles switch and a per-item breakdown. The
// sign-in line is quiet text, not a button block. Fixture rows only.
import { signSession } from "../src/quota.mjs";
import { handleMe, renderCollection, portfolioSeries } from "../src/member.mjs";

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
  "listings-counted.json": { asOf: PRICE_DAY, products: [{ id: "tcgcsv-712099", listingsCounted: 87 }] },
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

// Shell: the first screen is the overview, not the sign-in line or the forms.
const shell = renderCollection("");
t("the overview leads the page", shell.indexOf('id="overview-h"') > -1
  && shell.indexOf('id="total"') < shell.indexOf('id="add-form"')
  && shell.indexOf('id="add-form"') < shell.indexOf('id="saved"')
  && shell.indexOf('id="saved"') < shell.indexOf('id="goal-h"'));
t("the total is the big first read", shell.includes('id="total" class="big-total"'));
t("the value over time chart has a home at the top", shell.includes('id="chart"') && shell.includes('id="chart-body"') && shell.includes("Value over time") && shell.includes('id="chart-note"'));
t("the sign-in line is quiet text, not a button block", shell.includes('id="sign-picks" class="sign-quiet"') && !shell.includes('class="tap sign-line"') && shell.includes("Sign in with Discord to save your picks. Free."));
t("the saved view has an All, Sealed, Singles switch", shell.includes('data-kind-filter="all"') && shell.includes('data-kind-filter="sealed"') && shell.includes('data-kind-filter="single"'));
t("the client paints the chart, the breakdown and the thin flag", shell.includes("function paintChart") && shell.includes("function breakdownHtml") && shell.includes("function isThin") && shell.includes("catchemMount"));
t("the grid is the default saved layout", shell.includes('localStorage.getItem("catchem-saved-layout")==="list"?"list":"grid"'));
t("no dashes sneak into the new shell", !/[—–]/.test(shell));

// Series: the /api/me payload carries the collection over time, built from
// the same price history as the moves, and it agrees with the total.
const secret = "collection-stage2-secret";
const store = mem();
await store.put("collection:d:7", JSON.stringify(STALE));
const env = { SESSION_SECRET: secret, FEED_KV: store };
const cookie = "ce_session=" + encodeURIComponent(await signSession({ sub: "d:7", premium: false, name: "Blu", avatar: "abc" }, secret));
const payload = await (await handleMe(new Request("https://catchemtcg.com/api/me", { headers: { cookie } }), env)).json();
const series = payload.series || {};
const points = series.points || [];
t("the payload carries a value series", Array.isArray(series.points) && points.length === 4, JSON.stringify(series));
t("the series covers only the rows with history on file", series.covered === 2, "covered=" + series.covered);
t("the series runs from the first dated price to the price file day", series.from === "2026-09-09" && series.to === PRICE_DAY, series.from + ".." + series.to);
t("a row joins the series on its first dated price, not before", points[0] && points[0][0] === "2026-09-09" && points[0][1] === 140, JSON.stringify(points[0]));
t("the sealed box joins at its own first date, times its quantity", points[2] && points[2][0] === "2026-12-01" && points[2][1] === 185, JSON.stringify(points[2]));
t("the last series point is the same total the page shows", points[3] && points[3][1] === 201.33 && payload.summary.value === 201.33, JSON.stringify(points[3]));
t("no history on file means no series, not a drawn guess", portfolioSeries([{ id: "tcgcsv-1", price: 10, qty: 1 }], new Map()) === null);

if (fail) process.exit(1);
console.log("collection-stage2: all ok");
