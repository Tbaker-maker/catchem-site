// Collectr import: two doors, one matcher. The link door never fetches
// Collectr and says so plainly; the export door parses the file the user
// carried, matches it to the catalogue, and never reads a price column, so
// no Collectr price can reach a holding. Fixture rows only.
import { readFileSync } from "node:fs";
import { flagLine } from "../src/advice-rules.mjs";
import { resetJsonCache } from "../src/data.mjs";
import { renderCollection } from "../src/member.mjs";
import {
  parseShowcaseUrl, showcaseDoor, parseCollectrExport, catalogueFromSearchLite,
  matchCollectrLines, collectrHoldingsFromPreview, handleCollectrImport,
  collectrImportPanel, collectrImportClient, SHOWCASE_DOOR_LINE, SHOWCASE_DOOR_STEPS,
} from "../src/collectr-import.mjs";

let fail = 0;
const t = (name, ok, detail) => {
  console.log((ok ? "ok   " : "FAIL ") + name);
  if (!ok) {
    fail++;
    console.log("::error::collectr-import " + name + (detail ? " " + detail : ""));
  }
};

const SHOWCASE = "https://app.getcollectr.com/showcase/profile/d04335b1-ef83-432d-91f4-75ac99c73c29";

// --- Door one: the link. Parsed, answered plainly, never fetched. ---
const door = showcaseDoor(SHOWCASE);
t("the showcase link parses", door.ok === true && door.profileId === "d04335b1-ef83-432d-91f4-75ac99c73c29");
t("the link door cannot fetch and says so", door.canFetch === false && door.line === SHOWCASE_DOOR_LINE);
t("the link door points at the export steps", Array.isArray(door.steps) && door.steps.length === 3);
t("an @handle parses", parseShowcaseUrl("@dskblue").ok === true && parseShowcaseUrl("@dskblue").handle === "dskblue");
t("a bare profile code parses", parseShowcaseUrl("d04335b1-ef83-432d-91f4-75ac99c73c29").ok === true);
t("a foreign host is refused", parseShowcaseUrl("https://example.com/showcase/profile/d04335b1-ef83-432d-91f4-75ac99c73c29").ok === false);
t("an empty link is refused", parseShowcaseUrl("").ok === false);

// --- The catalogue fixture, in search-lite row shape. ---
const LITE = [
  ["tcgcsv-100001", "Umbreon VMAX - 215/203", "SWSH: Evolving Skies", "215/203", "", "single", 812.44, "evolving-skies", "Secret Rare", ["Alternate Art"]],
  ["tcgcsv-100002", "Slowking - 21/122 (Holo)", "BREAKpoint", "21/122", "", "single", 5.1, "breakpoint", "Rare", []],
  ["tcgcsv-100003", "Slowking - 21/122", "BREAKpoint", "21/122", "", "single", 1.2, "breakpoint", "Rare", []],
  ["tcgcsv-100004", "Jirachi", "XY Promos", "XY67a", "", "single", 30, "xy-promos", "Promo", []],
  ["tcgcsv-100005", "Evolving Skies Booster Box", "SWSH: Evolving Skies", "", "", "sealed", 2247, "evolving-skies", "", []],
  ["tcgcsv-100006", "Unbroken Bonds Booster Box", "SM: Unbroken Bonds", "", "", "sealed", 1450, "unbroken-bonds", "", []],
  ["tcgcsv-100007", "Charizard - 4/102", "Base Set", "4/102", "", "single", 399.99, "base-set", "Holo Rare", []],
  ["tcgcsv-100008", "Base Set Booster Pack", "Base Set", "", "", "sealed", 350, "base-set", "", []],
];
const catalogue = catalogueFromSearchLite(LITE);
t("catalogue builds from search-lite rows", catalogue.length === 8 && catalogue[0].name === "Umbreon VMAX");

// --- Door two: the export fixture, in Collectr's column shape. Prices in
// the file are decoys: 9999.99 and 50000 must never surface anywhere. ---
const HEADERS = "Category,Product Name,Set,Card Number,Quantity,Condition,Grade,Variant,Portfolio Name,Rarity,Price,Price Override,Average Cost Paid,Watchlist,Date Added";
const CSV = [
  HEADERS,
  'Cards,Umbreon VMAX,Evolving Skies,215/203,1,Near Mint,,Alternate Art Secret Rare,Main,Secret Rare,9999.99,,500.00,false,2026-01-01',
  'Cards,Umbreon VMAX,Evolving Skies,215/203,1,Near Mint,,Alternate Art Secret Rare,Main,Secret Rare,9999.99,,500.00,false,2026-01-02',
  'Cards,Slowking,BREAKpoint,21/122,2,Near Mint,,Holo,Main,Rare,9.99,,,false,2026-01-01',
  'Cards,Slowking,BREAKpoint,21/122,1,Lightly Played,,,Main,Rare,2.99,,,false,2026-01-01',
  'Cards,Jirachi,XY Black Star Promos,XY67a,1,Near Mint,,,Main,Promo,25.00,,,false,2026-01-01',
  'Cards,Charizard,Base Set,4/102,1,Near Mint,PSA 10,,Main,Holo Rare,50000.00,,,false,2026-01-01',
  'Sealed,Evolving Skies Booster Box,Evolving Skies,,3,,,,Main,,2100.00,,,false,2026-01-01',
  'Sealed,Base Set Booster Pack,Base Set,,1,Near Mint,,,Main,,300.00,,,false,2026-01-01',
  'Sealed,Pokemon Unbroken Bonds Booster Box,Unbroken Bonds,,1,,,,Main,,1400.00,,,false,2026-01-01',
  'Cards,MissingNo.,Glitch Set,000/000,1,Near Mint,,,Main,Rare,1.00,,,false,2026-01-01',
  'Sealed,Moonbreon Plush Box,,,1,,,,Main,,10.00,,,false,2026-01-01',
  'Cards,Snorlax,Jungle,11/64,many,Near Mint,,,Main,Rare,3.00,,,false,2026-01-01',
  'Cards,Pikachu,Base Set,58/102,1,Near Mint,,,Main,Common,5.00,,,true,2026-01-01',
].join("\n");

