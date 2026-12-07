// Collection add search uses Explore's catalogue, pages 25, and shows a picture or a placeholder.
// Fixture rows only. No price API calls.
import http from "node:http";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { resetJsonCache } from "../src/data.mjs";
import { handleCollectionSearch, renderCollection } from "../src/member.mjs";
import { searchCollectionCatalogue } from "../src/collection-search.mjs";
import { exploreView } from "../src/explorer.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

const SET = "SV: Scarlet & Violet 151";
const row = (id, name, set, num, kind, price) => [id, name, set, num, "", kind, price];
const singles = [];
for (let i = 1; i <= 28; i++) singles.push(row("tcgcsv-71" + String(i).padStart(2, "0"), "Card " + i, SET, i + "/165", "single", 10 + i));
const lite = [
  ...singles,
  row("tcgcsv-8001", "151 Elite Trainer Box", SET, "", "sealed", 180),
  row("tcgcsv-8002", "151 Booster Bundle", SET, "", "sealed", 40),
  row("pack-x", "151 Binder Collection", SET, "", "sealed", 25),
  row("tcgcsv-9001", "Mew ex", "Other Print", "151/165", "single", 12),
  row("tcgcsv-42402", "Pikachu", "Base Set", "", "single", 12.5),
  row("tcgcsv-219151", "Lightning Energy", "Battle Academy", "3", "single", 1),
];
const files = {
  "counts.json": { asOf: "2026-12-03", source: "TCGplayer market", updatedAt: "2026-12-03T00:00:00Z" },
  "sets.json": { asOf: "2026-12-03", source: "TCGplayer market", sets: [{ slug: "sv3pt5", name: "Scarlet and Violet 151", era: "Scarlet and Violet", release: "2023-09-22" }] },
  "search-lite.json": lite,
  "catalogue-images.json": { images: {} },
  "sealed-cutouts.json": { products: [{ id: "tcgcsv-8001", siteId: "tcgcsv-8001", pass: true, file: "cutouts/tcgcsv-8001.webp" }] },
};
const fetchFor = (url) => {
  const rel = (String(url).split("/public/")[1] || "").split("?")[0];
  if (files[rel]) return Promise.resolve({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(files[rel])), text: async () => JSON.stringify(files[rel]) });
  return Promise.resolve({ ok: false, status: 404, json: async () => null, text: async () => "" });
};

resetJsonCache();
const all = await searchCollectionCatalogue({ q: "151", page: 1 }, fetchFor);
t("151 returns more than 6 hits", all.total > 6 && all.hits.length === 25);
t("151 includes singles and sealed", all.hits.some((h) => h.kind === "single") && all.total > all.hits.filter((h) => h.kind === "single").length);
resetJsonCache();
const sealed = await searchCollectionCatalogue({ q: "151", kind: "sealed", page: 1 }, fetchFor);
t("sealed filter returns only sealed", sealed.total >= 2 && sealed.hits.every((h) => h.kind === "sealed") && sealed.hits.some((h) => h.name === "151 Elite Trainer Box"));
t("every hit has an image or a placeholder", all.hits.every((h) => h.image || h.placeholder) && sealed.hits.every((h) => (h.image && !h.placeholder) || (!h.image && h.placeholder)));
const box = sealed.hits.find((h) => h.id === "tcgcsv-8001");
const plain = sealed.hits.find((h) => h.id === "pack-x");
t("box art uses the cutout and a miss uses the placeholder", box && box.image === "/data/cutouts/tcgcsv-8001.webp" && plain && plain.placeholder === true && !plain.image);
resetJsonCache();
const page2 = await searchCollectionCatalogue({ q: "151", page: 2 }, fetchFor);
t("page 2 continues the same list", page2.total === all.total && page2.hits.length === all.total - 25 && page2.page === 2);
resetJsonCache();
const bySet = await searchCollectionCatalogue({ q: "151", set: SET }, fetchFor);
t("set filter keeps that set only and the count drops", bySet.total < all.total && bySet.hits.every((h) => h.set === SET) && bySet.total > 6);
resetJsonCache();
const byId = await searchCollectionCatalogue({ q: "42402" }, fetchFor);
t("a product id matches", byId.hits.some((h) => h.id === "tcgcsv-42402" && h.kind === "single"));
t("search copy has no dash and no No data", !JSON.stringify(all).includes("No data") && !/[\u2014\u2013]/.test(JSON.stringify(all)));

