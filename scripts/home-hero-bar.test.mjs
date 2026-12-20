// Phone hero: "prices." stays readable when the sticky header slides over it.
// On main, a small scroll puts the catch'em wordmark across the top of the word.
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

function covered(stack) {
  const top = stack && stack[0] ? stack[0] : "";
  return top !== "SPAN.hl" && top !== "H1" && !top.startsWith("H1.");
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
  const rest = await page.evaluate(() => {
    const hl = document.querySelector(".hero h1 .hl");
    const r = hl.getBoundingClientRect();
    const x = r.left + r.width * 0.45;
    const y = r.top + r.height * 0.22;
    const name = (el) => {
      if (!el) return "null";
      const cls = String(el.className || "").split(/\s+/).filter(Boolean)[0] || "";
      return el.tagName + (cls ? "." + cls : "");
    };
    return {
      text: document.querySelector(".hero h1").textContent,
      bg: getComputedStyle(hl).backgroundImage,
      stack: document.elementsFromPoint(x, y).slice(0, 4).map(name),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  t(width + " heading is the full line and the yellow highlight is still there", rest.text === "The Pokédex of prices." && rest.bg.includes("255, 210, 63"));
  t(width + " at the top of the page the word is the hit target", !covered(rest.stack));
  t(width + " does not scroll sideways", rest.overflow === 0);
  await page.evaluate(() => {
    const barH = document.querySelector(".site-bar").getBoundingClientRect().height;
    const hl = document.querySelector(".hero h1 .hl");
    const h = hl.getBoundingClientRect().height;
    const docTop = hl.getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, Math.max(0, docTop + h * 0.22 - Math.round(barH * 0.32)));
  });
  const under = await page.evaluate(() => {
    const hl = document.querySelector(".hero h1 .hl");
    const bar = document.querySelector(".site-bar").getBoundingClientRect();
    const r = hl.getBoundingClientRect();
    const x = r.left + Math.min(r.width * 0.45, bar.width * 0.4);
    const y = r.top + r.height * 0.22;
    const name = (el) => {
      if (!el) return "null";
      const cls = String(el.className || "").split(/\s+/).filter(Boolean)[0] || "";
      return el.tagName + (cls ? "." + cls : "");
    };
    const inside = y > bar.top && y < bar.bottom && r.bottom > bar.top && r.top < bar.bottom;
    return {
      inside,
      y: Math.round(y),
      bar: Math.round(bar.bottom),
      stack: document.elementsFromPoint(x, y).slice(0, 5).map(name),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  t(width + " the scroll puts the top of prices under the header", under.inside);
  t(width + " the top of prices stays the heading, not the wordmark", under.inside && !covered(under.stack));
  if (covered(under.stack) || !under.inside) console.log(width, under);
  t(width + " still does not scroll sideways", under.overflow === 0);
  t(width + " has no console errors", errors.length === 0);
  await page.close();
}

await browser.close();
server.close();
if (fail) process.exit(1);
console.log("home hero bar ok");
