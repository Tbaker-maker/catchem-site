// Rip value page: numbers come only from the rip file, empty fields stay off.
import { banGuard } from "../src/advice-rules.mjs";
// Whole pages carry code comments, so dashes are checked by their own assertion here.
const PAGE = { skipKinds: ["house"] };
import { pageKind, renderPath } from "../src/index.mjs";
import { resetJsonCache } from "../src/data.mjs";
import { ripBody } from "../src/rip.mjs";

let fail = 0;
const t = (name, cond) => { if (cond) console.log("  ok ", name); else { fail++; console.log("  FAIL", name); } };
const BANNED = banGuard("rip", /\b(supply)\b/i, PAGE);
const visible = (h) => String(h).replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ");

const doc = {
  asOf: "2026-10-13",
  label: "Rip value",
  note: "History-based estimates from dated pull rates and our singles prices. Not advice.",
  method: { copy: "Public label is Rip value. EV and ROI % are history-based estimates." },
  pullRatesUpdated: "2026-10-12",
  ranking: ["box-b", "pack-a", "thin"],
  sources: [{ url: "https://example.com/rates", published: "2026-09-15", author: "Ada" }],
  rows: [
    { id: "pack-a", name: "Journey Together Booster Box", set: "Journey Together", setSlug: "sv09", subtype: "booster-box", price: 191.93, contentsEV: 96.48, roiPct: -49.7, beatChance: 9.1, median: 69.66, priceAsOf: "2026-10-13", priceSource: "TCGplayer market", sampleSize: 1000, rateSource: "https://example.com/rates", rateAsOf: "2026-10-12" },
    { id: "box-b", name: "Prismatic Pack", set: "Prismatic Evolutions", setSlug: "sv-prism", subtype: "booster-pack", price: 12.5, contentsEV: 8.2, roiPct: -34.4, beatChance: 22, median: 6.1, priceAsOf: "2026-10-13", priceSource: "TCGplayer market", sampleSize: 1000, rateSource: "https://example.com/rates", rateAsOf: "2026-10-12" },
    { id: "thin", name: "Thin Product", set: "Lost Origin", setSlug: "sw-lost", subtype: "etb", price: 40, sampleSize: 1000, rateSource: "https://example.com/rates", rateAsOf: "2026-10-12" },
  ],
};
const sets = { sets: [
  { slug: "sv09", era: "Scarlet & Violet", logo: "https://images.pokemontcg.io/sv9/logo.png" },
  { slug: "sv-prism", era: "Scarlet & Violet", logo: "/img/sv8pt5/logo.png" },
  { slug: "sw-lost", era: "Sword & Shield" },
] };
const fetchImpl = async (url) => {
  const u = String(url);
  const send = (body) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  if (u.endsWith("/data/derived/rip-roi.json")) return send(doc);
  if (u.endsWith("/research/assets/public/sets.json")) return send(sets);
  if (u.endsWith("/research/assets/public/counts.json")) return send({ asOf: "2026-10-13", updatedAt: "2026-10-13T12:00:00Z" });
  if (u.endsWith("/research/assets/public/feed/status.json")) return send({ images: { tcgplayer: true } });
  return new Response("no", { status: 404 });
};