function mainFold(s) {
  return String(s ?? "").toLowerCase().replace(/&/g, " and ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}
function mainProductCount(list, q) {
  const words = mainFold(q).split(" ").filter(Boolean);
  return list.filter((row) => {
    const hay = " " + mainFold(`${row[1] || ""} ${row[2] || ""} ${row[3] || ""}`) + " ";
    return words.every((w) => hay.includes(w));
  }).length;
}
const asExplore = lite.map((r) => ({
  kind: r[5], name: r[1], detail: r[2], num: r[3],
  source: "TCGplayer market", date: "2026-12-03", dateKind: "prices",
  href: (r[5] === "sealed" ? "/p/" : "/c/") + r[0], price: r[6],
}));
const main151 = mainProductCount(lite, "151");
const view151 = exploreView(asExplore, { q: "151" });
const viewIds = [];
for (let p = 1; p <= view151.pages; p++) viewIds.push(...exploreView(asExplore, { q: "151", page: p }).rows.map((r) => r.href));
t("151 explore count equals the main name set and number count", view151.total === main151 && main151 > 6 && viewIds.length === main151 && !viewIds.some((href) => href.includes("tcgcsv-219151")));
t("151 collection count skips the id-only row", all.total === main151 && page2.total === main151 && ![...all.hits, ...page2.hits].some((h) => h.id === "tcgcsv-219151"));
const fullId = exploreView(asExplore, { q: "tcgcsv-219151" });
const numId = exploreView(asExplore, { q: "219151" });
t("exploreView returns that product for the full id and the numeric id", fullId.total === 1 && fullId.rows[0].href === "/c/tcgcsv-219151" && numId.total === 1 && numId.rows[0].href === "/c/tcgcsv-219151");
t("a shorter digit run is not an id match", exploreView(asExplore, { q: "21915" }).total === 0);
const idFirst = exploreView([
  { kind: "single", name: "219151", detail: "Other", num: "", source: "TCGplayer market", date: "2026-12-03", dateKind: "prices", href: "/c/tcgcsv-1", price: 3 },
  { kind: "single", name: "Lightning Energy", detail: "Battle Academy", num: "3", source: "TCGplayer market", date: "2026-12-03", dateKind: "prices", href: "/c/tcgcsv-219151", price: 1 },
], { q: "219151" });
t("an exact id hit is listed first", idFirst.total === 2 && idFirst.rows[0].href === "/c/tcgcsv-219151");
resetJsonCache();
const catFull = await searchCollectionCatalogue({ q: "tcgcsv-219151" }, fetchFor);
resetJsonCache();
const catNum = await searchCollectionCatalogue({ q: "219151" }, fetchFor);
t("collection search returns that product for the full id and the numeric id", catFull.total === 1 && catFull.hits[0].id === "tcgcsv-219151" && catNum.total === 1 && catNum.hits[0].id === "tcgcsv-219151");

const page = renderCollection("");
t("the add filter defaults to All and the search route is on the page", page.includes('id="show-all"') && page.includes('aria-pressed="true">All') && page.includes("/api/collection/search") && page.includes('id="show-sealed"') && !page.includes("catalogue.filter(function(row){ return String(row.name"));
t("collection search page has no em dash", !/[\u2014\u2013]/.test(page));

resetJsonCache();
const httpRes = await handleCollectionSearch(new Request("https://catchemtcg.com/api/collection/search?q=151&show=sealed"), fetchFor);
const body = await httpRes.json();
t("the route pages sealed hits", httpRes.status === 200 && body.ok === true && body.kind === "sealed" && body.hits.every((h) => h.kind === "sealed") && body.total === sealed.total);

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
  const list = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium", ...found].filter(Boolean);
  return list.find((p) => existsSync(p) && statSync(p).isFile()) || "";
}
async function loadChromium() {
  try { return (await import("playwright-core")).chromium; } catch { /* next */ }
  const require = createRequire("/workspace/package.json");
  try { return require("playwright-core").chromium; } catch { return null; }
}

const chromium = await loadChromium();
const exe = chromePath();
t("a browser driver and Chrome are on this machine", Boolean(chromium) && Boolean(exe));
if (chromium && exe) {
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    if (url.pathname === "/api/collection/search") {
      resetJsonCache();
      const out = await handleCollectionSearch(new Request("https://catchemtcg.com" + url.pathname + url.search), fetchFor);
      const text = await out.text();
      res.writeHead(out.status, { "content-type": "application/json; charset=utf-8" });
      res.end(text);
      return;
    }
    if (url.pathname === "/api/session") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ signedIn: false }));
      return;
    }
    if (url.pathname === "/data/feed/catalogue.json") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ cards: {} }));
      return;
    }
    if (url.pathname.startsWith("/api/card-img") || url.pathname.startsWith("/data/cutouts/")) {
      res.writeHead(200, { "content-type": "image/png" });
      res.end(png);
      return;
    }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(page);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port;
  const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
  mkdirSync(new URL("../screenshots/", import.meta.url), { recursive: true });
  const shotDir = new URL("../screenshots/", import.meta.url);
  for (const width of [390, 1280]) {
    const view = await browser.newPage({ viewport: { width, height: 844 } });
    const errors = [];
    view.on("pageerror", (err) => errors.push(String(err)));
    await view.goto(base + "/collection", { waitUntil: "load" });
    await view.locator("#add-form").scrollIntoViewIfNeeded();
    const emptyWide = await view.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
    await view.screenshot({ path: new URL("032-add-" + width + "-empty.png", shotDir).pathname });
    await view.fill("#q", "151");
    await view.waitForFunction(() => /results$/.test(document.getElementById("hit-count").textContent || ""));
    const both = await view.evaluate(() => {
      const tags = [...document.querySelectorAll("#hits .hit-tag")].map((el) => el.textContent);
      return tags.includes("Single") && tags.includes("Sealed");
    });
    const pictured = await view.evaluate(() => [...document.querySelectorAll("#hits button.hit")].every((btn) => btn.querySelector("img.hit-photo, .hit-ph")));
    await view.screenshot({ path: new URL("032-add-" + width + "-151.png", shotDir).pathname });
    await view.click("#show-sealed");
    await view.waitForFunction(() => {
      const tags = [...document.querySelectorAll("#hits .hit-tag")];
      return tags.length > 0 && tags.every((el) => el.textContent === "Sealed");
    });
    const sealedCount = await view.locator("#hit-count").textContent();
    await view.screenshot({ path: new URL("032-add-" + width + "-sealed.png", shotDir).pathname });
    await view.click("#hits button.hit");
    await view.waitForFunction(() => !document.getElementById("picked").hidden);
    const condHidden = await view.locator("#cond-label").isHidden();
    const wide = await view.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
    await view.screenshot({ path: new URL("032-add-" + width + "-picked.png", shotDir).pathname });
    t(width + " empty, 151, sealed and a picked hit stay in the viewport", emptyWide && both && pictured && /results/.test(sealedCount || "") && condHidden && wide && errors.length === 0);
    if (errors.length) console.log(width, errors);
    await view.close();
  }
  await browser.close();
  server.close();
  for (const name of ["032-add-390-empty.png", "032-add-390-151.png", "032-add-390-sealed.png", "032-add-390-picked.png", "032-add-1280-empty.png", "032-add-1280-151.png", "032-add-1280-sealed.png", "032-add-1280-picked.png"]) {
    t("screenshot " + name, existsSync(new URL("../screenshots/" + name, import.meta.url)));
  }
}

if (fail) process.exit(1);
console.log("collection-search ok");
