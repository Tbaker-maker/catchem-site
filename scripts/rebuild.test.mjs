import { banGuard } from "../src/advice-rules.mjs";
// Whole pages carry code comments, so dashes are checked by their own assertion here.
const PAGE = { skipKinds: ["house"] };
import { REFUND_LINE } from "../src/policy.mjs";
import "./trust.test.mjs";
import "./features.test.mjs";
import "./practice.test.mjs";
import "./not-moved.test.mjs";
import "./variant-chips.test.mjs";
import "./fresh.test.mjs";
import "./ir-cycle.test.mjs";
import "./data-base.test.mjs";
import worker from "../src/site-entry.mjs";
import { pageKind, renderPath, quickFor } from "../src/index.mjs";
import { sortArtistCards, renderArtist, ARTIST_SORTS } from "../src/ui.mjs";
import vm from "node:vm";
import { esc, renderSets, renderMine, isVolumeRow, isShapeRow, soldSafeText, volumeReads, renderAll, renderDive, renderFeed, keepFeedRead, isFactRow, isLagRow, isSupplyRow, filesDisagree, readStaleAgainstCard, buildFeedLoop, renderSearch, pokemonFactLine, pricedMonCards, readUnderTitle, shownRead, isSealedProductRow, cardIdentity, countPublishedReads, newsSlice, newsLinkTarget, factCutout, tcgLink, withoutSoldClaim, isOutlierRow, isDiveRow, flaggedReads, diveReads, renderSetShell, renderMethod, renderPremium, renderPost, renderPokemon, renderSupply, gapChartSvg, splitDated, exactWindowPct, listingTrend, rangeMarker, renderTrackRecord, renderToday, renderSetValue, quickView, decodeSpark, sparkSvg, compareRows, renderFacts, renderCompare, TAKE_LABELS, TAKE_FOOTER, chartBox } from "../src/ui.mjs";
import { feedNews } from "../data/feed-news.mjs";
import { imageForId, brandedTile, officialSrc, newsTile, visualGaps, imageTag as chainTag } from "../src/catalogue-image.mjs";
import { ogImageFrom } from "../src/news-preview.mjs";
import { isFeedPath, redirectPath } from "../src/feed.mjs";
import { hidePublishedNotes } from "./public-routes.mjs";
import { localPaths, scriptFetchPaths, deadLocals } from "./dead-paths.mjs";
import { readFile } from "node:fs/promises";
import { resetJsonCache } from "../src/data.mjs";
import { buildPokemonPages, productLink } from "../src/pokemon.mjs";
import { BRAND } from "../src/brand.mjs";
import { TOKENS, ROOT_CSS } from "../src/design.mjs";

let fail = 0;
const t = (name, cond) => {
  if (cond) console.log("  ok ", name);
  else { fail++; console.log("  FAIL", name); }
};

const BANNED = banGuard("rebuild", null, PAGE);
const LOCKED = "The full catalog: every card and every artist. Pick one and the post is ready for X or Facebook.";

// Legal's required disclosure, word for word (2026-10-10). The only other exception.
const PAID = "Paid link. We may earn a commission from links on this page.";

function clean(html) {
  let text = (String(html)).replaceAll(LOCKED, "LOCKED").replaceAll(PAID, "PAID").replaceAll(TAKE_FOOTER, "FOOT");
  for (const label of Object.values(TAKE_LABELS)) text = text.replaceAll(label, "TAKE");
  return text;
}

function stripNews(html) {
  return String(html).replace(/<script type="application\/json" id="feed-news">[\s\S]*?<\/script>/g, "");
}

const counts = { asOf: "2026-09-27", source: "TCGplayer market", items: 31265, single: 28030, sealed: 3235, slab: 0, sets: 2, artists: 1 };
const sets = { asOf: "2026-09-27", source: "TCGplayer market", sets: [{ slug: "base", name: "Base Set", era: "Original", single: 1, sealed: 1, priced: 1, release: "1999-01-09" }] };
const setDoc = { ...sets.sets[0], items: [{ id: "tcgcsv-10", name: "Alakazam", num: "1", kind: "single", rarity: "Holo Rare", price: 12.5, pid: 10, artist: "Ken Sugimori", pct: 4.2 }] };
const artists = { note: "Partial.", artists: [{ slug: "ken-sugimori", name: "Ken Sugimori", count: 1 }] };
const artist = { name: "Ken Sugimori", source: "partial", cards: [{ id: "tcgcsv-10", name: "Alakazam", set: "Base Set", num: "1", price: 12.5 }] };
const card = { id: "tcgcsv-10", name: "Alakazam", set: "Base Set", setSlug: "base", kind: "single", price: 12.5, pct: 4.2, num: "1", rarity: "Holo Rare", artist: "Ken Sugimori", pid: 10, source: "TCGplayer market", asOf: "2026-09-27" };
const quickCard = {
  id: "tcgcsv-110",
  name: "Test Card",
  set: "Base Set",
  setSlug: "base",
  kind: "single",
  price: 8,
  num: "2",
  printing: "Holofoil",
  rarity: "Rare",
  artist: "Ken Sugimori",
  pid: 110,
  source: "TCGplayer market",
  asOf: "2026-10-09",
  hist: [["2026-07-11", 10], ["2026-09-09", 10], ["2026-10-02", 8], ["2026-10-09", 8]],
};
const reads = { asOf: "2026-09-27", reads: [
  { id: "heating-tcgcsv-10", type: "heating", kind: "single", headline: "Alakazam is heating up, up 4.2% since yesterday.", price: 12.5, changePct: 4.2, source: "TCGplayer market", asOf: "2026-09-27", confidence: "Early", history: [12, 12.5], why: "One day is not a trend.", href: "/c/tcgcsv-10", set: "Base Set", image: "" },
  { id: "box-etb", type: "box", kind: "sealed", headline: "Elite Trainer Box works out to $3.50 a pack on the eBay ask.", price: 31.5, changePct: null, source: "eBay ask", asOf: "2026-09-27", confidence: "Tracked", history: [30, 31.5], why: "Median eBay ask divided by 9 packs.", href: "/p/sv3pt5-etb.html", set: "151" },
]};
const movers = { asOf: "2026-09-27", note: "TCGplayer market, one day. Slabs stay off this list.", singles: [{ id: "tcgcsv-10", name: "Alakazam", set: "Base Set", price: 12.5, changePct: 4.2, windowDays: 30, href: "/c/tcgcsv-10" }], sealed: [], slabs: [] };
const receipts = { asOf: "2026-09-27", note: "No direction was written first.", hitRate: null, rows: [{ headline: "Umbreon VMAX, revisited: unchanged since yesterday.", price: 20, source: "TCGplayer market", why: "Not a hit or a miss." }] };
const files = {
  "counts.json": counts,
  "sets.json": sets,
  "sets/base.json": setDoc,
  "artists.json": artists,
  "artists/ken-sugimori.json": artist,
  "buckets/10.json": [card, quickCard],
  "buckets/13.json": [{ id: "tcgcsv-503313", name: "151 Elite Trainer Box", set: "151", setSlug: "sv-scarlet-violet-151", kind: "sealed", price: 87.5, pid: 503313, source: "TCGplayer market", asOf: "2026-08-21", hist: [["2026-08-20", 90], ["2026-08-21", 88]] }],
  "reads.json": reads,
  "movers.json": movers,
  "receipts.json": receipts,
  "redirects.json": { products: { "sv3pt5-etb": "/p/tcgcsv-504467" }, sets: { base1: "/sets/base-set" } },
  "catalogue-images.json": { source: "Post Office catalogue. Match by id only.", images: { "tcgcsv-10": "/img/base1/1", "base1-4": "/cards/seed/base1-4.png" } },
  "today.json": {
    asOf: "2026-10-09",
    supply: "off",
    lines: [
      { slot: "mover", text: "Pidgey (Base Set, 1999, #57) is up 74.2% this month: $1.51 → $2.63.", href: "/c/tcgcsv-42401" },
      { slot: "high", text: "Rebel Clash Booster Pack (Rebel Clash, 2020) hit a 6-month high: $12.55, up 33.5% in 90 days.", href: "/p/tcgcsv-210562" },
      { slot: "fact", text: "Pidgey (#16): 17 cards, 14 artists.", note: "Species fact on the short list. No set move was shipped." },
      { slot: "news", text: "Mega Evolution - Delta Reign (PokeGuardian, 2026-11-06).", href: "https://www.pokeguardian.com/3231721_pokemon-tcg-mega-evolution-delta-reign-teased-november-release" },
    ],
  },
  "feed/set-value.json": {
    enabled: false,
    asOf: "2026-10-09",
    windowDays: 30,
    minPct: 8,
    exactStart: "2026-09-09",
    exactStartOnFile: false,
    sets: 205,
    wouldQualify: 0,
    reads: [{ sentence: "should not show a set sum" }],
    priceDaysOnFile: ["2026-09-26", "2026-09-27", "2026-09-29", "2026-10-03", "2026-10-05", "2026-10-06", "2026-10-07", "2026-10-08", "2026-10-09"],
  },
};

const diveFiles = {
  "index.json": { asOf: "2026-10-06", count: 1, ids: ["sv3pt5-etb"], byTcgcsv: { "tcgcsv-503313": "sv3pt5-etb" } },
  "sv3pt5-etb.json": {
    id: "sv3pt5-etb",
    name: "151 Elite Trainer Box",
    asOf: "2026-10-06",
    href: "/dive/sv3pt5-etb",
    tcgcsvId: "tcgcsv-503313",
    series: [
      { date: "2026-08-20", price: 90, listingCount: 40, source: "ebay-browse-ask" },
      { date: "2026-08-21", price: 88, listingCount: 38, source: "ebay-browse-ask" },
    ],
    latest: { id: "sv3pt5-etb", name: "151 Elite Trainer Box", set: "151", subtype: "etb", priceMedian: 87.5, listingCount: 35, source: "ebay-browse-api", marketplace: "EBAY_US", dataStatus: "live" },
    buyout: { id: "sv3pt5-etb", browseTotalNow: 324, browseTotalBefore: 323, level: "unscored", ebayCalled: true },
    volume: null,
    volumeNote: "Listings counted need Insights scope.",
    outlier: null,
    outlierHook: "Optional file data/derived/sealed-price-outliers.json",
  },
};

// Per-item read lookup, as Catchem-data write-item-reads builds it nightly.
for (const r of files["reads.json"]?.reads || []) {
  const id = /^tcgcsv-\d+$/.test(String(r.sku || "")) ? r.sku : (String(r.href || "").match(/^\/(?:c|p)\/(tcgcsv-\d+)$/) || [])[1];
  if (!id) continue;
  const b = String(Number(id.slice(7)) % 100).padStart(2, "0");
  const doc = (files[`feed/item-reads/${b}.json`] ||= { items: {} });
  (doc.items[id] ||= []).push(r);
}
const fetchImpl = async (url) => {
  const s = String(url);
  const diveRel = s.split("/research/pulse/dive/")[1];
  if (diveRel) {
    const doc = diveFiles[diveRel];
    if (!doc) return { ok: false, status: 404, json: async () => null, text: async () => "" };
    return { ok: true, status: 200, json: async () => doc, text: async () => JSON.stringify(doc) };
  }
  const rel = (s.split("/public/")[1] || "").split("?")[0];
  if (!files[rel]) return { ok: false, status: 404, json: async () => null, text: async () => "" };
  return { ok: true, status: 200, json: async () => files[rel], text: async () => JSON.stringify(files[rel]) };
};

{
  const a = officialSrc({ id: "bw6-120", kind: "single" }, { "bw6-120": "/cards/seed/bw6-120.png" });
  const b = officialSrc({ id: "tcgcsv-42", kind: "single" }, {});
  const c = officialSrc({ id: "sv-etb", kind: "sealed", tcgPlayerId: 654136 }, {});
  t("a broken catalogue image falls back by id, then a tile", a.src.endsWith("/cards/seed/bw6-120.png") && a.alts.join() === "/data/editor/tcg/bw6/120_hires.png" && b.src === "/api/card-img?pid=42" && b.alts.length === 0 && c.src === "/api/card-img?pid=654136" && c.alts.length === 0 && chainTag(a.src, "card", "Mew-EX", { alts: a.alts }).includes('data-alts="/data/editor/tcg/bw6/120_hires.png"'));
}
t("catalogue image is the id hit only", imageForId({ "base1-1": "/img/base1/1" }, "base1-1") === "/data/editor/tcg/base1/1_hires.png" && imageForId({ a: "https://images.pokemontcg.io/base1/1.png" }, "a") === "" && imageForId({ "sv3pt5-200": "/cards/seed/sv3pt5-200.png" }, "sv3pt5-200").endsWith("/research/assets/cards/seed/sv3pt5-200.png") && imageForId({ "base1-1": "/img/base1/1" }, "tcgcsv-10") === "" && brandedTile("logo").includes("tile-logo") && brandedTile("card").includes("Catch'em"));
const japanNews = newsTile({ id: "jp-news", source: "Pokémon Card (Japan)", place: "Japan news", asOf: "2026-10-02", logo: "/img/sv3pt5/logo.png" });
const enNews = newsTile({ id: "en-news", source: "Bulbagarden", place: "", asOf: "2026-10-01" });
const preview = newsTile({ id: "press", source: "Pokémon press", image: "/news-img/press.jpg" });
t("news uses a cached preview or a set logo, never a letter tile", japanNews.includes("news-art") && japanNews.includes("/img/sv3pt5/logo.png") && japanNews.includes('loading="lazy"') && !japanNews.includes("Catch'em") && enNews.includes("news-plain") && !enNews.includes("<p class=\"mark\"") && preview.includes("/news-img/press.jpg") && preview.includes("object-fit:cover") && !preview.includes("http"));
const pressHtml = '<meta property="og:image" content="https://press.pokemon.com/en/media/logo.png">';
const cdnHtml = '<meta property="og:image" content="https://imguscdn.gamespress.com/cdn/files/PokemonAmerica/logo.png">';
t("a press preview is kept only on press.pokemon.com", ogImageFrom(pressHtml, "https://press.pokemon.com/en/releases/example") === "https://press.pokemon.com/en/media/logo.png" && ogImageFrom(cdnHtml, "https://press.pokemon.com/en/releases/example") === "" && ogImageFrom(pressHtml, "https://www.serebii.net/news/") === "");
t("old product urls are catalog routes that redirect", pageKind("/p/sv3pt5-etb") === "product" && pageKind("/p/sv3pt5-etb.html") === "product");
t("dive urls are their own kind", pageKind("/dive/sv3pt5-etb") === "dive" && pageKind("/dive/sv3pt5-etb.html") === "dive");

