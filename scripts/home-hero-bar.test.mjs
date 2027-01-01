// Phone hero: the whole "prices." line stays below the sticky header, and never paints over the wordmark.
// A z-index lift on the highlight put "prices." on top of catch'em. Letting the line slide under the header cuts it.
// This test fails on both.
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

async function measure(page) {
  return page.evaluate(() => {
    const name = (el) => {
      if (!el) return "null";
      const cls = String(el.className || "").split(/\s+/).filter(Boolean)[0] || "";
      return el.tagName + (cls ? "." + cls : "");
    };
    const logo = document.querySelector(".logo");
    const bar = document.querySelector(".site-bar").getBoundingClientRect();
    const h1 = document.querySelector(".hero h1");
    const hl = h1.querySelector(".hl");
    const search = document.querySelector(".hero-search");
    const fan = document.querySelector(".fan, #home-wall");
    const lr = logo.getBoundingClientRect();
    const hr = hl.getBoundingClientRect();
    const wx = lr.left + lr.width / 2;
    const wy = lr.top + lr.height / 2;
    const word = name(document.elementsFromPoint(wx, wy)[0]);
    const wordOk = word === "A.logo" || word.startsWith("SPAN.logo");
    const onScreen = hr.bottom > 1 && hr.top < window.innerHeight;
    const hlTop = Math.round(hr.top);
    const barBottom = Math.round(bar.bottom);
    const topOk = !onScreen || hlTop >= barBottom - 1;
    const samples = [0.05, 0.25, 0.5, 0.75, 0.95].map((p) => {
      const x = hr.left + hr.width / 2;
      const y = hr.top + hr.height * p;
      const inView = y >= 0 && y < window.innerHeight && x >= 0 && x < window.innerWidth;
      const hit = inView ? name(document.elementsFromPoint(x, y)[0]) : "";
      const ok = !inView || hit === "SPAN.hl" || hit === "H1" || hit.startsWith("H1.");
      return { p, inView, hit, ok };
    });
    const sampleOk = samples.every((s) => s.ok);
    const hlZ = getComputedStyle(hl).zIndex;
    const barZ = Number(getComputedStyle(document.querySelector(".site-bar")).zIndex);
    const hlAbove = hlZ !== "auto" && Number(hlZ) >= barZ;
    return {
      text: h1.textContent,
      bg: getComputedStyle(hl).backgroundImage,
      h1Pos: getComputedStyle(h1).position,
      h1Size: getComputedStyle(h1).fontSize,
      search: Boolean(search),
      fan: Boolean(fan),
      word,
      wordOk,
      onScreen,
      topOk,
      sampleOk,
      samples,
      hlAbove,
      hlZ,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      hlTop,
      barBottom,
    };
  });
}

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
  const rest = await measure(page);
  t(width + " heading is the full line and the yellow highlight is still there", rest.text === "The Pokédex of prices." && rest.bg.includes("255, 210, 63"));
  t(width + " at the top of the page the word is the hit target", rest.samples[2].hit === "SPAN.hl" || rest.samples[2].hit === "H1");
  t(width + " does not scroll sideways", rest.overflow === 0);
  t(width + " highlight has no z-index above the header", rest.hlAbove === false);

  for (const scroll of [0, 40, 70, 100, 160]) {
    await page.evaluate((y) => window.scrollTo(0, y), scroll);
    const hit = await measure(page);
    t(width + " scroll " + scroll + " wordmark is the logo, not prices", hit.wordOk);
    const visibleBelow = hit.samples.filter((s) => s.inView && s.hit);
    const pricesOk = visibleBelow.every((s) => s.ok);
    t(width + " scroll " + scroll + " visible prices below the header is the heading", !hit.onScreen || pricesOk);
    t(width + " scroll " + scroll + " does not scroll sideways", hit.overflow === 0);
    t(width + " scroll " + scroll + " prices stays below the header while on screen", hit.topOk);
    t(width + " scroll " + scroll + " every on-screen point of prices is the heading", hit.sampleOk);
    if (!hit.wordOk || !hit.topOk || !hit.sampleOk) console.log(width, scroll, JSON.stringify(hit));
  }
  t(width + " has no console errors", errors.length === 0);
  await page.close();
}

{
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  await page.goto(base + "/", { waitUntil: "load" });
  await page.evaluate(() => Promise.race([
    document.fonts && document.fonts.ready,
    new Promise((resolve) => setTimeout(resolve, 2500)),
  ]));
  for (const scroll of [0, 70]) {
    await page.evaluate((y) => window.scrollTo(0, y), scroll);
    const hit = await measure(page);
    t("1280 scroll " + scroll + " heading, search and fan match the desktop page", hit.text === "The Pokédex of prices." && hit.search && hit.fan && hit.h1Pos === "static" && hit.h1Size === "64px");
    t("1280 scroll " + scroll + " wordmark is the logo", hit.wordOk);
    t("1280 scroll " + scroll + " prices is fully visible", hit.onScreen && hit.topOk && hit.sampleOk);
    t("1280 scroll " + scroll + " highlight has no z-index above the header", hit.hlAbove === false);
    t("1280 scroll " + scroll + " does not scroll sideways", hit.overflow === 0);
    if (!hit.wordOk || !hit.topOk || !hit.sampleOk || hit.h1Pos !== "static") console.log(1280, scroll, JSON.stringify(hit));
  }
  t("1280 has no console errors", errors.length === 0);
  await page.close();
}

await browser.close();
server.close();
if (fail) process.exit(1);
console.log("home hero bar ok");
