import { ROOT_CSS } from "./design.mjs";
// Product page chart: one figure, switchable views. Every number on it comes from a
// published series for this product:
//   price    TCGplayer market (own nightly pull, tcgcsv archive, earlier fan-site days)
//   listings eBay listings counted on a night (active listings, never sales)
// A view shows only when its series has at least two real points. Price days with no
// file carry the last real price (the sitewide chart rule); the tooltip snaps to real
// days only. Listings are bars on real nights only, so a night with no count is empty.
//   sold     eBay sold comps recorded per day (PkmnPrices sales/volume), real days
//            only. This is the one view that may say "sold": it is actual sold data.
//            Listings stay "listings counted" everywhere.
import { fillDaily, historySources } from "./history-chart.mjs";
const MONTHS_W = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayW = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(String(iso)) ? `${MONTHS_W[Number(String(iso).slice(5, 7)) - 1]} ${Number(String(iso).slice(8, 10))}, ${String(iso).slice(0, 4)}` : String(iso));

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const DAY = 86400000;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const longDay = (d) => { const p = String(d).split("-"); return `${MONTHS[+p[1] - 1]} ${+p[2]}, ${p[0]}`; };

// Video frame: ?camera=1&size=16x9|9x16|1x1. Size is ignored unless camera is on.
export function cameraQuery(search) {
  const q = String(search || "");
  const on = /(?:^|[?&])camera=1(?:&|$)/.test(q);
  const m = /(?:^|[?&])size=(16x9|9x16|1x1)(?:&|$)/.exec(q);
  return { on, size: on && m ? m[1] : "" };
}

// Date and source together, or nothing. A missing half is not a blank stat.
export function cameraMetaHtml(date, source) {
  const s = String(source || "").replace(/[\u2014\u2013]/g, "").trim();
  let d = String(date || "").replace(/[\u2014\u2013]/g, "").trim();
  const iso = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) d = `${MONTHS[+iso[2] - 1]} ${+iso[3]}, ${iso[1]}`;
  if (!d || !s) return "";
  return `<p class="pc-cam-meta">${esc(s)}, ${esc(d)}</p>`;
}

