// Launch QA layout: Up next, chart spacing, heatmap breaks, search field.
// Fixture copy only. No price API calls.
import http from "node:http";
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { productChart, PRODUCT_CHART_CSS } from "../src/product-chart.mjs";
import { HISTORY_CSS } from "../src/history-chart.mjs";
import { BRAND_CSS } from "../src/brand-visuals.mjs";
import { renderSearch } from "../src/ui.mjs";
import { moveText } from "../src/member.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

const ui = readFileSync(new URL("../src/ui.mjs", import.meta.url), "utf8");
const boot = ui.slice(ui.indexOf("async function boot(){"), ui.indexOf("async function boot(){") + 280);
t("the first feed card paints before the network wait", boot.includes("paintLeadNow()") && boot.indexOf("paintLeadNow()") < boot.indexOf("await"));
t("the feed skeleton is a visible panel and the page does not say Loading", /\.skel-card\{[^}]*background:var\(--surface\)[^}]*border:1px solid var\(--line\)/.test(ui) && !ui.includes(">Loading"));
t("Up next keeps the title beside the image and the Same line in its own block", ui.includes(".up-strip .fl-row{display:grid;grid-template-columns:84px minmax(0,1fr)") && ui.includes(".fl-bits{flex:0 0 auto;width:100%") && ui.includes('class="fl-why"') && ui.includes("hyphens:none"));
t("a null change is still collecting", moveText(null) === "still collecting" && !String(moveText(null)).includes("null"));
t("heatmap names wrap on spaces only", /\.bv-copy strong\{[^}]*overflow-wrap:normal[^}]*word-break:normal[^}]*hyphens:none/.test(BRAND_CSS) && !BRAND_CSS.includes("hyphens:auto") && !BRAND_CSS.includes("break-all") && !BRAND_CSS.includes("overflow-wrap:anywhere") && !BRAND_CSS.includes("overflow-wrap:break-word"));
t("chart dates and percents are separate spans with a gap", PRODUCT_CHART_CSS.length > 0 && HISTORY_CSS.includes(".hc-date{display:flex;flex-wrap:wrap") && HISTORY_CSS.includes(".hc-axis{display:flex;flex-wrap:wrap") && HISTORY_CSS.includes("gap:4px 12px") && ui.includes("since "));

function chromePath() {
  const found = [];
  const walk = (dir) => {
    let names = [];
    try { names = readdirSync(dir); } catch { return; }
    for (const name of names) {
      const p = join(dir, name);
      let st;
      try { st = statSync(p); } catch { continue; }
      if (st.isDirectory()) walk(p);
      else if (st.isFile() && (name === "chrome" || name.startsWith("chrome-headless"))) found.push(p);
    }
  };
  if (existsSync("/opt/pw-browsers")) walk("/opt/pw-browsers");
  const list = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium", ...found].filter(Boolean);
  return list.find((p) => existsSync(p) && statSync(p).isFile()) || "";
}
async function loadChromium() {
  try { return (await import("playwright-core")).chromium; } catch { /* next */ }
  const require = createRequire("/workspace/package.json");
  try { return require("playwright-core").chromium; } catch { return null; }
}

const cssStart = ui.indexOf(".fl-item{display:flex");
const cssEnd = ui.indexOf(".data-block{");
const flCss = ui.slice(cssStart, cssEnd);
const upHtml = `<!doctype html><html><head><meta charset="utf-8"><style>
:root{--paper:#F7F5F0;--panel:#fff;--line:#E4E0D6;--ink:#161616;--dim:#5C564C;--up:#0B7A43;--down:#C2261D;--veil:rgba(22,22,22,.06);--sans:Inter,system-ui,sans-serif;--brand:#FFD23F;--brand-ink:#161616}
body{margin:0;background:var(--paper);font:15px/1.4 var(--sans)}
${flCss}
</style></head><body>
<div class="fl-scroll up-strip">
<div class="fl-item"><button type="button" class="fl-row"><img alt="" width="84" height="116" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="><span class="fl-copy"><span class="fl-name">Latios (Delta Species) EX Holon Phantoms 12/110</span><span class="fl-num"><b>$120.00</b><span class="fl-pill is-up">+4%</span></span></span></button><div class="fl-bits"><p class="fl-why">Same window · 363d</p></div></div>
<div class="fl-item"><button type="button" class="fl-row"><img alt="" width="84" height="116" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="><span class="fl-copy"><span class="fl-name">Bagon Shiny</span><span class="fl-num"><b>$8.00</b></span></span></button><div class="fl-bits"><p class="fl-why">Same set · EX Holon Phantoms</p></div></div>
</div></body></html>`;

