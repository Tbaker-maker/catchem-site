// Feed view switcher. Counts come from the fixture views object, never a constant.
import worker from "../src/index.mjs";
import { renderFeed } from "../src/ui.mjs";
import {
  FILTER_REDIRECT,
  SECTION_REDIRECT,
  factCard,
  feedRedirect,
  moverCard,
  newsCard,
  patternCard,
  patternExplainer,
  readCard,
  releaseCard,
  rowsForView,
  sparkForTile,
  switcherHtml,
  thumbSrc,
  viewListHtml,
} from "../src/feed-views.mjs";
import { readFileSync } from "node:fs";

let fail = 0;
const t = (name, ok) => {
  console.log((ok ? "ok   " : "FAIL ") + name);
  if (!ok) fail++;
};

const views = {
  top: { count: 344, asOf: "2026-12-02", ship: true },
  facts: { count: 60, asOf: "2026-12-02", ship: true },
  movers: { count: 160, asOf: "2026-12-02", ship: true },
  reads: { count: 111, asOf: "2026-12-02", ship: true },
  patterns: { count: 22, asOf: "2026-12-02", ship: true },
  releases: { count: 3, asOf: "2026-12-02", ship: true },
  news: { count: 17, asOf: "2026-12-02", ship: true },
  heatmap: { count: 55, asOf: "2026-12-02", ship: false },
};

const mixed = [
  { id: "f1", view: "facts", headline: "A fact on file.", path: "The file names 19 cards.", source: "PokeAPI", priceAsOf: "2026-12-02" },
  { id: "m1", view: "movers", name: "Mover One", set: "Test Set", number: "1", price: 12.5, priceAsOf: "2026-12-02", source: "TCGplayer market", changePct: 4.2, windowDays: 7, spark: [["2026-12-02", 12.5], ["2026-12-01", 12], ["2026-11-30", 11]] },
  { id: "m2", view: "movers", name: "Held Mover", held: true, price: 9, changePct: 8, windowDays: 7, spark: [["2026-12-02", 9], ["2026-12-01", 8]] },
  { id: "m3", view: "movers", name: "Short Spark", price: 4, priceAsOf: "2026-12-02", source: "TCGplayer market", changePct: 1, windowDays: 7, spark: [["2026-12-02", 4]] },
  { id: "r1", view: "reads", headline: "A read on file.", path: "The path is on the row." },
  { id: "p1", view: "patterns", name: "Quiet box", pathway: { id: "quiet-high", version: "1", registeredAt: "2026-11-02T00:00:00Z" } },
  { id: "rel1", view: "releases", name: "Test Release", date: "2026-12-20" },
  { id: "rel2", view: "releases", name: "Priced Release", date: "2026-12-01", price: 19.5 },
  { id: "n1", view: "news", name: "A news row", summary: "The summary is on the row.", source: "Example", dayLabel: "Dec 2", href: "https://example.com/news" },
  { id: "untagged", headline: "No view field.", path: "Do not guess this row.", price: 3 },
];

for (const id of ["facts", "movers", "reads", "patterns", "releases", "news"]) {
  const html = viewListHtml(mixed, id);
  const foreign = ["facts", "movers", "reads", "patterns", "releases", "news"].filter((other) => other !== id);
  t(id + " renders none of another view", foreign.every((other) => !html.includes('data-row-view="' + other + '"')));
  t(id + " renders its own rows", html.includes('data-row-view="' + id + '"'));
}

t("top keeps every row for the mix and does not drop a tagged one", rowsForView(mixed, "top").length === mixed.length);
t("an untagged row is not placed in Facts", !viewListHtml(mixed, "facts").includes("No view field"));

