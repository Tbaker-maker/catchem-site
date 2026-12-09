// Every Feed tab has rows. Root cause of the Dec 2 "Nothing in this view tonight." on Facts, Movers,
// Reads, Releases and News: the page only drew reads.json rows with a `view` field, the published
// file had none yet, and Movers and Releases were never reads rows. These tests fail on that code.
import worker from "../src/index.mjs";
import { resetJsonCache } from "../src/data.mjs";
import { buildFeedViews, viewOf } from "../src/feed-rows.mjs";

let fail = 0;
const t = (name, ok, extra = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : " " + extra}`); if (!ok) fail++; };

const day = "2026-12-02";
// Published shape before the nightly stamps a view: kind only, no view, no views object.
const reads = {
  asOf: day,
  reads: [
    { id: "rotation-set-sv-x", readKind: "rotation", kind: "rotation", headline: "SV: X left Standard.", path: "Rotated April 10, 2026.", href: "/sets/sv-x#rotation", asOf: day, source: "rotation-status.json" },
    { id: "deep-sealedgap-1", readKind: "deep", kind: "deep", family: "deep", headline: "A box vs its chase card.", path: "2.2x on Dec 2.", asOf: day },
    { id: "news-1", readKind: "newsline", kind: "newsline", name: "Pokémon GO", headline: "GO Pass news", path: "GO Pass news", href: "https://example.com/n", source: "Example, Nov 24", asOf: "2026-11-24" },
    { id: "rip-1", readKind: "rip", kind: "rip", headline: "A rip value row.", path: "x" },
    { id: "high-tcgcsv-42", sku: "tcgcsv-42", href: "/c/tcgcsv-42", readKind: "high", kind: "high", name: "Card Forty Two", set: "Set A", number: "1/9", price: 12, headline: "Up 20% in a week: Card Forty Two went from $10.00 on Nov 25 to $12.00 on Dec 2.", path: "Up 20% in a week: Card Forty Two went from $10.00 on Nov 25 to $12.00 on Dec 2.", asOf: day, endDate: day, startDate: "2026-11-25", source: "TCGplayer market" },
    { id: "quiet-1", kind: "backto", pathway: { id: "quiet-high", version: "1", registeredAt: "2026-11-02T00:00:00Z" }, name: "Quiet one", href: "/c/tcgcsv-1" },
  ],
};
const movers = {
  asOf: day,
  singlesRising: [{ id: "tcgcsv-1", name: "Riser One", set: "Set A", price: 12.5, changePct: 22, windowDays: 30, href: "/c/tcgcsv-1", image: "", hist: [["2026-11-30", 10], ["2026-12-01", 11], ["2026-12-02", 12.5]] }],
  singlesFalling: [{ id: "tcgcsv-2", name: "Faller Two", set: "Set B", price: 8, changePct: -30, windowDays: 7, href: "/c/tcgcsv-2", image: "", hist: [["2026-11-30", 11], ["2026-12-02", 8]] }],
  sealedRising: [{ id: "tcgcsv-3", name: "Box Three", set: "Set C", price: 99, changePct: 5, windowDays: 30, href: "/p/tcgcsv-3", image: "", hist: [] }],
  sealedFalling: [],
  singles: [{ id: "tcgcsv-1", name: "Riser One", price: 12.5, changePct: 22, windowDays: 30 }],
  sealed: [],
};
const releases = { checked: day, releases: [
  { name: "Tin A", date: "2026-12-04", type: "tins" },
  { name: "Binder B", date: "2026-12-04", type: "product", market: { id: "tcgcsv-704169", name: "Binder B", price: 89.43, date: day } },
] };

t("viewOf puts a rotation in Facts", viewOf(reads.reads[0]) === "facts");
t("viewOf puts a deep row in Reads and a news line in News", viewOf(reads.reads[1]) === "reads" && viewOf(reads.reads[2]) === "news");
t("viewOf gives a rip value row no view", viewOf(reads.reads[3]) === "");
t("viewOf puts a quiet pathway in patterns", viewOf(reads.reads[5]) === "patterns");

const built = buildFeedViews({ reads: reads.reads, movers, releases, asOf: day });
t("counts match the rows", ["facts", "movers", "reads", "patterns", "releases", "news"].every((id) => built.views[id].count === built.rows.filter((r) => r.view === id).length));
t("top count is the rows drawn, not the reads file length", built.views.top.count === built.rows.length);
t("movers count is the four lists, each id once", built.views.movers.count === 3);
t("releases count is the file length", built.views.releases.count === 2);
t("an empty view does not ship", buildFeedViews({ reads: [], movers: null, releases: null, asOf: day }).views.facts.ship === false);
t("a stamped view in the file wins over the table", buildFeedViews({ reads: [{ id: "x", kind: "deep", view: "facts", headline: "h" }], asOf: day }).rows[0].view === "facts");

const realFetch = globalThis.fetch;
globalThis.fetch = async (url) => {
  const u = String(url);
  const hit = (name, body) => u.includes("/" + name) ? new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } }) : null;
  return hit("reads.json", reads) || hit("movers.json", movers) || hit("releases.json", releases) || new Response("not found", { status: 404 });
};
const env = { FEED_ENABLED: "true", ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
const pageOf = async (v) => { resetJsonCache(); const r = await worker.fetch(new Request("https://catchemtcg.com/feed?v=" + v), env); return r.text(); };
const listOf = (html) => { const i = html.indexOf('class="fv-list"'); return i < 0 ? "" : html.slice(i, html.indexOf('id="feed-lead"', i) > 0 ? html.indexOf('id="feed-lead"', i) : i + 20000); };

for (const [v, marker, count] of [["facts", "SV: X left Standard", 2], ["movers", "Riser One", 3], ["reads", "A box vs its chase card", 1], ["releases", "Binder B", 2], ["news", "GO Pass news", 1], ["patterns", "Quiet one", 1]]) {
  const html = await pageOf(v);
  const list = listOf(html);
  t(`/feed?v=${v} draws its rows`, list.includes(marker) && !list.includes("Nothing in this view tonight"), list.slice(0, 200));
  t(`/feed?v=${v} count in the switcher is ${count}`, new RegExp(`data-feed-view="${v}"[^>]*>\\s*<span>[^<]*</span><span class="fv-n">${count}<`).test(html));
}
const top = await pageOf("top");
t("Top still loads", top.includes('data-feed-view="top"') && top.includes('id="feed-lead"'));
// First paint: the first card's photo is requested with the page.
const preload = top.match(/<link rel="preload" as="image" href="(\/api\/card-img\?pid=\d+)" fetchpriority="high">/);
t("Top preloads the first card photo, high priority", !!preload && /pid=\d+/.test(preload[1]), top.slice(top.indexOf("feed-lead") - 200, top.indexOf("feed-lead")));
t("a view page does not preload a card photo", !(await pageOf("facts")).includes('rel="preload" as="image"'));
globalThis.fetch = async (url) => new Response("not found", { status: 404 });
const none = await pageOf("facts");
t("with no files at all a tab is hidden or says so, never a crash", none.includes("<html") || none.length > 1000);
globalThis.fetch = realFetch;

if (fail) { console.log(fail + " failed"); process.exit(1); }
console.log("feed view rows ok");
