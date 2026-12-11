import { pageKind, renderPath } from "../src/index.mjs";
import entry from "../src/site-entry.mjs";
import { resetJsonCache } from "../src/data.mjs";
import { catalogRows, renderExplore, loadExploreRows, PAGE_SIZE } from "../src/explorer.mjs";

let fail = 0;
let pass = 0;
const t = (name, cond) => {
  console.log(`${cond ? "  ok " : "  FAIL"} ${name}`);
  if (cond) pass++;
  else fail++;
};

const rows = [
  { kind: "set", name: "Base Set", source: "TCGplayer market", date: "1999-01-09", dateKind: "released", priceAsOf: "2026-11-01", detail: "Original" },
  { kind: "single", name: "Pikachu", source: "TCGplayer market", date: "2026-10-13", dateKind: "prices" },
  { kind: "single", name: "Kadabra", source: "TCGplayer market", date: "2026-10-02", dateKind: "prices" },
  { kind: "single", name: "Abra", source: "TCGplayer market", date: "2026-10-03", dateKind: "prices" },
  { kind: "sealed", name: "NM 151 Elite Trainer Box Near Mint", source: "TCGplayer market", date: "2026-10-23", dateKind: "prices", listingsCounted: 119 },
  { kind: "sealed", name: "Booster Box", source: "TCGplayer market", date: "2026-10-01", dateKind: "prices" },
  { kind: "single", name: "No Date Card", source: "TCGplayer market", dateKind: "prices" },
  { kind: "single", name: "No Source Card", date: "2026-10-02", dateKind: "prices" },
  { kind: "single", name: "Unlabeled Date", source: "TCGplayer market", date: "2026-10-02" },
  { kind: "sealed", name: "LP Hidden Tin", source: "TCGplayer market", date: "2026-09-01", dateKind: "prices", listingsCounted: { n: 4 } },
];

function articles(html) {
  return [...html.matchAll(/<article class="ex-row"[\s\S]*?<\/article>/g)].map((m) => m[0]);
}

const all = renderExplore(rows, {});
const found = articles(all);
t("a row missing a date or source is omitted", !all.includes("No Date Card") && !all.includes("No Source Card") && !all.includes("Unlabeled Date") && found.length === 7);
t("every rendered row includes its source and a labeled date", found.every((row) => row.includes("data-source=") && row.includes("data-date=") && (row.includes("Released ") || row.includes("Prices as of ")) && !/Date: \d{4}/.test(row)));
const base = found.find((row) => row.includes("Base Set"));
t("a set release is not labeled as the price date, and a set card carries no orphan price source line", !!base && base.includes("Released 1999-01-09") && !base.includes("Prices as of") && !base.includes("Source:") && !base.includes("Date: 1999-01-09"));
t("a product date is the price file date", found.filter((row) => row.includes('data-date-kind="prices"')).every((row) => /Prices as of \d{4}-\d{2}-\d{2}/.test(row) && row.includes("Source: TCGplayer market")));
t("no query opens newest first and does not use the insider line", (() => {
  const names = [...all.matchAll(/<h2>(?:<a [^>]*>)?([^<]+)/g)].map((m) => m[1]);
  return names.join("|") === "151 Elite Trainer Box|Pikachu|Abra|Kadabra|Booster Box|Hidden Tin|Base Set" && all.includes('<option value="date" selected>Date</option>') && !all.includes("A product shows the price file date.");
})());

const searched = renderExplore(rows, { q: "pika" });
t("search narrows rows", searched.includes("Pikachu") && !searched.includes("Kadabra") && !searched.includes("Abra") && !searched.includes("Base Set") && !searched.includes("Booster Box"));

const sealed = renderExplore(rows, { kind: "sealed" });
const sealedRows = articles(sealed);
t("filter kind=sealed drops singles", sealed.includes("151 Elite Trainer Box") && sealed.includes("Booster Box") && !sealed.includes("Pikachu") && !sealed.includes("Abra") && !sealed.includes(">Base Set<") && sealedRows.every((row) => row.includes('data-kind="sealed"')));
const counted = sealedRows.find((row) => row.includes("151 Elite Trainer Box"));
const plain = sealedRows.find((row) => row.includes("Booster Box") && !row.includes("151"));
t("a sealed row with listings counted shows that number and the words listings counted", !!counted && counted.includes("119 listings counted"));
t("a sealed row missing listings counted omits it", !!plain && !plain.includes("listings counted"));
t("a sealed row never contains NM or Near Mint", sealedRows.every((row) => !row.includes("NM") && !/Near Mint/i.test(row)) && !sealed.includes("LP Hidden") && sealed.includes("Hidden Tin"));

