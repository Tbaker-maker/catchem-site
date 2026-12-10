// Biz #036. Fixture copy only. No price API calls.
import { readFileSync } from "node:fs";
import { renderExplore } from "../src/explorer.mjs";
import { itemReadsHtml, renderFeed, renderPackDestruction } from "../src/ui.mjs";
import { splitReadHeadline } from "../src/display-name.mjs";
import { withLivePrices, morningBrief } from "../src/smart-collection.mjs";
import { ripBody } from "../src/rip.mjs";
import { openLogo } from "../src/open-set-logos.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

const lugia = [
  { kind: "single", id: "tcgcsv-484449", name: "Lugia VSTAR", detail: "Jumbo Cards", source: "TCGplayer market", date: "2026-12-02", dateKind: "prices", href: "/c/tcgcsv-484449" },
  { kind: "sealed", id: "tcgcsv-665038", name: "Lugia ex Special Collection", source: "TCGplayer market", date: "2026-12-02", dateKind: "prices", href: "/p/tcgcsv-665038" },
  { kind: "sealed", id: "tcgcsv-1", name: "Priced Tin", price: 12.5, source: "TCGplayer market", date: "2026-12-02", dateKind: "prices", href: "/p/tcgcsv-1" },
  { kind: "set", name: "A Set", source: "TCGplayer market", date: "1999-01-09", dateKind: "released", href: "/sets/a-set" },
];
const explored = renderExplore(lugia, {});
const articles = [...explored.matchAll(/<article class="ex-row"[\s\S]*?<\/article>/g)].map((m) => m[0]);
const productRows = articles.filter((row) => !row.includes('data-kind="set"'));
const setRow = articles.find((row) => row.includes('data-kind="set"')) || "";
t("every product row has a price or an honest line", productRows.length === 3 && productRows.every((row) => row.includes("$") || row.includes("No price on file yet")));
t("a set does not get the missing-price line", setRow.includes("Released 1999-01-09") && !setRow.includes("No price on file yet"));
const blank = renderExplore([{ kind: "single", name: "No Photo", source: "TCGplayer market", date: "2026-12-02", dateKind: "prices" }], {});
const face = (blank.match(/<div class="ex-face">[\s\S]*?<\/div>/) || [""])[0];
t("a miss uses a name tile, not the Catch'em mark", face.includes("set-tile") && face.includes("No Photo") && !face.includes("Catch'em"));
const priced = renderExplore([{ kind: "single", id: "tcgcsv-541813", name: "Oricorio", detail: "World Championship Decks", num: "042/264", price: 0.83, source: "TCGplayer market", date: "2026-12-07", dateKind: "prices", href: "/c/tcgcsv-541813" }], { q: "oricorio" });
t("an id still asks for the catalogue photo", priced.includes("<img") && priced.includes("/api/card-img?pid=541813"));

const live = withLivePrices(
  [{ id: "tcgcsv-9", name: "Charizard", price: 10, asOf: "2026-12-02", qty: 1, change7: 2, href: "/c/tcgcsv-9", kind: "single" }],
  { "tcgcsv-9": ["tcgcsv-9", "", "", "", "", "", 12.5] },
  "2026-12-07",
);
const missed = withLivePrices(
  [{ id: "tcgcsv-8", name: "Pikachu", price: 4, asOf: "2026-12-02", qty: 1, kind: "single" }],
  { "tcgcsv-8": ["tcgcsv-8", "", "", "", "", "", 0] },
  "2026-12-07",
);
t("a lite price replaces the saved price and date", live[0].price === 12.5 && live[0].asOf === "2026-12-07");
t("a lite miss keeps the stored price and date", missed[0].price === 4 && missed[0].asOf === "2026-12-02");
const brief = morningBrief({ holdings: live, goal: "selling" });
const demand = (brief.sections || []).find((sec) => sec.id === "demand");
t("demand uses the same live price", !!(demand && demand.rows && demand.rows[0] && demand.rows[0].price === 12.5 && demand.rows[0].asOf === "2026-12-07"));
t("the empty moved line drops on this device", morningBrief({ holdings: [], goal: "collecting" }).sections.some((sec) => sec.id === "moved" && sec.empty === "No price change on file since the last save."));
const member = readFileSync(new URL("../src/member.mjs", import.meta.url), "utf8");
t("list view keeps a thumbnail column", member.includes(".mem #saved.list .saved-top") && member.includes(".mem #saved.list .hit-art") && member.includes('savedLayout()==="grid"?"grid":"list"'));