const chart = productChart({
  price: [["2024-11-14", 85.57, "n"], ["2026-10-31", 77.3, "n"], ["2026-12-03", 15.66, "n"]],
  asOf: "2026-12-03",
});
const chartHtml = `<!doctype html><html><head><meta charset="utf-8"><style>:root{--paper:#F7F5F0;--surface:#fff;--veil:rgba(22,22,22,.06);--line:#E4E0D6;--ink:#161616;--dim:#5C564C;--up:#0B7A43;--down:#C2261D;--brand:#FFD23F;--accent:#161616;--sans:Inter,system-ui,sans-serif;--serif:Georgia,serif}${HISTORY_CSS}</style></head><body style="margin:0;background:#F7F5F0">${chart}</body></html>`;

const heatHtml = `<!doctype html><html><head><meta charset="utf-8"><style>${BRAND_CSS}
.probe{width:180px}.wide{width:224px}
</style></head><body>
<div class="bv-name probe"><span class="bv-copy"><strong>Phantasmal Flames Elite Trainer Box</strong><span>Sealed</span></span></div>
<div class="bv-name wide"><span class="bv-copy"><strong>Champion's Path</strong><span>Sealed</span></span></div>
<div class="bv-name wide"><span class="bv-copy"><strong>Mega Evolution Booster Bundle</strong><span>Sealed</span></span></div>
</body></html>`;

const searchHtml = renderSearch();

const chromium = await loadChromium();
const exe = chromePath();
t("a browser driver and Chrome are on this machine", Boolean(chromium) && Boolean(exe));
if (!chromium || !exe) process.exit(1);

const pages = {
  "/up": upHtml,
  "/chart": chartHtml,
  "/heat": heatHtml,
  "/search": searchHtml,
};
const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  const body = pages[url.pathname] || upHtml;
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(body);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });

function boxesOverlap(a, b) {
  return !(a.right <= b.left + 0.5 || a.left >= b.right - 0.5 || a.bottom <= b.top + 0.5 || a.top >= b.bottom - 0.5);
}

for (const width of [390, 1920]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await page.goto(base + "/up", { waitUntil: "load" });
  const report = await page.evaluate((overlapFn) => {
    const problems = [];
    const overlap = new Function("a", "b", `return (${overlapFn})(a,b)`);
    for (const item of document.querySelectorAll(".fl-item")) {
      const name = item.querySelector(".fl-name");
      const why = item.querySelector(".fl-why");
      const img = item.querySelector("img");
      const nr = name.getBoundingClientRect();
      const wr = why.getBoundingClientRect();
      const ir = img.getBoundingClientRect();
      if (overlap(nr, wr)) problems.push("name overlaps why: " + name.textContent);
      if (wr.top < nr.bottom - 1) problems.push("why is not under the title: " + name.textContent);
      const beside = ir.top < nr.bottom && nr.top < ir.bottom && nr.left >= ir.right - 2;
      if (!beside) problems.push("title is not beside the image: " + name.textContent);
      if (why.closest("button")) problems.push("why is inside the button");
    }
    return problems;
  }, boxesOverlap.toString());
  t("Up next has no overlap at " + width, report.length === 0);
  if (report.length) console.log(width, report);
  await page.close();
}

