// Heatmap chart view: the Grid | Chart switch, and bars built from the same
// cells as the grid. A positive month gets a green bar up, a negative month a
// red bar down, every bar prints its percent, and a month with no reading of
// its own gets no bar at all. Fixture rows only. No price API calls.
import { brandPageFromDoc, heatmapHtml } from "../src/brand-visuals.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

const doc = {
  asOf: "2026-12-09",
  source: "TCGplayer market",
  marketMedian: { "2026-06": -20 },
  rows: [
    {
      id: "fx-1",
      name: "Fixture Set Elite Trainer Box",
      set: "Fixture Set",
      type: "etb",
      release: "2026-01-15",
      cells: [
        { month: "2026-01", pct: null, price: 100, priceDate: "2026-01-31" },
        { month: "2026-02", pct: 12.5, price: 112.5, priceDate: "2026-02-28" },
        { month: "2026-03", pct: -7.5, price: 104.06, priceDate: "2026-03-31" },
        { month: "2026-04", pct: 0, price: 104.1, priceDate: "2026-04-30" },
        { month: "2026-05", pct: null, price: null },
        { month: "2026-06", pct: -20, price: 83.28, priceDate: "2026-06-30" },
      ],
    },
    {
      id: "fx-2",
      name: "Late Set Booster Box",
      set: "Late Set",
      type: "booster-box",
      release: "2026-05-20",
      cells: [
        { month: "2026-04", pct: null, price: null },
        { month: "2026-06", pct: 5, price: 50, priceDate: "2026-06-30" },
      ],
    },
    {
      id: "fx-3",
      name: "Carried Set Elite Trainer Box",
      set: "Carried Set",
      type: "etb",
      cells: [
        { month: "2026-02", pct: 5, price: 200, priceDate: "2026-02-28" },
        { month: "2026-03", pct: null, price: 200, priceDate: "2026-02-28" },
      ],
    },
  ],
};

const page = brandPageFromDoc(doc);

// The fixture data date is months after the last median month, so that month
// is finished and keeps the month end heading.
t("a finished month keeps the month end heading", page.includes("<h1>Month end market.</h1>"));

// The same page with the data date inside the last median month: that month
// is still running, so the heading and the median note say so far, with the
// as-of date, and never month end. The chart view adds no wording of its own.
const running = brandPageFromDoc({ ...doc, asOf: "2026-06-15" });
t("a running month heads the page as so far, never month end", running.includes("<h1>June so far.</h1>") && !running.includes("Month end market.") && running.includes("Jun 2026 so far, sealed market median -20.0%. TCGplayer market, Jun 15, 2026."));

// The switch: grid is the default, chart is one tap away, charts start hidden.
t("view switch renders with grid on", page.includes('id="heat-view-grid" class="bv-view-btn is-on" aria-pressed="true"') && page.includes('id="heat-view-chart" class="bv-view-btn" aria-pressed="false"') && page.includes('aria-label="Heatmap view"'));
t("charts start hidden and the grid does not", page.includes('<div class="bv-charts" id="heat-charts" hidden>') && page.includes('<div class="bv-scroll">'));
t("toggle script swaps the two views", page.includes("function setView(chart)") && page.includes("scrollEl.hidden") && page.includes("chartsEl.hidden") && page.includes('viewChartBtn.addEventListener("click"'));
t("filters mirror onto the chart blocks", page.includes("chartByI") && page.includes('chartsEl.querySelectorAll("[data-month]")'));

// One chart block per product, in row order.
const chartHeads = [...page.matchAll(/<div class="bv-chart" data-i="(\d+)"/g)].map((m) => m[1]);
t("one chart block per product, in row order", chartHeads.join(",") === "0,1,2");

function blockAt(html, marker, from) {
  const a = html.indexOf(marker, from || 0);
  if (a < 0) return "";
  const b = html.indexOf(marker, a + marker.length);
  return b < 0 ? html.slice(a) : html.slice(a, b);
}
const chart0 = blockAt(page, '<div class="bv-chart" data-i="', page.indexOf('<div class="bv-charts"'));
const slots = [...chart0.matchAll(/<div class="bv-slot" data-month="([^"]+)"[^>]*>([\s\S]*?)<span class="bv-bar-mon">[^<]*<\/span><\/div><\/div>/g)];
const slotMonths = slots.map((s) => s[1]);
t("chart slots cover the grid months in order", slotMonths.join(",") === "2026-01,2026-02,2026-03,2026-04,2026-05,2026-06");

