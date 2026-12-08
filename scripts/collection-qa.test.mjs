// Round 44 follow-up: missing art, set gaps, Show more, and goal buttons.
// Fixture rows only. No price API calls.
import http from "node:http";
import { existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { resetJsonCache } from "../src/data.mjs";
import { handleCollectionSearch, handleSmartCollection, renderCollection } from "../src/member.mjs";
import { searchCollectionCatalogue } from "../src/collection-search.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

const SET = "SV: Scarlet & Violet 151";
const row = (id, name, set, num, kind, price) => [id, name, set, num, "", kind, price];
const lite = [];
for (let i = 1; i <= 30; i++) lite.push(row("tcgcsv-" + (10000 + i), "Card " + i, SET, i + "/165", "single", 3 + i));
for (let i = 1; i <= 25; i++) lite.push(row("tcgcsv-" + (20000 + i), "151 Box " + i, SET, "", "sealed", 20 + i));
lite.push(row("tcgcsv-637592", "Mew ex - 151/165 - 2024 (Evan Pavelski)", "World Championship Decks", "151/165", "single", 4));
const files = {
  "counts.json": { asOf: "2026-12-03", source: "TCGplayer market", updatedAt: "2026-12-03T00:00:00Z" },
  "search-lite.json": lite,
  "catalogue-images.json": { images: {} },
  "sealed-cutouts.json": { products: [] },
};
const fetchFor = (url) => {
  const rel = (String(url).split("/public/")[1] || "").split("?")[0];
  if (files[rel]) return Promise.resolve({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(files[rel])), text: async () => JSON.stringify(files[rel]) });
  return Promise.resolve({ ok: false, status: 404, json: async () => null, text: async () => "" });
};

const setDoc = {
  slug: "sv-scarlet-and-violet-151",
  name: SET,
  asOf: "2026-12-03",
  source: "TCGplayer market",
  items: [
    { id: "tcgcsv-1", name: "Bulbasaur", kind: "single", price: 1.25 },
    { id: "tcgcsv-2", name: "Ivysaur", kind: "single", price: 2.5 },
  ],
};
const smartRes = await handleSmartCollection(new Request("https://catchemtcg.com/api/collection/smart", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ focusSet: "sv-scarlet-and-violet-151", holdings: [], setDocs: [setDoc] }),
}));
const smartBody = await smartRes.json();
t("the focus slug reaches the gap panel", smartRes.status === 200 && smartBody.focusSet && smartBody.focusSet.slug === "sv-scarlet-and-violet-151" && smartBody.focusSet.singles && smartBody.focusSet.singles.missing === 2);

resetJsonCache();
const denied = await searchCollectionCatalogue({ q: "639446" }, async (url) => {
  const rel = (String(url).split("/public/")[1] || "").split("?")[0];
  const doc = rel === "search-lite.json"
    ? [row("tcgcsv-639446", "Denied Photo", "Other", "", "single", 1)]
    : files[rel];
  if (!doc) return { ok: false, status: 404, json: async () => null, text: async () => "" };
  return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(doc)), text: async () => JSON.stringify(doc) };
});
t("a known missing photo is a placeholder, not a proxy url", denied.total === 1 && denied.hits[0].placeholder === true && !denied.hits[0].image);

resetJsonCache();
const proxy = await searchCollectionCatalogue({ q: "637592" }, fetchFor);
t("an unverified proxy url is still sent for the client to swap", proxy.hits.some((h) => h.id === "tcgcsv-637592" && h.image === "/api/card-img?pid=637592"));
t("a championship hit keeps the full name and the printed number", proxy.hits.some((h) => h.id === "tcgcsv-637592" && h.name === "Mew ex - 151/165 - 2024 (Evan Pavelski)" && h.num === "151/165" && h.set === "World Championship Decks"));

