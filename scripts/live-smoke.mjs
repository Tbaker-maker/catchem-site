// Live smoke check: load the real site in headless browsers and fail on anything a visitor would see broken.
//   node scripts/live-smoke.mjs                 (BASE=https://catchemtcg.com by default)
//   BASE=http://localhost:8787 node scripts/live-smoke.mjs
// Fails on: any request that errors or returns 4xx/5xx, console errors, page errors, broken images,
// data sections with too few items, and a home page that cannot scroll back to the top.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const BASE = (process.env.BASE || "https://catchemtcg.com").replace(/\/$/, "");
const require = createRequire(import.meta.url);
function loadPlaywright() {
  for (const spec of [process.env.PLAYWRIGHT_MODULE, "playwright", "playwright-core", "/workspace/node_modules/playwright-core"]) {
    if (!spec) continue;
    try { return require(spec); } catch { /* next */ }
  }
  throw new Error("playwright is not installed (npm i --no-save playwright)");
}
const pw = loadPlaywright();

// min = how many of `sel` must exist, so an empty list or grid fails.
export const PAGES = [
  { path: "/", checks: [{ sel: ".hero h1", min: 1 }, { sel: ".home-feat img", min: 5 }, { sel: ".hero-search input", min: 1 }], scrollTop: true },
  { path: "/feed", checks: [{ sel: ".fv-link", min: 3 }] },
  // Every Feed tab must draw rows and never the empty line.
  ...["facts", "movers", "reads", "releases", "news"].map((v) => ({
    path: "/feed?v=" + v,
    checks: [{ sel: ".fv-list .fv-card, .fv-list .fv-mover", min: 1 }, { sel: ".fv-empty", max: 0 }],
  })),
  { path: "/heatmap", checks: [{ sel: ".bv-cell", min: 100 }, { sel: ".bv-row", min: 10 }] },
  { path: "/rip", checks: [{ sel: ".rip-row", min: 10 }, { sel: '.rip-row a.rip-id[href^="/p/"]', min: 10 }] },
  { path: "/explore", checks: [{ sel: ".ex-row", min: 5 }] },
  { path: "/collection", checks: [{ sel: ".empty-cta, .rowcard", min: 1 }] },
];
const ENVS = [
  { name: "chromium-desktop-1280", browser: "chromium", ctx: { viewport: { width: 1280, height: 800 } } },
  { name: "webkit-iphone13", browser: "webkit", device: "iPhone 13" },
];