{
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
  await page.goto(base + "/chart", { waitUntil: "load" });
  await page.waitForFunction(() => document.querySelectorAll(".hc-date span").length >= 3, { timeout: 8000 });
  const report = await page.evaluate(() => {
    const problems = [];
    const date = document.querySelector(".hc-date");
    const spans = [...date.querySelectorAll("span")];
    const pct = spans.find((el) => /%/.test(el.textContent));
    const since = spans.find((el) => el.textContent.trim().startsWith("since"));
    if (!pct || !since) problems.push("missing percent or since");
    else {
      const a = pct.getBoundingClientRect();
      const b = since.getBoundingClientRect();
      const same = Math.abs(a.top - b.top) < 6;
      const gap = same ? b.left - a.right : b.top - a.bottom;
      if (gap < 2) problems.push("percent glued to since " + gap.toFixed(1) + " " + date.textContent);
      if (!(a.right <= b.left + 0.5 || a.left >= b.right - 0.5 || a.bottom <= b.top + 0.5 || a.top >= b.bottom - 0.5) && gap < 2) problems.push("percent overlaps since");
    }
    const axis = [...document.querySelectorAll(".hc-axis span")];
    for (let i = 1; i < axis.length; i++) {
      const a = axis[i - 1].getBoundingClientRect();
      const b = axis[i].getBoundingClientRect();
      const same = Math.abs(a.top - b.top) < 4;
      const gap = same ? b.left - a.right : b.top - a.bottom;
      if (gap < 2) problems.push("axis dates touch " + axis[i - 1].textContent + axis[i].textContent);
    }
    const gls = [...document.querySelectorAll(".hc-gl")];
    for (let i = 0; i < gls.length; i++) {
      for (let j = i + 1; j < gls.length; j++) {
        const a = gls[i].getBoundingClientRect();
        const b = gls[j].getBoundingClientRect();
        const hit = !(a.right <= b.left + 0.5 || a.left >= b.right - 0.5 || a.bottom <= b.top + 0.5 || a.top >= b.bottom - 0.5);
        if (hit) problems.push("y labels overlap " + gls[i].textContent + " " + gls[j].textContent);
      }
    }
    return problems;
  });
  t("chart readout and axis keep space at 390", report.length === 0);
  if (report.length) console.log(report);
  await page.setViewportSize({ width: 1280, height: 800 });
  const wide = await page.evaluate(() => {
    const axis = [...document.querySelectorAll(".hc-axis span")];
    const problems = [];
    for (let i = 1; i < axis.length; i++) {
      const a = axis[i - 1].getBoundingClientRect();
      const b = axis[i].getBoundingClientRect();
      const same = Math.abs(a.top - b.top) < 4;
      const gap = same ? b.left - a.right : b.top - a.bottom;
      if (gap < 2) problems.push("axis dates touch");
    }
    return problems;
  });
  t("chart axis keeps space at 1280", wide.length === 0);
  await page.close();
}

for (const width of [390, 1920]) {
  const page = await browser.newPage({ viewport: { width, height: 800 } });
  await page.goto(base + "/heat", { waitUntil: "load" });
  const report = await page.evaluate(() => {
    const problems = [];
    for (const el of document.querySelectorAll(".bv-copy strong")) {
      const cs = getComputedStyle(el);
      if (cs.hyphens !== "none" && cs.webkitHyphens !== "none") problems.push("hyphens " + cs.hyphens + " " + el.textContent);
      if (cs.wordBreak === "break-all") problems.push("break-all " + el.textContent);
      if (cs.overflowWrap === "anywhere") problems.push("anywhere " + el.textContent);
      const text = el.textContent;
      if (text.includes("Phantasm-") || text.includes("Champio-")) problems.push("split word " + text);
    }
    return problems;
  });
  t("heatmap names do not hyphenate at " + width, report.length === 0);
  if (report.length) console.log(width, report);
  await page.close();
}

for (const width of [390, 1280]) {
  const page = await browser.newPage({ viewport: { width, height: 800 } });
  await page.addInitScript(() => {
    localStorage.setItem("catchem-recent-q", JSON.stringify(["Moonbreon", "151 ETB"]));
  });
  await page.goto(base + "/search", { waitUntil: "load" });
  const report = await page.evaluate(() => {
    const input = document.querySelector("#q");
    const problems = [];
    const ph = input.getAttribute("placeholder") || "";
    if (ph !== "Moonbreon, 215/203, or Evolving Skies") problems.push("placeholder changed " + ph);
    const cs = getComputedStyle(input);
    const probe = document.createElement("span");
    probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;font:" + cs.font;
    probe.textContent = ph;
    document.body.appendChild(probe);
    const pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    if (probe.getBoundingClientRect().width > input.clientWidth - pad + 2) problems.push("placeholder clipped " + probe.getBoundingClientRect().width + " in " + (input.clientWidth - pad));
    const popular = [...document.querySelectorAll("#sugg .sg-row")].pop();
    const chips = popular ? [...popular.querySelectorAll(".sg-chip")].map((b) => b.textContent) : [];
    if (chips.some((c) => c.toLowerCase() === "moonbreon" || c.toLowerCase() === "151 etb")) problems.push("popular repeats recent " + chips.join("|"));
    if (!document.body.textContent.includes("Recent")) problems.push("recent missing");
    return problems;
  });
  t("search placeholder fits and popular skips recent at " + width, report.length === 0);
  if (report.length) console.log(width, report);
  await page.close();
}

await browser.close();
server.close();
if (fail) process.exit(1);
console.log("launch-qa-022 ok");