const pageHtml = renderCollection("");
t("goal buttons and a failed image have a designed fallback", pageHtml.includes("catchemHitMiss") && pageHtml.includes(".mem .goal-row button{") && pageHtml.includes(".mem button[hidden]{display:none !important}") && pageHtml.includes("background:var(--paper)") && !/[\u2014\u2013]/.test(pageHtml));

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
    if (url.pathname === "/api/collection/search") {
      resetJsonCache();
      const out = await handleCollectionSearch(new Request("https://catchemtcg.com" + url.pathname + url.search), fetchFor);
      const text = await out.text();
      res.writeHead(out.status, { "content-type": "application/json; charset=utf-8" });
      res.end(text);
      return;
    }
    if (url.pathname === "/api/collection/smart" && req.method === "POST") {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const out = await handleSmartCollection(new Request("https://catchemtcg.com/api/collection/smart", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: Buffer.concat(chunks).toString(),
      }));
      const text = await out.text();
      res.writeHead(out.status, { "content-type": "application/json; charset=utf-8" });
      res.end(text);
      return;
    }
    if (url.pathname === "/data/sets/sv-scarlet-and-violet-151.json") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify(setDoc));
      return;
    }
    if (url.pathname === "/api/card-img") {
      if (url.searchParams.get("pid") === "637592") {
        res.writeHead(404, { "content-type": "text/plain" });
        res.end("Not found");
        return;
      }
      res.writeHead(200, { "content-type": "image/png" });
      res.end(png);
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
    if (url.pathname === "/data/sets.json") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ sets: [] }));
      return;
    }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(html);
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
    await view.goto(base + "/collection?set=sv-scarlet-and-violet-151", { waitUntil: "load" });
    await view.waitForFunction(() => {
      const body = document.getElementById("focus-body");
      const text = body ? body.textContent || "" : "";
      return text.includes("Bulbasaur") && !/Loading set gaps/.test(text) && body.querySelector(".hit-ph, img.hit-photo");
    }, null, { timeout: 5000 });
    const wideGaps = await view.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
    await view.locator("#focus-set").scrollIntoViewIfNeeded();
    await view.screenshot({ path: new URL("032b-" + width + "-gaps.png", shotDir).pathname });
    const goals = await view.evaluate(() => [...document.querySelectorAll("[data-goal]")].map((btn) => ({
      pressed: btn.getAttribute("aria-pressed") === "true",
      bg: getComputedStyle(btn).backgroundColor,
      border: getComputedStyle(btn).borderTopColor,
    })));
    const pressed = goals.filter((g) => g.pressed);
    const idle = goals.filter((g) => !g.pressed);
    const goalsOk = pressed.length === 1 && pressed[0].bg === "rgb(255, 210, 63)" && idle.length === 2 && idle.every((g) => g.bg === "rgb(247, 245, 240)" && g.border === "rgb(22, 22, 22)");
    await view.fill("#q", "Pavelski");
    await view.waitForFunction(() => {
      const hit = document.querySelector("#hits button.hit");
      return hit && hit.querySelector(".hit-ph") && !hit.querySelector("img");
    });
    const ident = await view.locator("#hits .hit-name").first().innerText();
    const named = ident.includes("Mew ex - 151/165 - 2024 (Evan Pavelski)") && ident.includes("151/165") && ident.includes("World Championship Decks") && ident.includes("$4.00");
    await view.locator("#hits").scrollIntoViewIfNeeded();
    await view.screenshot({ path: new URL("032b-" + width + "-art.png", shotDir).pathname });
    await view.fill("#q", "151");
    await view.waitForFunction(() => document.querySelectorAll("#hits button.hit").length === 25 && !document.getElementById("hit-more").hidden);
    await view.locator("#hit-more").click();
    await view.waitForFunction(() => document.querySelectorAll("#hits button.hit").length === 50 && document.getElementById("show-all").getAttribute("aria-pressed") === "true");
    await view.locator("#hit-more").scrollIntoViewIfNeeded();
    await view.screenshot({ path: new URL("032b-" + width + "-more.png", shotDir).pathname });
    await view.click("#show-sealed");
    await view.waitForFunction(() => {
      const tags = [...document.querySelectorAll("#hits .hit-tag")];
      const more = document.getElementById("hit-more");
      return tags.length === 25 && tags.every((el) => el.textContent === "Sealed") && more.hidden;
    });
    const wide = await view.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
    t(width + " gaps, art, paging and goals", wideGaps && goalsOk && wide && named && errors.length === 0);
    if (errors.length) console.log(width, errors);
    await view.close();
  }
  await browser.close();
  server.close();
  for (const name of ["032b-390-gaps.png", "032b-390-art.png", "032b-390-more.png", "032b-1280-gaps.png", "032b-1280-art.png", "032b-1280-more.png"]) {
    t("screenshot " + name, existsSync(new URL("../screenshots/" + name, import.meta.url)));
  }
}

if (fail) process.exit(1);
console.log("collection-qa ok");
