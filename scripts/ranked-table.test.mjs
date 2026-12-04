// Shared ranked table: three fixture configs, sort, page, and no sideways scroll.
import http from "node:http";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { rankRows, renderRankedTable } from "../src/ranked-table.mjs";

let fail = 0;
const t = (name, ok) => {
  console.log((ok ? "ok   " : "FAIL ") + name);
  if (!ok) fail++;
};

const movers = {
  id: "movers",
  title: "Top movers",
  caption: "Median change is not on this table. Each row is one product.",
  columns: [
    { key: "name", label: "Name" },
    { key: "change", label: "7 day change", numeric: true },
    { key: "price", label: "Price", numeric: true },
  ],
  rows: [
    { id: "a", href: "/c/a", cells: { name: "Lugia", change: "6.0%", price: "$80.00" }, sort: { change: 6, price: 80 } },
    { id: "b", href: "/c/b", cells: { name: "Latios", change: "12.5%", price: "$40.00" }, sort: { change: 12.5, price: 40 } },
    { id: "c", href: "/c/c", cells: { name: "Rayquaza", change: "1.0%", price: "$55.00" }, sort: { change: 1, price: 55 } },
    { id: "d", href: "/c/d", cells: { name: "Pikachu", change: "2.0%", price: "$7.00" }, sort: { change: 2, price: 7 } },
  ],
  sort: "change",
  dir: "desc",
  page: 1,
  pageSize: 2,
  href: (q) => "/movers?sort=" + q.sort + "&dir=" + q.dir + "&page=" + q.page,
};

const ripped = {
  id: "ripped",
  title: "Packs ripped",
  caption: "Packs ripped is an estimate range. Capture rate is not published.",
  columns: [
    { key: "name", label: "Product" },
    { key: "range", label: "Estimate range" },
    { key: "window", label: "Window" },
  ],
  rows: [
    { id: "p1", href: "/p/p1", cells: { name: "Shrouded Fable Booster Bundle", range: "not published", window: "All time" } },
  ],
  unranked: [
    { id: "p2", cells: { name: "A set with no source" }, reason: "not published: no pull rate source on file" },
  ],
  sort: "name",
  dir: "asc",
  page: 1,
  pageSize: 25,
};

const listings = {
  id: "listings",
  title: "Listings counted",
  caption: "Listings counted, not sold. Modelled value is not on this table.",
  columns: [
    { key: "name", label: "Set" },
    { key: "count", label: "Listings counted", numeric: true },
  ],
  rows: [
    { id: "s1", cells: { name: "Temporal Forces", count: "120" }, sort: { count: 120 } },
    { id: "s2", cells: { name: "Paldean Fates", count: "40" }, sort: { count: 40 } },
    { id: "s3", cells: { name: "A very long set name that has to wrap inside the column instead of widening the page past the viewport", count: "9" }, sort: { count: 9 } },
  ],
  unranked: [
    { id: "s4", cells: { name: "Thin set" }, reason: "not ranked: fewer than 14 days of listings counted" },
  ],
  sort: "count",
  dir: "asc",
  page: 2,
  pageSize: 2,
};

const moversState = rankRows(movers);
t("movers page 1 is the two largest 7 day changes", moversState.slice.map((s) => s.row.id).join() === "b,a" && moversState.slice[0].rank === 1 && moversState.pages === 2);
const moversPage2 = rankRows(Object.assign({}, movers, { page: 2 }));
t("movers page 2 keeps the rank numbers", moversPage2.slice.map((s) => s.rank + s.row.id).join() === "3d,4c");

const rippedHtml = renderRankedTable(ripped);
t("packs ripped keeps an unranked row with the reason", rippedHtml.includes("Not ranked") && rippedHtml.includes("not published: no pull rate source on file") && rippedHtml.includes("Shrouded Fable Booster Bundle"));
const unrankedHtml = rippedHtml.slice(rippedHtml.indexOf('class="rk-unranked"'));
t("an unranked row is not given a rank number", unrankedHtml.includes("not published: no pull rate source on file") && !/Rank \d/.test(unrankedHtml) && !/>\d+<\/td>/.test(unrankedHtml));

const listState = rankRows(listings);
t("listings page 2 is rank 3", listState.page === 2 && listState.slice.length === 1 && listState.slice[0].row.id === "s1" && listState.slice[0].rank === 3);

const html = [movers, Object.assign({}, movers, { page: 2 }), ripped, Object.assign({}, listings, { page: 1 })].map((cfg) => renderRankedTable(cfg)).join("");
t("three fixture configs render", html.split('class="rk"').length === 5);
t("sort and page controls are links", html.includes('aria-label="Sort"') && html.includes('aria-label="Pages"') && html.includes(">Previous<") && html.includes(">Next<"));
t("min tap height is 44 and the table wraps from 768", html.includes("min-height:44px") && html.includes("@media (min-width:768px)") && html.includes("overflow-wrap:anywhere") && html.includes("table-layout:fixed"));
t("no sideways snap and no em dash", !html.includes("scroll-snap") && !html.includes("overflow-x:auto") && !html.includes("\u2014") && !html.includes("\u2013"));
t("missing reasons stay explained", renderRankedTable({ columns: [{ key: "name", label: "Name" }], rows: [], unranked: [{ id: "x", cells: { name: "Bare" } }] }).includes("not ranked: no reason on file"));
t("an empty table says nothing is ranked", renderRankedTable({ columns: [{ key: "name", label: "Name" }], rows: [] }).includes("Nothing is ranked in this table."));

async function loadChromium() {
  try {
    return (await import("playwright-core")).chromium;
  } catch {
    const require = createRequire("/workspace/package.json");
    for (const name of ["playwright-core", "playwright"]) {
      try { return require(name).chromium; } catch { /* next */ }
    }
  }
  return null;
}
function chromePath() {
  const list = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/opt/pw-browsers/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell"].filter(Boolean);
  return list.find((p) => existsSync(p)) || "";
}

const chromium = await loadChromium();
const exe = chromePath();
t("a browser driver and Chrome are on this machine", Boolean(chromium) && Boolean(exe));
if (chromium && exe && !fail) {
  const server = http.createServer((req, res) => {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end("<!doctype html><html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"></head><body style=\"margin:0\">" + html + "</body></html>");
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
  try {
    for (const w of [390, 768, 820, 1024, 1180, 1280]) {
      const page = await browser.newPage({ viewport: { width: w, height: 800 } });
      await page.goto("http://127.0.0.1:" + server.address().port + "/", { waitUntil: "load" });
      const box = await page.evaluate(() => {
        const root = document.documentElement;
        const card = getComputedStyle(document.querySelector(".rk-cards")).display;
        const table = getComputedStyle(document.querySelector(".rk-table-wrap")).display;
        const wide = [...document.querySelectorAll(".rk")].some((el) => el.scrollWidth > el.clientWidth + 1);
        return { doc: root.scrollWidth <= root.clientWidth + 1, card, table, wide };
      });
      const stacked = w < 768;
      t(w + ": no sideways scroll", box.doc && !box.wide);
      t(w + ": " + (stacked ? "rows stack" : "table wraps"), stacked ? box.card !== "none" && box.table === "none" : box.card === "none" && box.table === "block");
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
console.log("ranked table ok");
