import { flagLine } from "../src/advice-rules.mjs";
import { renderReadsPage } from "../src/reads.mjs";
import { pageKind, renderPath } from "../src/index.mjs";
import { resetJsonCache } from "../src/data.mjs";
import {
  adjacentSameFamily,
  eraBoardHtml,
  eraReady,
  filterReadsByEra,
  onlyFamilyLeft,
  selectedEra,
} from "../src/reads-era.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

const eras = [
  {
    id: "hyper-modern",
    label: "Hyper modern",
    boundary: "Sword and Shield on.",
    sets: 40,
    singles: 1200,
    windows: [
      { name: "1 year", medianChange: "1.2%", shareUp: "40%", n: 80, from: "2025-11-28", to: "2026-11-28" },
      { name: "90 days", medianChange: "0.4%", shareUp: "51%", n: 40, from: "2026-08-30", to: "2026-11-28" },
      { name: "30 days", suppressed: true, medianChange: "9.9%", shareUp: "90%", n: 3, from: "2026-10-29", to: "2026-11-28" },
    ],
  },
  { id: "modern", label: "Modern", boundary: "XY and Sun and Moon.", sets: 30, singles: 800, windows: [{ name: "1 year", medianChange: "0.2%", shareUp: "48%", n: 50, from: "2025-11-28", to: "2026-11-28" }] },
  { id: "older-sets", label: "Older sets", boundary: "EX through Black and White.", sets: 20, singles: 500, windows: [] },
  { id: "vintage", label: "Vintage", boundary: "Before mid 2003.", sets: 8, singles: 200, windows: [{ name: "1 year", medianChange: "2.0%", shareUp: "55%", n: 12, from: "2025-11-28", to: "2026-11-28" }] },
];
const eraDoc = { asOf: "2026-11-28", source: "TCGplayer market", eras };
const reads = [
  { id: "a", headline: "Alpha moved", href: "/c/tcgcsv-1", eraBucket: "hyper-modern", family: "alpha", lessonLine: "A named lesson.", whyItMatters: "The file dates the move.", safety: "Held price stays off.", stale: true, n: 12 },
  { id: "b", headline: "Beta moved", href: "/c/tcgcsv-2", eraBucket: "modern", family: "beta" },
  { id: "c", headline: "Gamma moved", href: "/p/tcgcsv-3", eraBucket: "older-sets", family: "gamma" },
  { id: "d", headline: "Delta moved", href: "/c/tcgcsv-4", eraBucket: "vintage", family: "delta" },
  { id: "e", headline: "Echo moved", href: "/c/tcgcsv-5", eraBucket: "hyper-modern", family: "beta" },
  { id: "f", headline: "No era line", href: "/c/tcgcsv-6", eraBucket: null, family: "alpha" },
  { id: "g", headline: "Two eras", href: "/c/tcgcsv-7", eraBucket: "hyper-modern", eraBuckets: ["hyper-modern", "older-sets"], family: "epsilon" },
  { id: "h", headline: "Hotel moved", href: "/c/tcgcsv-8", eraBucket: "modern", family: "gamma" },
  { id: "i", headline: "Iota moved", href: "/c/tcgcsv-9", eraBucket: "older-sets", family: "alpha" },
  { id: "j", headline: "Juliet moved", href: "/c/tcgcsv-10", eraBucket: "hyper-modern", family: "gamma", thinNote: "Short file." },
  { id: "k", headline: "Kilo moved", href: "/c/tcgcsv-11", eraBucket: null, family: "delta" },
  { id: "l", headline: "Lima moved", href: "/c/tcgcsv-12", eraBucket: "modern", family: "epsilon" },
];

const ids = (rows) => rows.map((row) => row.id).join(",");
t("all keeps the served order", ids(filterReadsByEra(reads, "")) === "a,b,c,d,e,f,g,h,i,j,k,l");
t("hyper modern is a subsequence and counts multi era", ids(filterReadsByEra(reads, "hyper-modern")) === "a,e,g,j" && filterReadsByEra(reads, "hyper-modern").length === 4);
t("modern order", ids(filterReadsByEra(reads, "modern")) === "b,h,l");
t("older sets includes the multi era row", ids(filterReadsByEra(reads, "older-sets")) === "c,g,i");
t("vintage is one row", ids(filterReadsByEra(reads, "vintage")) === "d");
t("a null era shows only under all", !filterReadsByEra(reads, "hyper-modern").some((row) => row.id === "f") && filterReadsByEra(reads, "").some((row) => row.id === "f"));
t("unknown era is not selected", selectedEra("nope", eraDoc) === "" && selectedEra("vintage", eraDoc) === "vintage");

