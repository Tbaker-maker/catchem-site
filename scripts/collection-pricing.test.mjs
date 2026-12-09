// Stage 1, Collection single-source pricing. A stored holding keeps the price
// from the day it was added. The /api/me payload must re-price it against the
// current price file, so Total, Top movers and Saved all read the same current
// value and the same date, and a reload returns the identical total.
// Fixture rows only; the price file below is the only price source.
import http from "node:http";
import { existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { signSession } from "../src/quota.mjs";
import { resetJsonCache } from "../src/data.mjs";
import { handleMe, handleSmartCollection, renderCollection } from "../src/member.mjs";

let fail = 0;
const t = (name, ok, detail) => {
  console.log((ok ? "ok   " : "FAIL ") + name);
  if (!ok) {
    fail++;
    console.log("::error::collection-pricing " + name + (detail ? " " + detail : ""));
  }
};

const PRICE_DAY = "2026-12-08";
const STALE_DAY = "2026-12-02";

const bucket73 = JSON.stringify([
  {
    id: "tcgcsv-223073", name: "Charizard VMAX (Secret)", kind: "single", price: 160.33, asOf: PRICE_DAY,
    hist: [["2026-09-09", 140], ["2026-11-08", 150], ["2026-12-01", 145], ["2026-12-08", 160.33]],
  },
]);
const bucket99 = JSON.stringify([
  {
    id: "tcgcsv-712099", name: "Champion's Path Elite Trainer Box", kind: "sealed", price: 20.5, asOf: PRICE_DAY,
    hist: [["2026-12-01", 20], ["2026-12-08", 20.5]],
  },
]);
const FILES = {
  "counts.json": { asOf: PRICE_DAY, source: "TCGplayer market", updatedAt: "2026-12-08T08:00:00Z" },
  "search-lite.json": [["tcgcsv-223073", "Charizard VMAX (Secret)", "Champion's Path", "093/073", "", "single", 160.33]],
  "listings-counted.json": { asOf: PRICE_DAY, products: [{ id: "tcgcsv-712099", listingsCounted: { n: 87, date: "2026-12-07", prev: { n: 85, date: "2026-12-06" } } }] },
  "catalogue-images.json": { images: {} },
  "buckets/73.json": bucket73,
  "buckets/99.json": bucket99,
};
const dataFetch = async (url) => {
  const rel = (String(url).split("/research/assets/public/")[1] || "").split("?")[0];
  if (Object.prototype.hasOwnProperty.call(FILES, rel)) {
    const body = FILES[rel];
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  }
  return new Response("no", { status: 404 });
};
globalThis.fetch = dataFetch;

function mem() {
  const box = new Map();
  return {
    async get(key, type) {
      if (!box.has(key)) return null;
      const value = box.get(key);
      return type === "json" ? JSON.parse(value) : value;
    },
    async put(key, value) { box.set(key, String(value)); },
    async delete(key) { box.delete(key); },
  };
}

const STALE = [
  { id: "tcgcsv-223073", name: "Charizard VMAX (Secret)", kind: "single", condition: "NM", qty: 1, price: 165.47, asOf: STALE_DAY, source: "TCGplayer market price", change7: 99, change30: 99, change90: 99, listings: null, listingsAsOf: "", set: "Champion's Path", setSlug: "", num: "093/073", href: "/c/tcgcsv-223073" },
  { id: "tcgcsv-712099", name: "Champion's Path Elite Trainer Box", kind: "sealed", condition: null, qty: 2, price: 10, asOf: STALE_DAY, source: "TCGplayer market price", change7: -50, change30: null, change90: null, listings: 3, listingsAsOf: STALE_DAY, set: "Champion's Path", setSlug: "", num: "", href: "/p/tcgcsv-712099" },
  { id: "tcgcsv-999999", name: "Ghost Card", kind: "single", condition: "NM", qty: 1, price: 50, asOf: STALE_DAY, source: "TCGplayer market price", change7: 5, change30: 5, change90: 5, listings: null, listingsAsOf: "", set: "Nowhere", setSlug: "", num: "", href: "/c/tcgcsv-999999" },
];

const secret = "collection-pricing-secret";
const store = mem();
await store.put("collection:d:7", JSON.stringify(STALE));
const env = { SESSION_SECRET: secret, FEED_KV: store };
const cookie = "ce_session=" + encodeURIComponent(await signSession({ sub: "d:7", premium: false, name: "Blu", avatar: "abc" }, secret));

resetJsonCache();
const first = await (await handleMe(new Request("https://catchemtcg.com/api/me", { headers: { cookie } }), env)).json();
const byId = Object.fromEntries((first.collection || []).map((row) => [row.id, row]));
t("payload carries the price file date", first.asOf === PRICE_DAY, "asOf=" + first.asOf);
t("saved row shows the price file value, not the snapshot", byId["tcgcsv-223073"]?.price === 160.33, "price=" + byId["tcgcsv-223073"]?.price);
t("saved row shows the price file date, not the add date", byId["tcgcsv-223073"]?.asOf === PRICE_DAY, "asOf=" + byId["tcgcsv-223073"]?.asOf);
t("moves are recomputed from the price history", byId["tcgcsv-223073"]?.change7 === 10.6 && byId["tcgcsv-223073"]?.change30 === 6.9 && byId["tcgcsv-223073"]?.change90 === 14.5,
  "c7=" + byId["tcgcsv-223073"]?.change7 + " c30=" + byId["tcgcsv-223073"]?.change30 + " c90=" + byId["tcgcsv-223073"]?.change90);
t("sealed row fills from the price buckets", byId["tcgcsv-712099"]?.price === 20.5 && byId["tcgcsv-712099"]?.change7 === 2.5, "price=" + byId["tcgcsv-712099"]?.price);
t("sealed listings come from the current listings file, with the product's own date", byId["tcgcsv-712099"]?.listings === 87 && byId["tcgcsv-712099"]?.listingsAsOf === "2026-12-07",
  "listings=" + byId["tcgcsv-712099"]?.listings + " at " + byId["tcgcsv-712099"]?.listingsAsOf);
t("a row the price file cannot price has no price and no date", byId["tcgcsv-999999"]?.price === null && byId["tcgcsv-999999"]?.asOf === "" && byId["tcgcsv-999999"]?.change7 === null,
  "price=" + byId["tcgcsv-999999"]?.price + " asOf=" + byId["tcgcsv-999999"]?.asOf);
t("summary is built from the same re-priced rows", first.summary?.value === 201.33 && first.summary?.n === 3 && first.summary?.priced === 2,
  "value=" + first.summary?.value + " n=" + first.summary?.n + " priced=" + first.summary?.priced);
t("top movers read the same value as saved items", first.summary?.top?.[0]?.id === "tcgcsv-223073" && first.summary?.top?.[0]?.price === 160.33,
  "top=" + JSON.stringify(first.summary?.top?.[0] || null));
t("the unpriced row is out of the total", first.summary?.windows?.d7?.n === 2 && first.summary?.windows?.d7?.base === 201.33,
  "d7=" + JSON.stringify(first.summary?.windows?.d7 || null));

const second = await (await handleMe(new Request("https://catchemtcg.com/api/me", { headers: { cookie } }), env)).json();
t("a reload returns the identical payload", JSON.stringify(second.collection) === JSON.stringify(first.collection) && JSON.stringify(second.summary) === JSON.stringify(first.summary));
const stored = JSON.parse(await store.get("collection:d:7"));
t("storage still holds the snapshot; only the read is re-priced", stored[0]?.price === 165.47 && stored[0]?.asOf === STALE_DAY);

const source = readFileSync(new URL("../src/member.mjs", import.meta.url), "utf8");
t("the client holds no second price source", !source.includes("withLivePrices") && !source.includes("paint.asked") && !source.includes("liveById"));
t("the Oct 28 sample fallback is gone", !source.includes("2026-10-28"));
const shell = renderCollection("");
t("the score line has a real empty state", shell.includes('id="score"') && shell.includes("Score lands with your Morning Brief") && !/[\u2014\u2013]/.test(shell));

// Browser pass: load /collection signed in and read Total, Top movers and
// Saved off the page, then reload and compare the total.
function chromePath() {
  const found = [];
  const root = "/opt/pw-browsers";
  const walk = (dir) => {
    let names = [];
    try { names = readdirSync(dir); } catch { return; }
    for (const name of names) {
      const path = join(dir, name);
      let st;
      try { st = statSync(path); } catch { continue; }
      if (st.isDirectory()) walk(path);
      else if (st.isFile() && (name === "chrome" || name.startsWith("chrome-headless"))) found.push(path);
    }
  };
  if (existsSync(root)) walk(root);
  const list = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium", ...found].filter(Boolean);
  return list.find((path) => existsSync(path) && statSync(path).isFile()) || "";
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
  const html = renderCollection("");
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    const bodyText = async () => {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      return Buffer.concat(chunks).toString();
    };
    if (url.pathname === "/api/session") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ signedIn: true, name: "Blu" }));
      return;
    }
    if (url.pathname === "/api/me") {
      const init = { method: req.method, headers: { cookie: req.headers.cookie || "", "content-type": "application/json" } };
      if (req.method === "POST") init.body = await bodyText();
      const out = await handleMe(new Request("https://catchemtcg.com/api/me", init), env);
      res.writeHead(out.status, { "content-type": "application/json; charset=utf-8" });
      res.end(await out.text());
      return;
    }
    if (url.pathname === "/api/collection/smart" && req.method === "POST") {
      const out = await handleSmartCollection(new Request("https://catchemtcg.com/api/collection/smart", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: await bodyText(),
      }));
      res.writeHead(out.status, { "content-type": "application/json; charset=utf-8" });
      res.end(await out.text());
      return;
    }
    if (url.pathname === "/data/feed/catalogue.json") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ asOf: PRICE_DAY, cards: {} }));
      return;
    }
    if (url.pathname === "/data/sets.json") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ sets: [] }));
      return;
    }
    if (url.pathname === "/data/catalogue-images.json" || url.pathname === "/data/search-lite.json" || url.pathname === "/data/counts.json") {
      const rel = url.pathname.slice("/data/".length);
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify(FILES[rel]));
      return;
    }
    if (url.pathname === "/api/card-img") {
      res.writeHead(200, { "content-type": "image/png" });
      res.end(png);
      return;
    }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(html);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port;
  const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addCookies([{ name: "ce_session", value: encodeURIComponent(await signSession({ sub: "d:7", premium: false, name: "Blu", avatar: "abc" }, secret)), url: base + "/" }]);
  const page = await context.newPage();
  const readSections = async () => page.evaluate(() => ({
    total: document.getElementById("total")?.textContent || "",
    movers: document.getElementById("movers")?.textContent || "",
    saved: document.getElementById("saved")?.textContent || "",
    score: document.getElementById("score")?.textContent || "",
  }));
  await page.goto(base + "/collection", { waitUntil: "load" });
  await page.waitForFunction(() => (document.getElementById("total")?.textContent || "").includes("$201.33"), null, { timeout: 8000 });
  const one = await readSections();
  t("page total is the price file total across priced items only", one.total.includes("$201.33") && one.total.includes("2 priced items") && one.total.includes("1 of 3 items has no price on file and is not in the total"), one.total);
  t("page movers show the price file value and date", one.movers.includes("Charizard VMAX") && one.movers.includes("+10.6%") && one.movers.includes("$160.33") && one.movers.includes("Dec 8"), one.movers);
  t("page saved shows the price file value and date", one.saved.includes("$160.33") && one.saved.includes("Dec 8") && one.saved.includes("Listings counted 87, Dec 7"), one.saved);
  t("page saved marks the unpriced row instead of showing its snapshot", one.saved.includes("Price not on file") && !one.saved.includes("$50.00"), one.saved);
  t("no stale snapshot value or date anywhere on the page", !one.total.includes("165.47") && !one.movers.includes("165.47") && !one.saved.includes("165.47") && !one.movers.includes("Dec 2") && !one.saved.includes("Dec 2"));
  t("the score line is never a blank pill", one.score.trim().length > 0, "score=" + JSON.stringify(one.score));
  await page.reload({ waitUntil: "load" });
  await page.waitForFunction(() => (document.getElementById("total")?.textContent || "").includes("$201.33"), null, { timeout: 8000 });
  const two = await readSections();
  t("a page reload produces the identical total", two.total === one.total, "first=" + one.total + " second=" + two.total);
  await browser.close();
  server.close();
}

if (fail) process.exit(1);
console.log("collection-pricing: all ok");