const rip = ripBody({
  asOf: "2026-12-07",
  rows: [{ id: "sv", name: "Sample Box", set: "Sample", setSlug: "sv", subtype: "booster-box", price: 40, priceAsOf: "2026-12-07", priceSource: "TCGplayer market" }],
}, {});
t("rip links to Pack Destruction and Estimated rip value", rip.includes('href="/pack-destruction"') && rip.includes("Pack Destruction") && rip.includes("Estimated rip value") && rip.includes('id="rip-list"'));
const pack = renderPackDestruction("Updated");
t("pack destruction links to estimated rip value", pack.includes("Estimated rip value") && pack.includes('href="/rip#estimated"') && pack.includes("How it works") && (pack.match(/em-cutout-face/g) || []).length === 1);
const logo = openLogo("sv3pt5");
t("151 logo is the stored TCGdex file", !!(logo && logo.type === "image/webp" && logo.bytes.length > 1000 && logo.source.includes("https://assets.tcgdex.net/en/sv/sv03.5/logo.webp")));

const home = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const feedBlock = home.slice(home.indexOf('id="tool-feed"'), home.indexOf('id="tool-explore"'));
t("the feed preview is html with no baked date", feedBlock.includes('class="feed-preview"') && !feedBlock.includes("/img/home/feed.jpg") && !feedBlock.includes("Make a post") && !/Updated/.test(feedBlock));
t("the feed preview copy is plain, with no morning file", feedBlock.includes("<p>New reads every morning, each one dated.</p>") && !feedBlock.includes("morning file"));

const split = splitReadHeadline("Rhyperior (Supreme Victors) 10 moved past the last print.", { name: "Rhyperior", set: "Supreme Victors", num: "10" });
const html = itemReadsHtml([{ id: "r1", kind: "plain", headline: "Rhyperior (Supreme Victors) 10 moved past the last print.", asOf: "2026-12-07" }], { card: { name: "Rhyperior", set: "Supreme Victors", num: "10" } });
t("a known prefix splits the read title", split && split.name === "Rhyperior" && split.setLine === "Supreme Victors \u00b7 #10" && split.sentence === "moved past the last print." && html.includes('class="rd-name"') && html.includes("Supreme Victors \u00b7 #10") && html.includes("moved past the last print."));
const baked = "Mewtwo (Delta Species) (EX Holon Phantoms) 24/110 stayed on file.";
const whole = itemReadsHtml([{ id: "r2", kind: "plain", headline: baked, asOf: "2026-12-07" }], { card: { name: "Mewtwo", set: "EX Holon Phantoms", num: "24/110" } });
t("a headline that does not start with the known prefix stays whole", splitReadHeadline(baked, { name: "Mewtwo", set: "EX Holon Phantoms", num: "24/110" }) === null && whole.includes(`<h3>${baked}</h3>`) && !whole.includes('class="rd-set"'));

const read = { id: "deep-market-sample", name: "Deep market", headline: "A read.", image: "https://catchemtcg.com/og.png", asOf: "2026-12-07", source: "TCGplayer market" };
const page = renderFeed({ reads: [read] }, read.id, "Updated", { page: "read" });
const figAt = page.indexOf('<figure class="em-guide">');
const shapeAt = page.indexOf('id="read-shape"');
t("one paper Em sits outside the read shape", (page.match(/<img[^>]+em-cutout-face/g) || []).length === 1 && figAt >= 0 && shapeAt > figAt && !page.slice(shapeAt).includes('<figure class="em-guide">') && !page.includes('id="read-sheet"') && page.includes("background:#F7F5F0") && !/\.em-guide\{[^}]*(#fff\b|#ffffff|background:\s*white|var\(--surface\))/i.test(page));

if (fail) { console.log("biz 036: " + fail + " failed"); process.exit(1); }
console.log("biz 036 ok");
