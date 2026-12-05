// Product page chart: switchable views from published series only. These checks run
// without sold data: the Sold view (eBay sold comps) is covered in market-depth.test.mjs.
import vm from "node:vm";
import { productChart, chartViews, defaultView, listingPoints, chartWindow, yDomain, MIN_SPAN, PRODUCT_CHART_CSS, PRODUCT_CHART_JS, cameraQuery, cameraMetaHtml, tipPlace } from "../src/product-chart.mjs";
import { renderCard } from "../src/ui.mjs";
import { hasAdvice } from "../src/advice-rules.mjs";
import { BRAND } from "../src/brand.mjs";
let fail = 0;
const t = (name, ok) => { console.log(`${ok ? "  ok " : "  FAIL"} ${name}`); if (!ok) fail++; };
const unq = (s) => JSON.parse(s.replace(/&quot;/g, '"'));
const visible = (html) => html.replace(/<style>[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

t("views: price only", chartViews(5, 0).map((v) => v[0]).join() === "price,change");
t("views: price and listings", chartViews(5, 3).map((v) => v[0]).join() === "price,listings,both,change");
t("views: listings only", chartViews(1, 3).map((v) => v[0]).join() === "listings");
t("views: nothing to chart", chartViews(1, 1).length === 0 && productChart({ price: [["2026-10-01", 5, "n"]], listings: [] }) === "");
t("no demand, sales, or MSRP tab exists", !chartViews(9, 9).some(([k, l]) => /demand|sale|sold|msrp/i.test(k + l)));
t("supply tab is labelled listings counted", chartViews(5, 3).some(([k, l]) => k === "listings" && l === "Listings counted") && chartViews(5, 3).some(([k, l]) => k === "both" && l === "Price + listings counted"));

const lp = listingPoints([
  { date: "2026-10-03", listingCount: 7 }, { date: "2026-10-01", listingCount: 0 }, { date: "bad", listingCount: 4 },
  { date: "2026-10-02", listingCount: -1 }, { date: "2026-10-03", listingCount: 9 }, ["2026-10-05", 12],
]);
t("listing points: real nights, 0 kept, bad rows dropped, last row per night wins", JSON.stringify(lp) === JSON.stringify([["2026-10-01", 0], ["2026-10-03", 9], ["2026-10-05", 12]]));

const day = (n) => new Date(Date.UTC(2025, 9, 1) + n * 86400000).toISOString().slice(0, 10);
const price = [[day(0), 100, "f"], [day(200), 120, "f"], [day(390), 150, "n"], [day(392), 0, "n"], [day(395), 160, "n"]];
const html = productChart({ price, listings: [{ date: day(390), listingCount: 40 }, { date: day(395), listingCount: 31 }], asOf: day(395) });
const p = unq(html.match(/data-p="([^"]*)"/)[1]);
const l = unq(html.match(/data-l="([^"]*)"/)[1]);
t("default view is Price + listings when both series exist", defaultView(chartViews(5, 3)) === "both" && defaultView(chartViews(5, 0)) === "price");
t("four tabs, Price + listings selected when listings exist", (html.match(/class="pc-tab"/g) || []).length === 4 && /data-view="both" aria-pressed="true"/.test(html) && /<figure class="hc pc" id="chart" data-view="both"/.test(html));
t("ranges 1M to All on a year of data", ["31", "92", "183", "366", "0"].every((d) => html.includes(`data-days="${d}"`)));
t("price 0 is not a point; carried days name the last real day", !p.some((x) => x[0] === day(392) && !x[3]) && p.filter((x) => x[3]).every((x) => x[1] > 0 && /^\d{4}-\d{2}-\d{2}$/.test(x[3])));
t("listings are the real nights only", JSON.stringify(l) === JSON.stringify([[day(390), 40], [day(395), 31]]));
t("fan-site days keep their tag for the soft line and source", p.some((x) => x[2] === "f") && html.includes("PokeVizInvestor"));
// Watermark date is the last day with data, never the later board day (fake values).
const staleChart = productChart({ price: [["2026-10-16", 30], ["2026-11-15", 40]], asOf: "2026-11-25" });
t("watermark date is the last price day when the price stopped early", staleChart.includes('data-day="Nov 15, 2026"') && staleChart.includes("TCGplayer market, Nov 15, 2026") && !staleChart.includes("Nov 25, 2026"));
const freshChart = productChart({ price: [["2026-10-16", 30], ["2026-11-25", 40]], asOf: "2026-11-25" });
t("watermark date is the board day when the data reaches it", freshChart.includes('data-day="Nov 25, 2026"'));
const words = visible(html);
t("no sales, sold, demand, supply, or MSRP words", !/\b(sales?|sold|demand|supply|msrp)\b/i.test(words));
t("no em or en dashes", !/[\u2014\u2013]/.test(html));
t("no advice phrases", !hasAdvice(words));
t("camera mode button and watermark with source and date", html.includes('class="pc-cam-btn"') && new RegExp(`class="pc-mark"[^>]*><b>${BRAND.wordmark}</b> <span class="pc-mark-t">TCGplayer market, `).test(html));
t("camera mode hides nav, banner, dock, footer, and buy buttons", ["site-bar", "stale-banner", "dock", "site-foot", "shop-block", "shop-btns", "item-jump"].every((c) => PRODUCT_CHART_CSS.includes(`html.pc-cam .${c}`)) && /html\.pc-cam \.pc-mark\{display:block/.test(PRODUCT_CHART_CSS));
t("tabs fit a 390px screen (2 by 2 grid under 420px)", /@media\(max-width:420px\)\{\.pc \.pc-tabs\{display:grid;grid-template-columns:1fr 1fr\}/.test(PRODUCT_CHART_CSS) && /\.pc-tab\{[^}]*min-height:44px/.test(PRODUCT_CHART_CSS));
let parsed = true; try { new vm.Script(PRODUCT_CHART_JS); } catch { parsed = false; }
t("client script parses", parsed);
t("price line stays solid", !/stroke-dasharray/.test(PRODUCT_CHART_JS));
t("tooltip snaps to real price days and names carried days", /return !p\[3\]/.test(PRODUCT_CHART_JS) && PRODUCT_CHART_JS.includes("last price on file"));

// A small move must not fill the plot: price and combined views span at least MIN_SPAN of the price.
for (const view of ["price", "both"]) {
  const [lo, hi] = yDomain([194.33, 195.83, 194.76], view);
  t(`${view}: a 0.8% move gets at least a 10% y range`, hi - lo >= 195 * MIN_SPAN && lo < 194.33 && hi > 195.83);
}
{ const [lo, hi] = yDomain([100, 200], "price"); t("a wide move keeps its own range", lo < 100 && hi > 200 && hi - lo < 140); }
{ const [lo, hi] = yDomain([-2, 3], "change"); t("% change keeps zero and is not widened", lo < -2 && lo > -3 && hi > 3 && hi < 4); }
t("client chart uses the same y range function", PRODUCT_CHART_JS.includes("var yDomain=function yDomain(") && /yDomain\(p\.map\(val\),view\)/.test(PRODUCT_CHART_JS));
t("camera mode hides the source paragraph, legend, and button row, and shows a corner close", ["pc-src", "pc-key", "pc-foot"].every((c) => PRODUCT_CHART_CSS.includes(`html.pc-cam .${c}`)) && /html\.pc-cam \.pc-cam-x\{display:block/.test(PRODUCT_CHART_CSS) && html.includes('class="pc-cam-x" aria-label="Exit camera mode"') && /key==="Escape"/.test(PRODUCT_CHART_JS));
t("watermark is one line with the date and names the view's source", /\.pc-mark\{[^}]*white-space:nowrap/.test(PRODUCT_CHART_CSS) && html.includes('data-src-both="TCGplayer market, eBay listings counted"') && PRODUCT_CHART_JS.includes('"data-src-"+') && /data-day="[A-Z][a-z]{2} \d+, \d{4}"/.test(html));


t("watermark includes the product slug when given a path", productChart({ price, listings: [{ date: day(390), listingCount: 40 }, { date: day(395), listingCount: 31 }], asOf: day(395), path: "/p/swsh11-etb" }).includes('class="pc-mark-path">/p/swsh11-etb</span>'));
t("a tcgcsv id is not used as a watermark slug", !productChart({ price, listings: [], asOf: day(395), path: "/p/tcgcsv-277335" }).includes('class="pc-mark-path">/p/tcgcsv-277335'));
t("camera mode hides Watch and Add this to your read, and keeps the product photo", ["rv-actions", "add-read"].every((c) => PRODUCT_CHART_CSS.includes(`html.pc-cam .${c}`)) && /html\.pc-cam \.glance-photo,html\.pc-cam \.cp-photo\{display:flex!important\}/.test(PRODUCT_CHART_CSS) && !/glance-photo,html\.pc-cam \.cp-photo\{display:none/.test(PRODUCT_CHART_CSS));
t("camera mode opens on the product so the name, price, and chart share the frame", PRODUCT_CHART_JS.includes('querySelector(".product-glance")') && PRODUCT_CHART_JS.includes('scrollIntoView({block:"start"})'));
t("camera type is large enough to read on a 1080p frame", /html\.pc-cam \.pc-mark\{[^}]*font:500 22px/.test(PRODUCT_CHART_CSS) && PRODUCT_CHART_CSS.includes("html.pc-cam h1{font:600 64px") && PRODUCT_CHART_CSS.includes("html.pc-cam .px > span:first-child{font:600 72px") && PRODUCT_CHART_CSS.includes("html.pc-cam .sum-chip{font:600 28px") && PRODUCT_CHART_CSS.includes("min-height:1500px") && PRODUCT_CHART_CSS.includes("min-width:1600px"));
t("camera mode shows the price source and date without a tap", PRODUCT_CHART_CSS.includes("html.pc-cam .px .itap-pop{display:block!important"));
const camHide = (PRODUCT_CHART_CSS.match(/html\.pc-cam \.site-bar,[^{]+\{display:none!important\}/) || [""])[0];
t("camera mode keeps change, year range, listings counted, stats and euro data", camHide.includes("site-bar") && !/\.chg[,{]/.test(camHide) && !/\.yr[,{]/.test(camHide) && !/#supply/.test(camHide) && !/#stats/.test(camHide) && !/#eur/.test(camHide) && !/\.item-sec/.test(camHide) && !/\.cp-sec/.test(camHide) && PRODUCT_CHART_CSS.includes("html.pc-cam .chg,html.pc-cam .yr,html.pc-cam #supply,html.pc-cam #stats,html.pc-cam #eur{display:block!important}") && !PRODUCT_CHART_CSS.includes("html.pc-cam #price ~ *"));
t("camera mode keeps a single card chart and shows key numbers", PRODUCT_CHART_CSS.includes("html.pc-cam .product-glance:not(.card-page) > *:not(.glance)") && PRODUCT_CHART_CSS.includes("html.pc-cam .cp-charts{grid-column:2") && PRODUCT_CHART_CSS.includes("html.pc-cam .md-cam{display:block"));
t("camera key stats stay on the page and are not clipped", PRODUCT_CHART_CSS.includes("html.pc-cam #stats{grid-row:2}") && !/html\.pc-cam #stats\{[^}]*overflow:auto/.test(PRODUCT_CHART_CSS) && !/html\.pc-cam #stats\{[^}]*max-height:240px/.test(PRODUCT_CHART_CSS));
t("camera mode hides nav, shop and footer chrome", ["site-bar", "shop-block", "shop-btns", "store-links", "site-foot"].every((c) => camHide.includes(`.${c}`)));

// Pages: sealed gets all views, a card without counts gets price and % change.
const sealed = renderCard({ id: "tcgcsv-9", name: "Test Elite Trainer Box", kind: "sealed", set: "Test", price: 60, asOf: "2026-10-12", hist: [["2026-10-01", 55], ["2026-10-12", 60]] }, "stamp", {
  listingSeries: [{ date: "2026-10-01", listingCount: 20 }, { date: "2026-10-12", listingCount: 24 }],
});
const sMain = sealed.slice(sealed.indexOf("<main"), sealed.indexOf("</main>"));
t("sealed page has one switchable chart with listings", (sMain.match(/<figure class="hc pc"/g) || []).length === 1 && sMain.includes('data-view="both"') && !sMain.includes('data-unit="count"'));
t("sealed chart has no condition labels", !/\b(NM|Near Mint|Condition)\b/.test(visible(sMain.match(/<figure class="hc pc"[\s\S]*?<\/figure>/)[0])));

const sealedSlug = renderCard({ id: "tcgcsv-9", name: "Test Elite Trainer Box", kind: "sealed", set: "Test", slug: "swsh11-etb", price: 60, asOf: "2026-10-12", hist: [["2026-10-01", 55], ["2026-10-12", 60]] }, "stamp", {
  listingSeries: [{ date: "2026-10-01", listingCount: 20 }, { date: "2026-10-12", listingCount: 24 }],
});
t("sealed camera watermark uses the product slug", sealedSlug.includes('class="pc-mark-path">/p/swsh11-etb</span>') && sealedSlug.includes("add-read"));

const card = renderCard({ id: "tcgcsv-8", name: "Test Card", kind: "single", set: "Test", price: 5, asOf: "2026-10-12", hist: [["2026-10-01", 4], ["2026-10-12", 5]] }, "stamp", {});
t("card page has price and % change only, opening on Price", card.includes('<figure class="hc pc"') && /<figure class="hc pc" id="chart" data-view="price"/.test(card) && card.includes('data-view="change"') && !card.includes('data-view="listings"'));
t("chart script waits until the figure is near the viewport", html.includes("IntersectionObserver") && html.includes('rootMargin:"240px"') && html.includes("getElementById(\"chart\")") && html.includes(PRODUCT_CHART_JS));

// All on Price + listings must show the full price history. Listings bars start
// later; they must not clip the x-axis. Same rule for 1Y / 6M / 3M / 1M.
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const longPrice = [
  ["2025-09-30", 968.74, "f"],
  ["2025-12-01", 1000, "f"],
  ["2026-06-01", 1100, "f"],
  ["2026-10-10", 1230.1, "n"],
  ["2026-11-12", 1142.66, "n"],
];
const lateList = [["2026-10-10", 7], ["2026-10-30", 7]];
const allBoth = chartWindow("both", 0, longPrice, lateList);
t("All on Price + listings starts at the first price day, not the first listings day", iso(allBoth.t0) === "2025-09-30" && allBoth.p[0][0] === "2025-09-30" && allBoth.p.length === 5);
t("All on Price + listings ends on the last price day", iso(allBoth.t1) === "2026-11-12");
t("All on Price + listings still draws listings from the first listings night", allBoth.l[0][0] === "2026-10-10" && allBoth.l.length === 2);

const yBoth = chartWindow("both", 366, longPrice, lateList);
t("1Y on Price + listings is not clamped to the listings start", yBoth.p[0][0] === "2025-12-01" && iso(yBoth.t0) === "2025-12-01");
const sixBoth = chartWindow("both", 183, longPrice, lateList);
t("6M on Price + listings includes prices before listings start", sixBoth.p[0][0] === "2026-06-01" && iso(sixBoth.t0) === "2026-06-01");
const threeBoth = chartWindow("both", 92, longPrice, lateList);
t("3M on Price + listings starts at the first point inside the window", threeBoth.p[0][0] === "2026-10-10");
const monthBoth = chartWindow("both", 31, longPrice, lateList);
t("1M on Price + listings counts back from the last price day", iso(monthBoth.t1) === "2026-11-12" && monthBoth.p.some((row) => row[0] === "2026-11-12"));

const allPrice = chartWindow("price", 0, longPrice, lateList);
const allChange = chartWindow("change", 0, longPrice, lateList);
t("All on Price and % change show the full price history", iso(allPrice.t0) === "2025-09-30" && iso(allChange.t0) === "2025-09-30" && allPrice.l.length === 0 && allChange.l.length === 0);
const allList = chartWindow("listings", 0, longPrice, lateList);
t("All on Listings stays on the listings series", iso(allList.t0) === "2026-10-10" && iso(allList.t1) === "2026-10-30" && allList.p.length === 0);

t("client chart uses the shared window function and does not clamp All to listings", PRODUCT_CHART_JS.includes("var chartWindow=function chartWindow(") && PRODUCT_CHART_JS.includes("chartWindow(view,days,P,L)") && !/from=Math\.max\(from,ms\(L\[0\]\[0\]\)\)/.test(PRODUCT_CHART_JS));

t("video size is read only with camera on", cameraQuery("?camera=1&size=16x9").size === "16x9" && cameraQuery("?camera=1&size=9x16").size === "9x16" && cameraQuery("?camera=1&size=1x1").size === "1x1" && cameraQuery("?size=16x9").size === "" && cameraQuery("?camera=1&size=4x3").size === "");
t("a missing date or source fails closed", cameraMetaHtml("", "TCGplayer market") === "" && cameraMetaHtml("2026-11-25", "") === "" && cameraMetaHtml("2026-11-25", "TCGplayer market") === '<p class="pc-cam-meta">TCGplayer market, Nov 25, 2026</p>');
const noDate = productChart({ price, listings: [{ date: day(390), listingCount: 40 }, { date: day(395), listingCount: 31 }], cameraSource: "TCGplayer market" });
t("chart with no date does not print an empty stat", !noDate.includes('class="pc-cam-meta"'));
t("video frames hide tabs, range pills, and every control", ["16x9", "9x16", "1x1"].every((s) => PRODUCT_CHART_CSS.includes(`html.pc-cam.pc-size-${s} .pc-tabs`) && PRODUCT_CHART_CSS.includes(`html.pc-cam.pc-size-${s} .hc-pills`) && PRODUCT_CHART_CSS.includes(`html.pc-cam.pc-size-${s} button`)));
t("16:9 keeps a 5 percent margin and 9:16 keeps the top and bottom 15 percent clear", PRODUCT_CHART_CSS.includes("html.pc-cam.pc-size-16x9 .wrap{padding:5%") && PRODUCT_CHART_CSS.includes("html.pc-cam.pc-size-9x16 .wrap{padding:15% 6% 15%"));
t("the client applies the size class from the query", PRODUCT_CHART_JS.includes('classList.add("pc-size-"+sm[1])') && PRODUCT_CHART_JS.includes("size=(16x9|9x16|1x1)"));

const tipPrice = [["2025-10-01", 10, "f"], ["2026-09-24", 12, "f"], ["2026-09-25", 14.62, "n"], ["2026-12-03", 14.62, "n"]];
const tipList = [{ date: "2026-09-24", listingCount: 0 }, { date: "2026-09-25", listingCount: 40 }, { date: "2026-12-03", listingCount: 56 }];
const tipHtml = productChart({ price: tipPrice, listings: tipList, asOf: "2026-12-03" });
t("start label uses the first count above zero", tipHtml.includes("Listings counted start Sep 25, 2026") && !tipHtml.includes("Listings counted start Sep 24, 2026"));
t("a zero count stays in the series and is not drawn as a bar", tipHtml.includes("2026-09-24") && PRODUCT_CHART_JS.includes("if(!(x[1]>0))return") && PRODUCT_CHART_JS.includes('class="pc-bar"'));
t("tooltip lines name price, listings or no count, date, and the source from the point tag", PRODUCT_CHART_JS.includes('pp[2]==="f"?"Fan-site history, TCGplayer market"') && PRODUCT_CHART_JS.includes("TCGplayer market, our nightly pull") && PRODUCT_CHART_JS.includes("No listings count that night") && PRODUCT_CHART_JS.includes("listings counted") && !/2025-09-30|2026-09-24|Sep 25, 2026/.test(PRODUCT_CHART_JS));
t("tooltip stacks and stays inside 390 and 1280", PRODUCT_CHART_CSS.includes(".pc .hc-tip{") && PRODUCT_CHART_CSS.includes("flex-direction:column") && PRODUCT_CHART_CSS.includes("color:#F7F5F0") && PRODUCT_CHART_CSS.includes("white-space:normal") && PRODUCT_CHART_CSS.includes("@media (max-width:390px)") && PRODUCT_CHART_CSS.includes("@media (min-width:1280px)") && PRODUCT_CHART_CSS.includes("max-width:100%"));
t("tooltip keeps a fixed min width", PRODUCT_CHART_CSS.includes("min-width:min(168px,calc(100% - 8px))") && PRODUCT_CHART_CSS.includes("color:#F7F5F0"));
t("tooltip script flips left instead of using the center as the left edge", PRODUCT_CHART_JS.includes("function tipPlace") && PRODUCT_CHART_JS.includes("left = px - w - gap") && PRODUCT_CHART_JS.includes("listings counted"));
for (const [viewport, plotW] of [[390, 350], [768, 480], [1024, 700], [1280, 900], [1920, 1100]]) {
  const plotH = viewport <= 390 ? 180 : 220;
  const tw = 180;
  const th = 96;
  const right = tipPlace(plotW - 8, plotH * 0.72, tw, th, plotW, plotH);
  const inside = right.left >= 4 && right.top >= 4 && right.left + right.width <= plotW - 4 && right.top + right.height <= plotH - 4;
  t(`right-edge tooltip stays in the plot at ${viewport}`, inside && right.left + right.width <= (plotW - 8) && right.width >= Math.min(168, plotW - 8));
  const left = tipPlace(12, 30, tw, th, plotW, plotH);
  t(`left-edge tooltip stays in the plot at ${viewport}`, left.left >= 4 && left.top >= 4 && left.left + left.width <= plotW - 4 && left.top + left.height <= plotH - 4);
}

if (fail) process.exit(1); else console.log("product chart ok");