const parsed = parseCollectrExport(CSV);
t("the export parses", parsed.ok === true, parsed.error);
t("the watchlist row is left out and counted", parsed.watchlist === 1);
t("identical lines aggregate into one line", parsed.read === 11, "read=" + parsed.read);
const umbLine = parsed.rows.find((r) => r.name === "Umbreon VMAX");
t("aggregation sums quantity", umbLine && umbLine.qty === 2, "qty=" + (umbLine && umbLine.qty));
t("the portfolio name is kept for the record", parsed.portfolios.includes("Main"));
t("a file without a Product Name column is refused", parseCollectrExport("a,b,c\n1,2,3").ok === false);

const result = matchCollectrLines(parsed.rows, catalogue, { asOf: "2026-12-09" });
const s = result.summary;
t("summary reconciles", s.auto + s.confirm + s.unmatched === s.read && s.read === 11, JSON.stringify(s));
t("seven lines match on their own", s.auto === 7, "auto=" + s.auto);
t("one line needs a pick", s.confirm === 1, "confirm=" + s.confirm);
t("three lines are reported unmatched", s.unmatched === 3, "unmatched=" + s.unmatched);
t("sealed counts are reported on their own", s.sealed.read === 4 && s.sealed.auto === 2 && s.sealed.confirm === 1 && s.sealed.unmatched === 1, JSON.stringify(s.sealed));
t("singles counts are reported on their own", s.singles.read === 7 && s.singles.auto === 5 && s.singles.unmatched === 2, JSON.stringify(s.singles));
t("the graded line is counted", s.graded === 1, "graded=" + s.graded);

const autoBy = Object.fromEntries(result.auto.map((r) => [r.holding.id, r]));
t("exact single imports automatically", !!autoBy["tcgcsv-100001"]);
t("the holo printing wins the holo variant", !!autoBy["tcgcsv-100002"] && autoBy["tcgcsv-100002"].qty === 2);
t("the plain printing wins an unmarked variant, with its condition", !!autoBy["tcgcsv-100003"] && autoBy["tcgcsv-100003"].holding.condition === "LP");
t("a promo matches across set naming by name and number", !!autoBy["tcgcsv-100004"]);
t("a sealed box matches by set and name", !!autoBy["tcgcsv-100005"] && autoBy["tcgcsv-100005"].holding.qty === 3);
t("a sealed holding never carries a condition", !!autoBy["tcgcsv-100008"] && autoBy["tcgcsv-100008"].holding.condition === null);

const charRow = result.auto.find((r) => r.holding.id === "tcgcsv-100007");
t("a graded card imports as the card, grade on the import row", !!charRow && charRow.grade === "PSA 10");
t("a holding carries no grade field", !!charRow && !("grade" in charRow.holding));

const confirmRow = result.confirm[0];
t("the near sealed name goes to the pick list", !!confirmRow && confirmRow.candidates.some((c) => c.sku === "tcgcsv-100006"), JSON.stringify(result.confirm.map((r) => r.name)));
t("candidates carry the fields the picker shows", !!confirmRow && confirmRow.candidates.every((c) => c.sku && c.name && "set" in c && c.holding));

const unNames = result.unmatched.map((r) => r.name);
t("unmatched items are named, never dropped", unNames.includes("MissingNo.") && unNames.includes("Moonbreon Plush Box") && unNames.includes("Snorlax"), unNames.join(","));
t("a bad quantity is reported, not guessed", result.unmatched.some((r) => r.name === "Snorlax" && /Quantity/.test(r.note || "")));

// --- The no-Collectr-prices rule. ---
const allJson = JSON.stringify({ parsed, result });
t("no file price appears anywhere in the parse or the preview", !allJson.includes("9999.99") && !allJson.includes("50000"), "");
t("holdings price from the catalogue, not the file", autoBy["tcgcsv-100001"].holding.price === 812.44 && autoBy["tcgcsv-100007"].holding.price === 399.99);
t("holdings carry the catalogue date", autoBy["tcgcsv-100001"].holding.asOf === "2026-12-09");
t("holdings are in the standard shape", ["id", "name", "kind", "condition", "qty", "price", "asOf", "set", "href"].every((k) => k in autoBy["tcgcsv-100001"].holding));