const sw = switcherHtml(views, "patterns");
t("patterns is the current Quiet patterns link", sw.includes('href="/feed?v=patterns" aria-current="page"') && sw.includes("Quiet patterns") && sw.includes('data-feed-view="patterns"'));
for (const [id, count] of [["facts", 60], ["movers", 160], ["reads", 111], ["patterns", 22], ["releases", 3], ["news", 17], ["top", 344]]) {
  const chunk = sw.split('data-feed-view="' + id + '"')[1] || "";
  t("count " + count + " is printed for " + id, chunk.slice(0, 180).includes('class="fv-n">' + count + "<"));
}
t("a false ship hides that view", !switcherHtml({ facts: { count: 60, ship: false } }, "top").includes('data-feed-view="facts"'));
t("heatmap is not a switcher view", !sw.includes("Heatmap") && !sw.includes('data-feed-view="heatmap"'));
t("a missing count is not invented", !switcherHtml({}, "top").includes('class="fv-n"'));
t("switcher targets are 44px and customize is not a dead button", !sw.includes("feed-customize") && readFileSync(new URL("../src/feed-views.mjs", import.meta.url), "utf8").includes("min-height:44px"));

const held = moverCard(mixed[2]);
t("a held price says Price being checked and has no chip or spark", held.includes("Price being checked") && !held.includes("ds-chip") && !held.includes("ds-spark") && !held.includes("$9"));
const short = moverCard(mixed[3]);
t("a spark under 2 points is hidden and the chip still needs both fields", short.includes("ds-chip") && !short.includes("ds-spark") && sparkForTile([["2026-12-02", 4]]).length === 0);
const bare = moverCard({ view: "movers", name: "No window", price: 5, priceAsOf: "2026-12-02", source: "TCGplayer market", changePct: 3 });
t("a change chip waits for windowDays", !bare.includes("ds-chip"));
t("key 0 newest still draws oldest first", sparkForTile([["2026-12-02", 3], ["2026-12-01", 2], ["2026-11-30", 1]])[0][0] === "2026-11-30");

const explained = patternExplainer(mixed[5]);
t("the pattern sheet names the pattern in plain words", patternCard(mixed[5]).includes("What this pattern is") && explained.includes("Quiet box is the pattern on this row.") && !explained.includes("quiet-high") && !explained.includes("Version") && !explained.includes("Registered") && !/threshold|above|below|cutoff|percent|%|gte|lte/i.test(explained));

const release = releaseCard(mixed[6]);
t("a release with no price uses the market sentence", release.includes("Market shows once a daily price file has one") && release.includes("2026-12-20") && !release.includes("$"));
t("a priced release does not use the empty sentence", !releaseCard(mixed[7]).includes("Market shows once a daily price file has one") && releaseCard(mixed[7]).includes("$19.50"));

const news = newsCard(mixed[8]);
t("news uses the news card and an https link", news.includes("news-card") && news.includes("news-kicker") && news.includes("Read at Example") && news.includes("https://example.com/news"));
t("a fact card stays a fact", factCard(mixed[0]).includes('data-row-view="facts"') && factCard(mixed[1]) === "");
const echoFact = factCard({ view: "facts", headline: "Same line.", path: "Same line.", source: "Nov 24", priceAsOf: "2026-11-24", image: "/img/a.png" });
t("a fact does not repeat its headline", echoFact.includes("Same line.") && (echoFact.match(/Same line\./g) || []).length === 1 && echoFact.includes("/img/a.png") && echoFact.includes("Nov 24") && !echoFact.includes("Nov 24, Nov 24"));
const echoRead = readCard({ view: "reads", headline: "Same read.", path: "Same read.", image: "/img/b.png" });
t("a read does not repeat its headline", echoRead.includes('data-row-view="reads"') && (echoRead.match(/Same read\./g) || []).length === 1 && echoRead.includes("/img/b.png"));
const echoNews = newsCard({ view: "news", headline: "GO Pass news", path: "GO Pass news", name: "GO Pass news", source: "Example, Nov 24", asOf: "2026-11-24", href: "https://example.com/n" });
t("news prints the headline once", (echoNews.match(/GO Pass news/g) || []).length === 1 && echoNews.includes("https://example.com/n") && echoNews.includes("Nov 24") && !echoNews.includes("Nov 24, Nov 24"));
const doubled = newsCard({ view: "news", headline: "From Dec 4, 2025 and Dec 2, Dec 2.", summary: "A different line.", source: "Desk", dayLabel: "Dec 2" });
t("a repeated end date is shown once", doubled.includes("From Dec 4, 2025 and Dec 2.") && doubled.includes("A different line.") && !doubled.includes("Dec 2, Dec 2"));

