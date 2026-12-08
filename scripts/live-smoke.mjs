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
  // Home tools: five .home-feat sections, each with a preview in its .shot box. Four previews are screenshots;
  // the Feed preview is live HTML (.feed-preview, Biz #036, because the old feed.jpg had a baked date).
  { path: "/", checks: [
    { sel: ".hero h1", min: 1 },
    { sel: ".home-feat", min: 5 },
    { sel: ".home-feat .shot img, .home-feat .shot .feed-preview", min: 5 },
    { sel: ".home-feat", each: ".shot img, .shot .feed-preview" },
    { sel: ".hero-search input", min: 1 },
  ], scrollTop: true },
  { path: "/feed", checks: [{ sel: ".fv-link", min: 3 }] },
  // Every Feed tab must draw rows and never the empty line.
  ...["facts", "movers", "reads", "releases", "news"].map((v) => ({
    path: "/feed?v=" + v,
    checks: [{ sel: ".fv-list .fv-card, .fv-list .fv-mover", min: 1 }, { sel: ".fv-empty", max: 0 }],
  })),
  // Heatmap: one header, names wrap instead of ellipsis, only the first rows fetch their picture right away.
  { path: "/heatmap", checks: [{ sel: ".bv-cell", min: 100 }, { sel: ".bv-row", min: 10 }, { sel: ".bv-band", min: 1, max: 1 }, { sel: ".bv-copy strong", min: 10, style: ["text-overflow", "ellipsis"] }, { sel: ".bv-stage img:not([loading=lazy])", max: 8, early: true }] },
  // Rip value: each name opens its product page.
  { path: "/rip", checks: [{ sel: ".rip-row", min: 10 }, { sel: '.rip-row a.rip-id[href^="/p/"]', min: 10 }, { sel: ".rip-row img:not([loading=lazy])", max: 6, early: true }] },
  { path: "/explore", checks: [{ sel: ".ex-row", min: 5 }] },
  { path: "/collection", checks: [{ sel: ".empty-cta, .rowcard", min: 1 }] },
  // A set page names the set in its h1.
  { path: "/sets/sv-shrouded-fable", checks: [{ sel: "h1#title", min: 1, textNot: ["Set", ""] }] },
  // Releases: a photo or a labeled box on every release, never a set-logo placeholder tile.
  { path: "/releases", checks: [{ sel: ".rel", min: 1 }, { sel: ".rel-pic", min: 1 }, { sel: '.rel img[src$="/logo.png"]', max: 0 }] },
  // Status: public summary only, and noindex.
  { path: "/status", checks: [{ sel: ".lights li", min: 1 }, { sel: 'meta[name="robots"][content*="noindex"]', min: 1 }], bodyNot: [/PPT/, /Missing price days/, /catchem-data-private/, /Client errors/, /\.jsonl?\b/, /Pictures with the TCGplayer photo/] },
  // Post Office stays a Closed Beta page, not a working tool.
  { path: "/post-office", checks: [{ sel: "main .po-beta", min: 1 }], bodyNot: [/Coming soon/], bodyHas: [/Closed Beta/, /not open to the public/] },
  // Sealed product page: the premium pill is readable.
  { path: "/p/tcgcsv-709035", checks: [{ sel: "h1", min: 1 }, { sel: ".prem-flag", min: 1, contrast: 4.5 }] },
];
const ENVS = [
  { name: "chromium-desktop-1280", browser: "chromium", ctx: { viewport: { width: 1280, height: 800 } } },
  { name: "webkit-iphone13", browser: "webkit", device: "iPhone 13" },
  { name: "webkit-ipad-820", browser: "webkit", device: "iPad (gen 7)", viewport: { width: 820, height: 1180 } },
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
    // Checks that must run before the walk below turns every lazy image eager.
    for (const c of spec.checks.filter((x) => x.early)) {
      const n = await page.evaluate((sl) => document.querySelectorAll(sl).length, c.sel);
      if (c.max != null && n > c.max) add(`unexpected: ${c.sel} has ${n}, needs at most ${c.max}`);
    }
    // Walk the whole page so lazy images and lazy sections load.
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < Math.min(height, 150000); y += 700) { await page.evaluate((v) => window.scrollTo({ top: v, behavior: "instant" }), y); await page.waitForTimeout(60); }
    // Lazy images in sideways strips or hidden panels never get scrolled into view, so load them all.
    await page.evaluate(() => document.querySelectorAll("img[loading=lazy]").forEach((i) => { i.loading = "eager"; }));
    await page.waitForTimeout(1200);
    const deadline = Date.now() + 20000;
    let pending = 1;
    while (pending && Date.now() < deadline) {
      // The feed draws some sections after the walk, so their lazy images appear late: make each new one eager.
      pending = await page.evaluate(() => { document.querySelectorAll("img[loading=lazy]").forEach((i) => { i.loading = "eager"; }); return [...document.images].filter((i) => i.getAttribute("src") && !i.complete).length; });
      if (pending) await page.waitForTimeout(250);
    }
    const info = await page.evaluate(() => ({
      broken: [...document.images].filter((i) => i.getAttribute("src") && (!i.complete || i.naturalWidth === 0)).map((i) => (i.currentSrc || i.src).slice(0, 150)),
    }));
    for (const b of info.broken) if (!isNoPhoto(b)) add(`image did not load: ${b}`);
    for (const c of spec.checks.filter((x) => !x.early)) {
      const n = await page.evaluate((s) => document.querySelectorAll(s).length, c.sel);
      if (c.min != null && n < c.min) add(`empty section: ${c.sel} has ${n}, needs at least ${c.min}`);
      if (c.max != null && n > c.max) add(`unexpected: ${c.sel} has ${n}, needs at most ${c.max}`);
      // each: every element matching sel must hold at least one element matching each.
      if (c.each && n) {
        const missing = await page.evaluate(([sl, inner]) => [...document.querySelectorAll(sl)].filter((e) => !e.querySelector(inner)).map((e) => e.id || e.className), [c.sel, c.each]);
        if (missing.length) add(`empty section: ${missing.length} of ${n} ${c.sel} have no ${c.each} (${missing.join(", ")})`);
      }
      if (c.textNot && n) {
        const text = await page.evaluate((sl) => (document.querySelector(sl).textContent || "").trim(), c.sel);
        if (c.textNot.includes(text)) add(`${c.sel} reads "${text}"`);
      }
      if (c.style && n) {
        const bad = await page.evaluate(([sl, prop, val]) => [...document.querySelectorAll(sl)].filter((e) => getComputedStyle(e).getPropertyValue(prop) === val).length, [c.sel, c.style[0], c.style[1]]);
        if (bad) add(`${bad} of ${n} ${c.sel} have ${c.style[0]}: ${c.style[1]}`);
      }
      if (c.contrast && n) {
        const ratio = await page.evaluate((sl) => {
          const parse = (v) => (v.match(/[\d.]+/g) || []).map(Number);
          const over = (fg, bg) => [0, 1, 2].map((i) => fg[i] * fg[3] + bg[i] * (1 - fg[3]));
          const bgOf = (el) => { let stack = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.length >= 3) { if (c.length === 3) c.push(1); stack.push(c); if (c[3] === 1) break; } } let base = [255, 255, 255]; for (const c of stack.reverse()) base = over(c, base); return base; };
          const lum = (c) => { const l = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; };
          const el = document.querySelector(sl);
          const fgc = parse(getComputedStyle(el).color); if (fgc.length === 3) fgc.push(1);
          const bg = bgOf(el); const fg = over(fgc, bg);
          const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a);
          return (hi + 0.05) / (lo + 0.05);
        }, c.sel);
        if (ratio < c.contrast) add(`${c.sel} text contrast is ${ratio.toFixed(2)}, needs ${c.contrast}`);
      }
    }
    // Words must not run together where a number or a date meets a word, on any page.
    // innerText follows the layout (block and flex items break lines), so it matches what a reader sees.
    const bodyText = await page.evaluate(() => document.body.innerText || "");
    const glued = bodyText.match(/\d%since\b|\$\d[\d,.]*on [A-Z]|·[+\-]\d|Market\$\d/);
    if (glued) add(`words run together: "${glued[0]}"`);
    for (const re of spec.bodyNot || []) if (re.test(bodyText)) add(`page text must not match ${re}`);
    for (const re of spec.bodyHas || []) if (!re.test(bodyText)) add(`page text must match ${re}`);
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
    const ctx = await browser.newContext(env.device ? { ...pw.devices[env.device], ...(env.viewport ? { viewport: env.viewport } : {}) } : env.ctx);
    for (const spec of PAGES.filter((p) => !process.env.ONLY || process.env.ONLY.split(",").some((o) => p.path.includes(o)))) {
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
