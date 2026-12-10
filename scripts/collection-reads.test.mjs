// Your reads inside Collection assistance: the published reads cut to the
// items in the collection, grouped by their five-kinds readType. The cut
// is a filter on the stamped productId (Catchem-data read-views.mjs), and
// for a reads file a night behind (no stamps) the same identity and type
// tables apply here. Same rows, same cards as the Feed, no recompute, and
// no take line anywhere in the fragment.
import { resetJsonCache } from "../src/data.mjs";
import { handleCollectionReads, renderCollection } from "../src/member.mjs";

let fail = 0;
const t = (name, ok, detail) => {
  console.log((ok ? "ok   " : "FAIL ") + name);
  if (!ok) {
    fail++;
    console.log("::error::collection-reads " + name + (detail ? " " + detail : ""));
  }
};

const readsDoc = {
  asOf: "2026-12-08",
  reads: [
    {
      id: "turned-tcgcsv-223073", sku: "tcgcsv-223073", productId: "tcgcsv-223073", productKind: "single",
      readType: "prices", kind: "turned", view: "reads", name: "Charizard VMAX (Secret)",
      headline: "Charizard VMAX (Secret). TCGplayer market: $160.33 (Dec 8), from $145.00 (Dec 1).",
      href: "/c/tcgcsv-223073", image: "", asOf: "2026-12-08", source: "TCGplayer market",
    },
    {
      id: "listings-tcgcsv-712099", sku: "tcgcsv-712099", productId: "tcgcsv-712099", productKind: "sealed",
      readType: "liquidity", kind: "listings", view: "reads", name: "Champion's Path Elite Trainer Box",
      headline: "Champion's Path Elite Trainer Box: 87 eBay listings counted on Dec 8.",
      href: "/p/tcgcsv-712099", image: "", asOf: "2026-12-08", source: "eBay listings counted, Dec 8",
    },
    {
      id: "grading-tcgcsv-223073", sku: "tcgcsv-223073", productId: "tcgcsv-223073", productKind: "single",
      readType: "grading", kind: "grading", view: "reads", name: "Charizard VMAX (Secret)",
      headline: "Charizard VMAX (Secret). Raw, PSA 9 and PSA 10 prices, with the gem rate on file.",
      href: "/c/tcgcsv-223073", image: "", asOf: "2026-12-08", source: "TCGplayer market",
    },
    {
      // A night-behind row: no productId or readType stamps. Identity comes
      // from the sku, the type from the kind table, exactly as published.
      id: "turned-tcgcsv-517021", sku: "tcgcsv-517021", kind: "turned", view: "reads",
      name: "Golem ex #189/165",
      headline: "Golem ex #189/165. TCGplayer market: $5.67 (Dec 8), from $4.52 (Dec 1).",
      href: "/c/tcgcsv-517021", image: "", asOf: "2026-12-08", source: "TCGplayer market",
    },
    {
      // Not owned: never in the cut.
      id: "turned-tcgcsv-999999", sku: "tcgcsv-999999", productId: "tcgcsv-999999", productKind: "single",
      readType: "prices", kind: "turned", view: "reads", name: "Unowned Card",
      headline: "Unowned Card. TCGplayer market: $9.99 (Dec 8).",
      href: "/c/tcgcsv-999999", image: "", asOf: "2026-12-08", source: "TCGplayer market",
    },
    {
      // Market-wide: productId "" on purpose, belongs to no collection.
      id: "deep-market-2026-12-08", kind: "deep", deep: "market", productId: "", productKind: "none",
      readType: "demand", view: "reads", name: "State of the market",
      headline: "State of the market, week to Dec 8: 106 chase cards up 8% or more, 34 down.",
      href: "/feed", image: "", asOf: "2026-12-08", source: "TCGplayer market",
    },
  ],
};
const FILES = { "reads.json": readsDoc };
const dataFetch = async (url) => {
  const rel = (String(url).split("/research/assets/public/")[1] || "").split("?")[0];
  if (Object.prototype.hasOwnProperty.call(FILES, rel)) {
    return new Response(JSON.stringify(FILES[rel]), { status: 200, headers: { "content-type": "application/json" } });
  }
  return new Response("no", { status: 404 });
};

function post(body) {
  return new Request("https://catchemtcg.com/api/collection/reads", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

resetJsonCache();
const out = await (await handleCollectionReads(post({ ids: ["tcgcsv-223073", "tcgcsv-712099", "tcgcsv-517021"] }), dataFetch)).json();
t("endpoint answers ok", out.ok === true);
t("asOf comes from the reads file", out.asOf === "2026-12-08", String(out.asOf));
t("four owned reads in the cut", out.count === 4, String(out.count));
const byType = Object.fromEntries((out.groups || []).map((g) => [g.type, g.count]));
t("prices group counts stamped and derived rows", byType.prices === 2, JSON.stringify(byType));
t("liquidity group has the sealed listings read", byType.liquidity === 1, JSON.stringify(byType));
t("grading group has the owned grading read", byType.grading === 1, JSON.stringify(byType));
t("groups come in the five-kinds order", (out.groups || []).map((g) => g.type).join(",") === "prices,liquidity,grading", (out.groups || []).map((g) => g.type).join(","));
t("html names the owned single", out.html.includes("Charizard VMAX"));
t("html names the night-behind owned card", out.html.includes("Golem ex"));
t("html groups carry headings", out.html.includes("<h3>Prices</h3>") && out.html.includes("<h3>Liquidity</h3>") && out.html.includes("<h3>Grading</h3>"));
t("html links to the read page", out.html.includes("/feed/r/"));
t("unowned read stays out", !out.html.includes("Unowned Card"));
t("market-wide read stays out", !out.html.includes("State of the market"));
t("no take line in the fragment", !out.html.includes("A take is") && !out.html.includes("not advice"));

resetJsonCache();
const empty = await (await handleCollectionReads(post({ ids: [] }), dataFetch)).json();
t("no ids, no reads, still ok", empty.ok === true && empty.count === 0 && empty.html === "");

resetJsonCache();
const noneOwned = await (await handleCollectionReads(post({ ids: ["tcgcsv-111111"] }), dataFetch)).json();
t("ids with no reads give an empty cut", noneOwned.ok === true && noneOwned.count === 0 && noneOwned.html === "");

const shellHtml = renderCollection("Dec 8, 2026");
t("collection page carries the Your reads section", shellHtml.includes('id="your-reads-body"') && shellHtml.includes("Your reads"));
t("collection page client calls the reads endpoint", shellHtml.includes("/api/collection/reads") && shellHtml.includes("loadYourReads(rows)"));

if (fail) {
  console.log("collection-reads: " + fail + " failed");
  process.exit(1);
}
console.log("collection-reads: all ok");