{
  const flagged = renderDive({
    id: "sv5-pc-etb",
    name: "Temporal Forces Pokemon Center Elite Trainer Box",
    asOf: "2026-10-06",
    series: [{ date: "2026-10-06", price: 499.99, listingCount: 6, source: "ebay-browse-ask" }],
    latest: { id: "sv5-pc-etb", set: "Temporal Forces", subtype: "pc-etb", priceMedian: 499.99, listingCount: 6 },
    volume: null,
    volumeNote: "Listings counted need Insights scope.",
    outlier: {
      flag: "high",
      note: "Price flagged: 95.5% above recent median — review",
      asOf: "2026-10-06",
      pctGap: 95.5,
      direction: "high",
      provisionalLabel: "review — possible bad listing; review — possible real move",
    },
  }, "stamp", { feed: true });
  t("dive shows clear price flag", flagged.includes("Price flagged: 95.5% above recent median — review") && flagged.includes("review — possible bad listing") && !flagged.includes("Outlier flags: none yet"));
  const withChange = renderDive({
    id: "cel25-etb", name: "Celebrations Elite Trainer Box", asOf: "2026-10-06",
    series: [{ date: "2026-10-06", price: 161.99, listingCount: 29 }],
    latest: { id: "cel25-etb", set: "Celebrations", subtype: "etb", priceMedian: 161.99, listingCount: 29 },
    volume: null, volumeNote: "Listings counted need Insights scope.",
    listingChange: { label: "net change in active eBay listings (estimate)", net: 191, from: "2026-10-04", to: "2026-10-06", days: 3, startTotal: 3881, endTotal: 4072, readEligible: false },
  }, "stamp", { feed: true });
  t("dive does not publish the listing-change estimate", !withChange.includes("net change in active eBay listings") && !withChange.includes("over 3 days of eBay Browse totals"));
  t("dive share card has og tags", flagged.includes('property="og:title"') && flagged.includes("Temporal Forces Pokemon Center Elite Trainer Box · Deep dive · Catch&#39;em") && flagged.includes('property="og:description"') && flagged.includes("TCGplayer market") && flagged.includes('property="og:image" content="https://catchemtcg.com/og.png"') && flagged.includes('name="twitter:card" content="summary_large_image"') && flagged.includes('rel="canonical" href="https://catchemtcg.com/dive/sv5-pc-etb"'));
}
{
  const divePage = await renderPath("/dive/sv3pt5-etb", fetchImpl, { feed: true });
  const diveHtml = await divePage.text();
  t("dive page renders series chart and table", divePage.status === 200 && diveHtml.includes("151 Elite Trainer Box") && diveHtml.includes("TCGplayer market") && diveHtml.includes("2026-08-20") && diveHtml.includes("data-chart") && diveHtml.includes("<table") && diveHtml.includes("Listings counted volume: not available") && !diveHtml.includes("$undefined"));
  t("dive without outlier stays quiet", diveHtml.includes("Outlier flags: none yet") && !diveHtml.includes("Price flagged:"));
  const miss = await renderPath("/dive/no-such-sku", fetchImpl, { feed: true });
  t("missing dive is 404", miss.status === 404);
  const cardPage = await (await renderPath("/p/tcgcsv-503313", fetchImpl, { feed: true })).text();
  // card may 404 if bucket missing — only check diveHref when card renders; seed bucket
}

{
  const cardPage = await (await renderPath("/p/tcgcsv-503313", fetchImpl, { feed: true })).text();
  t("catalog sealed page links Deeper look when dive exists", cardPage.includes("Deeper look") && cardPage.includes("/dive/sv3pt5-etb") && cardPage.includes("See the chart"));
t("a sealed id missing from the catalogue uses its tcgplayer id", cardPage.includes("/api/card-img?pid=503313") && !cardPage.includes("tcgplayer-cdn.tcgplayer.com") && !cardPage.includes("images.pokemontcg.io"));
t("a row with no id match is the branded tile", officialSrc({ id: "no-such", kind: "sealed", name: "Mystery Box" }, {}).src === "" && brandedTile("sealed", { kind: "sealed", name: "Elite Trainer Box" }).includes("ETB") && brandedTile("row", { kind: "single", name: "Mew" }).includes("Single"));
}

t("catalog cards and shorts have kinds", pageKind("/c/tcgcsv-10") === "card" && pageKind("/p/tcgcsv-10") === "product" && pageKind("/feed") === "feed" && pageKind("/feed/r/heating-tcgcsv-10") === "feed" && pageKind("/pokemon/lickitung") === "pokemon");
t("pulse is redirected, not the baked shorts", !isFeedPath("/pulse") && !isFeedPath("/feed"));
t("app and try still go to the feed", redirectPath("/app/") === "/feed" && redirectPath("/try/index.html") === "/feed");
const escaped = esc("A & B <x>");
t("esc keeps markup out of a name", escaped.includes("amp;") && escaped.includes("lt;") && escaped.includes("gt;") && !escaped.includes("<"));

const hidden = await renderPath("/feed", fetchImpl);
t("feed is hidden without the flag", hidden.status === 302 && hidden.headers.get("location") === "/");

{
  const off = renderSupply({
    enabled: false,
    asOf: "2026-10-09",
    nightCount: 19,
    products: 183,
    productsOnLatest: 177,
    wouldQualify: 0,
    windows: { "7": { qualify: 0, exactStart: "2026-10-02", exactStartOnFile: false, productsWithBothDays: 1 }, "30": { qualify: 0, exactStart: "2026-09-09", exactStartOnFile: false, productsWithBothDays: 0 } },
    belowGate: [{ name: "Unbroken Bonds Booster Box", pct: -5.6, from: 18, to: 17, fromDate: "2026-08-19", toDate: "2026-08-26" }],
    reads: [{ sentence: "Fewer copies listed: should not show" }],
  }, "stamp");
  t("supply page stays off and does not publish a read", off.includes("This read is off") && off.includes("0 would qualify") && off.includes("Unbroken Bonds Booster Box") && off.includes("active eBay listings on the nights shown") && !off.includes("should not show") && !/\bholds?\b/i.test(off));
  const setValue = await (await renderPath("/set-value", fetchImpl)).text();
  t("set value stays off when the exact day is missing", pageKind("/set-value") === "set-value" && setValue.includes("This read is off") && setValue.includes("Sets on file: 205") && setValue.includes("Sep 9") && setValue.includes("not a price day on file") && setValue.includes("Would qualify: 0") && setValue.includes("Published reads: 0") && setValue.includes("Oct 9") && !setValue.includes("should not show") && !setValue.includes("gap-chart"));
  const keptSet = renderSetValue({ enabled: true, asOf: "2026-10-09", sets: 1, wouldQualify: 1, exactStart: "2026-09-09", exactStartOnFile: true, reads: [{ sentence: "Base Set singles priced on both days are up 8.2% in 30 days (100 cards, $10.00 → $10.82).", count: 100, from: 10, to: 10.82, fromDate: "2026-09-09", toDate: "2026-10-09" }] }, "");
  t("a kept set read names the card count and leaves the gap", keptSet.includes("100 cards") && keptSet.includes("Days between are not filled in") && keptSet.includes("$10.00") && keptSet.includes("$10.82"));
  const segs = splitDated([
    { date: "2026-10-05", listings: 140 },
    { date: "2026-10-07", listings: 109 },
  ], "listings");
  const chart = gapChartSvg(segs);
  t("a missing night is a gap in the chart", segs.length === 2 && chart.split("<path").length === 3);
  const on = renderSupply({
    enabled: true,
    asOf: "2026-10-09",
    wouldQualify: 1,
    windows: { "7": { qualify: 1, exactStart: "2026-10-02", exactStartOnFile: true, productsWithBothDays: 1 }, "30": { qualify: 0, exactStart: "2026-09-09", exactStartOnFile: false, productsWithBothDays: 0 } },
    reads: [{
      sentence: "Fewer copies listed: Surging Sparks ETB eBay listings fell 22.1% in 7 days (140 → 109).",
      wrong: "What would make this wrong: either exact night is missing, the listing change is under 15%, or a listing was treated as a sale.",
      series: [
        { date: "2026-10-05", ask: 16.98, listings: 140 },
        { date: "2026-10-07", ask: 16.98, listings: 109 },
      ],
    }],
  }, "stamp");
  t("a kept supply read draws both lines and the wrong-check", on.includes("The read is on") && on.includes("140 → 109") && on.includes("What would make this wrong") && on.includes("eBay listings") && on.split("<path").length >= 3);
}

t("board, receipts, and accuracy are hidden without the flag",
  (await renderPath("/board", fetchImpl)).status === 302
  && (await renderPath("/receipts", fetchImpl)).headers.get("location") === "/"
  && (await renderPath("/accuracy", fetchImpl)).status === 302
  && (await renderPath("/feed/r/box-etb", fetchImpl)).status === 302);
t("receipts redirects home even when the feed is on",
  (await renderPath("/receipts", fetchImpl, { feed: true })).status === 302
  && (await renderPath("/receipts", fetchImpl, { feed: true })).headers.get("location") === "/");
t("accuracy redirects home even when the feed is on",
  (await renderPath("/accuracy", fetchImpl, { feed: true })).status === 302
  && (await renderPath("/accuracy", fetchImpl, { feed: true })).headers.get("location") === "/");
const fedNav = await (await renderPath("/feed", fetchImpl, { feed: true })).text();
t("feed nav does not link receipts", fedNav.includes('href="/feed"') && !/href="\/receipts"/.test(fedNav) && !/href="\/accuracy"/.test(fedNav));
const feed = await renderPath("/feed", fetchImpl, { feed: true });
const feedHtml = await feed.text();
t("the feed is a sectioned list", feed.status === 200 && feedHtml.includes("Today") && feedHtml.includes(" · <span>") && feedHtml.includes("See all") && feedHtml.includes(">Track<") && !feedHtml.includes("What this means") && feedHtml.includes("Where's it heading?") && feedHtml.includes("Tracking. We'll DM you.") && feedHtml.includes("We'll DM you on Discord.") && feedHtml.includes("You said ") && feedHtml.includes("Community: ") && !feedHtml.includes("Track this") && !feedHtml.includes(">Change<") && !feedHtml.includes("Load more") && !feedHtml.includes(">Loading") && !feedHtml.includes("IntersectionObserver") && !feedHtml.includes(">0<") && !feedHtml.includes("Follow") && !feedHtml.includes("Set alert") && feedHtml.includes("Flagged ") && feedHtml.includes(">Up<") && feedHtml.includes("Sideways") && feedHtml.includes("Watches") && feedHtml.includes("Cooks") && feedHtml.includes("Movers") && feedHtml.includes("Tracked") && feedHtml.includes("4.2%") && feedHtml.includes("height:180px") && !feedHtml.includes("$undefined") && !feedHtml.includes("NaN") && !feedHtml.includes("scroll-snap-type"));
t("the first feed photo is eager, the next one is warmed, and a skeleton holds the space", feedHtml.includes("skel-card") && feedHtml.includes('img.loading="eager"') && feedHtml.includes("new Image()") && feedHtml.includes("is-skel"));
t("each read can share the sentence on the card", feedHtml.includes('textContent="Share"') && feedHtml.includes("catchem-read.png") && feedHtml.includes('querySelector(".one-line")') && feedHtml.includes('fillText("Catch'));
t("the feed names Pokémon and hides a missing image price", feedHtml.includes("Pokémon") && !/(\$0|\$null|\$NaN)/.test(feedHtml));
t("a read names the path and the check, and 30D is colored", feedHtml.includes("Open the data") && !feedHtml.includes("Open the page") && feedHtml.includes("Checked ") && feedHtml.includes('class="win ') && feedHtml.includes("30D") && feedHtml.includes("90D") && !feedHtml.includes("What this means") && !feedHtml.includes("No sales count yet") && !feedHtml.includes("Sales volume") && feedHtml.includes('textContent="Next"') && feedHtml.includes('textContent="Previous"') && feedHtml.includes("Listings for sale") && feedHtml.includes("The numbers") && !feedHtml.includes("What to watch") && !feedHtml.includes("The sales behind") && !feedHtml.includes("Buy it when") && !feedHtml.includes("buyout"));
const deep = await (await renderPath("/feed/r/box-etb", fetchImpl, { feed: true })).text();
t("a deep link starts on that read", deep.includes('id="start"') && deep.includes("box-etb") && deep.includes(">Back<") && deep.includes(">Track<") && deep.includes('id="read-shape"') && deep.includes("2 What this means") && deep.includes("Where's it heading?") && deep.includes("height:180px") && deep.includes(">Up<"));

const soldPath = "Prismatic Evolutions Elite Trainer Box latest price fell from $154.77 on Sep 3 to $134.46 on Oct 3, down 13.1%, with 2269 copies sold on TCGplayer over 3 months on Oct 2, not eBay and not a 7-day count.";
const thinHead = "Blastoise (Boundaries Crossed, 2012, #31) is up 11.5% over 90 days, from $21.57 to $24.05, on few sales.";
t("a copies-sold clause comes out and the price stays", withoutSoldClaim(soldPath) === "Prismatic Evolutions Elite Trainer Box latest price fell from $154.77 on Sep 3 to $134.46 on Oct 3, down 13.1%." && !withoutSoldClaim(soldPath).includes("2269"));
t("few sales comes out and the price stays", withoutSoldClaim(thinHead) === "Blastoise (Boundaries Crossed, 2012, #31) is up 11.5% over 90 days, from $21.57 to $24.05." && !/\bfew sales\b/i.test(withoutSoldClaim(thinHead)));
t("a sold-only sentence is removed and not replaced", withoutSoldClaim("Sales volume is 40. Thin sales. 12 copies sold.") === "");
t("a price path with no sold claim stays", withoutSoldClaim("Talonflame latest price rose from $1.26 on Sep 26 to $1.92 on Oct 3, up 52.4%.") === "Talonflame latest price rose from $1.26 on Sep 26 to $1.92 on Oct 3, up 52.4%.");
const soldRead = {
  id: "move-tcgcsv-593355-30",
  headline: thinHead,
  path: soldPath,
  price: 134.46,
  name: "Prismatic Evolutions Elite Trainer Box",
  source: "TCGplayer market",
  asOf: "2026-10-03",
  href: "/p/tcgcsv-593355",
};
const soldFeed = renderFeed({ asOf: "2026-10-03", reads: [soldRead] }, "", "", { feed: true });
const soldLead = JSON.parse(soldFeed.match(/id="feed-lead">([\s\S]*?)<\/script>/)[1]);
t("the live read drops the sold sentence and keeps the price path", soldLead.length === 1 && soldLead[0].path === "Prismatic Evolutions Elite Trainer Box latest price fell from $154.77 on Sep 3 to $134.46 on Oct 3, down 13.1%." && !soldLead[0].path.includes("copies sold") && !soldLead[0].headline.includes("few sales") && soldLead[0].price === 134.46);
const soldAll = renderAll({ asOf: "2026-10-03", reads: [{ id: "only-sold", headline: "Sales volume is 40 copies sold.", price: 10 }] }, "");
t("all reads leaves out a sentence that is only a sold claim", !soldAll.includes("copies sold") && !soldAll.includes("Sales volume") && !soldAll.includes(">40<"));