const named = renderExplore(rows, { sort: "name" });
const order = [...named.matchAll(/<h2>(?:<a [^>]*>)?([^<]+)/g)].map((m) => m[1]);
t("sort by name", order.join("|") === "151 Elite Trainer Box|Abra|Base Set|Booster Box|Hidden Tin|Kadabra|Pikachu");

const many = Array.from({ length: PAGE_SIZE + 1 }, (_, i) => ({
  kind: "single",
  name: `Card ${String(i + 1).padStart(2, "0")}`,
  source: "TCGplayer market",
  date: "2026-10-01",
  dateKind: "prices",
}));
const first = renderExplore(many, { sort: "name" });
const second = renderExplore(many, { sort: "name", page: 2 });
t("page size is 25", articles(first).length === PAGE_SIZE && !first.includes("Card 26") && first.includes(">Next</a>") && articles(second).length === 1 && second.includes("Card 26"));
t("copy stays plain", !/[\u2014\u2013]/.test(all) && !/\bsold\b/i.test(all) && !/Collectr/i.test(all) && all.includes("min-height:44px"));

const vance = renderExplore([{
  kind: "single",
  id: "tcgcsv-541813",
  name: "Oricorio - 2023 (Vance Kelley)",
  detail: "World Championship Decks",
  num: "042/264",
  price: 0.83,
  source: "TCGplayer market",
  date: "2026-12-07",
  dateKind: "prices",
  href: "/c/tcgcsv-541813",
}], { q: "oricorio" });
t("a championship row keeps the full name, printed number, set and price", vance.includes("Oricorio - 2023 (Vance Kelley)") && vance.includes("042/264") && vance.includes("World Championship Decks") && vance.includes("$0.83") && vance.includes('class="ex-id"') && !vance.includes(">Vance Kelley<"));
t("a row with no catalogue photo still has a face", vance.includes('class="ex-face"') && (vance.includes("<img") || vance.includes("set-tile")));
const one51 = renderExplore([{
  kind: "set",
  name: "Scarlet & Violet 151",
  detail: "Scarlet & Violet",
  source: "TCGplayer market",
  date: "2023-09-22",
  dateKind: "released",
  href: "/sets/sv-scarlet-and-violet-151",
  logo: "/img/sv3pt5/logo.png",
}], { q: "151" });
t("a set search shows the set logo", one51.includes('class="ex-img"') && one51.includes('src="/img/sv3pt5/logo.png"') && one51.includes('loading="eager"'));
const lazyRows = Array.from({ length: 6 }, (_, i) => ({
  kind: "single",
  id: "tcgcsv-" + (8000 + i),
  name: "Lazy " + i,
  source: "TCGplayer market",
  date: "2026-12-07",
  dateKind: "prices",
  href: "/c/tcgcsv-" + (8000 + i),
  logo: "",
}));
const lazyHtml = renderExplore(lazyRows, {}, { images: { "tcgcsv-8000": "/cards/a.png", "tcgcsv-8005": "/cards/f.png" } });
t("only the first rows load immediately", (lazyHtml.match(/loading="eager"/g) || []).length <= 4 && lazyHtml.includes('loading="lazy"'));

const built = catalogRows({
  sets: {
    source: "TCGplayer market",
    asOf: "2026-11-01",
    sets: [
      { slug: "base-set", name: "Base Set", era: "Original", release: "1999-01-09" },
      { slug: "undated", name: "No Release", era: "Original" },
    ],
  },
  products: [
    { id: "tcgcsv-1", kind: "sealed", name: "Unbroken Bonds Booster Box", set: "Unbroken Bonds", source: "TCGplayer market", date: "2026-11-27", dateKind: "prices" },
    { id: "tcgcsv-2", kind: "single", name: "Pikachu", source: "", date: "2026-11-27", dateKind: "prices" },
  ],
  listings: {
    products: [{ id: "sm10-booster-box", name: "Unbroken Bonds Booster Box", listingsCounted: { n: 6, date: "2026-11-27" } }],
  },
});
t("catalog rows label a release and a price date, and drop a row with no source", built.some((row) => row.kind === "set" && row.name === "Base Set" && row.date === "1999-01-09" && row.dateKind === "released" && row.priceAsOf === "2026-11-01") && !built.some((row) => row.name === "No Release") && !built.some((row) => row.name === "Pikachu") && built.some((row) => row.listingsCounted === 6 && row.dateKind === "prices"));

t("explore is a page", pageKind("/explore") === "explore" && pageKind("/explore/") === "explore");

