// Phone hero: "prices." stays readable under the sticky header, and never paints over the wordmark.
// The z-index lift on the highlight put "prices." on top of catch'em. This test fails on that lift.
import http from "node:http";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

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
  return [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium", ...found].filter(Boolean).find((p) => existsSync(p)) || "";
}
async function loadChromium() {
  try { return (await import("playwright-core")).chromium; } catch { /* next */ }
  const require = createRequire(process.env.PLAYWRIGHT_ROOT || "/workspace/package.json");
  try { return require("playwright-core").chromium; } catch { return null; }
}

const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const server = http.createServer((req, res) => {
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(index);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = "http://127.0.0.1:" + server.address().port;

const chromium = await loadChromium();
const exe = chromePath();
t("a browser driver and Chrome are on this machine", Boolean(chromium) && Boolean(exe));
if (!chromium || !exe) {
  server.close();
  process.exit(1);
}
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
const ua = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";

for (const width of [320, 390]) {
  const height = width === 320 ? 568 : 844;
  const page = await browser.newPage({
    viewport: { width, height },
    userAgent: ua,
    isMobile: true,
    hasTouch: true,
  });
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  await page.goto(base + "/", { waitUntil: "load" });
  await page.evaluate(() => Promise.race([
    document.fonts && document.fonts.ready,
    new Promise((resolve) => setTimeout(resolve, 2500)),
  ]));
  const rest = await page.evaluate(() => {
    const hl = document.querySelector(".hero h1 .hl");
    const r = hl.getBoundingClientRect();
    const x = r.left + r.width * 0.45;
    const y = r.top + r.height * 0.45;
    const name = (el) => {
      if (!el) return "null";
      const cls = String(el.className || "").split(/\s+/).filter(Boolean)[0] || "";
      return el.tagName + (cls ? "." + cls : "");
    };
    const top = name(document.elementsFromPoint(x, y)[0]);
    return {
      text: document.querySelector(".hero h1").textContent,
      bg: getComputedStyle(hl).backgroundImage,
      top,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  t(width + " heading is the full line and the yellow highlight is still there", rest.text === "The Pokédex of prices." && rest.bg.includes("255, 210, 63"));
  t(width + " at the top of the page the word is the hit target", rest.top === "SPAN.hl" || rest.top === "H1");
  t(width + " does not scroll sideways", rest.overflow === 0);

  for (const scroll of [0, 40, 70, 100]) {
    await page.evaluate((y) => window.scrollTo(0, y), scroll);
    const hit = await page.evaluate(() => {
      const logo = document.querySelector(".logo");
      const bar = document.querySelector(".site-bar").getBoundingClientRect();
      const hl = document.querySelector(".hero h1 .hl");
      const lr = logo.getBoundingClientRect();
      const hr = hl.getBoundingClientRect();
      const name = (el) => {
        if (!el) return "null";
        const cls = String(el.className || "").split(/\s+/).filter(Boolean)[0] || "";
        return el.tagName + (cls ? "." + cls : "");
      };
      const ix1 = Math.max(lr.left + 2, hr.left + 2);
      const iy1 = Math.max(lr.top + 2, hr.top + 2);
      const ix2 = Math.min(lr.right - 2, hr.right - 2);
      const iy2 = Math.min(lr.bottom - 2, hr.bottom - 2);
      const overlaps = ix2 - ix1 > 2 && iy2 - iy1 > 2;
      const wx = overlaps ? (ix1 + ix2) / 2 : lr.left + lr.width * 0.32;
      const wy = overlaps ? (iy1 + iy2) / 2 : lr.top + lr.height * 0.5;
      const word = name(document.elementsFromPoint(wx, wy)[0]);
      const wordOk = (word === "A.logo" || word.startsWith("SPAN.logo")) && word !== "SPAN.hl" && word !== "H1";
      const visTop = Math.max(hr.top, bar.bottom + 1);
      const visBot = hr.bottom - 1;
      const visible = visBot - visTop > 2;
      let prices = "";
      let pricesOk = true;
      if (visible) {
        const px = Math.min(Math.max(hr.left + 6, hr.left + hr.width * 0.4), hr.right - 6);
        const py = (visTop + visBot) / 2;
        prices = name(document.elementsFromPoint(px, py)[0]);
        pricesOk = prices === "SPAN.hl" || prices === "H1" || prices.startsWith("H1.");
      }
      return {
        overlaps,
        word,
        wordOk,
        visible,
        prices,
        pricesOk,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        hlTop: Math.round(hr.top),
        barBottom: Math.round(bar.bottom),
      };
    });
    t(width + " scroll " + scroll + " wordmark is the logo, not prices", hit.wordOk);
    t(width + " scroll " + scroll + " visible prices below the header is the heading", hit.pricesOk);
    t(width + " scroll " + scroll + " does not scroll sideways", hit.overflow === 0);
    if (!hit.wordOk || !hit.pricesOk) console.log(width, scroll, hit);
    if (scroll === 70) t(width + " scroll 70 the heading meets the header", hit.hlTop < hit.barBottom);
  }
  t(width + " has no console errors", errors.length === 0);
  await page.close();
}

await browser.close();
server.close();
if (fail) process.exit(1);
console.log("home hero bar ok");