// --- Holdings from picks: only chosen printings land. ---
const noPick = collectrHoldingsFromPreview(result, {});
t("unpicked confirm rows import nothing", noPick.length === 7 && !noPick.some((h) => h.id === "tcgcsv-100006"), "n=" + noPick.length);
const withPick = collectrHoldingsFromPreview(result, { [confirmRow.key]: "tcgcsv-100006" });
t("a picked printing imports", withPick.length === 8 && withPick.some((h) => h.id === "tcgcsv-100006"), "n=" + withPick.length);
const badPick = collectrHoldingsFromPreview(result, { [confirmRow.key]: "tcgcsv-100001" });
t("a pick outside the row's candidates is ignored", badPick.length === 7);

// --- The endpoint, with a fixture data fetch. ---
const FILES = {
  "search-lite.json": LITE,
  "counts.json": { asOf: "2026-12-09", source: "TCGplayer market" },
  "catalogue-images.json": { images: {} },
  "sealed-cutouts.json": { packs: {}, boxes: {}, etbs: {} },
};
const dataFetch = async (url) => {
  const rel = (String(url).split("/research/assets/public/")[1] || "").split("?")[0];
  if (Object.prototype.hasOwnProperty.call(FILES, rel)) {
    return new Response(JSON.stringify(FILES[rel]), { status: 200, headers: { "content-type": "application/json" } });
  }
  return new Response("no", { status: 404 });
};
const post = (body) => new Request("https://catchemtcg.com/api/collection/collectr", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
});
resetJsonCache();
const urlRes = await handleCollectrImport(post({ action: "url", url: SHOWCASE }), dataFetch);
const urlJson = await urlRes.json();
t("the endpoint answers the link door honestly", urlRes.status === 200 && urlJson.canFetch === false && urlJson.line === SHOWCASE_DOOR_LINE);
const badUrl = await handleCollectrImport(post({ action: "url", url: "https://example.com/x" }), dataFetch);
t("the endpoint refuses a foreign link", badUrl.status === 400);
resetJsonCache();
const prevRes = await handleCollectrImport(post({ action: "preview", text: CSV }), dataFetch);
const prev = await prevRes.json();
t("the endpoint previews the export", prevRes.status === 200 && prev.ok === true && prev.summary.auto === 7, JSON.stringify(prev.summary || prev));
t("the endpoint preview carries no file price", !JSON.stringify(prev).includes("9999.99"));
const holdRes = await handleCollectrImport(post({ action: "holdings", preview: prev, picks: {} }), dataFetch);
const holdJson = await holdRes.json();
t("the endpoint turns a preview into holdings", holdJson.ok === true && holdJson.n === 7);
const getRes = await handleCollectrImport(new Request("https://catchemtcg.com/api/collection/collectr"), dataFetch);
t("the endpoint is POST only", getRes.status === 405);

// --- The module never fetches Collectr; its only fetch targets are ours. ---
const source = readFileSync(new URL("../src/collectr-import.mjs", import.meta.url), "utf8");
const fetchUrls = [...source.matchAll(/fetch\(\s*"([^"]+)"/g)].map((m) => m[1]);
t("the module's only fetch URLs are our own API", fetchUrls.length >= 2 && fetchUrls.every((u) => u.startsWith("/api/")), fetchUrls.join(","));
t("the module holds no Collectr fetch target", !source.includes("https://app.getcollectr.com") && !/fetch\([^)]*getcollectr/.test(source));

// --- The page: panel mounted, endpoint wired, member source stays clean. ---
const memberSource = readFileSync(new URL("../src/member.mjs", import.meta.url), "utf8");
t("member source carries no Collectr copy of its own", !memberSource.includes("Collectr"));
const page = renderCollection("");
t("the collection page mounts the panel", page.includes('id="collectr-url"') && page.includes('id="collectr-file"'));
t("the collection page wires the endpoint", page.includes("/api/collection/collectr"));

// --- Copy rules on every user-facing line. ---
const lines = [
  SHOWCASE_DOOR_LINE, ...SHOWCASE_DOOR_STEPS,
  collectrImportPanel(),
  "Not in the Catch'em catalogue under this set and number.",
  "Not in the Catch'em catalogue under this name.",
  "More than one printing matches. Pick the one you own.",
  "No exact match. These are close. Pick the one you own, or none of these.",
];
for (const line of lines) {
  t("copy clean: " + line.slice(0, 48), flagLine(line).length === 0 && !/[—–]/.test(line) && !/sold/i.test(line), JSON.stringify(flagLine(line)));
}
t("client script carries no banned copy", !/sold/i.test(collectrImportClient()) && !/[—–]/.test(collectrImportClient()));

console.log(fail ? "\n" + fail + " FAILURES" : "\nall collectr-import checks passed");
process.exit(fail ? 1 : 0);