async function scanPage(ctx, spec) {
  const problems = [];
  const page = await ctx.newPage();
  const seen = new Set();
  const add = (m) => { if (!seen.has(m)) { seen.add(m); problems.push(m); } };
  // A card with no photo upstream (the image proxy answers 404) is reported but does not fail the check.
  const noPhoto = new Set();
  let consoleErrors = 0;
  const isNoPhoto = (u) => u.includes("/api/card-img");
  page.on("response", (r) => {
    if (r.status() < 400) return;
    if (r.status() === 404 && isNoPhoto(r.url())) { if (!noPhoto.has(r.url())) { noPhoto.add(r.url()); console.log(`       note: no card photo upstream ${r.url().slice(0, 120)}`); } return; }
    add(`HTTP ${r.status()} ${r.url().slice(0, 150)}`);
  });
  page.on("requestfailed", (r) => add(`request failed (${r.failure()?.errorText}) ${r.url().slice(0, 150)}`));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const t = m.text();
    if (t.startsWith("Failed to load resource") && ++consoleErrors <= noPhoto.size) return; // that is the no-photo 404 above
    add(`console error: ${t.slice(0, 200)}`);
  });
  page.on("pageerror", (e) => add(`page error: ${String(e).slice(0, 200)}`));
  try {
    await page.goto(BASE + spec.path, { waitUntil: "load", timeout: 30000 });
    // Walk the whole page so lazy images and lazy sections load.
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < Math.min(height, 150000); y += 700) { await page.evaluate((v) => window.scrollTo({ top: v, behavior: "instant" }), y); await page.waitForTimeout(60); }
    // Lazy images in sideways strips or hidden panels never get scrolled into view, so load them all.
    await page.evaluate(() => document.querySelectorAll("img[loading=lazy]").forEach((i) => { i.loading = "eager"; }));
    await page.waitForTimeout(1200);
    const deadline = Date.now() + 20000;
    let pending = 1;
    while (pending && Date.now() < deadline) {
      pending = await page.evaluate(() => [...document.images].filter((i) => i.getAttribute("src") && !i.complete).length);
      if (pending) await page.waitForTimeout(250);
    }
    const info = await page.evaluate(() => ({
      broken: [...document.images].filter((i) => i.getAttribute("src") && (!i.complete || i.naturalWidth === 0)).map((i) => (i.currentSrc || i.src).slice(0, 150)),
    }));
    for (const b of info.broken) if (!isNoPhoto(b)) add(`image did not load: ${b}`);
    for (const c of spec.checks) {
      const n = await page.evaluate((s) => document.querySelectorAll(s).length, c.sel);
      if (c.min != null && n < c.min) add(`empty section: ${c.sel} has ${n}, needs at least ${c.min}`);
      if (c.max != null && n > c.max) add(`unexpected: ${c.sel} has ${n}, needs at most ${c.max}`);
    }
    if (spec.scrollTop) {
      await page.evaluate(() => window.scrollTo({ top: 1e6, behavior: "instant" }));
      await page.waitForTimeout(800);
      const from = await page.evaluate(() => Math.round(scrollY));
      await page.evaluate(() => window.scrollTo(0, 0));
      let y = from, until = Date.now() + 5000;
      while (y !== 0 && Date.now() < until) { await page.waitForTimeout(250); y = await page.evaluate(() => Math.round(scrollY)); }
      if (from < 300) add(`home page is too short to test scrolling (${from}px)`);
      else if (y !== 0) add(`cannot scroll back to the top: stopped at ${y}px after starting at ${from}px`);
      const hdr = await page.evaluate(() => { const r = document.querySelector(".site-bar")?.getBoundingClientRect(); return r ? Math.round(r.top) : null; });
      if (hdr !== 0) add(`header is not at the top after scrolling up (top=${hdr})`);
    }
  } catch (e) {
    add(`navigation failed: ${String(e).slice(0, 200)}`);
  }
  await page.close();
  return problems;
}

export async function run() {
  let failures = 0;
  for (const env of ENVS) {
    const opts = { args: env.browser === "chromium" ? ["--no-sandbox"] : [] };
    const exe = env.browser === "chromium" ? process.env.CHROMIUM_PATH : process.env.WEBKIT_PATH; // optional, for machines with a browser already installed
    if (exe) opts.executablePath = exe;
    const browser = await pw[env.browser].launch(opts);
    const ctx = await browser.newContext(env.device ? { ...pw.devices[env.device] } : env.ctx);
    for (const spec of PAGES.filter((p) => !process.env.ONLY || p.path.includes(process.env.ONLY))) {
      const problems = await scanPage(ctx, spec);
      failures += problems.length;
      console.log(`${problems.length ? "FAIL" : "ok  "} ${env.name} ${spec.path}`);
      for (const p of problems) console.log("       " + p);
    }
    await browser.close();
  }
  console.log(failures ? `\nlive smoke: ${failures} problem(s) on ${BASE}` : `\nlive smoke ok on ${BASE}`);
  return failures;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const attempts = Number(process.env.SMOKE_ATTEMPTS || 3);
  let n = 1;
  for (;;) {
    const f = await run();
    if (!f) process.exit(0);
    if (n >= attempts) process.exit(1);
    console.log(`retrying in 45s (attempt ${n + 1} of ${attempts}) in case the deploy is still rolling out`);
    await new Promise((r) => setTimeout(r, 45000));
    n++;
  }
}
