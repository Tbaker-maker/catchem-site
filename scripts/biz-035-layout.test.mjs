// Biz #035 jobs 11 to 13. Fixture pages only. No price API calls.
import http from "node:http";
import { existsSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { brandPage, brandShareSvg, pulseShareCard, sealedShareCard } from "../src/brand-visuals.mjs";
import { renderSearch } from "../src/ui.mjs";

let fail = 0;
const t = (name, ok, extra) => {
  console.log((ok ? "ok   " : "FAIL ") + name + (ok || extra == null ? "" : " " + extra));
  if (!ok) fail++;
};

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

function searchHtml() {
  const row = `<div class="row srow" id="fix"><img class="shot" alt="" width="64" height="89"><img alt="" width="72" height="28"><a href="/c/tcgcsv-1"><b>Rhyperior</b><br><span class="muted">Supreme Victors 10</span></a><span class="store-links"><a href="https://www.tcgplayer.com/product/1" rel="sponsored noopener">TCGplayer</a> · <a href="https://www.ebay.com/sch/i.html?_nkw=lugia">eBay</a> <small class="paid-note">Paid link</small></span><svg class="spark30" width="84" height="28"></svg><b>$4.70</b></div>`;
  return renderSearch({}).replace(/<script\b[\s\S]*?<\/script>/gi, "").replace('<div id="list"></div>', `<div id="list">${row}</div>`);
}

function shareHtml() {
  const pulse = brandShareSvg(pulseShareCard());
  const sealed = brandShareSvg({ ...sealedShareCard(), title: "Celebrations Elite Trainer Box" });
  const inline = (svg) => svg.replace(/<\?xml[^>]*>\s*/, "");
  return `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0"><div id="pulse">${inline(pulse)}</div><div id="sealed">${inline(sealed)}</div></body></html>`;
}

const chromium = await loadChromium();
const exe = chromePath();
t("a browser driver and Chrome are on this machine", Boolean(chromium) && Boolean(exe));
if (!chromium || !exe) process.exit(1);

const pages = { "/heat": brandPage(), "/search": searchHtml(), "/share": shareHtml() };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  const body = pages[url.pathname] || pages["/heat"];
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(body);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });

async function heatAudit(page) {
  return page.evaluate(() => {
    const scroller = document.querySelector(".bv-scroll");
    const product = scroller.querySelector(".bv-head .bv-hh");
    const nameRight = product.getBoundingClientRect().right;
    const port = scroller.getBoundingClientRect();
    const portRight = port.left + scroller.clientWidth;
    const fails = [];
    let percents = 0;
    let headers = 0;
    function look(el, kind) {
      if (el.hidden) return;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      const inLane = r.right > nameRight + 2 && r.left < portRight - 2 && r.bottom > port.top + 2 && r.top < port.bottom - 2;
      if (!inLane) return;
      const text = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (kind === "cell" && !text.includes("%")) return;
      if (kind === "cell") percents += 1;
      if (kind === "head") headers += 1;
      const range = document.createRange();
      range.selectNodeContents(el);
      const tr = range.getBoundingClientRect();
      if (r.left < nameRight - 1) fails.push(kind + " under name " + text);
      if (r.right > portRight + 2) fails.push(kind + " past right " + text);
      if (r.top < port.top - 2) fails.push(kind + " above port " + text);
      if (tr.width > 0 && (tr.top < r.top - 2 || tr.bottom > r.bottom + 2 || tr.left < r.left - 2 || tr.right > r.right + 2)) fails.push(kind + " text clipped " + text);
      if (tr.top < port.top - 1 || tr.left < nameRight - 1 || tr.right > portRight + 2) fails.push(kind + " not fully visible " + text);
      if (el.scrollWidth > el.clientWidth + 2) fails.push(kind + " scroll " + el.scrollWidth + ">" + el.clientWidth + " " + text);
    }
    scroller.querySelectorAll(".bv-hh[data-month]").forEach((el) => look(el, "head"));
    scroller.querySelectorAll(".bv-cell").forEach((el) => look(el, "cell"));
    const foot = document.querySelector(".bv-foot").getBoundingClientRect();
    return {
      fails,
      percents,
      headers,
      pad: parseFloat(getComputedStyle(document.body).paddingBottom),
      safe: document.body.innerHTML.includes("safe-area-inset-bottom"),
      footTop: foot.top,
      footBottom: foot.bottom,
      ih: window.innerHeight,
    };
  });
}