const page = renderFeed({ asOf: "2026-12-02", views, reads: mixed }, "", "Updated", { view: "patterns" });
t("the patterns page locks the list and does not paint another view", page.includes('data-view-lock="patterns"') && page.includes('data-view="patterns"') && page.includes("Quiet box") && !page.includes("quiet-high") && !page.includes('data-row-view="facts"') && !page.includes("No view field"));
t("an empty view is honest", renderFeed({ reads: [] }, "", "", { view: "facts" }).includes("Nothing in this view tonight."));

const src = readFileSync(new URL("../src/feed-views.mjs", import.meta.url), "utf8");
const banned = /[\u2014\u2013]|\bNo data\b|hidden gem|\bsold\b/i;
const list = page.slice(page.indexOf('data-view="patterns"'), page.indexOf('id="feed-lead"'));
t("view module copy stays inside the lint", !banned.test(src) && !banned.test(list));

t("old section today goes to Top", feedRedirect("/feed/s/today", "") === "/feed?v=top" && SECTION_REDIRECT.today === "/feed?v=top");
t("old section cooks goes to Reads and tracked goes to Mine", feedRedirect("/feed/s/cooks", "") === "/feed?v=reads" && feedRedirect("/feed/s/tracked", "") === "/feed/mine" && feedRedirect("/feed/s/watches", "") === "/feed/mine");
t("an unknown section goes to Top", feedRedirect("/feed/s/nope", "") === "/feed?v=top");
t("empty f does not redirect and Mine stays", feedRedirect("/feed", "") === "" && feedRedirect("/feed", null) === "" && feedRedirect("/feed/mine", "") === "" && feedRedirect("/feed/r/abc", "prices") === "");
for (const [key, dest] of Object.entries(FILTER_REDIRECT)) {
  t("old filter " + key + " goes to " + dest, feedRedirect("/feed", key) === dest);
}
t("an unknown filter goes to Top", feedRedirect("/feed", "nope") === "/feed?v=top");

