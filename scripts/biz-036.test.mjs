// Biz #036 fixtures. Prices here are fixtures, not a live read.
import { readFileSync, existsSync } from "node:fs";
import { renderExplore, loadExploreRows } from "../src/explorer.mjs";
import { renderFeed, itemReadsHtml, renderPackDestruction } from "../src/ui.mjs";
import { readCard } from "../src/feed-views.mjs";
import { renderReadShape } from "../src/read-shape.mjs";
import { withLivePrices, morningBrief } from "../src/smart-collection.mjs";
import { ripBody } from "../src/rip.mjs";
import { resetJsonCache, resetRowCache } from "../src/data.mjs";
import { splitReadHeadline } from "../src/display-name.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

const lugia = [
  { kind: "sealed", id: "tcgcsv-501", name: "Lugia VSTAR Jumbo", detail: "Set A", source: "TCGplayer market", date: "2026-12-01", dateKind: "prices", price: 0 },
  { kind: "sealed", id: "tcgcsv-502", name: "Lugia ex Special Collection", detail: "Set A", source: "TCGplayer market", date: "2026-12-01", dateKind: "prices", price: 12.5 },
  { kind: "sealed", id: "tcgcsv-503", name: "Lugia Team Plasma Tin", detail: "Set A", source: "TCGplayer market", date: "2026-12-01", dateKind: "prices" },
  { kind: "sealed", id: "tcgcsv-504", name: "Lugia BREAK Evolution Box", detail: "Set A", source: "TCGplayer market", date: "2026-12-01", dateKind: "prices" },
  { kind: "sealed", id: "tcgcsv-505", name: "Lugia Unseen Forces Theme Deck", detail: "Set A", source: "TCGplayer market", date: "2026-12-01", dateKind: "prices" },
];
const listed = renderExplore(lugia, { q: "lugia" });
const rows = [...listed.matchAll(/<article class="ex-row"[\s\S]*?<\/article>/g)].map((m) => m[0]);
t("every lugia row has a price or an honest line", rows.length === 5 && rows.every((row) => row.includes('class="ex-price"') && (row.includes("$") || row.includes("No price on file yet"))));
t("a priced fixture keeps the dollar and a blank one does not invent one", listed.includes("$12.50") && (listed.match(/No price on file yet/g) || []).length === 4);

const artHit = renderExplore([{
  kind: "single", id: "tcgcsv-541813", name: "Oricorio", detail: "World Championship Decks", num: "042/264",
  source: "TCGplayer market", date: "2026-12-07", dateKind: "prices", price: 0.83, href: "/c/tcgcsv-541813",
}], { q: "oricorio" }, { images: { "tcgcsv-541813": "/img/base1/4" } });
t("a catalogue id uses that image", artHit.includes("/data/editor/tcg/base1/4_hires.png"));
const artMiss = renderExplore([{
  kind: "single", id: "wc-no-photo", name: "Deck Row", detail: "World Championship Decks",
  source: "TCGplayer market", date: "2026-12-07", dateKind: "prices", href: "/c/wc-no-photo",
}], { q: "deck" });
t("a miss is the set name tile, not the Catch'em box", artMiss.includes("set-tile") && artMiss.includes("World Championship Decks") && !artMiss.includes("aria-label=\"Catch'em\"") && !artMiss.includes(">Catch'em<"));
t("a failed image falls back to the set name", artHit.includes('data-name="World Championship Decks"') && artHit.includes("set-tile-name") && !artHit.includes('aria-label="Catch\'em"'));

resetJsonCache();
resetRowCache();
const lite = [
  ["tcgcsv-11", "Lugia VSTAR Jumbo", "Set A", "", "", "sealed", 0],
  ["tcgcsv-12", "Lugia ex Special Collection", "Set A", "", "", "sealed", 18],
];
const bucket = '[{"id":"tcgcsv-11","name":"Lugia VSTAR Jumbo","kind":"sealed","price":40,"asOf":"2026-12-07"}]';
const fetchImpl = async (url) => {
  const u = String(url);
  const send = (body) => ({ ok: true, status: 200, json: async () => body, text: async () => (typeof body === "string" ? body : JSON.stringify(body)) });
  if (u.includes("search-lite.json")) return send(lite);
  if (u.includes("counts.json")) return send({ asOf: "2026-12-07", source: "TCGplayer market" });
  if (u.includes("listings-counted.json")) return send({ products: [] });
  if (u.includes("manifest.json")) return send({ shards: {} });
  if (u.includes("buckets/11.json")) return send(bucket);
  return { ok: false, status: 404, json: async () => null, text: async () => "" };
};
const loaded = await loadExploreRows(fetchImpl, { q: "lugia", kind: "sealed" });
const wired = renderExplore(loaded, { q: "lugia", kind: "sealed" });
const wiredRows = [...wired.matchAll(/<article class="ex-row"[\s\S]*?<\/article>/g)].map((m) => m[0]);
t("a sealed bucket price fills a lite miss", wired.includes("$40.00") && wired.includes("$18.00") && wiredRows.every((row) => row.includes("$") || row.includes("No price on file yet")));
resetJsonCache();
resetRowCache();