// Real listings nights: [[date, count]], counts may be 0, sorted, one per date.
export function listingPoints(rows) {
  const map = new Map();
  for (const row of rows || []) {
    const d = Array.isArray(row) ? row[0] : row && row.date;
    const n = Number(Array.isArray(row) ? row[1] : row && row.listingCount);
    if (!ISO.test(String(d || "").slice(0, 10)) || !Number.isFinite(n) || n < 0) continue;
    map.set(String(d).slice(0, 10), Math.round(n));
  }
  return [...map.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}

// Views this product can honestly show, in tab order.
export function chartViews(priceReal, listReal, soldReal = 0) {
  const views = [];
  if (priceReal >= 2) views.push(["price", "Price"]);
  if (listReal >= 2) views.push(["listings", "Listings counted"]);
  if (priceReal >= 2 && listReal >= 2) views.push(["both", "Price + listings counted"]);
  if (soldReal >= 2) views.push(["sold", "Sold (eBay)"]);
  if (priceReal >= 2) views.push(["change", "% change"]);
  return views;
}

// eBay sold comps per day: [[date, count]] with count >= 1, sorted, one per date.
export function soldPoints(rows) {
  const map = new Map();
  for (const row of rows || []) {
    const d = Array.isArray(row) ? row[0] : "";
    const n = Number(Array.isArray(row) ? row[1] : NaN);
    if (!ISO.test(String(d || "")) || !Number.isInteger(n) || n < 1) continue;
    map.set(d, n);
  }
  return [...map.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}

// Sealed pages open on Price + listings counted when that view exists; otherwise the first tab.
export function defaultView(views) {
  for (const row of views || []) if (row && row[0] === "both") return "both";
  return views && views[0] ? views[0][0] : "";
}

// Y range for the price, combined, and % change views. Price views span at least
// MIN_SPAN of the middle price (about +-5%), so a 1% move does not fill the plot.
export const MIN_SPAN = 0.1;
export function yDomain(vals, view) {
  var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
  if (view === "change") { mn = Math.min(mn, 0); mx = Math.max(mx, 0); }
  else { var mid = (mn + mx) / 2, need = Math.abs(mid) * 0.1; if (mx - mn < need) { mn = mid - need / 2; mx = mid + need / 2; } }
  var pad = (mx - mn) * 0.14 || Math.abs(mx) * 0.05 || 1;
  return [mn - pad, mx + pad];
}

// Visible x-axis for a tab and range pill. All (days = 0) uses the full price
// history on Price, Price + listings, and % change. Listings bars start where
// listings data starts; they do not shorten the axis. 1M / 3M / 6M / 1Y count
// back from the later series in the current view.
export function chartWindow(view, days, P, L) {
  var bars = view === "listings" || view === "sold";
  var useP = !bars, useL = bars || view === "both";
  function ms(d) { return Date.parse(d + "T00:00:00Z"); }
  var ends = [];
  if (useP && P.length) ends.push(ms(P[P.length - 1][0]));
  if (useL && L.length) ends.push(ms(L[L.length - 1][0]));
  var end = Math.max.apply(null, ends);
  var from = days ? end - days * 864e5 : -Infinity;
  var p = useP ? P.filter(function (x) { return ms(x[0]) >= from; }) : [];
  var l = useL ? L.filter(function (x) { return ms(x[0]) >= from; }) : [];
  if (useP && p.filter(function (x) { return !x[3]; }).length < 2) p = P.slice(-2);
  if (useL && l.length < 2) l = L.slice(-2);
  var starts = [];
  if (p.length) starts.push(ms(p[0][0]));
  if (l.length) starts.push(ms(l[0][0]));
  var t0 = Math.min.apply(null, starts), t1 = end;
  if (t1 <= t0) t1 = t0 + 864e5;
  return { from: from, t0: t0, t1: t1, p: p, l: l, useP: useP, useL: useL };
}

export function productChart({ price = [], listings = [], sold = [], soldSource = "", asOf = "", ownLabel, path = "", cameraLine = "", cameraDate = "", cameraSource = "" } = {}) {
  const priceReal = (price || []).filter((p) => Array.isArray(p) && ISO.test(String(p[0])) && Number(p[1]) > 0 && !p[3]);
  const list = listingPoints(listings);
  const soldPts = soldPoints(sold);
  const views = chartViews(priceReal.length, list.length, soldPts.length);
  if (!views.length) return "";
  const start = defaultView(views);
  const filled = priceReal.length >= 2 ? fillDaily(priceReal) : [];
  const dates = [...filled.map((p) => p[0]), ...list.map((p) => p[0])].sort();
  const spanDays = dates.length ? (Date.parse(dates.at(-1)) - Date.parse(dates[0])) / DAY : 0;
  const ranges = [["1M", 31], ["3M", 92], ["6M", 183], ["1Y", 366], ["All", 0]].filter(([, d]) => d === 0 || spanDays > d * 0.5);
  const pills = ranges.map(([l, d], i) => `<button type="button" class="hc-pill" data-days="${d}" aria-pressed="${i === ranges.length - 1 ? "true" : "false"}">${l}</button>`).join("");
  const tabs = views.length > 1
    ? `<div class="pc-tabs" role="group" aria-label="Chart data">${views.map(([k, l]) => `<button type="button" class="pc-tab" data-view="${k}" aria-pressed="${k === start ? "true" : "false"}">${esc(l)}</button>`).join("")}</div>`
    : "";
  const rawPath = String(path || "");
  const markPath = /^\/[pc]\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(rawPath) && !/\/tcgcsv-\d+$/.test(rawPath) ? rawPath : "";
  const srcs = (priceReal.length >= 2 ? historySources(priceReal, ownLabel) : []).map((line) => line.replace(/\d{4}-\d{2}-\d{2}/g, longDay));
  if (list.length >= 2) srcs.push(`eBay listings counted, active listings each night, ${longDay(list[0][0])} to ${longDay(list.at(-1)[0])}`);
  if (soldPts.length >= 2) srcs.push(`${soldSource || "eBay sold comps"} recorded per day, ${longDay(soldPts[0][0])} to ${longDay(soldPts.at(-1)[0])}; a day with no bar had no comp recorded`);
  // The watermark date is the last day with data on this chart, never later.
  // A product whose price stopped on Nov 15 must not be stamped with the board day.
  const asOfDay = String(asOf || "").slice(0, 10);
  const dataEnd = dates.at(-1) || "";
  const lastDay = dataEnd && (!asOfDay || dataEnd < asOfDay) ? dataEnd : asOfDay;
  const markSrc = priceReal.length >= 2 ? "TCGplayer market" : "eBay listings counted";
  const firstCount = list.find((row) => row[1] > 0);
  const barStart = firstCount ? `<p class="pc-bar-start muted">Listings counted start ${esc(longDay(firstCount[0]))}</p>` : "";
  const camLine = String(cameraLine || "").replace(/[\u2014\u2013]/g, "").trim();
  const camHtml = camLine ? `<p class="md-cam">${esc(camLine)}</p>` : "";
  const camMeta = cameraMetaHtml(cameraDate || asOf, cameraSource);
  const sum = priceReal.length >= 2
    ? `Price from ${esc(dayW(priceReal[0][0]))} to ${esc(dayW(priceReal.at(-1)[0]))}.${list.length >= 2 ? ` eBay listings counted from ${esc(dayW(list[0][0]))} (${list[0][1]}) to ${esc(dayW(list.at(-1)[0]))} (${list.at(-1)[1]}).` : ""}`
    : `eBay listings counted from ${esc(dayW(list[0][0]))} (${list[0][1]}) to ${esc(dayW(list.at(-1)[0]))} (${list.at(-1)[1]}).`;
  return `<style>${ROOT_CSS}${PRODUCT_CHART_CSS}</style><figure class="hc pc" id="chart" data-view="${start}" data-p="${esc(JSON.stringify(filled))}" data-l="${esc(JSON.stringify(list))}"${soldPts.length >= 2 ? ` data-s="${esc(JSON.stringify(soldPts))}"` : ""}>
<p class="hc-sum">${sum}</p>
${tabs}
<div class="hc-top"><div class="hc-read"><span class="hc-price"></span><span class="hc-date muted"></span></div><div class="hc-pills" role="group" aria-label="Chart range">${pills}</div></div>
${camHtml}
${camMeta}
<div class="pc-units muted" aria-hidden="true"><span class="pc-ul"></span><span class="pc-ur"></span></div>
<div class="hc-plot"><svg class="hc-svg" viewBox="0 0 600 220" preserveAspectRatio="none" role="img" aria-label="${views.map((v) => esc(v[1])).join(", ")} chart"></svg><div class="hc-gls" aria-hidden="true"></div><div class="pc-tags" aria-hidden="true"></div><div class="hc-tip" hidden></div></div>
<div class="hc-axis muted"></div>
${barStart}
<p class="pc-mark" aria-hidden="true" data-day="${esc(lastDay ? longDay(lastDay) : "")}" data-src-price="TCGplayer market"${list.length >= 2 ? ` data-src-listings="eBay listings counted" data-src-both="TCGplayer market, eBay listings counted"` : ""}${soldPts.length >= 2 ? ` data-src-sold="eBay sold comps"` : ""}><b>catch'em</b>${markPath ? ` <span class="pc-mark-path">${esc(markPath)}</span>` : ""} <span class="pc-mark-t">${esc(markSrc)}${lastDay ? `, ${esc(longDay(lastDay))}` : ""}</span></p>
${list.length >= 2 ? `<p class="pc-key muted"><span class="pc-k"><span class="pc-sw pc-sw-p"></span>Price</span><span class="pc-k"><span class="pc-sw pc-sw-l"></span>eBay listings counted (active listings each night)</span></p>` : ""}
<p class="pc-src muted">${srcs.map(esc).join(". ")}${srcs.length ? "." : ""}</p>
<p class="pc-foot"><button type="button" class="pc-cam-btn" aria-pressed="false">Camera mode</button></p>
<button type="button" class="pc-cam-x" aria-label="Exit camera mode">&times;</button>
</figure><script>(function(){var run=function(){${PRODUCT_CHART_JS}};var el=document.getElementById("chart");if(!el||!("IntersectionObserver" in window)){run();return;}var io=new IntersectionObserver(function(es){if(es.some(function(e){return e.isIntersecting;})){io.disconnect();run();}},{rootMargin:"240px"});io.observe(el);})();</script>`;
}

export const PRODUCT_CHART_CSS = `.pc .pc-tabs{display:flex;gap:4px;padding:3px;margin:0 0 10px;border-radius:14px;background:var(--veil)}
.pc-tab{flex:1 1 auto;appearance:none;border:0;background:transparent;color:inherit;font:600 13px/1.15 var(--sans);min-height:44px;padding:6px 10px;border-radius:11px;cursor:pointer;opacity:.7;white-space:nowrap}
.pc-tab[aria-pressed="true"]{background:var(--veil);opacity:1}.pc-tab:focus-visible,.pc-cam-btn:focus-visible{outline:2px solid var(--brand);outline-offset:2px}
.pc-units{display:flex;justify-content:space-between;font-size:11px;margin:0 0 2px;min-height:14px}
.pc-tags{position:absolute;inset:0;pointer-events:none}.pc-tag{position:absolute;font-size:11px;line-height:1;padding:2px 6px;border-radius:999px;background:var(--surface);color:var(--ink);font-weight:600;border:1px solid var(--line);white-space:nowrap;transform:translate(-50%,-140%)}.pc-tag.lo{transform:translate(-50%,40%)}
.pc .hc-gl.r{left:auto;right:2px}.pc .hc-gl.l{right:auto;left:2px}
.pc-key{display:flex;flex-wrap:wrap;align-items:center;gap:4px 14px;font-size:12px;margin:6px 0 0}.pc-k{display:inline-flex;align-items:center;gap:6px}.pc-sw{display:inline-block;width:12px;height:12px;border-radius:3px;flex:none}.pc-sw-p{background:var(--brand)}.pc-sw-l{background:var(--up-bg)}
.pc .hc-gl{opacity:1;padding:1px 4px;border-radius:6px;background:var(--surface);color:var(--ink);border:1px solid var(--line)}
.pc-src{font-size:12px;margin:6px 0 0}
.pc-foot{margin:8px 0 0;display:flex;justify-content:flex-end}
.pc-cam-btn{appearance:none;border:1px solid var(--veil);background:transparent;color:inherit;font:600 13px/1 var(--sans);min-height:44px;padding:0 14px;border-radius:999px;cursor:pointer}
.pc-cam-btn[aria-pressed="true"]{background:var(--brand);color:var(--ink);border-color:var(--accent)}
.pc{position:relative;max-width:100%;min-width:0}
.pc .hc-plot{position:relative}
.pc-bar-start{font-size:12px;margin:4px 0 0;max-width:100%}
.pc .hc-tip{position:absolute;z-index:4;pointer-events:none;display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-width:min(168px,calc(100% - 8px));max-width:min(240px,calc(100% - 12px));padding:8px 10px;border-radius:14px;background:rgba(24,22,20,.94);color:#F7F5F0;border:1px solid var(--veil);font:500 12px/1.35 var(--sans);white-space:normal;box-shadow:0 6px 20px rgba(0,0,0,.35)}
.pc .hc-tip[hidden]{display:none}
.pc .hc-tip b,.pc .hc-tip span{display:block;color:#F7F5F0}
@media (max-width:390px){.pc .hc-tip{max-width:calc(100% - 8px)}}
@media (min-width:1280px){.pc .hc-tip{max-width:280px}}
.pc-mark{display:none;margin:6px 0 0;text-align:right;font:500 12px/1.2 var(--sans);opacity:.8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pc-mark b{font:600 14px/1 var(--serif)}.pc-mark b span{color:var(--accent)}
.pc-cam-x{display:none;position:absolute;top:4px;right:4px;width:28px;height:28px;padding:0;border:0;border-radius:50%;background:var(--veil);color:inherit;font:400 18px/28px var(--sans);opacity:.45;cursor:pointer;z-index:3}.pc-cam-x:hover,.pc-cam-x:focus-visible{opacity:1;outline:2px solid var(--brand)}
.pc-up{color:var(--up)}.pc-down{color:var(--down)}
html.pc-cam .site-bar,html.pc-cam .stale-banner,html.pc-cam #fresh,html.pc-cam .dock,html.pc-cam .site-foot,html.pc-cam .shop-block,html.pc-cam .shop-btns,html.pc-cam .shop-note,html.pc-cam .skip-link,html.pc-cam .item-jump,html.pc-cam #qsheet,html.pc-cam #qback,html.pc-cam .rv-actions,html.pc-cam .add-read,html.pc-cam .menu-btn,html.pc-cam .store-links,html.pc-cam .paid-foot,html.pc-cam .legal-links{display:none!important}
html.pc-cam .glance-photo,html.pc-cam .cp-photo{display:flex!important}
html.pc-cam,html.pc-cam body{background:var(--paper);overflow:hidden}
html.pc-cam .wrap{max-width:none;padding:16px 28px}
html.pc-cam .product-glance:not(.card-page) > *:not(.glance){display:none!important}
html.pc-cam .product-glance.card-page > *:not(style):not(.cp-head):not(.cp-charts):not(#eur):not(#stats){display:none!important}
html.pc-cam .card-page{display:grid!important;grid-template-columns:minmax(240px,32vw) minmax(0,1fr);column-gap:28px;row-gap:8px;align-items:center;min-height:calc(100vh - 32px)}
html.pc-cam .cp-head,html.pc-cam .cp-id{display:contents}
html.pc-cam .cp-photo{grid-column:1;grid-row:1}
html.pc-cam .cp-id > h1,html.pc-cam .cp-id > .cp-price,html.pc-cam .cp-id > .cp-src,html.pc-cam .cp-id > .sum-strip,html.pc-cam .cp-id > .list-note,html.pc-cam .cp-id > .chg,html.pc-cam .cp-id > .chg-src{grid-column:1}
html.pc-cam .cp-id > *:not(h1):not(.cp-price):not(.cp-src):not(.sum-strip):not(.list-note):not(.chg):not(.chg-src){display:none!important}
html.pc-cam .cp-charts{grid-column:2;grid-row:1;align-self:start;margin:0}
html.pc-cam .cp-now{font:600 64px/1 var(--serif)!important;color:var(--ink)}
html.pc-cam .cp-date,html.pc-cam .cp-src{font:500 22px/1.3 var(--sans)!important}
html.pc-cam .md-sold,html.pc-cam .md-pop{display:none!important}
.md-cam{display:none}
html.pc-cam .md-cam{display:block!important;margin:8px 0 0;font:600 22px/1.35 var(--sans)}
html.pc-cam .glance{display:grid!important;grid-template-columns:minmax(240px,32vw) 1fr;column-gap:28px;row-gap:6px;align-items:center;min-height:calc(100vh - 32px)}
html.pc-cam .glance > div{display:contents}
html.pc-cam .chg,html.pc-cam .yr,html.pc-cam #supply,html.pc-cam #stats,html.pc-cam #eur{display:block!important}
html.pc-cam #stats,html.pc-cam #eur,html.pc-cam #supply{grid-column:2;align-self:start;max-height:none;overflow:visible}
html.pc-cam #stats{grid-row:2}
html.pc-cam #eur{grid-row:3}
html.pc-cam #supply{grid-row:4}
html.pc-cam #stats h2{margin:0 0 4px;font:600 14px/1.2 var(--sans)}
html.pc-cam #stats .kv{margin:0;padding:2px 10px}
html.pc-cam #stats .kv div{padding:2px 0}
html.pc-cam #stats .kv dt,html.pc-cam #stats .kv dd{font-size:13px;line-height:1.2}
html.pc-cam .glance-photo{max-height:28vh}
html.pc-cam .glance-photo{grid-column:1;grid-row:1;width:100%!important;max-width:none!important;max-height:46vh;aspect-ratio:1/1;padding:8px!important;margin:0;align-self:center}
html.pc-cam .glance > p,html.pc-cam .glance > h1{grid-column:1}
html.pc-cam .glance > .px,html.pc-cam .glance > .sum-strip{grid-column:1}
html.pc-cam #price{grid-column:2;grid-row:1;align-self:start;margin:0}
html.pc-cam .glance-photo img,html.pc-cam .cp-photo img{width:100%!important;max-width:none!important;height:auto!important;object-fit:contain}
html.pc-cam h1{font:600 48px/1.02 var(--serif)!important;margin:4px 0 8px}
html.pc-cam .px{font-size:22px!important;margin:0}
html.pc-cam .px > span:first-child{font:600 72px/1 var(--serif)!important}
html.pc-cam .px .itap{display:block;margin-top:6px}
html.pc-cam .px .itap-i{display:none!important}
html.pc-cam .px .itap-pop{display:block!important;position:static;width:auto;max-width:none;padding:0;border:0;background:transparent;box-shadow:none;font:500 22px/1.3 var(--sans)!important;color:inherit}
html.pc-cam .sum-strip{display:flex!important;gap:12px;margin:8px 0}
html.pc-cam .sum-chip{font:600 22px/1.25 var(--sans)!important;padding:10px 14px!important}
html.pc-cam #price{margin:0}
html.pc-cam .pc-mark{display:block;font:500 22px/1.3 var(--sans);opacity:.92;white-space:normal}html.pc-cam .pc-mark b{font:600 22px/1.1 var(--serif)}html.pc-cam .pc-mark-path{margin:0 6px 0 2px}html.pc-cam .pc-src,html.pc-cam .pc-key,html.pc-cam .pc-foot{display:none!important}html.pc-cam .pc-cam-x{display:block;position:fixed;width:44px;height:44px;font:400 22px/44px var(--sans);top:12px;right:12px}html.pc-cam .pc{box-shadow:none;padding-top:8px;margin:0}html.pc-cam .pc .hc-plot{height:min(42vh,460px)}
html.pc-cam .pc-tab{font-size:18px;min-height:48px}html.pc-cam .hc-pill{font:600 16px/1 var(--sans);min-height:44px;padding:0 12px}
html.pc-cam .hc-price{font-size:28px}
@media (orientation:portrait) and (min-height:1500px){
html.pc-cam .product-glance{grid-template-columns:1fr}
html.pc-cam .glance{grid-template-columns:1fr;min-height:0;justify-items:center}
html.pc-cam .glance-photo,html.pc-cam .glance > p,html.pc-cam .glance > h1,html.pc-cam .glance > .px,html.pc-cam .glance > .sum-strip,html.pc-cam #price,html.pc-cam #supply,html.pc-cam #stats,html.pc-cam #eur,html.pc-cam .chg,html.pc-cam .yr{grid-column:1;grid-row:auto;align-self:center;width:100%}
html.pc-cam .glance-photo{width:min(420px,68vw)!important;max-height:28vh;margin:0 auto}
html.pc-cam h1{font:600 64px/1.02 var(--serif)!important}
html.pc-cam .px > span:first-child{font-size:76px!important}
html.pc-cam .px .itap-pop{font-size:28px!important}
html.pc-cam .sum-chip{font:600 28px/1.25 var(--sans)!important}
html.pc-cam .pc .hc-plot{height:520px}
html.pc-cam .pc-tab{font-size:22px;min-height:56px}
html.pc-cam .product-glance.card-page{grid-template-columns:1fr;min-height:0}
html.pc-cam .cp-photo,html.pc-cam .cp-charts,html.pc-cam .cp-id > h1,html.pc-cam .cp-id > .cp-price,html.pc-cam .cp-id > .sum-strip,html.pc-cam .cp-id > .chg{grid-column:1;grid-row:auto;width:100%}
html.pc-cam .cp-now{font-size:72px!important}
}
@media (orientation:landscape) and (min-width:1600px){
html.pc-cam .wrap{padding:8px 20px;box-sizing:border-box}
html.pc-cam .glance,html.pc-cam .card-page{align-items:start!important;align-content:start!important;min-height:0!important;height:calc(100vh - 16px)!important;overflow:hidden}
html.pc-cam .glance{grid-template-columns:168px minmax(300px,440px) minmax(0,1fr)!important;grid-template-rows:auto auto auto auto auto minmax(0,1fr) auto!important;column-gap:16px;row-gap:2px}
html.pc-cam .glance-photo{grid-column:1;grid-row:1 / span 5;width:168px!important;height:168px!important;max-height:168px!important;aspect-ratio:auto}
html.pc-cam .glance > div > p.muted:not(.list-note):not(.add-read){grid-column:2;grid-row:1;margin:0}
html.pc-cam .glance h1{grid-column:2;grid-row:2;margin:0}
html.pc-cam .glance .px{grid-column:2;grid-row:3;margin:0}
html.pc-cam .glance .sum-strip{grid-column:2;grid-row:4;margin:0}
html.pc-cam .glance .list-note{grid-column:2;grid-row:5;margin:0}
html.pc-cam .glance #stats{grid-column:1 / span 2;grid-row:6;align-self:start}
html.pc-cam .glance #supply{grid-column:1 / span 2;grid-row:7;margin:0}
html.pc-cam .glance #price{grid-column:3;grid-row:1 / span 6;align-self:stretch;min-height:0;margin:0}
html.pc-cam .glance #eur{grid-column:3;grid-row:7;margin:0;max-height:96px;overflow:auto}
html.pc-cam .glance .rot-badge,html.pc-cam .glance #related{grid-column:3;grid-row:7;align-self:end;justify-self:start;max-height:72px;overflow:auto;margin:0}
html.pc-cam .card-page{grid-template-columns:168px minmax(300px,460px) minmax(0,1fr)!important;grid-template-rows:auto auto auto auto auto auto auto minmax(0,1fr)!important;column-gap:16px;row-gap:2px}
html.pc-cam .cp-photo{grid-column:1;grid-row:1 / span 6;width:168px!important;height:168px!important;max-height:168px!important;aspect-ratio:auto}
html.pc-cam .card-page h1{grid-column:2;grid-row:1;margin:0}
html.pc-cam .cp-id > .cp-price{grid-column:2!important;grid-row:2!important;margin:0;width:auto;justify-content:flex-start}
html.pc-cam .cp-src{grid-column:2;grid-row:3;margin:0}
html.pc-cam .card-page .sum-strip{grid-column:2;grid-row:4;margin:0}
html.pc-cam .card-page .chg{grid-column:2;grid-row:5;margin:0;max-width:none}
html.pc-cam .card-page .chg-src{grid-column:2;grid-row:6;margin:0}
html.pc-cam .card-page .list-note{grid-column:2;grid-row:7;margin:0}
html.pc-cam .card-page #stats{grid-column:1 / span 2;grid-row:8;align-self:start}
html.pc-cam .card-page #eur{grid-column:3;grid-row:8;margin:0;max-height:120px;overflow:auto}
html.pc-cam .cp-charts{grid-column:3;grid-row:1 / span 8;align-self:stretch;min-height:0;margin:0}
html.pc-cam h1{font-size:28px!important;line-height:1.1}
html.pc-cam .px > span:first-child{font-size:36px!important}
html.pc-cam .cp-now{font-size:36px!important}
html.pc-cam .sum-chip{font:600 15px/1.25 var(--sans)!important;padding:4px 8px!important;min-height:32px}
html.pc-cam .glance-photo,html.pc-cam .cp-photo{max-height:168px!important}
html.pc-cam .pc .hc-plot{height:min(32vh,300px)}
html.pc-cam #stats h2{margin:0 0 2px;font-size:13px}
html.pc-cam #stats .kv{margin:0;padding:2px 8px}
html.pc-cam #stats .kv div{padding:1px 0;min-width:0}
html.pc-cam #stats .kv dt,html.pc-cam #stats .kv dd{font-size:13px;line-height:1.25}
html.pc-cam #stats .kv dd{min-width:0}
html.pc-cam #stats .cp-facts{margin:4px 0 0}
html.pc-cam #stats .cp-facts li{padding:2px 0}
}
@media(min-width:421px) and (max-width:1180px){.pc .pc-tabs{flex-wrap:wrap}.pc-tab{white-space:normal;flex:1 1 42%}}
@media(max-width:420px){.pc .pc-tabs{display:grid;grid-template-columns:1fr 1fr}.pc-tab{padding:6px 4px}}
html.pc-cam.pc-size-16x9 .pc-tabs,html.pc-cam.pc-size-9x16 .pc-tabs,html.pc-cam.pc-size-1x1 .pc-tabs,html.pc-cam.pc-size-16x9 .hc-pills,html.pc-cam.pc-size-9x16 .hc-pills,html.pc-cam.pc-size-1x1 .hc-pills,html.pc-cam.pc-size-16x9 .pc-cam-btn,html.pc-cam.pc-size-9x16 .pc-cam-btn,html.pc-cam.pc-size-1x1 .pc-cam-btn,html.pc-cam.pc-size-16x9 .pc-cam-x,html.pc-cam.pc-size-9x16 .pc-cam-x,html.pc-cam.pc-size-1x1 .pc-cam-x,html.pc-cam.pc-size-16x9 button,html.pc-cam.pc-size-9x16 button,html.pc-cam.pc-size-1x1 button{display:none!important}
html.pc-cam.pc-size-16x9 .wrap{padding:5%!important;box-sizing:border-box}
html.pc-cam.pc-size-16x9 .sum-chip:nth-child(n+4){display:none!important}
html.pc-cam.pc-size-16x9 .pc-cam-meta{display:block!important;margin:8px 0 0;font:500 28px/1.3 var(--sans)}
html.pc-cam.pc-size-9x16 .wrap{padding:15% 6% 15%!important;box-sizing:border-box}
html.pc-cam.pc-size-9x16 .sum-strip,html.pc-cam.pc-size-9x16 #stats,html.pc-cam.pc-size-9x16 .chg,html.pc-cam.pc-size-9x16 .yr,html.pc-cam.pc-size-9x16 .glance-photo,html.pc-cam.pc-size-9x16 .cp-photo{display:none!important}
html.pc-cam.pc-size-9x16 .md-cam{display:block!important}
html.pc-cam.pc-size-1x1 .wrap{padding:5%!important;box-sizing:border-box}
.pc-cam-meta{display:none}`;

// Client script. Kept free of dashed strokes: the price line stays solid.
export function tipPlace(px, py, tw, th, plotW, plotH) {
  var pad = 4;
  var gap = 8;
  var w = tw;
  var h = th;
  if (!(w > 0)) w = 168;
  if (!(h > 0)) h = 64;
  if (w > plotW - pad * 2) w = Math.max(0, plotW - pad * 2);
  if (h > plotH - pad * 2) h = Math.max(0, plotH - pad * 2);
  var left = px + gap;
  if (left + w > plotW - pad) left = px - w - gap;
  if (left < pad) left = pad;
  if (left + w > plotW - pad) left = Math.max(pad, plotW - pad - w);
  var top = py - h - gap;
  if (top < pad) top = py + gap;
  if (top + h > plotH - pad) top = Math.max(pad, plotH - pad - h);
  return { left: left, top: top, width: w, height: h };
}

export const PRODUCT_CHART_JS = `(function(){
var yDomain=${yDomain.toString()};
var chartWindow=${chartWindow.toString()};
var M=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function ms(d){return Date.parse(d+"T00:00:00Z");}
function short(d){var p=d.split("-");return M[+p[1]-1]+" "+(+p[2])+", "+p[0];}
function nice(d){var p=d.split("-");return M[+p[1]-1]+" "+(+p[2])+", "+p[0];}
function money(v){return "$"+Number(v).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});}
function grid$(v,span){return v>=100&&span>=20?"$"+Math.round(v).toLocaleString("en-US"):money(v);}
function cnt(v){return Math.round(Number(v)).toLocaleString("en-US");}
function pct(v){var r=Math.round(v*10)/10;return (r>0?"+":"")+r.toFixed(1)+"%";}
function smooth(xy){var d="M"+xy[0][0].toFixed(1)+","+xy[0][1].toFixed(1);for(var i=0;i<xy.length-1;i++){var p0=xy[i-1]||xy[i],p1=xy[i],p2=xy[i+1],p3=xy[i+2]||p2;var c1x=p1[0]+(p2[0]-p0[0])/6,c1y=p1[1]+(p2[1]-p0[1])/6,c2x=p2[0]-(p3[0]-p1[0])/6,c2y=p2[1]-(p3[1]-p1[1])/6;var lo=Math.min(p1[1],p2[1]),hi=Math.max(p1[1],p2[1]);c1y=Math.max(lo,Math.min(hi,c1y));c2y=Math.max(lo,Math.min(hi,c2y));d+=" C"+c1x.toFixed(1)+","+c1y.toFixed(1)+" "+c2x.toFixed(1)+","+c2y.toFixed(1)+" "+p2[0].toFixed(1)+","+p2[1].toFixed(1);}return d;}
function cam(on){document.documentElement.classList.toggle("pc-cam",on);document.querySelectorAll(".pc-cam-btn").forEach(function(b){b.setAttribute("aria-pressed",on?"true":"false");b.textContent=on?"Exit camera mode":"Camera mode";});if(on){var f=document.querySelector(".product-glance")||document.getElementById("price");if(f&&f.scrollIntoView)f.scrollIntoView({block:"start"});}}
function mount(fig){if(fig.dataset.ready)return;fig.dataset.ready="1";
var P=JSON.parse(fig.getAttribute("data-p")||"[]"),L0=JSON.parse(fig.getAttribute("data-l")||"[]"),S=JSON.parse(fig.getAttribute("data-s")||"[]"),L=L0;
var svg=fig.querySelector(".hc-svg"),plot=fig.querySelector(".hc-plot"),tip=fig.querySelector(".hc-tip"),gls=fig.querySelector(".hc-gls"),tags=fig.querySelector(".pc-tags"),ax=fig.querySelector(".hc-axis"),ul=fig.querySelector(".pc-ul"),ur=fig.querySelector(".pc-ur"),priceEl=fig.querySelector(".hc-price"),dateEl=fig.querySelector(".hc-date");
var W=600,H=220,PT=16,PB=6,GOLD="var(--ink)",GREEN="var(--up)",gid="pg"+Math.random().toString(36).slice(2,8);
var view=fig.getAttribute("data-view")||"price",days=0,st={};
var Preal=function(arr){return arr.filter(function(p){return !p[3];});};
function draw(){
  L=view==="sold"?S:L0;
  var win=chartWindow(view,days,P,L),p=win.p,l=win.l,t0=win.t0,t1=win.t1,useP=win.useP,useL=win.useL,bars=!useP;
  var nDays=Math.max(1,Math.round((t1-t0)/864e5)),bw=Math.max(1.2,Math.min(14,W/(nDays+1)*0.7)),inset=useL?bw/2+1:0;
  function X(d){return inset+((ms(d)-t0)/(t1-t0))*(W-2*inset);}
  var body="",gl="",tg="",prevGl=-100;
  var base=null,pr=Preal(p);if(view==="change"&&pr.length)base=pr[0][1];
  function val(x){return view==="change"?(x[1]/base-1)*100:x[1];}
  var Yp=null,Yl=null;
  if(useP&&p.length){
    var dom=yDomain(p.map(val),view),mn=dom[0],mx=dom[1];
    var top=PT,bot=view==="both"?H*.62:H-PB;
    Yp=function(v){return top+(1-(v-mn)/(mx-mn))*(bot-top);};
    for(var k=1;k<=3;k++){var gy=top+(bot-top)*k/4,gv=mn+(1-(gy-top)/(bot-top))*(mx-mn),topPct=gy/H*100;body+='<line x1="0" x2="'+W+'" y1="'+gy.toFixed(1)+'" y2="'+gy.toFixed(1)+'" stroke="var(--veil)" stroke-width="1" vector-effect="non-scaling-stroke"/>';if(!(k>1 && topPct-(prevGl||0)<8)){prevGl=topPct;gl+='<span class="hc-gl l" style="top:'+topPct.toFixed(2)+'%">'+(view==="change"?pct(gv):grid$(gv,mx-mn))+'</span>';}}
    if(view==="change"){var zy=Yp(0).toFixed(1);body+='<line x1="0" x2="'+W+'" y1="'+zy+'" y2="'+zy+'" stroke="var(--veil)" stroke-width="1" vector-effect="non-scaling-stroke"/>';}
  }
  if(useL&&l.length){
    var lmx=Math.max.apply(null,l.map(function(x){return x[1];}))*1.12||1,ltop=view==="both"?H*.66:PT,lbot=H-PB;
    Yl=function(v){return ltop+(1-v/lmx)*(lbot-ltop);};
    if(bars){for(var j=1;j<=3;j++){var ly=ltop+(lbot-ltop)*j/4;body+='<line x1="0" x2="'+W+'" y1="'+ly.toFixed(1)+'" y2="'+ly.toFixed(1)+'" stroke="var(--veil)" stroke-width="1" vector-effect="non-scaling-stroke"/>';gl+='<span class="hc-gl l" style="top:'+(ly/H*100).toFixed(2)+'%">'+cnt(lmx*(1-(ly-ltop)/(lbot-ltop)))+'</span>';}}
    else{gl+='<span class="hc-gl r" style="top:'+(ltop/H*100+6).toFixed(2)+'%">'+cnt(lmx)+'</span>';}
    l.forEach(function(x){if(!(x[1]>0))return;var y=Yl(x[1]);body+='<rect class="pc-bar" x="'+(X(x[0])-bw/2).toFixed(2)+'" y="'+y.toFixed(1)+'" width="'+bw.toFixed(2)+'" height="'+Math.max(0,lbot-y).toFixed(1)+'" rx="1" fill="'+GREEN+'" fill-opacity="'+(view==="both"?".55":".8")+'"/>';});
  }
  if(useP&&p.length){
    var segs=[],run=null;
    p.forEach(function(x){var fade=x[2]==="f"||x[2]==="g",xy=[X(x[0]),Yp(val(x))];if(!run||run.fade!==fade){if(run)run.pts.push(xy);run={fade:fade,pts:[xy]};segs.push(run);}else run.pts.push(xy);});
    var floor=view==="both"?H*.62:H-PB;
    segs.forEach(function(s){var q=s.pts;if(q.length<2){body+='<circle cx="'+q[0][0].toFixed(1)+'" cy="'+q[0][1].toFixed(1)+'" r="2.5" fill="'+GOLD+'"/>';return;}var d=smooth(q);
      if(view!=="change")body+='<path d="'+d+" L"+q[q.length-1][0].toFixed(1)+","+floor+" L"+q[0][0].toFixed(1)+","+floor+' Z" fill="url(#'+gid+')"'+(s.fade?' fill-opacity=".4"':"")+'/>';
      body+='<path d="'+d+'" fill="none" stroke="'+GOLD+'" stroke-opacity="'+(s.fade?".35":"1")+'" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>';});
    if(view==="price"&&pr.length>=2){
      var hi=pr[0],lo=pr[0];pr.forEach(function(x){if(x[1]>=hi[1])hi=x;if(x[1]<lo[1])lo=x;});
      [[hi,"High"],[lo,"Low"]].forEach(function(h,i){if(i&&h[0]===hi)return;var y=Yp(h[0][1]);body+='<line x1="0" x2="'+W+'" y1="'+y.toFixed(1)+'" y2="'+y.toFixed(1)+'" stroke="var(--ink)" stroke-opacity=".22" stroke-width="1" vector-effect="non-scaling-stroke"/><circle cx="'+X(h[0][0]).toFixed(1)+'" cy="'+y.toFixed(1)+'" r="3.5" fill="'+(i?"var(--ink)":"none")+'" stroke="var(--ink)" stroke-width="1.5" vector-effect="non-scaling-stroke"/>';
        var xp=Math.max(22,Math.min(86,X(h[0][0])/W*100));tg+='<span class="pc-tag'+(i?" lo":"")+'" style="left:'+xp.toFixed(1)+'%;top:'+(y/H*100).toFixed(2)+'%">'+h[1]+" "+money(h[0][1])+" · "+short(h[0][0])+'</span>';});
    }
  }
  svg.innerHTML='<defs><linearGradient id="'+gid+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+GOLD+'" stop-opacity=".28"/><stop offset="1" stop-color="'+GOLD+'" stop-opacity="0"/></linearGradient></defs>'+body+'<line class="hc-x" x1="0" x2="0" y1="'+PT+'" y2="'+(H-PB)+'" stroke="var(--veil)" stroke-width="1" vector-effect="non-scaling-stroke" visibility="hidden"/><circle class="hc-dot" r="4" fill="'+(view==="listings"||view==="sold"?GREEN:GOLD)+'" stroke="var(--ink)" stroke-width="2" visibility="hidden"/>';
  gls.innerHTML=gl;tags.innerHTML=tg;
  var mid=new Date((t0+t1)/2).toISOString().slice(0,10),a=new Date(t0).toISOString().slice(0,10),b=new Date(t1).toISOString().slice(0,10);
  ax.innerHTML="<span>"+short(a)+"</span> <span>"+short(mid)+"</span> <span>"+short(b)+"</span>";
  ul.textContent=view==="sold"?"eBay sold comps per day":view==="listings"?"Listings counted":view==="change"?"% change from "+(pr.length?short(pr[0][0]):""):"Price (USD)";
  ur.textContent=view==="both"?"Listings counted":"";
  // Readout: newest real point and its move from the first real point in range.
  var lr=bars?l:pr;if(lr.length){var last=lr[lr.length-1],first=lr[0];
    if(view==="sold"){var tot=0;lr.forEach(function(x){tot+=x[1];});priceEl.textContent=cnt(tot)+" eBay sold comps";dateEl.innerHTML=short(first[0])+" to "+short(last[0]);}
    else if(view==="listings"){var dn=last[1]-first[1];priceEl.textContent=cnt(last[1])+" listings counted";dateEl.innerHTML=lr.length>1?'<span>'+short(last[0])+'</span><span aria-hidden="true">·</span><span class="'+(dn>0?"pc-up":dn<0?"pc-down":"")+'">'+(dn>0?"+":"")+cnt(dn)+(first[1]>0?" ("+pct(dn/first[1]*100)+")":"")+'</span><span>since '+short(first[0])+'</span>':'<span>'+short(last[0])+'</span>';}
    else{var ch=(last[1]/first[1]-1)*100;priceEl.textContent=view==="change"?pct(ch):money(last[1]);dateEl.innerHTML='<span>'+short(last[0])+'</span><span aria-hidden="true">·</span><span class="'+(ch>0?"pc-up":ch<0?"pc-down":"")+'">'+(view==="change"?money(last[1]):pct(ch))+'</span><span>'+(view==="change"?"on "+short(last[0]):"since "+short(first[0]))+'</span>';}}
  var mk=fig.querySelector(".pc-mark-t"),mw=fig.querySelector(".pc-mark");if(mk){var md=mw.getAttribute("data-day"),ms_=mw.getAttribute("data-src-"+(view==="change"?"price":view))||mw.getAttribute("data-src-price")||"";mk.textContent=ms_+(md?", "+md:"");}
  st={p:p,l:l,X:X,Yp:Yp,Yl:Yl,val:val};
}
function near(cx){var r=plot.getBoundingClientRect(),x=(cx-r.left)/r.width*W,pool=[];
  if(view!=="listings"&&view!=="sold")Preal(st.p).forEach(function(q){pool.push(q[0]);});if(view==="listings"||view==="sold"||view==="both")st.l.forEach(function(q){pool.push(q[0]);});
  var best=null,bd=1e9;pool.forEach(function(d){var k=Math.abs(st.X(d)-x);if(k<bd){bd=k;best=d;}});return best;}
function at(arr,d){for(var i=0;i<arr.length;i++)if(arr[i][0]===d)return arr[i];return null;}
${tipPlace.toString()}
function show(cx){var d=near(cx);if(!d)return;var x=st.X(d),y,html="";
  var pp=at(st.p,d),lp=at(st.l,d);
  if(view==="sold"){y=st.Yl(lp[1]);html="<b>"+cnt(lp[1])+" eBay sold comp"+(lp[1]===1?"":"s")+"</b><span>"+nice(d)+"</span>";}
  else if(view==="listings"){y=lp&&lp[1]>0?st.Yl(lp[1]):PT;html="<span>"+(lp&&lp[1]>0?cnt(lp[1])+" listings counted":"No listings count that night")+"</span><span>"+nice(d)+"</span>";}
  else if(view==="change"){y=st.Yp(st.val(pp));html="<b>"+pct(st.val(pp))+"</b><span>"+money(pp[1])+" · "+nice(d)+"</span>";}
  else{var src=pp?(pp[2]==="f"?"Fan-site history, TCGplayer market":pp[2]==="a"?"TCGplayer market, tcgcsv archive":"TCGplayer market, our nightly pull"):"";if(pp){y=st.Yp(pp[1]);html="<span>"+money(pp[1])+"</span>"+(pp[3]?"<span>last price on file "+short(pp[3])+"</span>":"");}else{y=lp?st.Yl(lp[1]):PT;html="<span>No price file that day</span>";}html+="<span>"+(lp&&lp[1]>0?cnt(lp[1])+" listings counted":"No listings count that night")+"</span><span>"+nice(d)+"</span>";if(src)html+="<span>"+src+"</span>";}
  var ln=svg.querySelector(".hc-x"),dot=svg.querySelector(".hc-dot"),r=plot.getBoundingClientRect();
  ln.setAttribute("x1",x);ln.setAttribute("x2",x);ln.setAttribute("visibility","visible");dot.setAttribute("cx",x);dot.setAttribute("cy",y);dot.setAttribute("visibility","visible");
  tip.hidden=false;tip.innerHTML=html;tip.style.left="4px";tip.style.top="4px";var px=x/W*r.width,py=y/H*r.height,tw=tip.offsetWidth,th=tip.offsetHeight,box=tipPlace(px,py,tw,th,r.width,r.height);if(box.width<tw)tip.style.maxWidth=box.width+"px";tip.style.left=box.left+"px";tip.style.top=box.top+"px";}
function hide(){tip.hidden=true;var ln=svg.querySelector(".hc-x"),dot=svg.querySelector(".hc-dot");if(ln)ln.setAttribute("visibility","hidden");if(dot)dot.setAttribute("visibility","hidden");}
plot.addEventListener("pointermove",function(e){show(e.clientX);});plot.addEventListener("pointerdown",function(e){show(e.clientX);});plot.addEventListener("pointerleave",hide);
fig.querySelectorAll(".hc-pill").forEach(function(b){b.addEventListener("click",function(){fig.querySelectorAll(".hc-pill").forEach(function(o){o.setAttribute("aria-pressed",o===b?"true":"false");});days=+b.getAttribute("data-days");hide();draw();});});
fig.querySelectorAll(".pc-tab").forEach(function(b){b.addEventListener("click",function(){fig.querySelectorAll(".pc-tab").forEach(function(o){o.setAttribute("aria-pressed",o===b?"true":"false");});view=b.getAttribute("data-view");fig.setAttribute("data-view",view);hide();draw();});});
fig.querySelectorAll(".pc-cam-x").forEach(function(b){b.addEventListener("click",function(){cam(false);});});
fig.querySelectorAll(".pc-cam-btn").forEach(function(b){b.addEventListener("click",function(){cam(!document.documentElement.classList.contains("pc-cam"));});});
var q=typeof location!=="undefined"?location.search:"";var vm=/[?&]view=(price|listings|both|sold|change)\\b/.exec(q);if(vm){var t=fig.querySelector('.pc-tab[data-view="'+vm[1]+'"]');if(t)t.click();}
draw();if(/[?&]camera=1\\b/.test(q)){cam(true);var sm=/[?&]size=(16x9|9x16|1x1)\\b/.exec(q);if(sm)document.documentElement.classList.add("pc-size-"+sm[1]);}}
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&document.documentElement.classList.contains("pc-cam"))cam(false);});
function all(){document.querySelectorAll("figure.pc[data-p]").forEach(mount);}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",all);else all();})();`;
