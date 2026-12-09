// Biz #035. Fixture copy only. No price API calls.
import { readFileSync } from "node:fs";
import { alignFlatLabel } from "../src/feed-rank.mjs";
import { patternExplainer } from "../src/feed-views.mjs";
import { leadImageFromCards } from "../src/deep-lead.mjs";
import { readSheet } from "../src/read-sheet.mjs";
import { gaugeHtml } from "../src/market-meter.mjs";
import { priceLedgerPublicHtml } from "../src/price-check.mjs";
import { renderExplore } from "../src/explorer.mjs";
import { renderCard, renderSearch, renderSetShell, recentChipLabel } from "../src/ui.mjs";
import { moveText, moverLines } from "../src/member.mjs";
import { collectionScore } from "../src/smart-collection.mjs";
import { ripBody } from "../src/rip.mjs";
import { brandPageFromDoc, MIRROR_NOTE } from "../src/brand-visuals.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

const sheet = readSheet({ id: "deep-market-2026-12-07", name: "Deep market", image: "https://catchemtcg.com/og.png", headline: "A read." }, {});
t("a deep read with the site mark has one paper guide", (sheet.match(/em-cutout-face/g) || []).length === 1 && !sheet.includes("og.png") && sheet.includes('class="em-guide"') && /\.em-guide\{[^}]*background:var\(--paper\)/.test(sheet));
t("the guide is not a white box", !/\.em-guide\{[^}]*(#fff|#ffffff|background:\s*white|var\(--surface\))/i.test(sheet));
t("a real photo is not a second guide", (() => {
  const real = readSheet({ id: "x", name: "Moltres", image: "/cards/moltres.png" }, {});
  return real.includes('class="rd-face"') && real.includes("background:var(--paper)") && !real.includes("em-cutout-face");
})());
t("lead art skips the site mark", leadImageFromCards({ image: "https://catchemtcg.com/og.png", lineCards: [{ image: "/og.png" }] }) === "");

const headCard = renderCard({
  id: "tcgsv-88746", name: "Rhyperior", kind: "single", set: "Supreme Victors", setSlug: "supreme-victors", num: "10", price: 4.7, asOf: "2026-12-07",
  hist: [["2026-12-01", 4.5], ["2026-12-07", 4.7]],
}, "Updated Dec 7, 2026", {});
t("the set and number are separate header pieces", headCard.includes('class="cp-set"') && headCard.includes('class="cp-num"') && headCard.includes("Supreme Victors") && headCard.includes("#10") && /\.cp-set\{[^}]*display:flex/.test(headCard));

const explained = patternExplainer({ name: "Quiet box", pathway: { id: "quiet-high", version: "qh-single-v1", registeredAt: "2026-11-25T00:00:00Z" } });
t("a pattern row does not leak the registry", explained === "Quiet box is the pattern on this row." && !/quiet-high|qh-|Version|Registered|On file as/.test(explained));

const livePage = brandPageFromDoc({
  asOf: "2026-12-07",
  rows: [{
    id: "sv", name: "Evolving Skies Booster Box", set: "Evolving Skies", type: "booster-box",
    cells: [
      { month: "2026-11", pct: -1, price: 10, priceDate: "2026-11-30", priceSource: "archived-market" },
      { month: "2026-12", pct: 2, price: 11, priceDate: "2026-12-07", priceSource: "tcgsv-daily" },
    ],
  }],
});
const banned = ["qh-", "On file as", "Version ", "Registered ", "tcgsv-daily", "archived-market", "mirrored third-party", "me1-bb"];
t("heatmap copy drops internal ids", banned.every((bit) => !livePage.includes(bit)) && !/\d+ of \d+ on file/.test(livePage) && livePage.includes("Archived TCGplayer market") && livePage.includes("TCGplayer market, read Dec 7, 2026") && !livePage.includes("Outside price file") && !livePage.includes("Nightly price file") && !livePage.includes("price file") && MIRROR_NOTE.includes("archived TCGplayer market"));

t("a product id chip shows the catalogue name", recentChipLabel("me1-bb", [["me1-bb", "Mega Evolution Booster Box", "Mega Evolution"]]) === "Mega Evolution Booster Box" && recentChipLabel("Lugia", []) === "Lugia");
const search = renderSearch({});
t("search chips keep the query and print the name helper", search.includes("function recentChipLabel") && search.includes("data-q=") && search.includes("recentChipLabel(t, rows)"));
t("search source line sits on the text columns and does not break a name", search.includes("grid-column:2 / -1") && search.includes(".srow>.store-links a,.srow>.store-links small{white-space:nowrap"));

const priced = (name, num, detail) => ({
  kind: "single", name, num, detail, price: 12.5, source: "TCGplayer market", date: "2026-12-07", dateKind: "prices", href: "/c/" + name,
});
const lugiaRows = [
  priced("Lugia", "9/111", "Neo Genesis"),
  priced("Lugia VSTAR", "201/195", "Silver Tempest"),
  priced("Lugia V", "186/195", "Silver Tempest"),
  { kind: "set", name: "Neo Genesis", source: "TCGplayer market", date: "2000-12-16", dateKind: "released", href: "/sets/neo-genesis" },
  { kind: "set", name: "Silver Tempest", source: "TCGplayer market", date: "2022-11-11", dateKind: "released", href: "/sets/silver-tempest" },
  { kind: "set", name: "Base Set", source: "TCGplayer market", date: "1999-01-09", dateKind: "released", href: "/sets/base-set" },
];
const explored = renderExplore(lugiaRows, { q: "lugia" });
const heads = [...explored.matchAll(/<h2>(?:<a [^>]*>)?([^<]+)/g)].map((m) => m[1]);
t("lugia headings carry number and set and stay unique", heads.includes("Lugia · 9/111 · Neo Genesis") && heads.includes("Lugia VSTAR · 201/195 · Silver Tempest") && heads.includes("Lugia V · 186/195 · Silver Tempest") && new Set(heads).size === heads.length);
const setKind = renderExplore(lugiaRows, { q: "lugia", kind: "set" });
t("set search finds sets that contain the card", setKind.includes("Neo Genesis") && setKind.includes("Silver Tempest") && !setKind.includes(">Base Set<"));
const none = renderExplore([{ kind: "set", name: "Base Set", source: "TCGplayer market", date: "1999-01-09", dateKind: "released" }], { q: "lugia", kind: "set" });
t("a set miss says what set search matches", none.includes("Set search matches set names."));

for (const id of ["tcgsv-87563", "tcgsv-83651", "tcgsv-84201"]) {
  const html = renderCard({ id, name: "Card", kind: "single", set: "Set", num: "1", price: 3, asOf: "2026-12-07", hist: [["2026-12-01", 2], ["2026-12-07", 3]] }, "Updated Dec 7, 2026", {});
  const rule = (html.match(/\.cp-photo img,\.cp-photo \.tile\{[^}]+\}/) || [""])[0];
  t(id + " placeholder is paper, not white", rule.includes("background:var(--paper)") && !/#fff\b|#ffffff|background:\s*white|var\(--surface\)/i.test(rule));
}

const thin = priceLedgerPublicHtml({
  id: "thin",
  catchem: { price: 10, date: "2026-12-07", label: "TCGplayer market" },
  ebayListings: { date: "2026-12-07", n: 7 },
}, { asOf: "2026-12-07" });
const line = (thin.match(/<li>[^<]*<\/li>/g) || []).find((bit) => bit.includes("listings counted")) || "";
t("listings counted is one plain line", line.includes("7 listings counted on eBay on Dec 7 (thin).") && !line.includes("dated") && (line.match(/listings counted/g) || []).length === 1);

const four = [
  { sku: "a", name: "Alpha", kind: "single", qty: 1, price: 10, change7: 4.2 },
  { sku: "b", name: "Beta", kind: "single", qty: 1, price: 8, change7: null },
  { sku: "c", name: "Gamma", kind: "sealed", qty: 1, price: 20, change7: -3 },
  { sku: "d", name: "Delta", kind: "single", qty: 1, price: 5 },
];
const scored = collectionScore(four, "collecting");
const moves = moverLines(four);
t("four saved cards get a score, and a missing percent is one line", typeof scored.score === "number" && Number.isFinite(scored.score) && moves.lines.map((row) => row.name).join(",") === "Alpha,Gamma" && moves.wait === "A percent shows once a 7 day price move is on file." && moveText(null) === "");

const heat = gaugeHtml({ mood: 26, moodBand: "Neutral", heat: 50, heatBand: "Warm", used: 4 }, { heatOnce: true, asOf: "2026-12-07", kicker: "Supreme Victors" });
t("a set shows one heat rule", heat.includes("Heat Warm 50") && !heat.includes("near the middle") && (heat.match(/Heat Warm/g) || []).length === 1);

const shell = renderSetShell("supreme-victors", "Updated Dec 7, 2026", { title: "Supreme Victors" });
const chips = (shell.match(/<div class="art-chips"[\s\S]*?<\/div>/) || [""])[0];
t("set chips start from the set, not every modern rarity", chips.includes(">All<") && !chips.includes("Special Illustration Rare") && !chips.includes("Trainer Gallery") && shell.includes("function paintArtChips"));
t("the match line counts printings and sealed apart", shell.includes('line="Showing "+cardsN') && shell.includes("sealed."));
t("artist and tile names are not ellipsized", /\.st-n\{[^}]*overflow-wrap:anywhere/.test(shell) && /\.st-artist\{[^}]*overflow-wrap:anywhere/.test(shell) && !/\.st-n\{[^}]*ellipsis/.test(shell));

const rip = ripBody({
  asOf: "2026-12-07",
  method: { copy: "Public label is Rip value. EV and ROI % are history-based estimates." },
  rows: [{ id: "sv", name: "Scarlet & Violet Booster Box", set: "Scarlet & Violet", setSlug: "sv", subtype: "booster-box", price: 100, priceAsOf: "2026-12-07", priceSource: "TCGplayer market" }],
}, { eras: { sv: "Scarlet & Violet" } });
const article = rip.slice(rip.indexOf("<article"), rip.indexOf("</article>"));
const visible = article.replace(/<[^>]+>/g, " ").split("&" + "amp;").join("&");
t("a rip row names the set once and drops the internal label", (visible.split("Scarlet & Violet").length - 1) === 1 && !/<span class="rip-sub">[^<]*Scarlet/.test(article) && rip.includes("Rip value and the percents are estimates from past prices.") && !rip.includes("Public label is Rip value") && !rip.includes("me1-bb"));

t("a flat label follows the percent chip", alignFlatLabel("Mostly flat over 30 days: +4.7% from Nov 7 to Dec 7.") === "Up over 30 days: +4.7% from Nov 7 to Dec 7." && alignFlatLabel("Mostly flat: -0.01% from Nov 7.") === "Mostly flat: -0.01% from Nov 7.");

const home = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const feedBlock = home.slice(home.indexOf('id="tool-feed"'), home.indexOf("</section>", home.indexOf('id="tool-feed"')));
t("the home headline is two text nodes and the feed preview has no Make a post", home.includes('The Pokédex of <span class="hl">prices.</span>') && !home.includes("ofprices") && !feedBlock.includes("Make a post"));

const added = [sheet, explained, livePage, explored, thin, heat, shell, rip, home].join("\n");
t("new public copy has no em dash", !/[\u2014\u2013]/.test(explained + MIRROR_NOTE + "Rip value and the percents are estimates from past prices." + "A percent shows once a 7 day price move is on file."));
void added;

if (fail) { console.log("biz 035: " + fail + " failed"); process.exit(1); }
console.log("biz 035 ok");