t("tracked reads stay on this device", (await (await renderPath("/feed/mine", fetchImpl, { feed: true })).text()).includes("Nothing saved yet.") && (await (await renderPath("/feed/mine", fetchImpl, { feed: true })).text()).includes("catchem-watch") && !(await (await renderPath("/feed/mine", fetchImpl, { feed: true })).text()).includes("Sign in with Discord to see your tracked reads."));
const all = await (await renderPath("/feed/all", fetchImpl, { feed: true })).text();
t("all reads is a list", all.includes("All reads") && all.includes("Alakazam"));
const setPage = await renderPath("/sets/missing", fetchImpl);
t("a missing set is not a generic redirect", setPage.status === 404);
const known = await renderPath("/sets/base1", fetchImpl);
t("a known old set slug is one hop", known.status === 301 && known.headers.get("location") === "/sets/base-set");
const cardPage = await (await renderPath("/c/tcgcsv-10", fetchImpl)).text();
const glance = cardPage.replace(/<section class="pc-ledger"[\s\S]*?<\/section>/g, "");
const glanceStart = glance.indexOf("product-glance");
const glanceCut = glance.slice(glanceStart, glance.indexOf("<details", glanceStart)).replace(/<span class="itap"[\s\S]*?<\/span><\/span>/g, "").replace(/<p class="copy-fact">[\s\S]*?<\/p>/g, "").replace(/<section class="item-read-foot"[\s\S]*?<\/section>/g, "");
t("a card page has the market price", cardPage.includes("$12.50") && cardPage.includes("TCGplayer market") && !cardPage.includes(">Artist<") && !cardPage.includes("7D —") && !cardPage.includes("30D —") && !cardPage.includes("90D —") && !cardPage.includes("6-month high —") && (glanceCut.match(/TCGplayer market/g) || []).length === 1 && !cardPage.includes("Missing days show as gaps.") && cardPage.includes("No reads on file") === false && cardPage.includes("Alakazam is heating up"));
t("a missing exact day is a dash, not the nearest night", exactWindowPct([["2026-10-01", 10], ["2026-10-09", 8]], 7, "2026-10-09") === null && exactWindowPct([["2026-10-02", 10], ["2026-10-09", 8]], 7, "2026-10-09") === -20);
t("sealed listings hide a missing window and show the night count", listingTrend([{ date: "2026-08-20", listingCount: 40 }, { date: "2026-10-06", listingCount: 35 }], "2026-10-06") === "eBay listings 35 on 2026-10-06");
t("a 6-month marker needs the day 183 back", rangeMarker([["2026-09-26", 12], ["2026-10-09", 10]], "2026-10-09").text === "History since 2026-09-26. 6-month high and low show once we have 6 months.");
{
  const page = renderTrackRecord({
    public: true,
    asOf: "2026-10-11",
    thin: true,
    disclaimer: "Past moves don't predict future prices.",
    summary: "Of 1 reads in 90 days, 1 moved the way the read described.",
    windows: { d90: { reads: 1, moved: 1, line: "Of 1 reads in 90 days, 1 moved the way the read described." } },
    rows: [
      { date: "2026-10-10", name: "Example", said: "Recorded at $10.00.", priceThen: 10, priceNow: 11, source: "eBay asking prices", priceDate: "2026-10-11", kind: "sealed", moved: true },
      { date: "2026-10-09", name: "Pidgey", said: "Recorded at $2.63.", priceThen: 2.63, priceNow: 2.63, source: "TCGplayer market price", priceDate: "2026-10-09", kind: "single", moved: null },
    ],
  }, "stamp");
  const main = page.slice(page.indexOf("<h1>Track record"), page.indexOf("</main>"));
  t("track record lists the later price and hides the method", main.includes("Past moves don") && main.includes("Example") && main.includes("Pidgey") && main.indexOf("2026-10-10") < main.indexOf("2026-10-09") && main.includes("More history added nightly") && !main.includes("scored so far") && !main.includes("14 days") && !page.includes("tcgcsv-"));
  const facts = renderFacts({ market: 12.5, low: 9, date: "2026-10-09", source: "TCGplayer market", listings: 40 });
  t("facts panel is market, TCGplayer lowest listing with its date, date, and source", facts.includes("<dt>Market</dt>") && facts.includes("<dt>TCGplayer lowest listing</dt>") && facts.includes("$9.00, Oct 9") && facts.includes("<dt>Date</dt>") && facts.includes("<dt>Source</dt>") && !facts.includes("listings"));
  const compared = compareRows({ market: 10, date: "2026-10-09", source: "TCGplayer market" }, { market: 12, low: 8, source: "TCGplayer market" });
  t("compare leaves a missing row off", compared.map((row) => row.label).join() === "Market,Source" && !/winner|score|better|higher|lower/i.test(JSON.stringify(compared)));
  t("compare page has the form", renderCompare(null, null, "stamp").includes("Compare two products") && renderCompare(null, null, "stamp").includes("A missing number is left off."));
}
{
  const today = await (await renderPath("/today", fetchImpl)).text();
  const visible = today.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
  t("today lists the morning lines and keeps the listings line off", pageKind("/today") === "today" && today.includes("<h1>Today</h1>") && today.includes("Biggest move") && today.includes("74.2%") && today.includes("$12.55") && !visible.includes("listings line is off") && today.includes("Delta Reign") && today.includes("No set move was shipped.") && today.includes("Share card") && today.includes("catchem-today.png") && !visible.includes("tcgcsv"));
  const drawn = renderToday({ asOf: "2026-10-09", supply: "on", lines: [{ slot: "supply", text: "Fewer copies listed: Unbroken Bonds Booster Box eBay listings fell 5.6% in 7 days (18 → 17)." }] }, "");
  // Live sweep Nov 25: /today printed "The listings line is off." to readers.
  const offDoc = { asOf: "2026-11-25", supply: "off", lines: [{ slot: "mover", text: "Mew #105: $17.57 (Nov 18) to $13.00 (Nov 25) on TCGplayer market." }, { slot: "supply", text: "Fewer copies listed: Unbroken Bonds Booster Box." }] };
  const off = renderToday(offDoc, "");
  const offText = off.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
  t("today with the listings line off prints no flag sentence and no listings line", off.includes("Mew #105") && !/line is off|flag/i.test(offText) && !off.includes("Fewer copies listed"));
  t("a kept listings line is the only supply sentence", drawn.includes("Fewer copies listed") && !drawn.includes("The listings line is off."));
}
t("a card picture is the catalogue hit for that id", cardPage.includes("/data/editor/tcg/base1/1_hires.png") && !cardPage.includes("tcgplayer-cdn.tcgplayer.com") && !cardPage.includes("images.pokemontcg.io"));
t("a card page does not link the hidden pages", !/href="\/(board|receipts|accuracy|movers)/.test(cardPage) && cardPage.includes('href="/feed"'));
const setHtml = await (await renderPath("/sets/base", fetchImpl)).text();
t("a set page does not link the hidden pages", !/href="\/(board|receipts|accuracy|movers)/.test(setHtml) && setHtml.includes('href="/feed"'));
t("a set page uses the catalogue id or the branded tile", setHtml.includes("function pictureSrc") && setHtml.includes("row.icon") && setHtml.includes("function cropStyle") && setHtml.includes("brandedTile") && setHtml.includes("catalogue-images.json") && setHtml.includes("/api/card-img?pid=") && setHtml.includes("Sealed line") && !setHtml.includes("tcgplayer-cdn.tcgplayer.com/product/") && !setHtml.includes("images.pokemontcg.io") && !setHtml.includes("String(data.logo)") && !setHtml.includes("The picture is missing."));
t("a visible row has a picture or a branded tile", visualGaps(cardPage).length === 0 && visualGaps(setHtml).length === 0 && visualGaps(renderSearch()).length === 0 && visualGaps((await (await renderPath("/artists/ken-sugimori", fetchImpl)).text())).length === 0 && visualGaps((await (await renderPath("/board", fetchImpl, { feed: true })).text())).length === 0);
const board = await (await renderPath("/board", fetchImpl, { feed: true })).text();
t("movers keep slabs off the list", board.includes("Slabs") && board.includes("graded feed") && board.includes("Alakazam"));
t("a mover's % names its window, never one day", board.includes("+4.2% 30D") && !/one day/i.test(board) && board.includes("over 7 or 30 days"));
const post = await (await renderPath("/post-office", fetchImpl)).text();
t("post office drops the catalog line", !post.includes(LOCKED) && !post.includes('id="fresh"'));
const method = await (await renderPath("/methodology", fetchImpl)).text();
t("methodology uses the catalog counts", method.includes("28,030") && method.includes("3,235"));
const badCopy = [stripNews(feedHtml), cardPage, board, method, all].map(clean).filter((html) => BANNED.test(html));
if (badCopy.length) for (const h of [stripNews(feedHtml), cardPage, board, method, all].map(clean)) { const m = h.match(BANNED); if (m) console.error("banned:", m[0], h.slice(Math.max(0, m.index - 80), m.index + 40)); }
t("pages skip the banned words", badCopy.length === 0);
const postClean = clean(post);
t("the locked pick line is the only exception", !BANNED.test(postClean));

const env = {
  PUBLIC_FETCH: fetchImpl,
  ASSETS: { fetch: async () => new Response("asset", { status: 200, headers: { "content-type": "text/html" } }) },
};
const homeFeed = await worker.fetch(new Request("https://catchemtcg.com/feed"), env);
t("the worker sends /feed home", homeFeed.status === 302 && new URL(homeFeed.headers.get("location"), "https://catchemtcg.com").pathname === "/");
const moved = await worker.fetch(new Request("https://catchemtcg.com/movers"), env);
t("movers sends home when the feed is off", moved.status === 302 && new URL(moved.headers.get("location"), "https://catchemtcg.com").pathname === "/");
const old = await worker.fetch(new Request("https://catchemtcg.com/p/sv3pt5-etb"), env);
t("an old lander redirects", old.status === 301);
const pulse = await worker.fetch(new Request("https://catchemtcg.com/pulse"), env);
t("pulse sends home when the feed is off", pulse.status === 302 && new URL(pulse.headers.get("location"), "https://catchemtcg.com").pathname === "/");
const app = await worker.fetch(new Request("https://catchemtcg.com/app"), env);
t("app does not land on the feed", app.status === 301 && new URL(app.headers.get("location"), "https://catchemtcg.com").pathname === "/");
const on = { ...env, FEED_ENABLED: "true" };
const opened = await worker.fetch(new Request("https://catchemtcg.com/feed"), on);
const openedHtml = await opened.text();
t("the worker serves the feed when the flag is on", openedHtml.includes("The Feed") && openedHtml.includes(" · <span>") && !openedHtml.includes("Load more"));
t("feed share card has og tags", openedHtml.includes('property="og:title"') && openedHtml.includes("The Feed · Catch&#39;em") && openedHtml.includes('property="og:description"') && openedHtml.includes("Daily market reads") && openedHtml.includes('content="https://catchemtcg.com/feed"') && openedHtml.includes('property="og:image" content="https://catchemtcg.com/og.png"') && openedHtml.includes('name="twitter:card" content="summary_large_image"'));
const movedOn = await worker.fetch(new Request("https://catchemtcg.com/movers"), on);
t("movers redirects to the board when the flag is on", movedOn.status === 301 && movedOn.headers.get("location").endsWith("/board"));
const pulseOn = await worker.fetch(new Request("https://catchemtcg.com/pulse"), on);
t("pulse redirects to the feed when the flag is on", pulseOn.status === 301 && pulseOn.headers.get("location").endsWith("/feed"));
t("the header is one row and the dock hides on a wide screen", feedHtml.includes("menu-btn") && feedHtml.includes("min-width:1024px") && feedHtml.includes(".dock{display:none") && feedHtml.includes("TCGplayer market") && !feedHtml.includes("2 days of history") && !feedHtml.includes("Axis from the low"));
t("the shared nav names Feed and the feed route stays gated when the flag is off", cardPage.includes('href="/feed">Feed') && (await renderPath("/feed", fetchImpl, {})).status === 302 && (await (await renderPath("/c/tcgcsv-10", fetchImpl, { feed: true })).text()).includes('href="/feed">Feed'));
t("a vote that does not save uses plain words", feedHtml.includes("Votes are not open yet.") && !feedHtml.includes("server store"));
t("a mover name keeps the main width", board.includes("row mover") && board.includes("-webkit-line-clamp:2") && board.includes("mover-stat"));
const indexHtml = await readFile(new URL("../index.html", import.meta.url), "utf8");
const homeAssets = { fetch: async () => new Response(indexHtml, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } }) };
const homeOff = await (await worker.fetch(new Request("https://catchemtcg.com/"), { ...env, ASSETS: homeAssets })).text();
const homeOn = await (await worker.fetch(new Request("https://catchemtcg.com/"), { ...env, ASSETS: homeAssets, FEED_ENABLED: "true" })).text();
t("open access homepage has no club and no plan price", !homeOff.includes("Join the Catch'em Club") && !homeOff.includes("Join the Premium waitlist") && !homeOff.includes("See Premium") && !homeOff.includes(">Get Premium<") && !homeOff.includes("$14.99") && !homeOff.includes("Discord Premium") && !homeOff.includes("checkout.stripe.com") && !/lifetime|forever/i.test(homeOff));
const homeGated = await (await worker.fetch(new Request("https://catchemtcg.com/"), { ...env, ASSETS: homeAssets, OPEN_ACCESS: "false" })).text();
t("switch off: baked home has no club to restore", !homeGated.includes("Join the Catch'em Club") && !homeGated.includes("Join the Premium waitlist") && !homeGated.includes("See Premium") && !homeGated.includes("First 222") && !homeGated.includes("Discord Premium") && !homeGated.includes("<span>Premium</span>") && !homeGated.includes("$14.99"));
const homeLive = await (await worker.fetch(new Request("https://catchemtcg.com/"), { ...env, ASSETS: homeAssets, PREMIUM_MODE: "live", OPEN_ACCESS: "false" })).text();
t("switch off + live mode does not restore a baked club", !homeLive.includes("Join the Catch'em Club") && !homeLive.includes("See Premium") && !homeLive.includes("The Premium role and your numbered First 222 role") && !homeLive.includes("First 222") && !homeLive.includes("Discord Premium") && !homeLive.includes("$14.99"));