const env = { FEED_ENABLED: "true", ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
const jump = await worker.fetch(new Request("https://catchemtcg.com/feed/s/movers"), env);
const filtered = await worker.fetch(new Request("https://catchemtcg.com/feed?f=still"), env);
t("worker 301s an old section", jump.status === 301 && jump.headers.get("location") === "/feed?v=movers");
t("worker 301s an old filter", filtered.status === 301 && filtered.headers.get("location") === "/feed?v=patterns");

{
  const base = { view: "movers", name: "Fake Mover", href: "/c/tcgcsv-4242", id: "tcgcsv-4242", price: 10, changePct: 5, windowDays: 30, asOf: "2026-12-02" };
  const noPic = moverCard({ ...base, image: "" });
  const site = moverCard({ ...base, image: "/data/editor/tcg/fake1/12_hires.png" });
  const sealed = moverCard({ ...base, href: "/p/tcgcsv-4242", image: "" });
  const ok = (name, cond) => { if (cond) console.log("ok  ", name); else { console.error("FAIL", name); fail++; } };
  ok("a single mover with no picture on its row uses the card picture for its product id, not a blank box", noPic.includes('<img src="/api/card-img?pid=4242"') && !noPic.includes("ds-fall"));
  ok("a picture path this site serves is kept, not dropped for being relative", site.includes('<img src="/data/editor/tcg/fake1/12_hires.png"') && !site.includes("ds-fall"));
  ok("a sealed mover with no passed cutout keeps the labelled box, no card or studio photo", sealed.includes("ds-fall") && !sealed.includes("<img"));
  ok("an unknown path is still refused", !moverCard({ ...base, image: "/etc/passwd" }).includes("/etc/passwd"));
}
// Live smoke 47068403941: the browser asked images.pokemontcg.io for files it does not have
// (seed/svp-27.png on facts, me2pt5/280_hires.png and 272_hires.png on reads). Fake ids below.
const seedFact = factCard({ view: "facts", headline: "Back to a price.", href: "/c/tcgcsv-4242", sku: "tcgcsv-4242", image: "https://images.pokemontcg.io/seed/fake-27.png" });
t("a fact single with a product id uses the card picture proxy, not a raw pokemontcg URL", seedFact.includes('src="/api/card-img?pid=4242"') && !seedFact.includes("images.pokemontcg.io"));
const newSetRead = readCard({ view: "reads", headline: "A set climbs.", href: "/c/tcgcsv-4343", sku: "tcgcsv-4343", image: "https://images.pokemontcg.io/fake2pt5/280_hires.png" });
t("a read single on a newer set uses the card picture proxy", newSetRead.includes('src="/api/card-img?pid=4343"') && !newSetRead.includes("images.pokemontcg.io"));
t("a pokemontcg file with no product id goes through the site image proxy", thumbSrc({ href: "/sets/fake-set#chase", image: "https://images.pokemontcg.io/fake13/103_hires.png" }) === "/data/editor/tcg/fake13/103_hires.png");
t("a sealed row never swaps in a card picture", thumbSrc({ href: "/p/tcgcsv-4444", kind: "sealed", image: "https://images.pokemontcg.io/fake1/1_hires.png" }) === "/data/editor/tcg/fake1/1_hires.png");
t("a TCGplayer product photo is kept as is", thumbSrc({ href: "/p/fake-box", image: "https://tcgplayer-cdn.tcgplayer.com/product/4545_in_1000x1000.jpg" }) === "https://tcgplayer-cdn.tcgplayer.com/product/4545_in_1000x1000.jpg");
t("this site's logo and brand tile are kept", thumbSrc({ image: "https://catchemtcg.com/img/fake1/logo.png" }) === "https://catchemtcg.com/img/fake1/logo.png" && thumbSrc({ image: "https://catchemtcg.com/og.png" }) === "https://catchemtcg.com/og.png");
t("a picture on another host or over http is dropped", thumbSrc({ image: "https://example.com/a.png" }) === "" && thumbSrc({ image: "http://images.pokemontcg.io/fake1/1.png" }) === "" && !factCard({ view: "facts", headline: "Fact.", image: "https://example.com/a.png" }).includes("<img"));
t("a site picture path is kept", thumbSrc({ image: "/data/editor/tcg/fake1/12_hires.png" }) === "/data/editor/tcg/fake1/12_hires.png" && thumbSrc({ image: "/img/a.png" }) === "/img/a.png");
{
  const setRead = readCard({ view: "reads", id: "breadth-set-me01", headline: "Mega Evolution this week", href: "/feed?f=set&set=ME01%3A%20Mega%20Evolution", image: "https://catchemtcg.com/og.png" });
  t("a set read opens its own page", setRead.includes('href="/feed/r/breadth-set-me01"') && !setRead.includes("f=set"));
  t("a brand tile is not an image box", !setRead.includes("<img") && !setRead.includes("og.png"));
  const localOg = readCard({ view: "reads", id: "breadth-set-cr", headline: "Chilling Reign this week", href: "/feed?f=set&set=CR", image: "/og.png" });
  t("a root brand tile is not an image box", !localOg.includes("<img"));
  const ray = readCard({ view: "reads", id: "deep-printings-rayquaza", headline: "Every Rayquaza card we price", href: "/search?q=Rayquaza", image: "/data/editor/tcg/fake1/1.png" });
  t("a search href still opens the read page", ray.includes('href="/feed/r/deep-printings-rayquaza"') && !ray.includes("/search") && ray.includes("<img"));
  const fact = factCard({ view: "facts", id: "fact-1", headline: "A fact.", href: "/feed?f=set&set=X", image: "" });
  t("a fact row opens its own page", fact.includes('href="/feed/r/fact-1"') && !fact.includes("f=set"));
  const pat = patternCard({ view: "patterns", id: "pat-1", name: "Quiet high", href: "/search?q=Lugia" });
  t("a pattern row opens its own page", pat.includes('href="/feed/r/pat-1"') && !pat.includes("/search"));
  const mover = moverCard({ view: "movers", name: "Fake Mover", href: "/c/tcgcsv-4242", id: "tcgcsv-4242", price: 10, changePct: 5, windowDays: 30, asOf: "2026-12-02", image: "" });
  t("a mover keeps its product page", mover.includes('href="/c/tcgcsv-4242"') && !mover.includes("/feed/r/"));
}

if (fail) {
  console.log(fail + " failed");
  process.exit(1);
}
console.log("feed views ok");