// The grid row for the same product: its cell percents and labels.
const gridStart = page.indexOf('<div class="bv-row" data-i="0"');
const grid0 = page.slice(gridStart, page.indexOf('<div class="bv-row" data-i="1"', gridStart));
const gridCells = [...grid0.matchAll(/<button[^>]*data-pct="([^"]*)"[^>]*>([^<]*)<\/button>/g)];
t("grid fixture row has six cells", gridCells.length === 6);
t("grid cell percents are the fixture percents", gridCells.map((c) => c[1]).join(",") === ",12.5,-7.5,0,,-20");

// Chart labels match the grid labels cell for cell.
const chartPcts = slots.map((s) => {
  const m = s[2].match(/<span class="bv-bar-pct[^"]*">([^<]*)<\/span>/);
  return m ? m[1] : null;
});
t("chart labels match the grid labels", JSON.stringify(chartPcts) === JSON.stringify(gridCells.map((c) => c[2])));

// Bars: up green, down red, heights against the biggest move on the page (20).
const barOf = (i) => {
  const m = slots[i][2].match(/<span class="bv-bar (bv-bar-up|bv-bar-dn|bv-bar-flat)"(?: style="--h:([\d.]+)%")?><\/span>/);
  return m ? { cls: m[1], h: m[2] || "" } : null;
};
t("positive month is a green bar up at 62.5% of the scale", JSON.stringify(barOf(1)) === JSON.stringify({ cls: "bv-bar-up", h: "62.5" }));
t("negative month is a red bar down at 37.5% of the scale", JSON.stringify(barOf(2)) === JSON.stringify({ cls: "bv-bar-dn", h: "37.5" }));
t("the biggest move on the page fills its zone", JSON.stringify(barOf(5)) === JSON.stringify({ cls: "bv-bar-dn", h: "100" }));
t("a flat month is a tick on the line, not a bar", barOf(3) && barOf(3).cls === "bv-bar-flat");

// No reading, no bar. Price only month keeps the grid's price label, no bar.
t("a month with no reading renders no bar", !slots[4][2].includes('class="bv-bar ') && chartPcts[4] === "No reading");
t("a price only month renders no bar and keeps the price label", !slots[0][2].includes('class="bv-bar ') && chartPcts[0] === "$100.00");

// Before release: no bar and no percent, like the grid blank.
const chart1 = blockAt(page, '<div class="bv-chart" data-i="', page.indexOf('<div class="bv-chart" data-i="1"'));
const slots1 = [...chart1.matchAll(/<div class="bv-slot" data-month="([^"]+)"[^>]*>([\s\S]*?)<span class="bv-bar-mon">[^<]*<\/span><\/div><\/div>/g)];
const jan1 = slots1.find((s) => s[1] === "2026-01");
t("a before release month renders no bar and no percent", !!jan1 && !jan1[2].includes('class="bv-bar ') && jan1[0].includes('title="Before release"'));

// A carried price is not a new reading: no bar, and the grid agrees.
const chart2 = blockAt(page, '<div class="bv-chart" data-i="', page.indexOf('<div class="bv-chart" data-i="2"'));
const slots2 = [...chart2.matchAll(/<div class="bv-slot" data-month="([^"]+)"[^>]*>([\s\S]*?)<span class="bv-bar-mon">[^<]*<\/span><\/div><\/div>/g)];
const mar2 = slots2.find((s) => s[1] === "2026-03");
t("a carried price month renders no bar and says No reading", !!mar2 && !mar2[2].includes('class="bv-bar ') && mar2[2].includes("No reading"));

// Bar colours are the heatmap's own muted green and red, inside the chart only.
t("bars use the muted heatmap green and red", page.includes(".bv-bar-up{background:rgba(46,110,72,.85)") && page.includes(".bv-bar-dn{background:rgba(140,55,55,.85)"));

// Copy rules on the new markup.
const section = page.slice(page.indexOf('<section class="bv-card" id="heat">'), page.indexOf("</section>"));
t("no em or en dash in the heatmap section", !/[\u2013\u2014]/.test(section));
t("chart copy does not say sold", !/\bsold\b/i.test(section));

// The sample page renders chart blocks too.
const sample = heatmapHtml();
t("sample heatmap renders four chart blocks", (sample.match(/<div class="bv-chart" data-i=/g) || []).length === 4);

if (fail) { console.error(`${fail} failed`); process.exit(1); }
console.log("heatmap chart ok");