const saved = [
  { id: "tcgcsv-1", name: "Pikachu", price: 4, asOf: "2026-12-02", qty: 1, change7: 1, kind: "single", href: "/c/tcgcsv-1" },
  { id: "tcgcsv-2", name: "Charizard", price: 110.33, asOf: "2026-12-02", qty: 1, change7: 3, kind: "single", href: "/c/tcgcsv-2" },
];
const live = { "tcgcsv-2": ["tcgcsv-2", "Charizard", "Base", "4", "", "single", 113.08] };
const priced = withLivePrices(saved, live, "2026-12-07");
t("a lite miss keeps the saved date", priced[0].price === 4 && priced[0].asOf === "2026-12-02");
t("movers and the saved row share the lite price", priced[1].price === 113.08 && priced[1].asOf === "2026-12-07");
const brief = morningBrief({ holdings: priced, goal: "selling" });
const demand = (brief.sections.find((s) => s.id === "demand") || {}).rows || [];
const zard = demand.find((r) => r.id === "tcgcsv-2");
t("demand uses that same price", zard && zard.price === 113.08 && zard.asOf === "2026-12-07");
const smart = readFileSync(new URL("../src/smart-collection.mjs", import.meta.url), "utf8");
t("the empty line drops only that phrase", smart.includes("No price change on file since the last save.") && !smart.includes("last save on this device"));
const member = readFileSync(new URL("../src/member.mjs", import.meta.url), "utf8");
t("list view keeps the thumbnail", member.includes('#saved.list .hit-art') && member.includes('savedLayout()==="grid"?"grid":"list"') && member.includes("function artHtml"));
t("other on this device lines stay", member.includes("Saved on this device.") && member.includes("Alert notes save on this device."));

const doc = {
  asOf: "2026-10-13",
  label: "Rip value",
  rows: [{ id: "pack-a", name: "Sample Pack", set: "Sample", setSlug: "sv09", subtype: "booster-pack", price: 12.5 }],
};
const rip = ripBody(doc, {});
t("rip has both cards and an estimated anchor", rip.includes('href="/pack-destruction"') && rip.includes(">Pack Destruction<") && rip.includes('id="estimated"') && rip.includes(">Estimated rip value<") && rip.includes('id="rip-list"'));
const packs = renderPackDestruction("");
t("pack destruction links to estimated rip value", packs.includes('href="/rip#estimated"') && packs.includes("Estimated rip value"));
t("rip and pack copy have no em or en dash", !/[\u2014\u2013]/.test(rip) && !/[\u2014\u2013]/.test(packs));

const logo = readFileSync(new URL("../img/sv3pt5/logo.png", import.meta.url));
const source = readFileSync(new URL("../img/sv3pt5/SOURCE.txt", import.meta.url), "utf8");
t("151 logo is the unclipped catalogue file", logo.length > 1000 && source.includes("https://assets.tcgdex.net/en/sv/sv03.5/logo") && source.includes("sv03.5"));

const home = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const feedBlock = home.slice(home.indexOf('id="tool-feed"'), home.indexOf("</section>", home.indexOf('id="tool-feed"')));
const feedFile = readFileSync(new URL("../img/home/feed.jpg", import.meta.url));
t("the feed preview is an image with no baked date or post button in the file", feedBlock.includes('src="/img/home/feed.jpg"') && !feedBlock.includes("Make a post") && !feedBlock.includes("Updated Dec") && !feedFile.includes(Buffer.from("Make a post")) && !feedFile.includes(Buffer.from("Updated Dec")));

const mark = { id: "deep-printings-mewtwo", name: "Mewtwo", image: "https://catchemtcg.com/og.png", headline: "Every Mewtwo card we price: 4 cards, from $2.00 to $9.00 tonight.", deep: "printings", source: "TCGplayer market" };
const shaped = renderReadShape(mark, { rows: [mark] });
t("the shape guide is paper and alone", (shaped.match(/<figure class="em-guide">/g) || []).length === 1 && shaped.includes("background:#F7F5F0") && !shaped.includes("background:#FFFFFF") && !shaped.includes("background:#fff"));
const page = renderFeed({ reads: [mark] }, mark.id, "Updated", { page: "read" });
const hiddenAt = page.indexOf("<div hidden>");
const hidden = hiddenAt >= 0 ? page.slice(hiddenAt, page.indexOf('id="feed-one"')) : "";
t("a deep read page has exactly one guide and none in the hidden sheet", (page.match(/<figure class="em-guide">/g) || []).length === 1 && !hidden.includes("<figure class=\"em-guide\">"));

const headline = "Rhyperior (Supreme Victors) 10 moved past the usual move.";
const parts = splitReadHeadline(headline);
const reads = itemReadsHtml([{ id: "rh", headline, asOf: "2026-12-07", kind: "plain" }]);
t("all reads splits name, set and sentence", parts && parts.name === "Rhyperior" && parts.setLine === "Supreme Victors \u00b7 #10" && parts.sentence === "moved past the usual move." && reads.includes(">Rhyperior<") && reads.includes("Supreme Victors \u00b7 #10") && reads.includes("moved past the usual move.") && !reads.includes("<h3>Rhyperior (Supreme Victors) 10"));
const card = readCard({ view: "reads", id: "rh", headline });
t("a read card uses the same split", card.includes(">Rhyperior<") && card.includes("Supreme Victors \u00b7 #10") && card.includes("moved past the usual move.") && !card.includes("Rhyperior (Supreme Victors) 10"));
t("a title that does not match stays whole", splitReadHeadline("Same read.") === null && itemReadsHtml([{ id: "a", headline: "Same read.", kind: "plain" }]).includes("<h3>Same read.</h3>"));
t("screenshots of the rest pose are on file", ["390", "500", "1920"].every((w) => existsSync(new URL("../screenshots/036-em-" + w + ".png", import.meta.url))));

if (fail) { console.log(fail + " failed"); process.exit(1); }
console.log("biz-036 ok");
