// Explore search must find set names, card numbers, nicknames and mid-name words.
// Shards only hold rows by the first two letters of a name, so the route reads
// the full catalogue and keeps the shards only for when that file is missing.
import { renderPath } from "../src/index.mjs";
import { resetJsonCache } from "../src/data.mjs";

let fail = 0;
const t = (n, ok) => { console.log((ok ? "ok   " : "FAIL ") + n); if (!ok) fail++; };

const UMBREON = ["tcgcsv-246723", "Umbreon VMAX (Alternate Art Secret)", "SWSH07: Evolving Skies", "215/203", "", "single", 2000];
const BOX = ["tcgcsv-242811", "Evolving Skies Booster Box", "SWSH07: Evolving Skies", "", "", "sealed", 2200];
const ETB = ["tcgcsv-242812", "Evolving Skies Elite Trainer Box", "SWSH07: Evolving Skies", "", "", "sealed", 600];
const MEW = ["tcgcsv-517045", "Mew ex - 151/165", "SV: Scarlet & Violet 151", "151/165", "", "single", 40];
const ENERGY = ["tcgcsv-219151", "Lightning Energy", "Battle Academy", "3", "", "single", 1];
const base = {
  "counts.json": { asOf: "2026-12-01", source: "TCGplayer market", updatedAt: "2026-12-01T00:00:00Z" },
  "sets.json": { asOf: "2026-12-01", source: "TCGplayer market", sets: [{ slug: "swsh07-evolving-skies", name: "Evolving Skies", era: "Sword & Shield", release: "2021-08-27" }] },
  "feed/status.json": { images: { tcgplayer: true } },
  "feed/search/manifest.json": { shards: { "sealed-ev": true, "single-um": true, "single-me": true } },
  "feed/search/shards/sealed-ev.json": [BOX, ETB],
  "feed/search/shards/single-um.json": [UMBREON],
  "feed/search/shards/single-me.json": [MEW],
};
const fetchFor = (files) => async (url) => {
  const rel = (String(url).split("/public/")[1] || "").split("?")[0];
  if (files[rel]) return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(files[rel])), text: async () => JSON.stringify(files[rel]) };
  return { ok: false, status: 404, json: async () => null, text: async () => "" };
};
async function explore(q, files) {
  resetJsonCache();
  return (await renderPath("/explore?q=" + encodeURIComponent(q), fetchFor(files), { q })).text();
}

const full = { ...base, "search-lite.json": [UMBREON, BOX, ETB, MEW, ENERGY] };
const a = await explore("215/203", full);
t("a card number finds the card", a.includes('href="/c/tcgcsv-246723"'));
const b = await explore("Evolving Skies", full);
t("a set name finds singles from that set, not only sealed", b.includes('href="/c/tcgcsv-246723"') && b.includes('href="/p/tcgcsv-242811"'));
const c = await explore("151", full);
t("151 finds a single from the 151 set", c.includes('href="/c/tcgcsv-517045"') && c.includes("Showing 1 to 1 of 1.") && !c.includes("tcgcsv-219151") && !c.includes("Lightning Energy"));
const idFull = await explore("tcgcsv-219151", full);
t("a full product id finds only that product", idFull.includes('href="/c/tcgcsv-219151"') && idFull.includes("Showing 1 to 1 of 1.") && !idFull.includes("tcgcsv-517045"));
const idNum = await explore("219151", full);
t("a numeric product id finds only that product", idNum.includes('href="/c/tcgcsv-219151"') && idNum.includes("Showing 1 to 1 of 1.") && !idNum.includes("tcgcsv-517045"));
const d = await explore("ETB", full);
t("ETB finds Elite Trainer Boxes and not booster boxes", d.includes('href="/p/tcgcsv-242812"') && !d.includes('href="/p/tcgcsv-242811"'));
const e = await explore("moonbreon", full);
t("a nickname finds the card", e.includes('href="/c/tcgcsv-246723"'));
const f = await explore("Evolving Skies", base);
t("with no full catalogue file the shard rows still show", f.includes('href="/p/tcgcsv-242811"'));
resetJsonCache();

if (fail) process.exit(1);
console.log("explore full index ok");