t("homepage does not claim a free Premium entry route", !homeOff.includes("free entry route") && !/AMOE|no purchase necessary/i.test(homeOff) && !homeOff.includes("giveaway auto-entry") && homeOff.includes("A friendly place for Pokemon collectors to talk cards, sets and prices.") && !homeOff.includes("investors"));
t("the homepage tools keep Feed, Post Office and the six-tool order", homeOff.includes('id="home-tools"') && homeOff.includes('id="tool-feed"') && homeOff.indexOf('id="tool-collection"') < homeOff.indexOf('id="tool-heatmap"') && homeOff.indexOf('id="tool-explore"') < homeOff.indexOf('id="tool-feed"') && homeOff.indexOf('id="tool-feed"') < homeOff.indexOf('id="tool-rip"') && homeOff.includes("Daily reads, published each morning.") && homeOff.includes('href="/feed">Open the Feed') && !homeOff.includes("What you get") && !homeOff.includes("Daily market reads.") && !homeOff.includes("<h3>Sets</h3>") && homeOff.includes('href="/sets">Sets</a>') && homeOff.includes("<h3>Post Office</h3>") && homeOff.includes("Closed Beta") && homeOff.includes('href="/post-office"') && !homeOff.includes("/post-office/app") && !homeOff.includes("Post Office is open") && !homeOff.includes("investors"));
t("the homepage keeps Feed in the nav, the dock, a quick link and the Feed tile, and the hero has no gold feed button", (homeOff.match(/href="\/feed"/g) || []).length === 4 && !homeOff.includes('class="btn btn-primary" href="/feed"') && (homeOn.match(/href="\/feed"/g) || []).length === 4 && !homeOn.includes('class="btn btn-primary" href="/feed"') && homeOn.includes('href="/feed">Open the Feed'));
t("the hero is the line, the search and the product wall, with no button row", homeOn.includes('class="hero-search"') && !homeOn.includes('class="actions"') && !homeOff.includes('class="actions"') && !homeOn.includes('class="btn btn-ghost" href="/post-office">Post Office') && !homeOff.includes("Browse sets") && !homeOn.includes('class="kicker"'));
t("the home screen keeps the sticker wordmark and the product fan", BRAND.wordmark === "catch'em" && homeOff.includes('class="logo-word">catch<') && homeOff.includes('class="logo-word logo-plain"') && !homeOff.includes('class="logo-apos"') && homeOff.includes('class="logo-word logo-em">em<') && !homeOff.includes('class="brand"') && !homeOff.includes("logo-mark") && homeOff.includes(".fan{"));
const abra = "Abra latest price fell from $1.94 on Sep 3 to $1.48 on Oct 3, down 23.7%.";
t("the read starts at the price move and keeps the price, the date, and the percent", readUnderTitle("Abra", abra) === "latest price fell from $1.94 on Sep 3 to $1.48 on Oct 3, down 23.7%.");
t("a name and number come off the front of the read", readUnderTitle("Talonflame - 091/088", "Talonflame - 091/088 latest price rose from $1.26 on Sep 26 to $1.92 on Oct 3, up 52.4%.") === "latest price rose from $1.26 on Sep 26 to $1.92 on Oct 3, up 52.4%.");
t("the latest-price line drops the name and keeps the figures", readUnderTitle("Charizard", "The latest price of Charizard is $944.53 on Oct 3.") === "The latest price is $944.53 on Oct 3." && readUnderTitle("Keldeo (47)", "The latest price of Keldeo (47) is $3.16 on Oct 3.") === "The latest price is $3.16 on Oct 3.");
t("a line that is only the title shows no read", readUnderTitle("Abra", "Abra") === "" && readUnderTitle("Abra", "Abra.") === "" && readUnderTitle("Abra", "") === "");
t("the sentence does not say the name again", !readUnderTitle("Gyarados", "Gyarados latest price rose from $12.00 on Sep 3 to $18.00 on Oct 3, up 50.0%.").includes("Gyarados"));
t("the set and the card id already on the card are shown, and a missing one stays off", cardIdentity({ name: "Gyarados", set: "SV: Scarlet & Violet 151", sku: "tcgcsv-516693" }) === "SV: Scarlet & Violet 151 · tcgcsv-516693" && cardIdentity({ name: "Gyarados", sku: "tcgcsv-516693" }) === "tcgcsv-516693" && cardIdentity({ name: "Gyarados", set: "SV: Scarlet & Violet 151" }) === "SV: Scarlet & Violet 151" && cardIdentity({ name: "Gyarados" }) === "");
const talonPrice = "Talonflame - 091/088 latest price rose from $1.26 on Sep 26 to $1.92 on Oct 3, up 52.4%.";
const gyaraPrice = "Gyarados latest price fell from $1.57 on Sep 18 to $1.36 on Sep 25, down 13.4%.";
t("Talonflame starts at the price move and shows the set and id already on the card", readUnderTitle("Talonflame - 091/088", talonPrice) === "latest price rose from $1.26 on Sep 26 to $1.92 on Oct 3, up 52.4%." && !readUnderTitle("Talonflame - 091/088", talonPrice).includes("Talonflame") && cardIdentity({ name: "Talonflame - 091/088", set: "ME03: Perfect Order", sku: "tcgcsv-684406" }) === "ME03: Perfect Order · tcgcsv-684406");
t("the Talonflame fact is the short count, with no catalogue and no invented set", pokemonFactLine({ name: "Talonflame", set: "", sku: "pokemon-talonflame", cardCount: 15, artistCount: 8, dex: 662 }) === "Talonflame (#662): 15 cards, 8 artists." && !/catalog/i.test(pokemonFactLine({ name: "Talonflame", cardCount: 15, artistCount: 8, dex: 662 })) && cardIdentity({ name: "Talonflame", set: "", sku: "pokemon-talonflame" }) === "pokemon-talonflame");
t("Gyarados starts at the price move and shows the set and id already on the card", readUnderTitle("Gyarados", gyaraPrice) === "latest price fell from $1.57 on Sep 18 to $1.36 on Sep 25, down 13.4%." && !readUnderTitle("Gyarados", gyaraPrice).includes("Gyarados") && cardIdentity({ name: "Gyarados", set: "SV: Scarlet & Violet 151", sku: "tcgcsv-516693" }) === "SV: Scarlet & Violet 151 · tcgcsv-516693");
t("the Gyarados fact is the short count, with no catalogue and no invented set", pokemonFactLine({ name: "Gyarados", set: "", sku: "pokemon-gyarados", cardCount: 42, artistCount: 11, dex: 130 }) === "Gyarados (#130): 42 cards, 11 artists." && !/catalog/i.test(pokemonFactLine({ name: "Gyarados", cardCount: 42, artistCount: 11, dex: 130 })) && cardIdentity({ name: "Gyarados", set: "", sku: "pokemon-gyarados" }) === "pokemon-gyarados");
t("a fact keeps its counts and does not start with the name", readUnderTitle("Talonflame", "Talonflame has 15 cards in the catalog, drawn by 14 artists, and the national dex number on those cards is 663.") === "has 15 cards in the catalog, drawn by 14 artists, and the national dex number on those cards is 663.");
const counted = countPublishedReads({ cards: {
  a: { id: "a", kind: "single", asOf: "2026-10-03", path: "A latest price fell from $1.00 on Sep 3 to $1.10 on Oct 3, up 10.0%." },
  b: { id: "b", kind: "sealed", asOf: "2026-09-25", path: "B latest price fell from $2.00 on Sep 1 to $1.50 on Sep 25, down 25.0%." },
  c: { id: "c", kind: "news", readKind: "news", asOf: "2026-10-03", path: "A headline." },
}});
t("catalogue counts use reads in the file, skip news, and name the latest file day", counted && counted.total === 2 && counted.onDay === 1 && counted.day === "2026-10-03");
t("a file with no reads adds nothing", countPublishedReads({ cards: {} }) === null && countPublishedReads({ reads: [{ kind: "news", asOf: "2026-10-03" }] }) === null);
const openPremRes = await worker.fetch(new Request("https://catchemtcg.com/premium"), env);
t("open access redirects /premium to home", openPremRes.status === 302 && new URL(openPremRes.headers.get("location"), "https://catchemtcg.com").pathname === "/");
const gatedEnv = { ...env, OPEN_ACCESS: "false" };
const premium = await worker.fetch(new Request("https://catchemtcg.com/premium"), gatedEnv);
const premiumHtml = await premium.text();
const liveEnv = { ...env, PREMIUM_MODE: "live", OPEN_ACCESS: "false" };
const premiumLiveRes = await worker.fetch(new Request("https://catchemtcg.com/premium"), liveEnv);
const premiumLive = await premiumLiveRes.text();
const lock = "The rate you check out at stays yours while you stay subscribed or on a valid pause. Cancel and the number is retired. If you come back, you pay the public rate then on the site.";
t("switch off: premium defaults to the waitlist", premium.status === 200 && premiumHtml.includes("Join the Premium waitlist") && !premiumHtml.includes("$14.99") && !premiumHtml.includes(">Get Premium</a>") && !premiumHtml.includes("checkout.stripe.com") && !premiumHtml.includes("buy.stripe.com") && !premiumHtml.includes("First 222"));
t("switch off: premium is a worker page", pageKind("/premium") === "premium" && premiumLiveRes.status === 200);
t("premium pause and cancel sit together", premiumLive.includes('class="prem-acts"') && premiumLive.includes(">Manage in Discord with /premium</a>") && premiumLive.includes("Pause or cancel in Discord with /premium.") && premiumLive.includes('href="https://discord.gg/fUSjxDX4Hy"'));
t("premium keeps the lock sentence", premiumLive.includes(lock));
t("premium skips lifetime, forever, and investing words", !/lifetime|forever/i.test(premiumLive) && !BANNED.test(clean(premiumLive)) && !/pay to win|more entries/i.test(premiumLive));
t("premium sells the club", premiumLive.includes("<h1>Catch'em Premium · $14.99 USD a month</h1>") && premiumLive.includes('class="prem-join"') && premiumLive.includes(">Get Premium</a>") && premiumLive.includes("7-day refund on your first charge. Cancel anytime."));
t("premium drops the blanket number claim and card-only", !premiumLive.includes("Claim your First 222 number.") && !premiumLive.includes("Card payments only."));
t("premium says Premium members", premiumLive.includes("Premium members") && !premiumLive.includes("Pokémon members") && !premiumLive.includes("Pokemon"));
t("premium hides a missing seat count and the updated line", !premiumLive.includes("numbers left") && !premiumLive.includes("Updated ") && !premiumLive.includes('id="fresh"'));
t("premium drops the internal notes", !premiumLive.includes("does not take a payment") && !premiumLive.includes("same weight"));
t("premium has the joining card and the faq", premiumLive.includes("Everything free, plus:") && premiumLive.includes("First 222") && !premiumLive.includes("Early beta access") && !premiumLive.includes("Private member channels") && !premiumLive.includes("Bigger tool limits") && !premiumLive.includes("50 AI Ideas") && premiumLive.includes("Pause up to 2 months in any 12. Your number and rate stay. Or cancel anytime.") && premiumLive.includes("Pause or cancel in Discord with /premium."));
const paidWait = await (await worker.fetch(new Request("https://catchemtcg.com/?premium=success"), env)).text();
t("waitlist does not show a checkout return", !paidWait.includes("Payment sent.") && !paidWait.includes("checkout.stripe.com"));
const paid = await (await worker.fetch(new Request("https://catchemtcg.com/?premium=success"), liveEnv)).text();
const stopped = await (await worker.fetch(new Request("https://catchemtcg.com/premium?premium=cancel"), liveEnv)).text();
t("a paid return names the role and the number", paid.includes("Payment sent.") && paid.includes("Discord Premium turns on when the payment lands. You get the Premium role and a First 222 number in Discord. Then run /pull week."));
t("a canceled checkout says nothing was charged", stopped.includes("No charge.") && stopped.includes("Checkout was canceled. Nothing was charged. Run /premium in Discord when you want to try again."));

