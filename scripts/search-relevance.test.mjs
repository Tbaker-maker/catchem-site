// Closest matches first, on the search box, the Search tab and Explore.
// Exact name or card number and nicknames lead, then names that start with the
// query, then the set and its sealed products, then cards by market price.
import { createRank } from "../src/catalog-rank.mjs";
import { renderExplore } from "../src/explorer.mjs";

let fail = 0;
const t = (n, ok) => { console.log((ok ? "ok   " : "FAIL ") + n); if (!ok) fail++; };
const { rankCatalog } = createRank();

const ES = "SWSH07: Evolving Skies";
const rows = [
  ["tcgcsv-1", "Altaria", ES, "106/203", "", "single", 1.1],
  ["tcgcsv-2", "Umbreon VMAX (Alternate Art Secret)", ES, "215/203", "", "single", 2045.92],
  ["tcgcsv-3", "Umbreon VMAX", ES, "095/203", "", "single", 27.04],
  ["tcgcsv-4", "Evolving Skies Booster Pack", ES, "", "", "sealed", 42.59],
  ["tcgcsv-5", "Evolving Skies Elite Trainer Box [Flareon/Jolteon/Umbreon/Leafeon]", ES, "", "", "sealed", 507.82],
  ["tcgcsv-6", "Evolving Skies Booster Box", ES, "", "", "sealed", 2217.44],
  ["tcgcsv-7", "Charizard GX", "Hidden Fates", "SV49/SV94", "", "single", 795.85],
  ["tcgcsv-8", "Charizard", "Stormfront", "103/100", "", "single", 527.91],
  ["tcgcsv-9", "Charizard", "EX Dragon", "100/97", "", "single", 1499.99],
  ["tcgcsv-10", "Gouging Fire - 151", "SV: Scarlet & Violet Promo Cards", "151", "", "single", 4.88],
  ["tcgcsv-11", "151 Booster Bundle", "SV: Scarlet & Violet 151", "", "", "sealed", 165.13],
  ["tcgcsv-12", "151 Elite Trainer Box", "SV: Scarlet & Violet 151", "", "", "sealed", 489.44],
  ["tcgcsv-13", "Mew ex - 151/165", "SV: Scarlet & Violet 151", "151/165", "", "single", 40],
  ["tcgcsv-14", "Team Up Elite Trainer Box", "SM - Team Up", "", "", "sealed", 4750],
  ["tcgcsv-15", "Celestial Storm Elite Trainer Box", "SM - Celestial Storm", "", "", "sealed", 2091.3],
];
const ids = (q, n = 20) => rankCatalog(q, rows, n).map((r) => r[0]);

const es = ids("Evolving Skies");
t("Evolving Skies leads with its sealed products, booster box first", es[0] === "tcgcsv-6" && es.slice(0, 3).every((id) => ["tcgcsv-4", "tcgcsv-5", "tcgcsv-6"].includes(id)));
t("Evolving Skies puts the ETB above the booster pack (price inside the same fit)", es.indexOf("tcgcsv-5") < es.indexOf("tcgcsv-4"));
t("Evolving Skies cards follow by market price, not A to Z", es.indexOf("tcgcsv-2") < es.indexOf("tcgcsv-3") && es.indexOf("tcgcsv-3") < es.indexOf("tcgcsv-1"));
t("a card number leads with that exact card", ids("215/203")[0] === "tcgcsv-2");
t("a nickname leads with its card", ids("moonbreon")[0] === "tcgcsv-2");
const ch = ids("Charizard");
t("an exact name comes before longer names, priced high to low", ch[0] === "tcgcsv-9" && ch[1] === "tcgcsv-8" && ch[2] === "tcgcsv-7");
const one = ids("151");
t("151 leads with 151 sealed, not a promo numbered 151", ["tcgcsv-11", "tcgcsv-12"].includes(one[0]) && one.indexOf("tcgcsv-10") > one.indexOf("tcgcsv-11"));
t("151 sealed reads high price first", one.indexOf("tcgcsv-12") < one.indexOf("tcgcsv-11"));

const exRows = [
  { kind: "set", name: ES, detail: "Sword & Shield", source: "TCGplayer market", date: "2021-08-27", dateKind: "released", href: "/sets/swsh07-evolving-skies" },
  ...rows.filter((r) => r[2] === ES).map((r) => ({ kind: r[5], name: r[1], detail: r[2], num: r[3], price: r[6], source: "TCGplayer market", date: "2026-12-01", dateKind: "prices", href: (r[5] === "sealed" ? "/p/" : "/c/") + r[0] })),
];
const order = (html) => [...html.matchAll(/<h2><a href="([^"]+)"/g)].map((m) => m[1]);
const ex = order(renderExplore(exRows, { q: "Evolving Skies" }));
t("Explore leads with the set, then its booster box", ex[0] === "/sets/swsh07-evolving-skies" && ex[1] === "/p/tcgcsv-6");
t("Explore cards follow by price", ex.indexOf("/c/tcgcsv-2") < ex.indexOf("/c/tcgcsv-1"));
const byName = order(renderExplore(exRows, { q: "Evolving Skies", sort: "name" }));
t("a picked Name sort still reads A to Z", byName[0] === "/c/tcgcsv-1");
const byDate = order(renderExplore(exRows, { q: "Evolving Skies", sort: "date" }));
t("a picked Date sort still reads newest first", byDate[byDate.length - 1] === "/sets/swsh07-evolving-skies");
const page = renderExplore(exRows, { q: "Evolving Skies" });
t("Explore offers Best match and selects it by default", page.includes('<option value="match" selected>Best match</option>'));

if (fail) process.exit(1);
console.log("search relevance ok");
