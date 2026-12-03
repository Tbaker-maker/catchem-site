// Previous and Next on the Top Feed still step after the view switcher replaced the filter row.
// Real client script in headless Chrome. Fixture rows only, no network.
import http from "node:http";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { renderFeed } from "../src/ui.mjs";

let fail = 0;
const t = (name, ok) => {
  console.log((ok ? "ok   " : "FAIL ") + name);
  if (!ok) fail++;
};

async function loadChromium() {
  try {
    return (await import("playwright-core")).chromium;
  } catch {
    const root = process.env.PLAYWRIGHT_ROOT || "/workspace/package.json";
    const require = createRequire(root);
    for (const name of ["playwright-core", "playwright"]) {
      try {
        return require(name).chromium;
      } catch {
        // try the next package name
      }
    }
  }
  return null;
}

function chromePath() {
  const list = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(Boolean);
  return list.find((p) => existsSync(p)) || "";
}

const asOf = "2026-12-02";
const day = (n) => "2026-11-" + String(20 + n);
const reads = ["a", "b", "c", "d"].map((k, i) => ({
  id: "move-tcgcsv-" + (100 + i) + "-7",
  sku: "tcgcsv-" + (100 + i),
  kind: "single",
  readKind: "single",
  name: "Fixture Card " + k.toUpperCase(),
  set: "Fixture Set " + (i + 1),
  number: String(i + 1),
  headline: "Fixture Card " + k.toUpperCase() + " went from $10.00 on " + day(1) + " to $" + (11 + i) + ".00 on " + asOf + ".",
  path: "Fixture Card " + k.toUpperCase() + " went from $10.00 to $" + (11 + i) + ".00.",
  price: 11 + i,
  changePct: 10 + i,
  windowDays: 7,
  asOf,
}));
const factRow = { id: "fx-1", view: "facts", headline: "A fixture fact.", path: "The file names 19 cards.", source: "Fixture", priceAsOf: asOf };
const bundle = {
  asOf,
  views: {
    top: { count: reads.length, asOf, ship: true },
    facts: { count: 1, asOf, ship: true },
  },
  reads: reads.concat([factRow]),
};
const browse = { unfiltered: reads.map((r) => r.id), ranked: reads.map((r) => r.id), filters: {} };

function serve() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    const send = (code, type, body) => { res.writeHead(code, { "content-type": type }); res.end(body); };
    if (url.pathname === "/feed") {
      const html = renderFeed(bundle, "", "Updated", { view: url.searchParams.get("v") || "" });
      return send(200, "text/html; charset=utf-8", "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Feed</title></head><body>" + html + "</body></html>");
    }
    if (url.pathname === "/data/feed/meta.json") return send(200, "application/json", JSON.stringify({ sets: [] }));
    if (url.pathname === "/data/feed/browse.json") return send(200, "application/json", JSON.stringify(browse));
    return send(404, "text/plain", "");
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

const chromium = await loadChromium();
const exe = chromePath();
t("a browser driver and Chrome are on this machine", Boolean(chromium) && Boolean(exe));
if (!chromium || !exe) {
  console.log("FAIL install playwright-core and set CHROME_PATH");
  process.exit(1);
}

const server = await serve();
const base = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });

const firstId = (page) => page.evaluate(() => {
  const card = document.querySelector("#feed-one article.feed-card");
  return card ? card.textContent.replace(/\s+/g, " ").trim().slice(0, 60) : "";
});

async function waitCard(page) {
  await page.waitForSelector("#feed-one article.feed-card", { timeout: 8000 });
  await page.waitForTimeout(600);
}

async function stepped(page, action) {
  const before = await firstId(page);
  await action();
  await page.waitForTimeout(1200);
  return { before, after: await firstId(page) };
}

try {
  for (const [w, h] of [[390, 844], [1280, 800]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base + "/feed", { waitUntil: "load" });
    await waitCard(page);
    const start = await firstId(page);
    t(w + ": Top shows a read card", start.includes("Fixture Card"));
    const next = await stepped(page, () => page.click("[aria-label=Next]"));
    t(w + ": Next moves to a different read", next.before !== next.after && next.after.includes("Fixture Card"));
    const prev = await stepped(page, () => page.click("[aria-label=Previous]"));
    t(w + ": Previous moves back", prev.after === start);
    const right = await stepped(page, () => page.keyboard.press("ArrowRight"));
    t(w + ": ArrowRight steps", right.before !== right.after);
    const left = await stepped(page, () => page.keyboard.press("ArrowLeft"));
    t(w + ": ArrowLeft steps back", left.after === start);
    t(w + ": no script error on Top", errors.length === 0);
    await page.close();

    const locked = await browser.newPage({ viewport: { width: w, height: h } });
    const lockErrors = [];
    locked.on("pageerror", (e) => lockErrors.push(e.message));
    await locked.goto(base + "/feed?v=facts", { waitUntil: "load" });
    await locked.waitForSelector("#feed-one[data-view-lock=facts] .fv-card", { timeout: 8000 });
    await locked.waitForTimeout(600);
    const listBefore = await locked.evaluate(() => document.getElementById("feed-one").innerHTML);
    await locked.click("[aria-label=Next]").catch(() => {});
    await locked.keyboard.press("ArrowRight");
    await locked.waitForTimeout(1000);
    const listAfter = await locked.evaluate(() => document.getElementById("feed-one").innerHTML);
    t(w + ": a locked named view keeps its own list when stepped", listBefore === listAfter && listAfter.includes("A fixture fact."));
    t(w + ": no script error on a locked view", lockErrors.length === 0);
    await locked.close();
  }
} finally {
  await browser.close();
  server.close();
}

if (fail) {
  console.log(fail + " failed");
  process.exit(1);
}
console.log("feed-step: all ok");