t("page kind", pageKind("/rip") === "rip" && pageKind("/rip/") === "rip");
const bare = ripBody(null);
t("missing file explains and hides the list", bare.includes("<h1>Estimated rip value</h1>") && bare.includes("The published rip file did not load") && !bare.includes("rip-row") && !/No data/i.test(bare) && !bare.includes("Pack destruction"));
const body = ripBody(doc, {
  eras: { sv09: "Scarlet & Violet", "sv-prism": "Scarlet & Violet", "sw-lost": "Sword & Shield" },
  logos: { sv09: "https://images.pokemontcg.io/sv9/logo.png", "sv-prism": "/img/sv8pt5/logo.png" },
});
t("ranking order", body.indexOf("Prismatic Pack") < body.indexOf("Journey Together Booster Box") && body.indexOf("Journey Together Booster Box") < body.indexOf("Thin Product"));
t("file numbers", body.includes("$96.48") && body.includes("$191.93") && body.includes("-49.7%") && body.includes("-56.3%") && body.includes("9.1%") && body.includes("$69.66") && body.includes("22%"));
t("labels and dates", body.includes("Average pull value") && body.includes("Chance an opening beats the price") && body.includes("Typical opening") && body.includes("As of Oct 13, 2026") && body.includes("Pull rates updated Oct 12, 2026") && body.includes("TCGplayer market, Oct 13, 2026") && body.includes("1,000 packs"));
t("image and set link", body.includes('href="/sets/sv09"') && body.includes("https://images.pokemontcg.io/sv9/logo.png") && body.includes("/img/sv8pt5/logo.png"));
const thin = body.split('data-type="etb"')[1] || "";
t("empty fields stay off the thin row", !thin.includes("Average pull value") && !thin.includes("Chance an opening beats the price") && !thin.includes("Typical opening") && !thin.includes("ROI") && !thin.includes(">Gross<") && thin.includes("$40.00"));
t("filters", body.includes('aria-label="Era"') && body.includes("Violet") && body.includes("Booster box") && body.includes("Under $25") && body.includes("$100 to $249") && body.includes("Sword"));
t("no dash, no banned words, no No data", !/[\u2014\u2013]/.test(body) && !BANNED.test(visible(body)) && !/No data/i.test(body));
t("source prints the date and not the author", body.includes("Sep 15, 2026") && !body.includes("Ada"));
const journey = body.slice(body.indexOf("Journey Together Booster Box"), body.indexOf("Thin Product"));
t("price and average pull value lead, gross stays smaller", journey.indexOf(">Price<") >= 0 && journey.indexOf(">Price<") < journey.indexOf(">Average pull value<") && journey.indexOf(">Average pull value<") < journey.indexOf(">Gross<") && journey.indexOf(">Gross<") < journey.indexOf(">After 13% fees<") && body.includes(".rip-lead dd{font:650 22px") && body.includes(".rip-more dd{font:600 13px"));
const setHtml = (body.match(/aria-label="Set"[\s\S]*?<\/select>/) || [""])[0];
t("set select is sorted and stamped on each row", setHtml.includes(">All sets<") && setHtml.indexOf("Journey Together") < setHtml.indexOf("Lost Origin") && setHtml.indexOf("Lost Origin") < setHtml.indexOf("Prismatic Evolutions") && body.includes('data-set="sv09"') && body.includes('data-set="sv-prism"') && body.includes('data-set="sw-lost"'));
const clearTag = (body.match(/<button[^>]*id="rip-clear"[^>]*>/) || [""])[0];
const filterScript = (body.match(/<script>([\s\S]*?)<\/script>/) || ["", ""])[1];
t("clear starts hidden and only the active filter path shows it", clearTag.includes("hidden") && clearTag.includes('class="rip-clear"') && body.includes("min-height:44px") && body.includes("border-radius:999px") && filterScript.includes("clearBtn.hidden=!active") && filterScript.includes('el.value=""'));
t("filter scrolls to the count before show or hide", filterScript.includes("scrollIntoView") && filterScript.indexOf("scrollIntoView") < filterScript.indexOf("row.hidden") && filterScript.includes('getAttribute("data-set")') && body.includes("@media(max-width:700px)") && body.includes("width:100%") && body.includes("@media(min-width:1280px)") && body.includes("flex-direction:row"));
// The filter sets row.hidden. A display rule on .rip-row beats the browser's
// hidden style, so the page must carry its own [hidden] rule or nothing hides.
const ripCss = (body.match(/<style>([\s\S]*?)<\/style>/) || ["", ""])[1];
t("a row the filter hides is display none", filterScript.includes("row.hidden=!ok") && (!/\.rip-row\{[^}]*display:/.test(ripCss) || /\.rip-row\[hidden\]\{display:none/.test(ripCss)));
const objBody = ripBody({
  ...doc,
  ranking: [
    { rank: 1, id: "thin", name: "Thin Product" },
    { rank: 2, id: "pack-a", name: "Journey Together Booster Box" },
    { rank: 3, id: "box-b", name: "Prismatic Pack" },
  ],
}, {
  eras: { sv09: "Scarlet & Violet", "sv-prism": "Scarlet & Violet", "sw-lost": "Sword & Shield" },
});
t("object ranking follows entry.id, not rows order", objBody.indexOf("Thin Product") < objBody.indexOf("Journey Together Booster Box") && objBody.indexOf("Journey Together Booster Box") < objBody.indexOf("Prismatic Pack"));
const hostBody = ripBody({
  asOf: "2026-10-13",
  rows: [{ id: "pack-a", name: "Journey Together Booster Box", set: "Journey Together", setSlug: "sv09", subtype: "booster-box", price: 10, priceAsOf: "2026-10-13", priceSource: "TCGplayer market", sampleSize: 800, rateSource: "https://example.com/rates", rateAsOf: "2026-10-12" }],
  sources: [{ url: "https://example.com/rates", author: "Ada" }],
}, { eras: { sv09: "Scarlet & Violet" } });
const hostLink = (hostBody.match(/<a href="https:\/\/example.com\/rates"[^>]*>[^<]*<\/a>/) || [""])[0];
t("a saturated model prints the sim count and the source, not 100%", (() => {
  const edge = ripBody({
    asOf: "2026-11-25",
    rows: [{ id: "edge", name: "White Flare Booster Pack", set: "White Flare", setSlug: "sv-wf", subtype: "booster-pack", price: 12.45, contentsEV: 19.25, roiPct: 54.6, beatChance: 100, sims: 10000, median: 18, priceAsOf: "2026-11-25", priceSource: "TCGplayer market", sampleSize: 500, rateSource: "Example tally", rateAsOf: "2026-10-12" }],
  });
  const visibleRow = edge.replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ");
  return visibleRow.includes("10,000 of 10,000 simulated openings") && visibleRow.includes("TCGplayer market, Nov 25, 2026") && !/\b100%/.test(visibleRow);
})());

resetJsonCache();
const res = await renderPath("/rip", fetchImpl, {});
const html = await res.text();
t("route renders", res.status === 200 && html.includes("<h1>Estimated rip value</h1>") && html.includes('href="/rip"') && html.includes("aria-current=\"page\"") && html.includes("$96.48") && html.includes("Shield"));
t("top nav lists Estimated rip value and Heatmap", (() => {
  const nav = (html.match(/<nav id="site-nav"[\s\S]*?<\/nav>/) || [""])[0];
  const more = (nav.match(/nav-more-list[\s\S]*?<\/div>/) || [""])[0];
  return nav.includes('href="/rip"') && nav.includes(">Estimated rip value<") && nav.includes('href="/heatmap"') && nav.includes(">Heatmap<") && !more.includes('href="/rip"') && !more.includes('href="/heatmap"');
})());
t("route copy stays clean", !/[\u2014\u2013]/.test(visible(html)) && !BANNED.test(visible(html).replace(/support@catchemtcg\.com/g, "")) && !/No data/i.test(html));

// Names open the product page, not the set page. The rip id maps to /p/tcgcsv-N through redirects.json.
{
  const products = { "pack-a": "/p/tcgcsv-111", "box-b": "/p/tcgcsv-222" };
  const linked = ripBody(doc, { eras: {}, logos: {}, products });
  const rowOf = (name) => { const i = linked.indexOf(name); return linked.slice(linked.lastIndexOf('<article class="rip-row"', i), linked.indexOf("</a>", i)); };
  t("a rip row name links to its product page", rowOf("Journey Together Booster Box").includes('href="/p/tcgcsv-111"') && rowOf("Prismatic Pack").includes('href="/p/tcgcsv-222"'));
  t("a product page link replaces the set link on that row", !rowOf("Journey Together Booster Box").includes('href="/sets/sv09"'));
  t("a row with no product page still has a working link", rowOf("Thin Product").includes('href="/sets/sw-lost"'));
  t("a tcgcsv id links straight to /p", ripBody({ rows: [{ id: "tcgcsv-641117", name: "A Pack", setSlug: "s", subtype: "booster-pack", price: 4, sampleSize: 100, rateSource: "Example tally", rateAsOf: "2026-10-12" }] }, {}).includes('href="/p/tcgcsv-641117"'));
  t("an unsafe mapping is ignored", !ripBody(doc, { products: { "pack-a": "https://evil.example/x" } }).includes("evil.example"));
  const withRedirects = async (url) => {
    const u = String(url);
    if (u.endsWith("/research/assets/public/redirects.json")) return new Response(JSON.stringify({ products: products }), { status: 200 });
    return fetchImpl(url);
  };
  resetJsonCache();
  const live = await (await renderPath("/rip", withRedirects, {})).text();
  t("the route reads redirects.json and links the product", live.includes('href="/p/tcgcsv-111"'));
}

// Thumbnails: the rows on screen at load fetch first, the rest wait. Every image reserves its size.
{
  const many = { rows: Array.from({ length: 12 }, (_, i) => ({ id: "r" + i, name: "Product " + i, set: "S", setSlug: "s", subtype: "booster-box", price: 10 + i, sampleSize: 100, rateSource: "Example tally", rateAsOf: "2026-10-12" })) };
  const html = ripBody(many, { logos: { s: "/img/s/logo.png" } });
  const tags = html.match(/<img [^>]*>/g) || [];
  t("12 rows give 12 logos", tags.length === 12);
  t("the first 6 rip logos are eager and high priority", tags.slice(0, 6).every((x) => x.includes('loading="eager"') && x.includes('fetchpriority="high"')));
  t("the rest are lazy", tags.slice(6).every((x) => x.includes('loading="lazy"') && !x.includes("fetchpriority")));
  t("every rip logo has width and height", tags.every((x) => x.includes('width="88"') && x.includes('height="56"')));
}

const WARNING = "Estimated rip value is an average, not what you get. Most openings return less than the price. This is not a recommendation to open.";
t("copy has no bare EV and no bare Rip value heading", (() => {
  const visibleBody = visible(body);
  const headings = [...body.matchAll(/<h[1-3][^>]*>([^<]*)<\/h[1-3]>/g)].map((m) => m[1].trim());
  return body.includes(WARNING) && headings.includes("Estimated rip value") && headings.every((h) => h !== "Rip value") && !/\bEV\b/.test(visibleBody) && !visibleBody.includes("Public label is Rip value");
})());
t("a missing pull rate source stays off the list", (() => {
  const held = ripBody({
    asOf: "2026-10-13",
    rows: [
      { id: "ok", name: "Kept Pack", set: "Kept", setSlug: "k", subtype: "booster-pack", price: 10, contentsEV: 4, priceAsOf: "2026-10-13", priceSource: "TCGplayer market", sampleSize: 40, rateSource: "Example tally", rateAsOf: "2026-10-12" },
      { id: "no", name: "Guessed Pack", set: "Guessed", setSlug: "g", subtype: "booster-pack", price: 9, contentsEV: 3, priceAsOf: "2026-10-13", priceSource: "TCGplayer market", rateAsOf: "2026-10-12" },
    ],
  });
  return held.includes("Kept Pack") && !held.includes("Guessed Pack") && held.includes("1 product stays off this list") && !/No data/i.test(held);
})());
t("a stale price is marked and listed after a fresh price", (() => {
  const stale = ripBody({
    asOf: "2026-12-03",
    ranking: ["old", "new"],
    rows: [
      { id: "old", name: "Old Pack", set: "Old", setSlug: "o", subtype: "booster-pack", price: 10, contentsEV: 4, priceAsOf: "2026-10-23", priceSource: "TCGplayer market", sampleSize: 40, rateSource: "Example tally", rateAsOf: "2026-10-12" },
      { id: "new", name: "New Pack", set: "New", setSlug: "n", subtype: "booster-pack", price: 12, contentsEV: 5, priceAsOf: "2026-12-03", priceSource: "TCGplayer market", sampleSize: 40, rateSource: "Example tally", rateAsOf: "2026-10-12" },
    ],
  });
  return stale.indexOf("New Pack") < stale.indexOf("Old Pack") && stale.includes("Stale price") && stale.includes("Oct 23, 2026");
})());
t("pack destruction renders above the heading when rows exist and hides when they do not", (() => {
  const shown = ripBody({
    rows: [],
    destruction: { asOf: "2026-12-01", source: "Example tally", rows: [{ rank: 1, set: "Example Set", low: "10 million", high: "12 million", unit: "packs", asOf: "2026-12-01", window: "ever" }] },
  });
  const hidden = ripBody({ rows: [{ id: "a", name: "A", set: "A", setSlug: "a", subtype: "booster-pack", price: 5, sampleSize: 10, rateSource: "Example tally", rateAsOf: "2026-10-12" }] });
  return shown.indexOf("Pack destruction") < shown.indexOf("Estimated rip value") && shown.includes("1st") && shown.includes("10 million to 12 million packs") && shown.includes("Estimate") && shown.includes("Dec 1, 2026") && shown.includes("How we estimate this") && !hidden.includes("Pack destruction") && !hidden.includes("<table");
})());

if (fail) { console.log(`rip: ${fail} failed`); process.exit(1); }
console.log("rip ok");