for (const era of ["", "hyper-modern", "modern", "older-sets", "vintage"]) {
  const view = filterReadsByEra(reads, era);
  const hits = adjacentSameFamily(view);
  t("no back to back family in " + (era || "all"), hits.every((hit) => onlyFamilyLeft(view, hit.family)));
}

const all = eraBoardHtml({ eraDoc, readsDoc: reads, era: "" });
t("all shows five counts and no era card", all.includes("All <span>12</span>") && all.includes("Hyper modern <span>4</span>") && all.includes("Vintage <span>1</span>") && all.includes('aria-checked="true"') && !all.includes("How this era behaves") && all.includes("Held price stays off.") && all.includes("Stale price.") && all.includes("based on 12 cards") && all.includes("A named lesson."));
const one = eraBoardHtml({ eraDoc, readsDoc: reads, era: "hyper-modern" });
t("one era keeps safety and stale notes", one.includes("How this era behaves") && one.includes("Sword and Shield on.") && one.includes("40 sets. 1200 singles.") && one.includes("1 year: median change 1.2%") && one.includes("90 days: median change 0.4%") && !one.includes("9.9%") && one.includes("Held price stays off.") && one.includes("Stale price.") && one.includes("Short file.") && one.includes('href="/reads?era=hyper-modern"') && idsIn(one) === "a,e,g,j");
const emptyDoc = { ...eraDoc, eras: eras.map((row) => row.id === "vintage" ? { ...row, windows: row.windows } : row) };
const none = eraBoardHtml({ eraDoc: emptyDoc, readsDoc: reads.filter((row) => row.id !== "d"), era: "vintage" });
t("empty era names the era and links to all", none.includes("No Vintage reads today") && none.includes('href="/reads"') && none.includes("How this era behaves") && none.includes("Before mid 2003.") && !none.includes('data-id="d"'));
t("suppressed window stays off the card", !one.includes("30 days:"));

const bare = renderReadsPage({ signedIn: false });
t("missing era file hides the toggle", !bare.includes('id="rd-era"') && bare.includes("Your reads") && !eraReady(null, reads));
const noField = renderReadsPage({ signedIn: false, eraDoc, readsDoc: reads.map(({ eraBucket, eraBuckets, ...row }) => row) });
t("missing eraBucket field hides the toggle", !noField.includes('id="rd-era"'));
const withEra = renderReadsPage({ signedIn: false, eraDoc, readsDoc: reads, era: "vintage" });
const boot = withEra.split('var KEY="catchem-reads-era"')[1]?.slice(0, 700) || "";
t("a ready page shows the active option", withEra.includes('data-era="vintage"') && withEra.includes('aria-checked="true"') && withEra.includes("min-height:44px") && withEra.includes('var KEY="catchem-reads-era"') && !boot.includes("getItem") && !boot.includes("catchem-visit-day") && !boot.includes("catchem-home-visit-day"));

function idsIn(html) {
  return [...html.matchAll(/data-id="([^"]+)"/g)].map((m) => m[1]).join(",");
}

const visible = one.replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ");
t("era copy has no dash and no sold", !/[\u2014\u2013]/.test(visible) && !/\bsold\b/i.test(visible));
t("era copy has no advice", flagLine(visible).length === 0);

const glossary = { terms: [{ term: "listings counted", text: "eBay listings on the date shown. A listing is not a sale." }] };
const tipped = eraBoardHtml({
  eraDoc,
  readsDoc: [{ id: "z", headline: "Box", eraBucket: "vintage", family: "alpha", lessonLine: "12 listings counted on the tin." }],
  era: "vintage",
  glossary,
});
t("glossary tip shows once when the file exists", tipped.includes("listings counted") && tipped.includes("eBay listings") && (tipped.match(/role="tooltip"/g) || []).length === 1);
t("no glossary file means no tip", !(one.match(/role="tooltip"/g) || []).length);

resetJsonCache();
const files = {
  "era-buckets.json": eraDoc,
  "reads.json": { reads },
};
const fetchImpl = async (url) => {
  const rel = (String(url).split("/public/")[1] || "").split("?")[0];
  if (files[rel]) return { ok: true, status: 200, json: async () => files[rel], text: async () => JSON.stringify(files[rel]) };
  return { ok: false, status: 404, json: async () => null, text: async () => "" };
};
const live = await (await renderPath("/reads", fetchImpl, { era: "older-sets" })).text();
t("the reads route filters from the url", pageKind("/reads") === "reads" && live.includes("Older sets") && live.includes("Iota moved") && !live.includes("Alpha moved") && live.includes('href="/reads?era=older-sets"'));

if (fail) {
  console.log(fail + " failed");
  process.exit(1);
}
console.log("reads era ok");