for (const view of [{ width: 390, height: 844 }, { width: 500, height: 873 }]) {
  const page = await browser.newPage({ viewport: view });
  await page.goto(base + "/heat", { waitUntil: "load" });
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const audit = await heatAudit(page);
  t(`heatmap ${view.width} shows full percent cells and headers`, audit.fails.length === 0 && audit.percents >= 1 && audit.headers >= 1, JSON.stringify(audit));
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const foot = await page.evaluate(() => {
    const r = document.querySelector(".bv-foot").getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, ih: window.innerHeight, pad: parseFloat(getComputedStyle(document.body).paddingBottom) };
  });
  t(`heatmap ${view.width} footer sits above the viewport bottom`, foot.pad >= 80 && foot.bottom <= foot.ih - 16 && foot.top >= 0 && foot.top < foot.ih, JSON.stringify(foot));
  await page.close();
}

for (const width of [390, 1280]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await page.goto(base + "/search", { waitUntil: "load" });
  const info = await page.evaluate(() => {
    const span = document.querySelector(".store-links");
    const img = document.querySelector(".srow .shot");
    const words = ["TCGplayer", "eBay"].map((label) => {
      const el = [...span.querySelectorAll("a")].find((node) => node.textContent === label);
      const range = document.createRange();
      range.selectNodeContents(el);
      const rects = [...range.getClientRects()];
      return { label, n: rects.length, scroll: el.scrollWidth, client: el.clientWidth };
    });
    const sr = span.getBoundingClientRect();
    const ir = img.getBoundingClientRect();
    return { words, spanW: sr.width, imgW: ir.width, spanLeft: sr.left, imgRight: ir.right };
  });
  const wordsOk = info.words.every((word) => word.n === 1 && word.scroll <= word.client + 1);
  t(`search source names stay whole at ${width}`, wordsOk && info.spanW > info.imgW && info.spanLeft >= info.imgRight - 4, JSON.stringify(info));
  await page.close();
}

{
  const page = await browser.newPage({ viewport: { width: 1200, height: 1200 } });
  await page.goto(base + "/share", { waitUntil: "load" });
  const boxes = await page.evaluate(() => {
    function box(el) {
      const b = el.getBBox();
      return { x: b.x, y: b.y, w: b.width, h: b.height, right: b.x + b.width, bottom: b.y + b.height };
    }
    function hit(a, b) {
      return a.x < b.right - 0.5 && a.right > b.x + 0.5 && a.y < b.bottom - 0.5 && a.bottom > b.y + 0.5;
    }
    return ["pulse", "sealed"].map((id) => {
      const root = document.getElementById(id);
      const brand = box(root.querySelector("#share-brand"));
      const title = box(root.querySelector("#share-title"));
      const lines = [...root.querySelectorAll("#share-title tspan")].map(box);
      const image = root.querySelector("image");
      const plate = image ? box(image) : null;
      return {
        id,
        hit: hit(brand, title),
        below: title.y >= brand.bottom - 1,
        lines,
        plate,
        clear: lines.every((line) => line.x >= 70 && line.right <= 1010),
        offPlate: !plate || title.bottom <= plate.y + 1,
      };
    });
  });
  for (const card of boxes) {
    t(`share ${card.id} title stays clear of the mark`, !card.hit && card.below && card.clear && card.offPlate, JSON.stringify(card));
  }
  await page.close();
}

await browser.close();
server.close();
if (fail) {
  console.log(fail + " failed");
  process.exit(1);
}
console.log("biz 035 layout ok");
