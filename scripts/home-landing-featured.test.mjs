// Featured read: one published headline, two dated figures, or no block.
import { qualify, pickFan, pickFeatured, renderFeatured } from "../src/home-landing.mjs";
import { paintHomeWall, HOME_WALL_MARK, HOME_FEATURED_MARK } from "../src/home-wall.mjs";
import { flagLine } from "../src/advice-rules.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

const sold = { n: 8, median: 22.5, first: "2026-11-02", last: "2026-12-17" };
function item(id, pct, extra = {}) {
  return {
    id, name: extra.name || id, set: extra.set || id, price: extra.price || 18.4,
    priceDay: "2026-12-17", changePct: pct, windowDays: 7,
    href: extra.href || ("/c/" + id), src: "/api/card-img?pid=9",
    listings: { n: extra.n || 6, day: "2026-12-15" },
    sold: extra.sold === undefined ? sold : extra.sold,
    sealed: extra.sealed || false,
  };
}
const rows = [
  item("tcgcsv-501", 11, { name: "Featured Card", price: 18.4 }),
  item("tcgcsv-502", 4, { name: "Other Card" }),
  item("tcgcsv-503", -6, { name: "Falling Card" }),
];
const pool = qualify({ asOf: "2026-12-18", rows });
const reads = {
  asOf: "2026-12-17",
  reads: [
    { id: "read-other", headline: "The other published headline.", image: "/img/a.png", asOf: "2026-12-18", productId: "tcgcsv-502", href: "/c/tcgcsv-502" },
    { id: "read-main", headline: "Featured Card moved on the published line.", image: "/img/b.png", asOf: "2026-12-18", productId: "tcgcsv-501", href: "/c/tcgcsv-501" },
    { id: "read-old", headline: "Yesterday's headline stays off this board.", image: "/img/c.png", asOf: "2026-12-17", productId: "tcgcsv-503", href: "/c/tcgcsv-503" },
    { id: "read-stale", headline: "Stale headline.", image: "/img/d.png", asOf: "2026-12-18", stale: true, productId: "tcgcsv-502", href: "/c/tcgcsv-502" },
    { id: "read-out", headline: "This product is not in the pool.", image: "/img/e.png", asOf: "2026-12-18", productId: "tcgcsv-999", href: "/c/tcgcsv-999" },
  ],
};
const picked = pickFeatured(reads, pool, { boardAsOf: "2026-12-18" });
const again = pickFeatured(reads, pool, { boardAsOf: "2026-12-18" });
t("the same reads return the same featured card", picked && again && picked.read.id === again.read.id && picked.read.id === "read-main");
t("a read off the board date, a stale read, and a product outside the pool stay out", picked.read.headline === "Featured Card moved on the published line.");
const html = renderFeatured(picked, "2026-12-18");
t("the card links to the read and keeps the published headline", html.includes('href="/feed/r/read-main"') && html.includes("Featured Card moved on the published line.") && !html.includes("Read the market story") && !html.includes("From the market reads"));
t("the two figures and the listing line each carry their own date", html.includes("TCGplayer market $18.40, Dec 17, 2026") && html.includes("eBay sold median $22.50, 8 comps, Nov 2, 2026 to Dec 17, 2026") && html.includes("6 listings available, Dec 15, 2026") && html.includes("One market read"));
t("a single carries the raw-copies caveat", html.includes("eBay sold comps are raw copies in any condition."));
const visible = html.replace(/<[^>]+>/g, " ");
t("featured copy has no dash and no advice", !/[\u2013\u2014]/.test(visible) && flagLine(visible).length === 0 && !/unavailable|not sold|not sales/i.test(visible));
const sealedPool = qualify({ asOf: "2026-12-18", rows: [item("tcgcsv-701", 5, { href: "/p/tcgcsv-701", name: "Sample Box", sealed: true })] });
const sealedPick = pickFeatured({ reads: [{ id: "box-read", headline: "The box read stays as published.", image: "/img/box.png", asOf: "2026-12-18", productId: "tcgcsv-701", href: "/p/tcgcsv-701" }] }, sealedPool, { boardAsOf: "2026-12-18" });
const sealedHtml = renderFeatured(sealedPick, "2026-12-18");
t("a sealed featured read omits the condition caveat", sealedHtml.includes("The box read stays as published.") && !sealedHtml.includes("any condition") && !/\bNM\b/.test(sealedHtml));
t("nothing qualifies means no featured block", pickFeatured({ reads: [] }, pool, { boardAsOf: "2026-12-18" }) === null && renderFeatured(null, "2026-12-18") === "");
const fan = pickFan(pool, { featuredId: picked.item.id });
t("the featured product is not also in the fan", !fan.some((p) => p.id === picked.item.id));
const skipped = pickFeatured(reads, pool, { boardAsOf: "2026-12-18", yesterdayId: "read-main" });
t("yesterday's featured read is skipped when another read qualifies", skipped && skipped.read.id === "read-other");

const movers = {
  asOf: "2026-12-18",
  singlesRising: rows.filter((r) => r.changePct > 0).map((r) => ({ ...r, windowDays: 7 })),
  singlesFalling: rows.filter((r) => r.changePct < 0),
};
const live = rows.map((r) => ({ id: r.id, name: r.name, price: r.price, kind: "single", asOf: "2026-12-17" }));
const files = { "movers.json": movers, "reads.json": reads, "counts.json": { items: 31206 } };
const painted = await paintHomeWall(`<header>${HOME_WALL_MARK}</header>${HOME_FEATURED_MARK}`, async (url) => {
  const name = Object.keys(files).find((n) => String(url).endsWith("/" + n));
  if (name) return new Response(JSON.stringify(files[name]), { status: 200, headers: { "content-type": "application/json" } });
  if (/buckets\/\d+\.json$/.test(String(url))) return new Response(JSON.stringify(live), { status: 200, headers: { "content-type": "application/json" } });
  return new Response("no", { status: 404 });
});
t("the worker paints the featured read into the page", painted.includes('href="/feed/r/read-main"') && painted.includes("Featured Card moved on the published line.") && !painted.includes(HOME_FEATURED_MARK));

if (fail) process.exit(1);
console.log("home-landing featured ok");
