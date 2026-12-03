// Market index strip and the 1, 7 and 30 day mover tables.
import http from "node:http";
import { existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { median, shareLine, renderBreadthStrip, modelFromIndexes, paintHomeBreadth, buildWindow, marketBoardHtml } from "../src/breadth.mjs";
import { renderMovers } from "../src/ui.mjs";

let fail = 0;
const t = (name, ok) => {
  console.log((ok ? "ok   " : "FAIL ") + name);
  if (!ok) fail++;
};

const fixture = {
  up: 14,
  down: 232,
  unchanged: 4,
  countedOn: "2026-12-02",
  baseDate: "2026-09-26",
  level: 103.2,
  provisional: true,
  baseNote: "2026-09-25 is not a point on this file.",
};
const strip = renderBreadthStrip(fixture);
t("fixture share is 14, 232, 4 with n = 250 and the date", strip.includes("14 up, 232 down, 4 unchanged. n = 250 on 2026-12-02."));
t("the strip names the index level and that today is provisional", strip.includes("Singles index 103.2, base 100 on 2026-09-26.") && strip.includes("Today is provisional."));
const stripText = strip.slice(strip.indexOf('id="breadth-strip"'));
t("the strip has no greed, fear or mood", !/greed|fear|mood/i.test(stripText));
t("the strip has no heat word", !/\bheat\b/i.test(stripText));
t("a share that does not add up is not published", shareLine({ up: 1, down: 1, unchanged: 1, n: 9, countedOn: "2026-12-02" }).includes("do not add up") && !shareLine({ up: 1, down: 1, unchanged: 1, n: 9, countedOn: "2026-12-02" }).includes("1 up"));
t("a missing share is not a zero", shareLine({}).includes("not on file") && !shareLine({}).includes("0 up"));

const indexDoc = { asOf: "2026-12-03", singles: [{ d: "2026-09-26", v: 100, n: 0 }, { d: "2026-12-03", v: 103.5, n: 26377 }] };
const fromFile = modelFromIndexes(indexDoc);
t("the public index base is the first level 100 day on the file", fromFile.baseDate === "2026-09-26" && fromFile.level === 103.5 && fromFile.provisional === true);
const home = paintHomeBreadth('<form class="hero-search"></form><div id="home-breadth"></div><div class="wall" id="home-wall"></div>', indexDoc);
t("home strip sits under the search marker and does not invent a share", home.indexOf("breadth-strip") > home.indexOf("hero-search") && home.indexOf("breadth-strip") < home.indexOf("home-wall") && home.includes("Share up, down and unchanged is not on file.") && home.includes("2026-09-25 is not a point on this file."));
t("an empty index does not invent a level", paintHomeBreadth('<div id="home-breadth"></div>', null).includes("The daily index level is not on file."));

const changes = [1, 2, 100];
t("median is the middle, not the mean", median(changes) === 2 && median([1, 2]) === 1.5);

const rows = [
  { id: "a", name: "Alpha", price: 10, changePct: 1, windowDays: 7, href: "/c/a", samples: 20 },
  { id: "b", name: "Bravo", price: 20, changePct: 2, windowDays: 7, href: "/c/b", samples: 20 },
  { id: "c", name: "Charlie", price: 30, changePct: 100, windowDays: 7, href: "/c/c", samples: 20 },
  { id: "thin", name: "Thin Row", price: 8, changePct: 40, windowDays: 7, href: "/c/thin", samples: 2, median90: 1.5 },
  { id: "thinout", name: "Left Out", price: 9, changePct: 50, windowDays: 7, href: "/c/out", samples: 1 },
  { id: "blank", name: "No Change", price: 4, windowDays: 7, href: "/c/blank" },
  { id: "month", name: "Month Card", price: 12, changePct: -3, windowDays: 30, href: "/c/month", listingsCounted: 12, listingsDate: "2026-12-02" },
];
const built = buildWindow(rows, 7, { thinMin: 5 });
t("thin row uses the 90 day median flag", built.ranked.some((row) => row.id === "thin" && row.cells.change.includes("90d median") && row.sort.change === 1.5));
t("a thin row with no 90 day median is not ranked", built.unranked.some((row) => row.id === "thinout" && row.reason === "not ranked: thin window and no 90 day median on file"));
t("a row with no change is not ranked and not zero", built.unranked.some((row) => row.id === "blank" && row.reason === "not ranked: 7d change not on file"));
const clean = marketBoardHtml({
  share: fixture,
  baseDate: fixture.baseDate,
  level: fixture.level,
  provisional: true,
  baseNote: fixture.baseNote,
  movers: { rows: rows.filter((row) => row.id === "a" || row.id === "b" || row.id === "c" || row.id === "month") },
});
t("the 7 day caption is the median 2.0 percent, not the mean", clean.includes("Median change +2.0%. Not a mean.") && !clean.includes("34.3"));
t("1 day table says the window is not on this file", clean.includes("1 day change is not on this file."));
t("30 day row keeps listings counted and the date", clean.includes("12 on 2026-12-02"));
t("a row with no listings counted says not on file", clean.includes("not on file"));
t("no sentiment words and no dash in the board", !/greed|fear|\bmood\b|\bheat\b/i.test(clean) && !/[\u2014\u2013]/.test(clean));

const old = renderMovers({
  asOf: "2026-11-25",
  singlesRising: [{ name: "Example Card", href: "/c/tcgcsv-1", set: "Example", price: 20, changePct: 12.5, windowDays: 7, listings: 86, fewListings: true }],
}, "");
t("the old movers renderer still does not print listings counted", !old.includes("listings counted") && !old.includes(">86<"));

async function loadChromium() {
  try { return (await import("playwright-core")).chromium; } catch { /* next */ }
  const require = createRequire("/workspace/package.json");
  for (const name of ["playwright-core", "playwright"]) {
    try { return require(name).chromium; } catch { /* next */ }
  }
  return null;
}
function chromePath() {
  const list = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium", "/opt/pw-browsers/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell"].filter(Boolean);
  return list.find((p) => existsSync(p)) || "";
}

const chromium = await loadChromium();
const exe = chromePath();
t("a browser driver and Chrome are on this machine", Boolean(chromium) && Boolean(exe));
if (chromium && exe && !fail) {
  const server = http.createServer((req, res) => {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end("<!doctype html><html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"></head><body style=\"margin:0;font:16px sans-serif\">" + clean + "</body></html>");
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
  const shotDir = "screenshots/biz-021-area3";
  mkdirSync(shotDir, { recursive: true });
  try {
    for (const w of [390, 768, 820, 1024, 1180, 1280]) {
      const page = await browser.newPage({ viewport: { width: w, height: 900 } });
      await page.goto("http://127.0.0.1:" + server.address().port + "/", { waitUntil: "load" });
      const box = await page.evaluate(() => {
        const root = document.documentElement;
        const strip = document.querySelector("#breadth-strip");
        const wide = [...document.querySelectorAll("#breadth-strip, .rk")].some((el) => el.scrollWidth > el.clientWidth + 1);
        return {
          doc: root.scrollWidth <= root.clientWidth + 1,
          wide,
          share: strip ? strip.innerText : "",
        };
      });
      t(w + ": no sideways scroll", box.doc && !box.wide);
      t(w + ": strip shows n = 250", box.share.includes("n = 250"));
      await page.screenshot({ path: shotDir + "/board-" + w + ".png", fullPage: true });
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
}

if (fail) {
  console.log(fail + " failed");
  process.exit(1);
}
console.log("breadth ok");