t("premium does not claim free entry or AMOE", !/free entry|AMOE|no purchase necessary|mail-?in/i.test(premiumLive));
t("premium marks not-yet-live perks coming soon", premiumLive.includes('Vault Votes <span class="prem-soon">Coming soon</span>') && premiumLive.includes('Member drops <span class="prem-soon">Coming soon</span>') && !premiumLive.includes("member-only drops") && !premiumLive.includes("Premium votes"));
t("premium does not promise a Stadium giveaway auto-entry", !premiumLive.includes("monthly Stadium giveaway auto-entry") && !premiumLive.includes("giveaway auto-entry") && premiumLive.includes("Watch up to 25 cards or products."));
t("join premium uses the discord flow", premiumLive.includes('class="prem-join" href="https://discord.gg/fUSjxDX4Hy"') && !premiumLive.includes("checkout.stripe.com") && !/href="\/(board|receipts|accuracy)/.test(premiumLive));
t("the chart readout sits above the buttons", feedHtml.includes("chart-readout") && feedHtml.includes("pointerdown") && !feedHtml.includes("chart-hover"));

const fact = {
  id: "pokemon-duraludon",
  sku: "pokemon-duraludon",
  readKind: "pokemon",
  kind: "pokemon",
  name: "Duraludon",
  headline: "Duraludon has 19 cards in the catalog, drawn by 12 artists, and the national dex number on those cards is 884.",
  path: "Duraludon has 19 cards in the catalog, drawn by 12 artists, and the national dex number on those cards is 884.",
  cardCount: 19,
  artistCount: 12,
  dex: 884,
  source: "pokemontcg.io",
  date: "2026-09-28",
  why: "Card count is cards in data/card-catalogue.json whose data/card-attrs.json dex is 884.",
};
const priced = { id: "move-tcgcsv-10-7", sku: "tcgcsv-10", kind: "single", name: "Alakazam", headline: "Alakazam is up.", price: 12.5, set: "Base Set", path: "Alakazam latest price rose from $10 on Sep 1 to $12.50 on Sep 2, up 25%." };
const emptyFact = { id: "pokemon-missing", readKind: "pokemon", kind: "pokemon", name: "Missing", headline: "Missing has no counts." };
const browseDoc = {
  unfiltered: ["move-tcgcsv-99-7", "move-tcgcsv-10-7"],
  ranked: ["move-tcgcsv-10-7", "move-tcgcsv-99-7"],
  filters: { wave: { items: [] } },
};
t("a fact already in the file stays, and a fact without counts or a source does not", isFactRow(fact) && keepFeedRead(fact) && !isFactRow(emptyFact) && !keepFeedRead(emptyFact) && !isFactRow({ ...fact, source: "" }));
t("keeping a fact does not invent a price", !(fact.price > 0));
const loop = buildFeedLoop([priced, fact, emptyFact], browseDoc, {});
t("the short front stays first and the shuffled reads already in the file follow", loop.map((r) => r.id).join(",") === "move-tcgcsv-10-7,pokemon-duraludon,move-tcgcsv-99-7");
t("a later file id is not an invented price", loop[2] && loop[2].id === "move-tcgcsv-99-7" && loop[2].pending === true && loop[2].price == null);
const setLoop = buildFeedLoop([priced, fact], browseDoc, { filter: "set", set: "Base Set" });
t("one set still shows the catalogue id", setLoop.some((r) => r.id === "move-tcgcsv-99-7") && setLoop.some((r) => r.id === "move-tcgcsv-10-7"));
t("one set matches the slug already stored on the row", buildFeedLoop([{ ...priced, set: "Other", setSlug: "base-set" }], browseDoc, { filter: "set", set: "base-set" }).some((r) => r.id === "move-tcgcsv-10-7" && r.setSlug === "base-set"));
t("one set with nothing picked does not repeat prices", buildFeedLoop([priced, fact], browseDoc, { filter: "set" }).length === 0);
t("a pokemon fact says the short count and does not say catalogue", pokemonFactLine(fact) === "Duraludon (#884): 19 cards, 12 artists." && !/catalog/i.test(pokemonFactLine(fact)));
t("japanese stays off when that count is not on the row", !pokemonFactLine(fact).includes("Japanese"));
t("a japanese count already on the row is not added", pokemonFactLine({ ...fact, japaneseCount: 4 }) === "Duraludon (#884): 19 cards, 12 artists.");
{
  const attrs = { "sv5-180": { dex: 108 }, "base4-48": { dex: 108 }, "sv5-124": { dex: 108 }, "sm11-161": { dex: 108 } };
  const catalogue = {
    "sv5-180": { name: "Lickitung", artist: "A", setName: "Temporal Forces", number: "180", price: 30.28, priceUpdatedAt: "2026/08/22", priceFinish: "holofoil", priceSource: "tcgplayer via pokemontcg.io", releaseDate: "2024/03/22", tcgPlayerId: 542901 },
    "base4-48": { name: "Lickitung", artist: "B", setName: "Base Set 2", number: "48", price: 2.02, priceUpdatedAt: "2026/08/22", priceFinish: "normal", priceSource: "tcgplayer via pokemontcg.io", releaseDate: "2000/02/24" },
    "sv5-124": { name: "Lickitung", artist: "A", setName: "Temporal Forces", number: "124", price: 0.22, priceUpdatedAt: "2026/08/22", priceSource: "tcgplayer via pokemontcg.io", releaseDate: "2024/03/22" },
    "sm11-161": { name: "Lickitung", artist: "C", setName: "Unified Minds", number: "161", releaseDate: "2019/08/02" },
  };
  const built = buildPokemonPages(attrs, catalogue);
  const lick = built.bySlug.lickitung;
  const withPics = { ...lick, cards: lick.cards.map((card) => ({ ...card, image: card.id === "sm11-161" ? "" : "/data/editor/tcg/" + card.id + ".png" })) };
  const page = renderPokemon(withPics, "");
  const words = page.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ");
  const order = [...page.matchAll(/<span class="num">([^<]*)<\/span>/g)].map((m) => m[1]).join(",");
  t("a Pokémon page is every catalog card for that dex, highest price first", lick.cardCount === 4 && lick.cards.length === 4 && order === "180,48,124,161");
  t("the page names the card, the set, and the number, and hides ids", page.includes(">Lickitung<") && page.includes("Temporal Forces") && page.includes("Base Set 2") && page.includes("Unified Minds") && !words.includes("tcgcsv") && !words.includes("base4-48") && !words.includes("pokemon-lickitung") && !words.includes("The picture is missing.") && !words.includes("The cutout is missing."));
  t("a stored price keeps its date, and a card with no price says so", page.includes("TCGplayer market") && page.includes("$30.28") && page.includes("Aug 22, 2026") && page.includes("No price yet") && (page.match(/No price yet/g) || []).length === 1);
  t("a TCGplayer link is only the stored product id", page.includes('href="https://www.tcgplayer.com/product/542901"') && page.includes(">Find listings on TCGplayer<") && (page.match(/tcgplayer\.com\/product\//g) || []).length === 1 && productLink({ name: "Lickitung" }) === "" && productLink({ id: "base4-48", name: "Lickitung" }) === "");
  t("a missing catalogue picture is a branded tile", page.includes('class="tile tile-card"') && page.includes('src="/data/editor/tcg/sv5-180.png"') && page.includes("loading=\"lazy\"") && page.includes("mon-grid") && page.includes("repeat(2,minmax(0,1fr))") && page.includes("min-width:768px") && page.includes("min-width:1280px") && page.includes("Set order"));
  t("the hero without a cutout is the branded tile", page.includes('class="poke-hero"') && !page.includes("The cutout is missing"));
}
t("priced cards stay highest first and a blank price stays off", pricedMonCards([
  ["a", "Duraludon", "Set A", "", "", "", 2],
  ["b", "Duraludon V", "Set B", "", "", "", 9],
  ["c", "Duraludon", "Set C", "", "", "", 0],
  ["d", "Other", "Set D", "", "", "", 40],
], "Duraludon").map((row) => row.id).join(",") === "b,a");
const pull = pricedMonCards([
  { id: "move-1", sku: "tcgcsv-1", name: "Duraludon", set: "Base Set", price: 4, image: "https://tcgplayer-cdn.tcgplayer.com/product/1_in_400x400.jpg", href: "/c/tcgcsv-1" },
  { id: "move-2", sku: "tcgcsv-2", name: "Duraludon", set: "Set B", price: 9, cutout: "/cards/visuals/duraludon.png", href: "https://www.tcgplayer.com/product/2" },
  { name: "Duraludon", price: 0 },
], "Duraludon");
t("a pull-down row keeps the price, the set, and the card id, and does not invent a link or a cutout", pull.map((row) => row.id).join(",") === "move-2,move-1" && pull[0].sku === "tcgcsv-2" && pull[0].set === "Set B" && pull[0].price === 9 && pull[0].cutout === "/cards/visuals/duraludon.png" && pull[0].link === "https://www.tcgplayer.com/product/2" && !pull[1].cutout && !pull[1].link && tcgLink({ href: "/c/tcgcsv-1", image: "https://tcgplayer-cdn.tcgplayer.com/product/1_in_400x400.jpg" }) === "");
t("a fact cutout is the one already on that Pokémon", factCutout([{ kind: "cutout", species: "Gyarados", src: "/cards/visuals/gyarados.png" }], "Gyarados") === "/cards/visuals/gyarados.png" && factCutout([{ name: "Gyarados", image: "https://tcgplayer-cdn.tcgplayer.com/product/1.jpg" }], "Gyarados") === "" && factCutout(null, "Talonflame") === "");
const newsDoc = { asOf: "2026-10-02", items: [
  { kind: "news", title: "A new Pokémon TCG set is out.", url: "https://example.com/a", source: "Bulbagarden", date: "2026-10-02", sentence: "The file says a new Pokémon TCG set is out. A second sentence stays. A third sentence stays off." },
  { kind: "news", title: "New merch collection starring Dedenne.", url: "https://example.com/merch", source: "Bulbagarden", date: "2026-10-02", sentence: "The Pokémon Company announced a merch collection." },
  { kind: "news", title: "Get codes for the Pokémon GO Night Out.", url: "https://example.com/go", source: "Pokémon GO", date: "2026-10-02", sentence: "Get codes for the Pokémon GO Night Out." },
  { kind: "news", title: "A new scout in Pokémon Masters EX.", url: "https://example.com/masters", source: "Bulbagarden", date: "2026-10-02" },
  { kind: "news", title: "Pokémon Horizons episode review.", url: "https://example.com/anime", source: "Bulbagarden", date: "2026-10-02", sentence: "This episode of the anime looks at a town." },
  { kind: "news", title: "Pokémon GO celebrates the Pokémon TCG.", url: "https://example.com/go-tcg", source: "Pokémon GO", date: "2026-10-02", sentence: "A Pokémon TCG event is live." },
  { kind: "news", title: "Old recap.", url: "https://example.com/b", source: "PokeBeach", date: "2026-08-01", sentence: "The column looks at an event." },
  { kind: "news", title: "「大会」開催！", url: "https://example.com/c", source: "Pokémon Card (Japan)", date: "2026-10-02", language: "ja", region: "jp", note: "Translation is missing." },
  { kind: "news", title: "「ここから」世界で発売！", titleEn: "Japan: The Pokémon TCG 30th products will go on sale worldwide", originalTitle: "「ここから」世界で発売！", url: "https://example.com/d", source: "Pokémon Card (Japan)", date: "2026-10-02", language: "ja", region: "jp" },
  { kind: "news", title: "「ここから」開催！", titleEn: "Japan: A first Pokémon Card event is being held", originalTitle: "「ここから」開催！", url: "https://example.com/jp-only", source: "Pokémon Card (Japan)", date: "2026-10-02", language: "ja", region: "jp" },
  { kind: "news", title: "A new card revealed", url: "https://example.com/e", source: "PokeBeach", date: "2026-08-20" },
  { kind: "news", title: "A booster box date.", url: "https://example.com/f", source: "PokeBeach", date: "2026-08-01", sentence: "The source says the booster box releases on October 10, 2026.", setDate: "November 6th", product: "Booster Box" },
]};
const newsRows = newsSlice(newsDoc);
const keptA = newsRows.find((row) => row.href === "https://example.com/a");
t("a news slice keeps the English title, the date, and the source link", keptA && keptA.name === "A new Pokémon TCG set is out." && keptA.asOf === "2026-10-02" && keptA.dayLabel === "Oct 2, 2026" && keptA.source === "Bulbagarden" && keptA.summary === "The file says a new Pokémon TCG set is out. A second sentence stays.");
t("an uncertain translation stays off", !newsRows.some((row) => row.href === "https://example.com/c"));
t("an old item stays off unless the source states a release inside two weeks", !newsRows.some((row) => row.href === "https://example.com/b") && !newsRows.some((row) => row.href === "https://example.com/e") && newsRows.some((row) => row.href === "https://example.com/f"));
t("news keeps Pokémon TCG and drops GO, games, anime, and merch", newsRows.some((row) => row.href === "https://example.com/go-tcg") && !newsRows.some((row) => row.href === "https://example.com/go") && !newsRows.some((row) => row.href === "https://example.com/masters") && !newsRows.some((row) => row.href === "https://example.com/anime") && !newsRows.some((row) => row.href === "https://example.com/merch"));
const boxDate = newsRows.find((row) => row.href === "https://example.com/f");
t("a news row keeps the product and set date already in the file", boxDate && boxDate.details.some((row) => row.label === "Product" && row.value === "Booster Box") && boxDate.details.some((row) => row.label === "Set date" && row.value === "November 6th"));
const linkSets = [
  { slug: "me06-delta-reign", name: "ME06: Delta Reign" },
  { slug: "me01-mega-evolution", name: "ME01: Mega Evolution" },
  { slug: "me-30th-celebration", name: "ME: 30th Celebration" },
  { slug: "sv-prismatic-evolutions", name: "SV: Prismatic Evolutions" },
  { slug: "sv02-paldea-evolved", name: "SV02: Paldea Evolved" },
  { slug: "celebrations", name: "Celebrations" },
];
const linkProducts = [{ id: "tcgcsv-1", name: "Celebrations Ultra-Premium Collection" }];
const fileStory = newsSlice(feedNews).find((row) => String(row.href || "").includes("3382236_pokemon-card-game-collection-file-premium"));
t("the collection file story keeps one source and date and hides a missing summary", fileStory && fileStory.source === "PokeGuardian" && fileStory.dayLabel === "Sep 25, 2026" && fileStory.name.includes("Collection File Premium") && !fileStory.summary);
t("that story does not invent a set or product link", newsLinkTarget(fileStory, linkSets, linkProducts) == null);
t("two named sets stay off the chip", newsLinkTarget({ name: "Mega Evolution - Delta Reign revealed" }, linkSets, linkProducts) == null);
t("one named set is a set page chip", newsLinkTarget({ name: "Prismatic Evolutions checklist" }, linkSets, linkProducts)?.href === "/sets/sv-prismatic-evolutions");
t("a sealed product name beats the shorter set name", newsLinkTarget({ name: "Celebrations Ultra-Premium Collection restock" }, linkSets, linkProducts)?.href === "/p/tcgcsv-1");
t("a date chip is not a link", newsLinkTarget({ name: "A note", details: [{ label: "Date", value: "Sep 25, 2026" }] }, linkSets, linkProducts) == null);
const japan = newsRows.find((row) => row.href === "https://example.com/d");
t("Japan news says it is Japan news and the file keeps the original title", japan && japan.place === "Japan news" && japan.name === "Japan: The Pokémon TCG 30th products will go on sale worldwide" && japan.originalTitle === "「ここから」世界で発売！" && japan.href === "https://example.com/d");
t("Japan-only news stays off the Feed", !newsRows.some((row) => row.href === "https://example.com/jp-only"));
t("the news filter does not walk price rows", buildFeedLoop([priced, fact], browseDoc, { filter: "news" }).length === 0);
t("the news filter uses the news file slice", buildFeedLoop([], null, { filter: "news", news: newsDoc }).some((row) => row.href === "https://example.com/d"));
const waveBrowse = {
  unfiltered: ["move-tcgcsv-99-7", "move-tcgcsv-10-7"],
  ranked: ["move-tcgcsv-10-7", "move-tcgcsv-99-7"],
  filters: { wave: { items: [{ title: "Ultra Ball reprint", sentence: "Reprints of Ultra Ball.", source: "PokeBeach", date: "2026-08-24", url: "https://example.com/wave", reprint: "Reprints of Ultra Ball." }] } },
};
const mixed = buildFeedLoop([priced, fact], waveBrowse, { news: newsDoc });
t("the default walk keeps the short front and every price id", mixed[0].id === "move-tcgcsv-10-7" && mixed[1].id === "pokemon-duraludon" && mixed.some((r) => r.id === "move-tcgcsv-99-7" && r.pending === true && r.price == null));
t("the default walk mixes news and wave rows already in the files", mixed.some((r) => r.readKind === "news" && r.href === "https://example.com/d") && mixed.some((r) => r.readKind === "wave" && r.href === "https://example.com/wave" && !(r.price > 0)) && mixed.filter((r) => r.readKind === "news").every((r) => !(r.price > 0)));
t("a ranked prices filter still leaves news and wave out", buildFeedLoop([priced, fact], waveBrowse, { filter: "prices", news: newsDoc }).every((r) => r.readKind !== "news" && r.readKind !== "wave"));
const outlier = {
  id: "outlier-sv5-pc-etb",
  sku: "sv5-pc-etb",
  diveId: "sv5-pc-etb",
  readKind: "outlier",
  kind: "outlier",
  name: "Temporal Forces Pokemon Center Elite Trainer Box",
  headline: "Temporal Forces Pokemon Center Elite Trainer Box ask $499.99 on Oct 6 sits 95.5% above its recent median $255.75 — review.",
  path: "Temporal Forces Pokemon Center Elite Trainer Box ask $499.99 on Oct 6 sits 95.5% above its recent median $255.75 — review.",
  price: 499.99,
  asOf: "2026-10-06",
  flagged: { on: "2026-10-06", at: 499.99, first: true },
};
const dive = {
  id: "dive-sv5-pc-etb",
  sku: "sv5-pc-etb",
  diveId: "sv5-pc-etb",
  readKind: "dive",
  kind: "dive",
  name: "Temporal Forces Pokemon Center Elite Trainer Box",
  headline: "Temporal Forces Pokemon Center Elite Trainer Box: $499.99 on Oct 6. Deeper look on the chart.",
  path: "Temporal Forces Pokemon Center Elite Trainer Box: $499.99 on Oct 6. Deeper look on the chart.",
  price: 499.99,
  asOf: "2026-10-06",
  href: "/dive/sv5-pc-etb",
};
t("outlier and dive rows keep their ids", isOutlierRow(outlier) && isDiveRow(dive) && keepFeedRead(outlier) && keepFeedRead(dive) && outlier.sku === "sv5-pc-etb" && dive.diveId === "sv5-pc-etb");
t("no invented solds on outlier or dive copy", !/\bsolds?\b/i.test(outlier.path) && !/\bsolds?\b/i.test(dive.path));
const flagBrowse = {
  unfiltered: ["move-tcgcsv-10-7"],
  ranked: ["move-tcgcsv-10-7"],
  filters: {
    flagged: { items: [outlier], empty: "No flagged prices." },
    dive: { items: [dive], empty: "No deep dives." },
    wave: { items: [] },
  },
};
t("flagged filter returns outlier rows by id", buildFeedLoop([priced, outlier, dive], flagBrowse, { filter: "flagged" }).map((r) => r.id).includes("outlier-sv5-pc-etb"));
t("dive filter returns dive rows by id", buildFeedLoop([priced, outlier, dive], flagBrowse, { filter: "dive" }).map((r) => r.id).includes("dive-sv5-pc-etb"));
const sealedRow = {
  id: "move-tcgcsv-242811-90",
  sku: "tcgcsv-242811",
  kind: "sealed",
  name: "Celebrations Elite Trainer Box",
  set: "Celebrations",
  setSlug: "celebrations",
  headline: "Celebrations Elite Trainer Box is up.",
  path: "Celebrations Elite Trainer Box is up.",
  price: 356.56,
};
t("sealed is a kind and an id, not a product name", isSealedProductRow(sealedRow) && !isSealedProductRow(dive) && !isSealedProductRow({ kind: "sealed" }) && !/elite trainer box/i.test(isSealedProductRow.toString()));
t("sealed filter keeps kind sealed and drops a dive name match", buildFeedLoop([priced, sealedRow], flagBrowse, { filter: "sealed" }).map((r) => r.id).join() === "move-tcgcsv-242811-90");
t("sealed filter is empty when no row has kind sealed", buildFeedLoop([priced, dive], flagBrowse, { filter: "sealed" }).length === 0);
t("prices filter leaves outlier and dive out", buildFeedLoop([priced, outlier, dive], flagBrowse, { filter: "prices" }).every((r) => r.readKind !== "outlier" && r.readKind !== "dive"));
t("default mix includes non-price types when present", buildFeedLoop([priced, fact, outlier, dive], flagBrowse, { news: newsDoc }).some((r) => r.readKind === "news") && buildFeedLoop([priced, fact, outlier, dive], flagBrowse, {}).some((r) => r.readKind === "outlier" || r.readKind === "dive"));
t("flagged and dive empty shelves stay honest", flaggedReads({ filters: { flagged: { items: [] } } }, []).length === 0 && diveReads({ filters: { dive: { items: [] } } }, []).length === 0);

// ── volume reads: a TCGplayer count with its window and source may say "sold" ──
const volume = {
  id: "volume-tcgcsv-662182",
  sku: "tcgcsv-662182",
  readKind: "volume",
  kind: "volume",
  name: "Mega Charizard X ex",
  set: "ME02: Phantasmal Flames",
  headline: "Mega Charizard X ex (ME02: Phantasmal Flames, 013/094): 815 Near Mint copies sold on TCGplayer in the 30 days Sep 5–Oct 4, 133 of them in the last 7 (Sep 28–Oct 4).",
  path: "Mega Charizard X ex (ME02: Phantasmal Flames, 013/094): 815 Near Mint copies sold on TCGplayer in the 30 days Sep 5–Oct 4, 133 of them in the last 7 (Sep 28–Oct 4).",
  why: "TCGplayer sales via PokemonPriceTracker. TCGplayer's daily sold counts for the Holofoil printing in Near Mint, added up; days with no sale add nothing.",
  asOf: "2026-10-04",
  href: "/c/tcgcsv-662182",
  sold: { condition: "Near Mint", printing: "Holofoil", count30d: 815, window30d: { from: "2026-09-05", to: "2026-10-04" }, count7d: 133, window7d: { from: "2026-09-28", to: "2026-10-04" }, source: "TCGplayer sales via PokemonPriceTracker" },
};
t("a verified volume row is kept and its sentence drops sold wording", isVolumeRow(volume) && keepFeedRead(volume) && soldSafeText(volume, volume.path).includes("815 Near Mint listings counted") && !/\b(sold|sales)\b/i.test(soldSafeText(volume, volume.path)));
const forged = { ...volume, id: "volume-forged", sold: { ...volume.sold, source: "eBay" } };
const mismatch = { ...volume, id: "volume-mismatch", sold: { ...volume.sold, count30d: 900 } };
const noWindow = { ...volume, id: "volume-nowindow", sold: { ...volume.sold, window30d: {} } };
t("a volume row without the source, a matching count, or a window is not trusted", !isVolumeRow(forged) && !isVolumeRow(mismatch) && !isVolumeRow(noWindow) && soldSafeText(forged, forged.path) === "");
t("a sold sentence on any other row still comes out", soldSafeText(priced, "Sales volume is 40. 12 copies sold.") === "");
const volBrowse = { ...flagBrowse, filters: { ...flagBrowse.filters, volume: { items: [volume, forged], empty: "No sold counts on file." } } };
t("volume filter returns verified volume rows only", buildFeedLoop([priced, outlier, dive], volBrowse, { filter: "volume" }).map((r) => r.id).join() === "volume-tcgcsv-662182");
t("prices filter leaves volume out", buildFeedLoop([priced, volume], volBrowse, { filter: "prices" }).every((r) => r.readKind !== "volume"));
t("default mix includes the volume read", buildFeedLoop([priced], volBrowse, {}).some((r) => r.id === "volume-tcgcsv-662182"));
t("no volume shelf means no volume rows", volumeReads({ filters: {} }, []).length === 0 && buildFeedLoop([priced], flagBrowse, { filter: "volume" }).length === 0);
const volAll = renderAll({ asOf: "2026-10-06", reads: [volume, { id: "only-sold", headline: "Sales volume is 40 copies sold.", price: 10 }] }, "");
t("all reads keeps the attributed volume line and drops the bare sold claim", volAll.includes("815 Near Mint listings counted on TCGplayer") && !volAll.includes("Sales volume is 40") && !volAll.includes("copies sold"));

const quiet = {
  id: "quiet-tcgcsv-1",
  sku: "tcgcsv-1",
  readKind: "quiet",
  kind: "quiet",
  name: "Piplup",
  set: "Diamond & Pearl",
  path: "No TCGplayer sales recorded in 7 days. That is not a scarcity claim. Piplup stayed $2.03 in Near Mint over Sep 28–Oct 4.",
  headline: "No TCGplayer sales recorded in 7 days. That is not a scarcity claim. Piplup stayed $2.03 in Near Mint over Sep 28–Oct 4.",
  why: "No TCGplayer sales recorded in 7 days. That is not a scarcity claim. Piplup stayed $2.03 in Near Mint over Sep 28–Oct 4.",
  asOf: "2026-10-04",
  href: "/c/tcgcsv-1",
  receipt: { days: 7, price: 2.03, from: "2026-09-28", to: "2026-10-04" },
};
const quietForged = { ...quiet, id: "quiet-forged", path: "No sales. Scarce.", headline: "No sales. Scarce.", why: "No sales. Scarce.", receipt: { days: 7, price: 2.03 } };
t("a shape row keeps its sentence only with the clause and the price", isShapeRow(quiet) && keepFeedRead(quiet) && soldSafeText(quiet, quiet.path).includes("No TCGplayer listings counted in 7 days.") && !/\b(sold|sales)\b/i.test(soldSafeText(quiet, quiet.path)) && !isShapeRow(quietForged) && soldSafeText(quietForged, "12 copies sold.") === "");
const shapeBrowse = { ...flagBrowse, filters: { ...flagBrowse.filters, quiet: { items: [quiet, quietForged], empty: "No quiet Near Mint window is on file." } } };
t("the quiet filter returns the verified row only", buildFeedLoop([priced], shapeBrowse, { filter: "quiet" }).map((r) => r.id).join() === "quiet-tcgcsv-1");
t("prices filter leaves a shape row out", buildFeedLoop([priced, quiet], shapeBrowse, { filter: "prices" }).every((r) => r.readKind !== "quiet"));
t("default mix includes the shape read", buildFeedLoop([priced], shapeBrowse, {}).some((r) => r.id === "quiet-tcgcsv-1"));
t("the feed lists the view switcher and hides sold filters without a sold file", renderFeed({ asOf: "2026-10-06", reads: [priced] }, "").includes('data-feed-switch="1"') && renderFeed({ asOf: "2026-10-06", reads: [priced] }, "").includes("Quiet patterns") && !renderFeed({ asOf: "2026-10-06", reads: [priced] }, "").includes('value="quiet">No sales') && !renderFeed({ asOf: "2026-10-06", reads: [priced] }, "").includes('value="volume">Volume') && !renderFeed({ asOf: "2026-10-06", reads: [priced] }, "").includes('value="soldflat">Sold, price flat') && !renderFeed({ asOf: "2026-10-06", reads: [priced] }, "").includes('value="solddown">Sold, price down'));

const conditionCard = {
  id: "conditions-tcgcsv-211451",
  name: "Carracosta GX",
  readKind: "conditions",
  kind: "conditions",
  path: "Near Mint $1.45 and Lightly Played $1.10 for Carracosta GX on Oct 5. Two condition prices. Not a grade result.",
  receipt: { date: "2026-10-05", nearMint: 1.45, played: 1.1, playedCondition: "Lightly Played" },
};
const marketCard = {
  id: "mktmove-me5-pack",
  name: "Pitch Black Booster Pack",
  readKind: "mktmove",
  kind: "mktmove",
  path: "The TCGplayer market price for Pitch Black Booster Pack went from $5.73 to $5.89 over Oct 6–Oct 7. The eBay ask stayed $10.25. The market price changed. The ask did not. Asks are not sales.",
  receipt: { from: "2026-10-06", to: "2026-10-07", marketFrom: 5.73, marketTo: 5.89, ask: 10.25 },
};
const mixCard = {
  id: "mix-tcgcsv-138598",
  name: "Persian",
  readKind: "mix",
  kind: "mix",
  path: "Persian, Sep 29–Oct 5: 7 Near Mint, 2 Lightly Played, 0 Moderately Played, 1 Heavily Played. This is the mix of copies that sold, not the copy in your hand.",
  receipt: { from: "2026-09-29", to: "2026-10-05", conditions: [{ condition: "Near Mint", sold: 7 }, { condition: "Lightly Played", sold: 2 }, { condition: "Moderately Played", sold: 0 }, { condition: "Heavily Played", sold: 1 }] },
};
const spreadCard = {
  id: "spread-sm11-booster-box",
  name: "Unified Minds Booster Box",
  readKind: "spread",
  kind: "spread",
  path: "The search for Unified Minds Booster Box asks from $3,250.00 to $6,933.97. Asking prices from the search. Not sold prices.",
  receipt: { low: 3250, high: 6933.97 },
};
const shownLines = [conditionCard, marketCard, mixCard, spreadCard].map(shownRead);
t("a shown read keeps the name and does not say for on or for went", shownLines.every((line) => line && !line.includes("for on") && !line.includes("for went") && !line.startsWith(",") && !line.startsWith(" ")) && shownRead(conditionCard).includes("Carracosta GX") && shownRead(marketCard).includes("Pitch Black Booster Pack") && shownRead(mixCard).startsWith("Persian") && shownRead(spreadCard).includes("Unified Minds Booster Box"));
t("an ask spread is a plain asking range from the receipt", shownRead(spreadCard) === "Asks on eBay for Unified Minds Booster Box range from $3,250 to $6,934 (listings, not listings gone).");
t("every shown read starts with a capital", shownLines.every((line) => /^[A-Z]/.test(line)) && shownRead({ name: "Abra", path: "abra latest price rose from $1.00 on Sep 3 to $1.10 on Oct 3.", kind: "single", readKind: "price" }).startsWith("Abra"));
t("a missing name is put back and a leading comma is not a sentence", shownRead({ name: "Persian", path: ", Sep 29–Oct 5: 7 Near Mint.", readKind: "price", kind: "single" }).startsWith("Persian") && !shownRead({ name: "Persian", path: ", Sep 29–Oct 5: 7 Near Mint.", readKind: "price", kind: "single" }).startsWith(","));

const liveNews = newsSlice(feedNews);
const dedenne = liveNews.find((row) => row.href === "https://bulbagarden.net/threads/new-merch-collection-starring-dedenne-joltik-and-more-electric-types-coming-soon-to-pokemon-centers-in-japan.311717/");
const nightOut = liveNews.find((row) => row.href === "https://pokemongo.com/news/pokemon-night-out-twitch-drops2026");
const japanFile = liveNews.find((row) => row.href === "https://www.pokemon-card.com/info/005559.html");
const valentine = liveNews.find((row) => row.href === "https://www.pokebeach.com/forums/threads/pokemon-to-release-first-ever-valentine%E2%80%99s-day-tcg-set.157072/");
const goTcg = liveNews.find((row) => row.href === "https://pokemongo.com/news/tcg-30th-celebration-event");
t("the news file drops merch and Pokémon GO with no TCG angle", !dedenne && !nightOut && valentine && valentine.dayLabel === "Oct 1, 2026" && valentine.summary.startsWith("We can exclusively reveal") && goTcg && goTcg.source === "Pokémon GO");
t("the Japan-only event in the news file stays off the Feed", !japanFile && !liveNews.some((row) => /^Japan:/.test(row.name)));
const rankedLoop = buildFeedLoop([priced, fact], browseDoc, { filter: "prices" });
t("a ranked filter stays in ranked order and leaves the fact out", rankedLoop.map((r) => r.id).join(",") === "move-tcgcsv-10-7,move-tcgcsv-99-7" && rankedLoop.every((r) => !(r.readKind === "pokemon")));
t("the pokemon filter is file order, not a shuffle", buildFeedLoop([priced, fact], browseDoc, { filter: "pokemon" }).map((r) => r.id).join(",") === "pokemon-duraludon");
t("premium can hide fact rows", buildFeedLoop([priced, fact], browseDoc, { hideFacts: true }).every((r) => r.id !== "pokemon-duraludon"));
t("the same name is still two cards when the ids differ", buildFeedLoop([
  { id: "base5-3", name: "Blastoise", headline: "Dark Blastoise.", price: 4, kind: "single" },
  { id: "sv3pt5-200", name: "Blastoise", headline: "151 Blastoise.", price: 9, kind: "single" },
], null, {}).map((r) => r.id).join(",") === "base5-3,sv3pt5-200");
const factHtml = renderFeed({ asOf: "2026-09-27", reads: [priced, fact, emptyFact] }, "", "", { premium: true });
const leadJson = JSON.parse(factHtml.match(/id="feed-lead">([\s\S]*?)<\/script>/)[1]);
const keptFact = leadJson.find((r) => r.id === "pokemon-duraludon");
t("the live lead keeps the no-price fact and drops the empty one", keptFact && keptFact.cardCount === 19 && keptFact.dex === 884 && !("price" in keptFact) && !leadJson.some((r) => r.id === "pokemon-missing"));
const monFn = factHtml.slice(factHtml.indexOf("function mountMon"), factHtml.indexOf("function cardEl"));
t("the fact card says the English count and does not link a Pokémon page", factHtml.includes("pokemonFactLine(card)") && !factHtml.includes('"/pokemon/"+') && !factHtml.includes("/video/studio.html") && !factHtml.includes('href="/news"') && factHtml.includes(">News<") && factHtml.includes("Quiet patterns") && factHtml.includes('href="/feed?v=facts"') && !factHtml.includes("card.why"));
t("a missing cutout is a branded tile and the news filter says there is no news", !factHtml.includes("The cutout is missing.") && factHtml.includes("function factCutLine") && factHtml.slice(factHtml.indexOf("function factCutLine"), factHtml.indexOf("function cardEl")).includes("brandedTile(") && factHtml.slice(factHtml.indexOf("function factCutLine"), factHtml.indexOf("function cardEl")).includes("cutoutSrc(card)") && !factHtml.includes("The picture is missing.") && factHtml.includes("function newsTile") && factHtml.includes("news-tile") && !factHtml.includes("news-preview") && factHtml.includes("There is no news.") && factHtml.includes("No flagged prices.") && factHtml.includes("No deep dives.") && factHtml.includes("No wave or reprint news."));
const newsFn = factHtml.slice(factHtml.indexOf("function newsDetailHtml"), factHtml.indexOf("function factCutLine"));
t("a news read is the same modern card with the side arrows, no Previous or Next bar", newsFn.includes('className="feed-card news-card"') && newsFn.includes(">NEWS<") && newsFn.includes("news-sum") && newsFn.includes("Read at ") && newsFn.includes("dayLabel") && newsFn.includes("news-by") && newsFn.includes("news-chip") && !newsFn.includes("safeNewsHtml") && !newsFn.includes("news-meta") && !newsFn.includes(">Date<") && !newsFn.includes("card.asOf") && !factHtml.includes('textContent=news?"Previous"') && !factHtml.includes('bar.className="news-bar"') && factHtml.includes('stage.classList.remove("is-news")') && factHtml.includes("news-card{flex:0 0 auto"));
t("a fact with the same headline and path paints that sentence once", factHtml.includes("headline===pathText") && factHtml.includes("sameSentence||line") && !factHtml.includes("The cutout is missing."));
t("premium sees the hide control and the unranked loop walks the shuffled file", factHtml.includes("Hide Pokémon facts") && factHtml.includes("browse.ranked") && factHtml.includes("browse.unfiltered") && !factHtml.includes('id="hide-facts" hidden') && !factHtml.includes("No path is stored") && !factHtml.includes("the last step is"));
t("the unranked loop mixes news and wave rows already on the file", factHtml.includes("Mix news, wave, flagged, and dive rows already on the file into the shuffled walk.") && factHtml.includes("while(ei<extras.length)"));
t("the feed view switcher replaces the old filter row", factHtml.includes('data-feed-switch="1"') && factHtml.includes('class="fv-pills"') && factHtml.includes(">Top<") && factHtml.includes(">Facts<") && factHtml.includes(">Movers<") && factHtml.includes(">Reads<") && factHtml.includes("Quiet patterns") && factHtml.includes(">Releases<") && factHtml.includes(">News<") && factHtml.includes(">Mine<") && factHtml.includes('href="/feed?v=patterns"') && !factHtml.includes('id="feed-customize"') && !factHtml.includes('id="f-loop"') && !factHtml.includes('value="quiet">No sales') && !factHtml.includes('value="volume">Volume') && !factHtml.includes('value="mix">Condition mix') && !factHtml.includes('value="soldflat">Sold, price flat') && !factHtml.includes('value="solddown">Sold, price down') && factHtml.includes("No signal reads tonight.") && factHtml.includes("function moreBlock") && factHtml.includes("<b>Why.</b>") && factHtml.includes("What would make this wrong.") && factHtml.includes("pageMode!==\"read\"") && factHtml.includes("position:sticky") && factHtml.includes("overflow-x:auto") && factHtml.includes("min-height:44px") && factHtml.includes("URLSearchParams(location.search)") && factHtml.includes('.get("f")') && factHtml.includes("history.pushState") && factHtml.includes("Nothing in this filter.") && factHtml.includes("browse.ranked") && factHtml.includes("browse.unfiltered") && !factHtml.includes("pill-menu") && factHtml.includes("function readUnderTitle") && factHtml.includes("function dropTitleName") && factHtml.includes("function cardIdentity") && factHtml.includes("card-meta") && factHtml.includes("isFact(card)?pokemonFactLine(card):moveLine(card)") && factHtml.includes("if(!path) return \"\";") && factHtml.includes("function __name(t,v)") && !factHtml.includes("No path is stored") && !factHtml.includes("the last step is"));
t("the feed moves one read at a time", factHtml.includes("Math.abs(dx)<60") && factHtml.includes("Math.abs(dx)<=Math.abs(dy)") && factHtml.includes("ArrowLeft") && factHtml.includes("ArrowRight") && !factHtml.includes('addEventListener("wheel"') && factHtml.includes("prefers-reduced-motion: reduce") && factHtml.includes('pos+" of "+total') && factHtml.includes('.get("r")') && factHtml.includes("is-bounce-next") && factHtml.includes("is-enter-next") && factHtml.includes("200ms") && factHtml.includes("feed-arrows-seen") && factHtml.includes('aria-label","Previous"') && factHtml.includes('aria-label","Next"') && factHtml.includes("touch-action:pan-y") && !factHtml.includes('id="feed-count"') && factHtml.includes("function setLine") && factHtml.includes("html(setName)") && !factHtml.includes("html(ident)"));
t("ATH ATL copy uses filled triangle words", factHtml.includes("▲ high") && factHtml.includes("▼ low"));
const shippingCard = '<h2>Correction log</h2><div class="c"><div class="d">2026-08-23 <span class="chip m">AFFECTED A PUBLISHED NUMBER</span></div><div class="w">shipping comparison</div></div><div class="c"><div class="w">auto-fix rewrote a price</div></div><h2>Kept</h2>';
const hiddenNotes = hidePublishedNotes(shippingCard);
t("a public page drops the correction log and the shipping card", !hiddenNotes.includes("Correction log") && !hiddenNotes.includes("AFFECTED A PUBLISHED NUMBER") && !/auto-fix/i.test(hiddenNotes) && hiddenNotes.includes("Kept"));
const searchHtml = renderSearch();
// Closest match first; the ranker puts the higher price first inside the same fit (search-relevance.test).
t("search pages 40 at a time, closest match first, with the stored price and rarity", searchHtml.includes("let limit=40;") && searchHtml.includes("limit+=40") && searchHtml.includes("rankCatalog(q, rows, limit+1, codes)") && searchHtml.includes(".slice(0,limit)") && !searchHtml.includes(".sort(byValue)") && !searchHtml.includes("No market price") && searchHtml.includes("set-logos.json") && searchHtml.includes("r[8]") && searchHtml.includes("r[9]"));

const lagLine = "SV: Prismatic Evolutions: Prismatic Evolutions Booster Pack latest price rose from $8.00 on Sep 3 to $9.00 on Oct 3, up 12.5%. The booster box is $134.46 on Oct 3, the same price as $134.46 on Sep 3. Singles in the set with a price on both days: 4 up, 0 down, 1 unchanged.";
const lag = {
  id: "lag-prismatic",
  readKind: "lag",
  kind: "lag",
  name: "SV: Prismatic Evolutions",
  headline: lagLine,
  path: lagLine,
  pack: { from: 8, fromDate: "2026-09-03", to: 9, toDate: "2026-10-03" },
  box: { from: 134.46, fromDate: "2026-09-03", to: 134.46, toDate: "2026-10-03" },
};
const lagHalf = { id: "lag-half", readKind: "lag", kind: "lag", headline: "Pack only.", pack: { from: 8, fromDate: "2026-09-03", to: 9, toDate: "2026-10-03" } };
const supply = { id: "supply-one", readKind: "supply", kind: "supply", headline: "Listing total for this product.", listings: 42, listingsAsOf: "2026-10-03" };
const supplyBlank = { id: "supply-blank", readKind: "supply", kind: "supply", headline: "No listing total on the row." };
t("a lag stays only when both prices and the dates are on the row", isLagRow(lag) && keepFeedRead(lag) && !isLagRow(lagHalf) && !keepFeedRead(lagHalf));
t("a supply row is the listing total, and a missing total stays out", isSupplyRow(supply) && keepFeedRead(supply) && !isSupplyRow(supplyBlank) && !keepFeedRead(supplyBlank));
t("two files that disagree on price or listings leave the product out", filesDisagree({ id: "tcgcsv-1", price: 10, listings: 5 }, { price: 11, listings: 5 }) && filesDisagree({ listings: 4 }, { listings: 9 }) && !filesDisagree({ price: 10 }, { price: 10 }) && !filesDisagree({ price: 10 }, { listings: 4 }));
const built = renderFeed({ asOf: "2026-10-03", reads: [priced, fact, lag, lagHalf, supply, supplyBlank] }, "", "", {});
const builtLead = JSON.parse(built.match(/id="feed-lead">([\s\S]*?)<\/script>/)[1]);
t("the feed build keeps a move, a lag, a supply line, and a fact", builtLead.map((r) => r.id).join(",") === "move-tcgcsv-10-7,lag-prismatic,pokemon-duraludon,supply-one");
t("the feed build has no volume line", !built.includes("No sales count yet") && !built.includes("Sales volume") && !builtLead.some((r) => r.id === "lag-half" || r.id === "supply-blank"));


t("a newer card price disagrees with the older read", readStaleAgainstCard(
  { sku: "tcgcsv-516693", readKind: "price", kind: "single", price: 1.36, asOf: "2026-09-25" },
  { id: "tcgcsv-516693", price: 0.39, asOf: "2026-09-27" },
) === true);
t("an older card price does not drop a later read", readStaleAgainstCard(
  { sku: "tcgcsv-684406", readKind: "price", kind: "single", price: 1.92, asOf: "2026-10-03" },
  { id: "tcgcsv-684406", price: 1.44, asOf: "2026-09-27" },
) === false);
t("a fact is not dropped as a stale price", readStaleAgainstCard(
  { sku: "pokemon-gyarados", readKind: "pokemon", kind: "pokemon", asOf: "2026-09-25" },
  { id: "tcgcsv-516693", price: 0.39, asOf: "2026-09-27" },
) === false);
const staleFiles = {
  ...files,
  "reads.json": { asOf: "2026-10-03", priceStaleIds: ["move-tcgcsv-516693-7"], reads: [
    { id: "move-tcgcsv-684406-7", sku: "tcgcsv-684406", kind: "single", readKind: "price", name: "Talonflame - 091/088", headline: "Talonflame price.", path: "Talonflame - 091/088 latest price rose from $1.26 on Sep 26 to $1.92 on Oct 3, up 52.4%.", price: 1.92, asOf: "2026-10-03" },
    { id: "move-tcgcsv-516693-7", sku: "tcgcsv-516693", kind: "single", readKind: "price", name: "Gyarados", headline: "Gyarados price.", path: "Gyarados latest price fell from $1.57 on Sep 18 to $1.36 on Sep 25, down 13.4%.", price: 1.36, asOf: "2026-09-25" },
    { id: "pokemon-gyarados", sku: "pokemon-gyarados", readKind: "pokemon", kind: "pokemon", name: "Gyarados", headline: "Gyarados has 42 cards in the catalog, drawn by 22 artists, and the national dex number on those cards is 130.", path: "Gyarados has 42 cards in the catalog, drawn by 22 artists, and the national dex number on those cards is 130.", cardCount: 42, artistCount: 22, dex: 130, source: "pokemontcg.io" },
  ]},
  "buckets/06.json": [{ id: "tcgcsv-684406", name: "Talonflame - 091/088", price: 1.44, asOf: "2026-09-27" }],
  "buckets/93.json": [{ id: "tcgcsv-516693", name: "Gyarados", price: 0.39, asOf: "2026-09-27" }],
};
const staleFetch = async (url) => {
  const rel = (String(url).split("/public/")[1] || "").split("?")[0];
  if (!staleFiles[rel]) return { ok: false, status: 404, json: async () => null, text: async () => "" };
  return { ok: true, status: 200, json: async () => staleFiles[rel], text: async () => JSON.stringify(staleFiles[rel]) };
};
resetJsonCache();
const staleHtml = await (await renderPath("/feed", staleFetch, { feed: true })).text();
const staleLead = JSON.parse(staleHtml.match(/id="feed-lead">([\s\S]*?)<\/script>/)[1]);
t("the feed keeps Talonflame and the Gyarados fact, and drops the older Gyarados price from priceStaleIds", staleLead.map((r) => r.id).join(",") === "move-tcgcsv-684406-7,pokemon-gyarados");
t("the feed asks the card file before it shows that price", staleHtml.includes("function readStaleAgainstCard") && staleHtml.includes("function stalePrice"));

// ── every inline client script must parse ──
// A regex written inside a template literal loses its backslashes; on Oct 6
// "/\\/p\\/…/" shipped as "//p/…" and the whole feed script stopped.
{
  const pages = {
    feed: renderFeed({ asOf: "2026-10-06", reads: [volume, outlier, dive] }, "", "stamp", { feed: true }),
    search: renderSearch({ feed: true }),
    mine: renderMine("stamp", { feed: true }),
    sets: renderSets({ sets: [] }, "stamp", { feed: true }),
    set: renderSetShell("base", "stamp"),
  };
  const broken = [];
  for (const [name, page] of Object.entries(pages)) {
    for (const m of String(page).matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)) {
      if (/application\/(ld\+)?json/.test(m[1])) continue;
      let code = m[2];
      if (/^\s*[\[{]/.test(code)) continue;
      // Module scripts: drop the import lines and parse the body as an async function.
      if (/type=["']module["']/.test(m[1])) code = "(async()=>{" + code.replace(/^\s*import\s[^;]+;\s*$/gm, "") + "\n})";
      try { new vm.Script(code); } catch (e) { broken.push(`${name}: ${e.message}`); }
    }
  }
  t("every inline client script parses", broken.length === 0);
  if (broken.length) console.error(broken.join("\n"));
}

{
  const shell = renderSetShell("me-30th-celebration", "Updated");
  t("a set page draws the list without wiping a loaded title", shell.includes('let rows=[], shown=48, setLogo=""') && shell.includes("officialSrc(r, catImages)") && shell.includes("altAttr(pic)") && !shell.includes("pictureSrc(r, data.logo)") && shell.includes('title.textContent==="Set"') && shell.includes("This set did not load."));
  t("a set page keeps a labelled section and does not mix it into the first page", shell.includes('r=>!r.section') && shell.includes('class="set-section"') && shell.includes('id="sections"') && shell.includes("location.hash") && shell.includes("scrollIntoView"));
  t("a set page offers All, Master set, and Base set only", shell.includes('id="scope"') && shell.includes(">All</option>") && shell.includes("Master set") && shell.includes("Base set only"));
  t("a set page can tick owned printings on this device", shell.includes("Grand master") && shell.includes("My set") && shell.includes("catchem-set:") && shell.includes("Cost to complete") && shell.includes("cards unpriced") && shell.includes('data-own'));
  t("a set page writes the completion line from the file", shell.includes('id="completion"') && shell.includes('bits.push(cards+" cards")') && shell.includes('" printings"') && shell.includes('" sealed"') && shell.includes("Number.isInteger(data.cards)") && shell.includes("Number.isInteger(data.printings)") && shell.includes("Number.isInteger(data.sealed)"));
  t("a set row names the printing", shell.includes("r.printing") && shell.includes('bits.push("Case")'));
  const dated = renderSets({ sets: [{ slug: "me-30th-celebration", name: "ME: 30th Celebration", era: "Mega Evolution", single: 191, sealed: 38, priced: 227, release: "2026-09-16" }] }, "");
  t("a set card writes Sep 2026, an era pill and one quiet count line", dated.includes("<span>Sep 2026</span>") && dated.includes('class="sb-pill">ME<') && !dated.includes(">2026-09-16<") && dated.includes("191 cards · 38 sealed") && !dated.includes("priced"));
  t("an index chart is a level and a price chart keeps $", shell.includes("indexLevel=/index/i.test") && shell.includes("maximumFractionDigits:1") && shell.includes('"$"+Number(n)'));
  const linked = [
    factHtml,
    renderSearch(),
    renderMethod(null),
    renderPremium(""),
    renderPost("", ""),
    renderSets(sets, ""),
    shell,
  ].join("\n");
  const dead = deadLocals(localPaths(linked), pageKind);
  t("rendered pages link no dead path", dead.length === 0);
  if (dead.length) console.error(dead.join("\n"));
  const fetched = scriptFetchPaths(linked).filter((path) => path.startsWith("/"));
  const deadFetch = deadLocals(fetched, pageKind);
  t("a script fetch the site cannot serve fails the check", deadFetch.length === 0 && deadLocals(scriptFetchPaths('<script>fetch("/no-such-page")</script>'), pageKind).join() === "/no-such-page");
  if (deadFetch.length) console.error(deadFetch.join("\n"));
  t("a path the site cannot serve fails the check", deadLocals(["/no-such-page"], pageKind).join() === "/no-such-page" && deadLocals(["/sets", "/corrections"], pageKind).length === 0);
  t("a script template is not a path", localPaths(`<a href="/dive/'+encodeURIComponent(diveId)+'">x</a><a href="/sets">Sets</a>`).join() === "/sets" && scriptFetchPaths('<script>fetch("/data/feed/"+part+".json");fetch("/data/feed/meta.json")</script>').join() === "/data/feed/meta.json");
  t("the chip row fades and a blank filter says so", factHtml.includes("chip-more") && factHtml.includes("chip-scroller") && factHtml.includes("min-width:0") && factHtml.includes("--chip-fade") && factHtml.includes("sealedAvailable") && factHtml.includes("function shownRead") && factHtml.includes("Asks on eBay for ") && factHtml.includes("function photoEl") && factHtml.includes("brandedTile") && !factHtml.includes("card.image") && factHtml.includes("No sealed reads tonight.") && factHtml.includes("function __name") && factHtml.includes("let look=null") && factHtml.includes("setSlug") && factHtml.includes("/data/feed/catalogue.json") && factHtml.includes("/data/sets.json") && !factHtml.includes('loopFilter==="sealed" || (loopFilter==="set" && !wantedSet)'));
t("a cut filter chip fades out and the main taps are at least 44px", factHtml.includes("width:var(--chip-fade,48px);pointer-events:none;background:var(--paper);z-index:6") && factHtml.includes(`--paper:${TOKENS.paper}`) && factHtml.includes("a.tap,.site-foot a{min-height:44px") && factHtml.includes(".hc-pill{appearance:none") && factHtml.includes("min-height:44px;min-width:44px"));
  t("index drops the old audience line", !indexHtml.includes("Made for collectors, rippers and flippers.") && !indexHtml.includes("rippers and flippers") && indexHtml.includes("Catch'em. From Base Set to the latest drops."));
}

{
  const { imageTag } = await import("../src/catalogue-image.mjs");
  const ui = await readFile(new URL("../src/ui.mjs", import.meta.url), "utf8");
  const single = imageTag("/api/card-img?pid=610435", "card", "Dudunsparce", { kind: "single", crop: true });
  const sealed = imageTag("/api/card-img?pid=654136", "sealed", "ETB", { kind: "sealed", crop: false });
  t("a single card picture uses the Post Office card face", /class="shot card-face"/.test(single) && single.includes('data-crop-card="1"'));
  t("a sealed picture is not a card face", !sealed.includes("card-face") && !sealed.includes("data-crop-card"));
  t("the card face is the Post Office formula", /img\.card-face\{display:block;aspect-ratio:63\/88;object-fit:contain;object-position:center;background:var\(--paper\);border-radius:14px/.test(ui) && ROOT_CSS.includes(`--paper:${TOKENS.paper}`));
  t("feed, set and search card pictures use the card face", ui.includes('img.className="card-face"') && ui.includes("shot card-face thumb") && ui.includes(".feed-card img.card-face{"));
}

{
  // Artist page sort chips.
  const cards = [
    { id: "a", name: "Charmander", price: 5, setSlug: "base-set", num: "46/102" },
    { id: "b", name: "alakazam", price: null, setSlug: "sv-151", num: "65/165" },
    { id: "c", name: "Blastoise", price: 200, setSlug: "base-set", num: "2/102" },
    { id: "d", name: "Zapdos", price: 12, setSlug: "sv-151", num: "145/165" },
    { id: "e", name: "Mew", price: 0, setSlug: "unknown", num: "1" },
  ];
  const rel = { "base-set": "1999-01-09", "sv-151": "2023-09-22" };
  const ids = (sort) => sortArtistCards(cards, sort, rel).map((c) => c.id).join("");
  t("artist sort: default keeps the published order", ids("") === "abcde" && ids("nonsense") === "abcde");
  t("artist sort: name A–Z ignores case", ids("name-asc") === "bcaed");
  t("artist sort: name Z–A", ids("name-desc") === "deacb");
  t("artist sort: price high–low, unpriced last", ids("price-desc") === "cdabe");
  t("artist sort: price low–high, unpriced last", ids("price-asc") === "adcbe");
  t("artist sort: newest set first, then card number", ids("release-desc") === "bdcae");
  t("artist sort: oldest set first, then card number", ids("release-asc") === "cabde");
  const page = renderArtist({ name: "Ken Sugimori", slug: "ken-sugimori", cards, index: [], indexCards: 3, indexNote: "Median day-over-day move of 3 of 5 cards." }, "", { sort: "price-desc", releaseBySlug: rel });
  t("artist page: one chip per sort, the chosen one pressed", (page.match(/class="sort-chip"/g) || []).length === ARTIST_SORTS.length && /href="\/artists\/ken-sugimori\?sort=price-desc" data-sort="price-desc" aria-pressed="true"/.test(page));
  t("artist page: Default chip links to the bare URL", /href="\/artists\/ken-sugimori" data-sort="" aria-pressed="false"/.test(page));
  t("artist page: price sort says unpriced cards go last", page.includes("2 cards with no market price are listed last."));
  t("artist page: index states the card count", page.includes("Artist index, chain-linked. 3 of 5 cards") && page.includes("Median day-over-day move of 3 of 5 cards."));
  t("artist page: cards render in the sorted order", page.indexOf("/c/c\"") < page.indexOf("/c/d\"") && page.indexOf("/c/d\"") < page.indexOf("/c/a\""));
  const ui = await readFile(new URL("../src/ui.mjs", import.meta.url), "utf8");
  t("chart: a missing day lifts the line", ui.includes('(i&&!cut(i)?"L":"M")'));
}

{
  const spark = sparkSvg(decodeSpark("2:4,0:5", "2026-10-09"));
  const moves = spark.match(/[ML]/g) || [];
  t("a 30-day spark leaves the missing day open", decodeSpark("2:4,0:5", "2026-10-09").join("|") === "2026-10-07,4|2026-10-09,5" && moves.filter((c) => c === "M").length === 2);
  const view = quickView(quickCard, {});
  const raw = JSON.stringify(view);
  t("the sheet uses the exact day or a dash", view.windows[0].pct === 0 && view.windows[1].pct === -20 && view.windows[2].pct === -20 && view.windows[1].from === "2026-09-09" && view.windows[1].to === "2026-10-09");
  t("the sheet does not print an internal id", !raw.includes("tcgcsv") && !("id" in view) && view.printing === "Holofoil" && view.tcgUrl === "https://www.tcgplayer.com/product/110");
  const sheet = renderSearch();
  t("search rows open the sheet and can draw a 30-day spark", sheet.includes('data-quick') && sheet.includes("catchemSpark") && sheet.includes("/data/sparks/") && sheet.includes('id="qsheet"') && sheet.includes("Escape") && sheet.includes("Full page"));
  const setShell = renderSetShell("base");
  const artist = renderArtist({ name: "Ken Sugimori", slug: "ken-sugimori", cards: [{ id: "tcgcsv-10", name: "Alakazam", set: "Base Set", num: "1", price: 12.5 }] }, "");
  const mon = renderPokemon({ name: "Abra", slug: "abra", cards: [{ id: "tcgcsv-10", name: "Abra", set: "Base Set", number: "43", price: 1 }] }, "");
  const feed = renderFeed({ asOf: "2026-09-27", reads: [{ id: "heating-tcgcsv-10", sku: "tcgcsv-10", name: "Alakazam", headline: "Alakazam is heating up.", price: 12.5, source: "TCGplayer market", asOf: "2026-09-27", href: "/c/tcgcsv-10" }] }, "", "", { feed: true });
  t("set, artist, pokemon, and feed rows open the sheet", setShell.includes("data-quick") && artist.includes('data-quick="tcgcsv-10"') && mon.includes('data-quick="tcgcsv-10"') && feed.includes("data-quick") && feed.includes("productIdOf"));
  const mine = renderMine("");
  t("a saved row opens the sheet", mine.includes("data-quick"));
  resetJsonCache();
  const doc = await quickFor("tcgcsv-110", fetchImpl, { feed: false });
  t("one product history is the stored series", doc && doc.price === 8 && doc.hist.length === 4 && doc.hist[3][0] === "2026-10-09" && doc.photo.crop === true && doc.photo.src.includes("pid=110"));
  resetJsonCache();
  const sealed = await quickFor("tcgcsv-503313", fetchImpl, { feed: false });
  t("sealed listings stay listings", sealed && sealed.kind === "sealed" && sealed.listings.text.startsWith("eBay listings") && !sealed.listings.text.includes("—") && !sealed.listings.text.toLowerCase().includes("sale") && !JSON.stringify(sealed).includes("tcgcsv"));
  const missing = await worker.fetch(new Request("https://catchemtcg.com/api/quick?id=tcgcsv-999"), env);
  t("an unknown product is not invented", missing.status === 404);
}

{
  const rot = await import("../src/rotation.mjs");
  const { renderCard: paintCard } = await import("../src/ui.mjs");
  const marks = Object.values(rot.SET_MARKS);
  const rotatedN = marks.filter((mark) => rot.ROTATED_DATES[mark]).length;
  const asHtml = (s) => String(s).replaceAll("&", "&" + "amp;").replaceAll("'", "&#" + "39;");
  const line = asHtml(rot.PRINT_RUN_LINE);
  t("28 sets have a letter and 11 of those letters have left", Object.keys(rot.SET_MARKS).length === 28 && rotatedN === 11 && Object.keys(rot.ROTATED_DATES).join() === "F,G");
  t("only F and G have announcement dates", rot.ROTATED_DATES.F === "April 11, 2025" && rot.ROTATED_DATES.G === "April 10, 2026" && rot.setRotation("swsh01-sword-and-shield-base-set").rotated === "" && rot.setRotation("sv05-temporal-forces").rotated === "");
  const guide = await (await renderPath("/rotation", fetchImpl)).text();
  const visible = guide.replace(/<script[\s\S]*?<\/script>/g, "");
  t("rotation is a page with the approved paragraphs and both sources", pageKind("/rotation") === "rotation" && guide.includes("<h1>Rotation and print runs</h1>") && visible.includes("In 2025 that was F (April 11).") && visible.includes(asHtml("In 2026 it was G (April 10), which covered 2023 sets like Scarlet & Violet, Paldea Evolved, Obsidian Flames and 151.")) && visible.includes("Historically, once a set rotates, it stops getting new print runs.") && visible.includes("The main exception is older packs turning up in tins and collections after rotation.") && visible.includes("https://www.pokemon.com/us/pokemon-news/2025-pokemon-tcg-standard-format-rotation-announcement") && visible.includes("https://www.pokemon.com/us/pokemon-news/2026-pokemon-tcg-standard-format-rotation-announcement"));
  t("the guide does not use a third-party image or call a set reprinted", !visible.includes("images.pokemontcg.io") && !visible.includes("scrydex") && !/reprint/i.test(visible) && !visible.includes("Prismatic") && !BANNED.test(clean(visible)));
  const g = renderSetShell("sv01-scarlet-and-violet-base-set");
  t("a G set shows the mark, the April 10 date, and the print-run line", g.includes("Regulation mark G.") && g.includes(">Rotated April 10, 2026<") && g.includes('href="/rotation"') && g.includes(line) && !/reprint/i.test(g));
  const f = renderSetShell("swsh12-silver-tempest");
  t("an F set uses the April 11 date", f.includes("Regulation mark F.") && f.includes(">Rotated April 11, 2025<") && f.includes(line));
  const h = renderSetShell("sv05-temporal-forces");
  t("an H set shows the letter and no rotated date", h.includes("Regulation mark H.") && !h.includes("Rotated") && !h.includes(line) && h.includes('href="/rotation"'));
  const d = renderSetShell("swsh02-rebel-clash");
  t("a D set is not given an invented date", d.includes("Regulation mark D.") && !d.includes("Rotated"));
  const prismatic = renderSetShell("sv-prismatic-evolutions");
  const journey = renderSetShell("sv09-journey-together");
  const base = renderSetShell("base");
  t("prismatic, journey together, and base get no letter", !prismatic.includes("Regulation mark") && !journey.includes("Regulation mark") && !base.includes("Regulation mark") && !prismatic.includes(line) && !prismatic.includes("Rotated"));
  const one51 = renderSetShell("sv-scarlet-and-violet-151");
  t("151 shows mark G and April 10 and does not say it was reprinted", one51.includes("Regulation mark G.") && one51.includes(">Rotated April 10, 2026<") && !/reprint/i.test(one51));
  const feed = renderFeed({ reads: [{ id: "r-sv", headline: "Paldea Evolved box.", set: "SV02: Paldea Evolved", setSlug: "sv02-paldea-evolved", price: 9, source: "TCGplayer market", asOf: "2026-10-10", kind: "sealed" }] }, "", "", { feed: true });
  t("a read on a rotated set can say the print-run line", feed.includes("function printRunLine") && feed.includes("printRunLine(card)") && feed.includes(rot.PRINT_RUN_LINE) && feed.includes('"sv02-paldea-evolved":1') && feed.includes('"sv02: paldea evolved":1'));
  const product = paintCard({ id: "tcgcsv-1", name: "Booster Box", set: "SV02: Paldea Evolved", setSlug: "sv02-paldea-evolved", kind: "sealed", price: 90, source: "TCGplayer market" }, "");
  const other = paintCard({ id: "tcgcsv-2", name: "ETB", set: "SV: Prismatic Evolutions", setSlug: "sv-prismatic-evolutions", kind: "sealed", price: 80, source: "TCGplayer market" }, "");
  t("a product on a rotated set gets the one-liner and prismatic does not", !product.includes("No reads on file") && product.includes(line) && !product.includes("Regulation mark") && !other.includes(line) && !/reprint/i.test(product));
}

{
  const named = [
    ["home", indexHtml],
    ["feed", await (await renderPath("/feed", fetchImpl, { feed: true })).text()],
    ["set", await (await renderPath("/sets/base", fetchImpl)).text()],
    ["product", await (await renderPath("/c/tcgcsv-10", fetchImpl, { feed: true })).text()],
    ["premium", renderPremium("")],
  ];
  const missed = [];
  for (const [name, html] of named) {
    const paths = localPaths(html);
    const dead = deadLocals(paths, pageKind);
    if (dead.length) missed.push(name + " dead " + dead.join(","));
    for (const path of paths) {
      if (path === "/" || path.startsWith("/api/") || path.startsWith("/data/") || path.startsWith("/auth/")) continue;
      const res = await worker.fetch(new Request("https://catchemtcg.com" + path), { ...env, FEED_ENABLED: "true" });
      if (res.status === 404) missed.push(name + " " + path + " " + res.status);
    }
  }
  t("home, feed, a set, a product, and premium link no 404", missed.length === 0);
  if (missed.length) console.error(missed.join("\n"));
  const one = chartBox([["2026-01-01", 10], ["2026-10-01", 12]], "TCGplayer market, daily");
  t("30D, 90D, and 1Y stay off when that range has one price", !one.includes('data-range="30D"') && !one.includes('data-range="90D"') && !one.includes('data-range="1Y"') && one.includes('data-range="All"'));
  const run = [];
  for (let i = 0; i < 40; i++) run.push([new Date(Date.parse("2026-08-01T00:00:00Z") + i * 86400000).toISOString().slice(0, 10), 10 + i]);
  const many = chartBox(run, "TCGplayer market, daily");
  t("30D stays when that range has two or more prices", many.includes('data-range="30D"') && !many.includes('data-range="1Y"'));
  t("a missing calendar day is its own segment", splitDated([{ date: "2026-08-01", ask: 10 }, { date: "2026-08-03", ask: 12 }], "ask").length === 2);
  t("premium copy strings from the old hero are absent", !renderPremium("").includes("Claim your First 222 number.") && !renderPremium("").includes("Card payments only."));
  t("premium refund line comes from policy.mjs only", renderPremium("").includes(REFUND_LINE));
}

if (fail) process.exit(1);
console.log("rebuild routes ok");

await import("./track-record-hidden.test.mjs");
await import("./data-cache.test.mjs");
await import("./chart-no-gaps.test.mjs");
await import("./year-range.test.mjs");
await import("./launch-fixes-2.test.mjs");
await import("./launch-fixes.test.mjs");
await import("./read-year.test.mjs");
await import("./card-page.test.mjs");
await import("./card-deep.test.mjs");
await import("./sealed-deep.test.mjs");
await import("./weekly.test.mjs");
await import("./rip.test.mjs");
await import("./indexes-fill.test.mjs");
await import("./polish.test.mjs");
await import("./read-sheet.test.mjs");
await import("./compare.test.mjs");
{
  const { cacheKeyUrl } = await import("../src/edge-cache.mjs");
  const ok = cacheKeyUrl("https://catchemtcg.com/feed?utm_source=x&fbclid=1&s=20&t=a&ref=y&twclid=z&gclid=g#top") === "https://catchemtcg.com/feed";
  const keep = cacheKeyUrl("https://catchemtcg.com/sets?sort=new&utm_medium=x") === "https://catchemtcg.com/sets?sort=new";
  console.log((ok && keep ? "  ok  " : "  FAIL ") + "cache key drops tracking params and keeps real ones");
  if (!(ok && keep)) process.exitCode = 1;
}
