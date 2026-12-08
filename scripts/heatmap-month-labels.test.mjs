// Phone heatmap month headers: when the table scrolls sideways under the sticky
// Product column, no visible month header may be cut to a year or a fragment.
// Every visible month label must show its month, whole. Desktop keeps "Mon YYYY".
// Fixture rows only. No price API calls.
import http from "node:http";
import { existsSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { brandPageFromDoc } from "../src/brand-visuals.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

function chromePath() {
  const found = [];
  const root = "/opt/pw-browsers";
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
  if (existsSync(root)) walk(root);
  const list = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser", ...found].filter(Boolean);
  return list.find((p) => existsSync(p) && statSync(p).isFile()) || "";
}

async function loadChromium() {
  try { return (await import("playwright-core")).chromium; } catch { /* next */ }
  const require = createRequire(process.env.PLAYWRIGHT_ROOT || "/workspace/package.json");
  for (const name of ["playwright-core", "playwright"]) {
    try { return require(name).chromium; } catch { /* next */ }
  }
  return null;
}

const MONTHS = ["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"];
const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const NAMES = ["Evolving Skies Booster Box", "Brilliant Stars Elite Trainer Box", "Fusion Strike Booster Box", "Lost Origin Pokemon Center Elite Trainer Box", "Silver Tempest Booster Box", "Crown Zenith Elite Trainer Box"];
const rows = NAMES.map((name, i) => ({
  id: "fixture-" + i,
  name,
  set: name,
  type: "etb",
  cells: MONTHS.map((m, j) => ({ month: m, pct: ((i * 7 + j * 3) % 20) - 9, price: 100 + i * 20 + j })),
}));
const html = brandPageFromDoc({ asOf: "2026-12-01", rows });

const heads = [...html.matchAll(/<div class="bv-hh" data-month="([^"]+)" aria-label="([^"]+)">([\s\S]*?)<\/div>/g)];
t("twelve month headers render", heads.length === 12);
t("each month header keeps the full label and adds a short stack", heads.length === 12 && heads.every((h) => {
  const i = MONTHS.indexOf(h[1]);
  return h[2] === SHORT[i] + " 2026" && h[3].includes(`<span class="bv-hh-full" aria-hidden="true">${SHORT[i]} 2026</span>`) && h[3].includes(`<span class="bv-hh-label" aria-hidden="true"><span>${SHORT[i]}</span><span>26</span></span>`);
}));
t("no em or en dash in the page", !/[\u2013\u2014]/.test(html));

const chromium = await loadChromium();
const exe = chromePath();
if (!chromium || !exe) {
  console.error("FAIL playwright-core or Chrome not available");
  process.exit(1);
}
const server = http.createServer((req, res) => { res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); res.end(html); });
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = "http://127.0.0.1:" + server.address().port + "/";
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });

// Reads every month header in the visible lane right of the sticky Product column.
async function readLane(page) {
  return page.evaluate(() => {
    const sc = document.querySelector(".bv-scroll");
    const all = [...sc.querySelectorAll(".bv-head .bv-hh")];
    const prod = all[0].getBoundingClientRect();
    const sr = sc.getBoundingClientRect();
    const laneR = sr.left + sc.clientLeft + sc.clientWidth;
    const phone = matchMedia("(max-width:520px)").matches;
    const cols = [];
    for (const h of all.slice(1)) {
      if (h.hidden) continue;
      const cell = h.getBoundingClientRect();
      const visL = Math.max(cell.left, prod.right);
      const visR = Math.min(cell.right, laneR);
      if (visR - visL < 2) continue;
      const stack = h.querySelector(".bv-hh-label");
      const full = h.querySelector(".bv-hh-full");
      let lab = h;
      if (phone && stack) lab = stack;
      else if (full) lab = full;
      const cs = getComputedStyle(lab);
      const shown = cs.visibility !== "hidden" && cs.display !== "none";
      const range = document.createRange();
      range.selectNodeContents(lab);
      const tr = range.getBoundingClientRect();
      const whole = shown && tr.width > 0 && tr.left >= visL - 0.5 && tr.right <= visR + 0.5;
      cols.push({ month: h.dataset.month, visW: Math.round(visR - visL), labW: Math.round(tr.width), shown, whole, partial: shown && !whole, txt: (lab.textContent || "").replace(/\s+/g, " ").trim() });
    }
    return cols;
  });
}

for (const w of [390, 500]) {
  const page = await browser.newPage({ viewport: { width: w, height: 1200 } });
  await page.goto(url, { waitUntil: "load" });
  await page.waitForTimeout(300);
  const maxS = await page.evaluate(() => { const s = document.querySelector(".bv-scroll"); return s.scrollWidth - s.clientWidth; });
  let positions = 0, partial = 0, laneNoMonth = 0, leftBlankWideEnough = 0;
  const bad = [];
  for (let s = 0; s <= maxS; s += 5) {
    await page.evaluate((s) => { const sc = document.querySelector(".bv-scroll"); sc.scrollLeft = s; sc.dispatchEvent(new Event("scroll")); }, s);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const cols = await readLane(page);
    positions++;
    const p = cols.filter((c) => c.partial);
    partial += p.length;
    const whole = cols.filter((c) => c.whole && /[A-Z][a-z]{2}/.test(c.txt));
    if (!whole.length) laneNoMonth++;
    const left = cols[0];
    if (left && !left.whole && left.visW >= left.labW + 8) leftBlankWideEnough++;
    if ((p.length || !whole.length) && bad.length < 4) bad.push(`s${s} ` + JSON.stringify(cols.slice(0, 2)));
  }
  t(`${w}px: the table scrolls sideways (${maxS}px)`, maxS > 300);
  t(`${w}px: no visible month label is partly cut across ${positions} scroll positions (found ${partial})`, partial === 0);
  t(`${w}px: every scroll position shows at least one whole month label (misses ${laneNoMonth})`, laneNoMonth === 0);
  t(`${w}px: the leftmost visible month hides its label only when its visible strip is too narrow for it (${leftBlankWideEnough})`, leftBlankWideEnough === 0);
  if (bad.length) console.log("   " + bad.join("\n   "));
  await page.close();
}

for (const w of [1094, 1920]) {
  const page = await browser.newPage({ viewport: { width: w, height: 1200 } });
  await page.goto(url, { waitUntil: "load" });
  await page.waitForTimeout(300);
  const cols = await readLane(page);
  t(`${w}px: desktop headers show the full "Mon YYYY" label`, cols.length > 0 && cols.filter((c) => c.shown).every((c) => /^[A-Z][a-z]{2} 2026$/.test(c.txt)));
  await page.close();
}

await browser.close();
server.close();
if (fail) { console.error(`${fail} failed`); process.exit(1); }
console.log("heatmap month labels ok");