resetJsonCache();
const files = {
  "counts.json": { asOf: "2026-11-01", source: "TCGplayer market", updatedAt: "2026-11-01T00:00:00Z" },
  "sets.json": { asOf: "2026-11-01", source: "TCGplayer market", sets: [{ slug: "base-set", name: "Base Set", era: "Original", release: "1999-01-09" }] },
  "feed/status.json": { images: { tcgplayer: true } },
  "feed/search/manifest.json": { shards: { "sealed-un": true } },
  "feed/search/shards/sealed-un.json": [["tcgcsv-242436", "Unbroken Bonds Booster Box", "Unbroken Bonds", "", "", "sealed", 10]],
};
const fetchImpl = async (url) => {
  const rel = (String(url).split("/public/")[1] || "").split("?")[0];
  if (files[rel]) return { ok: true, status: 200, json: async () => files[rel], text: async () => JSON.stringify(files[rel]) };
  return { ok: false, status: 404, json: async () => null, text: async () => "" };
};
const live = await (await renderPath("/explore", fetchImpl, {})).text();
t("the route labels the set release and set cards carry no orphan price source line", live.includes("Base Set") && live.includes("Released Jan 9, 1999") && live.includes('data-date="1999-01-09"') && !live.includes("Prices as of Nov 1") && !/Date:/.test(live) && live.includes('action="/explore"') && !live.includes("No Release"));
resetJsonCache();

const env = {
  PUBLIC_FETCH: fetchImpl,
  ASSETS: { fetch: async () => new Response("no", { status: 404, headers: { "content-type": "text/plain" } }) },
};
const ctx = { waitUntil() {} };
const workerRes = await entry.fetch(new Request("https://catchemtcg.com/explore"), env, ctx);
const workerHtml = await workerRes.text();
t("default worker HTML for /explore contains the explorer heading", workerRes.status === 200 && workerHtml.includes("<h1>Explore</h1>") && !workerHtml.includes("<h1>Wander"));
const flagged = await entry.fetch(new Request("https://catchemtcg.com/explore"), { ...env, TF_EXPLORE: "on" }, ctx);
const flaggedHtml = await flagged.text();
t("TF_EXPLORE on still serves the wander page", flagged.status === 200 && flaggedHtml.includes("<h1>Wander.</h1>") && !flaggedHtml.includes("<h1>Explore</h1>"));
resetJsonCache();
const sealedSearch = await entry.fetch(new Request("https://catchemtcg.com/explore?q=unbroken&kind=sealed"), env, ctx);
const productPage = await sealedSearch.text();
t("a sealed search uses the price file date and a product link", sealedSearch.status === 200 && productPage.includes('href="/p/tcgcsv-242436"') && productPage.includes("Prices as of Nov 1") && productPage.includes('data-date="2026-11-01"') && productPage.includes("Source: TCGplayer market") && !productPage.includes("Released Jan 9, 1999") && pageKind("/p/tcgcsv-242436") === "product");
const productHit = await renderPath("/p/tcgcsv-242436", fetchImpl, {});
t("a product link is the product route", pageKind("/p/tcgcsv-242436") === "product" && productHit.status === 404);
resetJsonCache();

// Kind browsing with no query: Single and Sealed list the catalogue the way
// Sets do, instead of stopping at "Type a name." (Dec 9 audit, item 14).
const browseFiles = {
  "counts.json": { asOf: "2026-11-01", source: "TCGplayer market" },
  "listings-counted.json": { products: [] },
  "feed/search/manifest.json": { shards: {} },
  "search-lite.json": [
    ["tcgcsv-11", "Abra", "Base Set", "43/102", "", "single", 1.5, "base-set", ""],
    ["tcgcsv-12", "Kadabra", "Base Set", "32/102", "", "single", 3.25, "base-set", ""],
    ["tcgcsv-13", "Base Set Booster Pack", "Base Set", "", "", "sealed", 400, "base-set", ""],
  ],
};
const browseFetch = async (url) => {
  const rel = (String(url).split("/public/")[1] || "").split("?")[0];
  if (browseFiles[rel]) return { ok: true, status: 200, json: async () => browseFiles[rel], text: async () => JSON.stringify(browseFiles[rel]) };
  return { ok: false, status: 404, json: async () => null, text: async () => "" };
};
const browsedSingles = await loadExploreRows(browseFetch, { kind: "single" });
t("kind single browses the catalogue with no query", browsedSingles.length === 2 && browsedSingles.every((row) => row.kind === "single"));
resetJsonCache();
const browsedSealed = await loadExploreRows(browseFetch, { kind: "sealed" });
t("kind sealed browses the catalogue with no query", browsedSealed.length === 1 && browsedSealed[0].kind === "sealed");
resetJsonCache();
const emptySingle = renderExplore([], { kind: "single" });
t("an empty kind result no longer says Type a name", !emptySingle.includes("Type a name") && emptySingle.includes("No rows match."));

if (fail) {
  console.log(`explorer: ${pass} passed, ${fail} failed`);
  process.exit(1);
}
console.log(`explorer: ${pass} passed, ${fail} failed`);
