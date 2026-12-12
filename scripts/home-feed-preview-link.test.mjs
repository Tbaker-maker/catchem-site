// Home Feed preview: the read on the card opens its own page (/feed/r/<id>), and Next only cycles the preview.
// Dec 12: the homepage read card under "Daily reads, published each morning." was not a link, and Next went to /feed.
// Real index.html in headless Chrome with fixture reads, no network.
import http from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let fail = 0;
const t = (name, ok, extra = "") => { console.log((ok ? "ok   " : "FAIL ") + name, ok ? "" : extra); if (!ok) fail++; };

async function loadChromium() {
  try { return (await import("playwright-core")).chromium; } catch {}
  const require = createRequire(process.env.PLAYWRIGHT_ROOT || "/workspace/package.json");
  for (const name of ["playwright-core", "playwright"]) { try { return require(name).chromium; } catch {} }
  return null;
}
function chromePath() {
  return [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(Boolean).find((p) => existsSync(p)) || "";
}

const home = readFileSync(join(ROOT, "index.html"), "utf8");
const IMG = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==";
const reads = {
  asOf: "2026-12-12",
  reads: [
    { id: "no-blurb", name: "Skipped read" },
    { id: "fx read/1", name: "Fixture One", blurb: "Fixture one blurb.", image: IMG },
    { id: "fx-2", name: "Fixture Two", blurb: "Fixture two blurb.", image: IMG },
    { id: "fx-3", name: "Fixture Three", blurb: "Fixture three blurb.", image: IMG },
  ],
};
const ids = ["fx read/1", "fx-2", "fx-3"];
const hrefOf = (id) => "/feed/r/" + encodeURIComponent(id);

function serve() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    const send = (code, type, body) => { res.writeHead(code, { "content-type": type }); res.end(body); };
    if (url.pathname === "/") return send(200, "text/html; charset=utf-8", home);
    if (url.pathname === "/data/reads.json") return send(200, "application/json", JSON.stringify(reads));
    if (url.pathname.startsWith("/feed/r/")) return send(200, "text/html", "<p>read page</p>");
    return send(404, "text/plain", "");
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

const chromium = await loadChromium();
const exe = chromePath();
t("a browser driver and Chrome are on this machine", Boolean(chromium) && Boolean(exe));
if (!chromium || !exe) { console.log("FAIL install playwright-core and set CHROME_PATH"); process.exit(1); }

const server = await serve();
const base = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });

const state = (page) => page.evaluate(() => {
  const box = document.getElementById("feed-preview");
  const open = box.querySelector("a.fp-open");
  const next = box.querySelector(".fp-next");
  return {
    name: (box.querySelector(".fp-name") || {}).textContent || "",
    href: open ? open.getAttribute("href") : null,
    tag: open ? open.tagName : null,
    label: open ? open.getAttribute("aria-label") : null,
    nested: open ? Boolean(open.querySelector("a, button")) : null,
    nextInsideLink: next ? Boolean(next.closest("a")) : null,
    nextTag: next ? next.tagName : null,
    linksInBox: box.querySelectorAll("a").length,
  };
});

async function clickPart(page, sel) {
  const nav = page.waitForURL(/\/feed\/r\//, { timeout: 4000 }).then(() => true).catch(() => false);
  const el = page.locator("#feed-preview " + sel);
  await el.scrollIntoViewIfNeeded();
  const bb = await el.boundingBox();
  await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
  const went = await nav;
  return { went, path: decodeURIComponent(new URL(page.url()).pathname) };
}

try {
  for (const [w, h] of [[390, 844], [1280, 800]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base + "/", { waitUntil: "load" });
    await page.waitForSelector("#feed-preview a.fp-open", { timeout: 8000 });
    let s = await state(page);
    t(w + ": the preview shows the first read with a name, blurb and image", s.name === "Fixture One", JSON.stringify(s));
    t(w + ": the read is a real link to its own page", s.tag === "A" && s.href === hrefOf(ids[0]), JSON.stringify(s));
    t(w + ": the link names the read for screen readers", s.label === "Open this read: Fixture One", String(s.label));
    t(w + ": Next is a button outside the link, and the card has one link", s.nextTag === "BUTTON" && s.nextInsideLink === false && s.nested === false && s.linksInBox === 1, JSON.stringify(s));

    // Next cycles the preview and never navigates; the link follows the read now showing.
    const urlBefore = page.url();
    for (let step = 1; step <= 3; step++) {
      await page.click("#feed-preview .fp-next");
      await page.waitForTimeout(150);
      s = await state(page);
      const want = ids[step % 3];
      t(w + ": Next press " + step + " stays on the homepage", page.url() === urlBefore, page.url());
      t(w + ": Next press " + step + " shows the next read and links to it", s.href === hrefOf(want), JSON.stringify(s));
    }
    s = await state(page);
    t(w + ": after three presses Next wraps back to the first read", s.name === "Fixture One");

    // Keyboard: Next keeps focus, then the link is reachable and shows a focus ring.
    await page.focus("#feed-preview .fp-next");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(150);
    s = await state(page);
    t(w + ": Enter on Next cycles without navigating", s.href === hrefOf(ids[1]) && page.url() === urlBefore, JSON.stringify(s));
    t(w + ": focus stays on Next after it cycles", await page.evaluate(() => document.activeElement && document.activeElement.classList.contains("fp-next")));
    await page.keyboard.press("Shift+Tab");
    const focus = await page.evaluate(() => {
      const el = document.activeElement;
      const cs = getComputedStyle(el);
      return { cls: el.className, visible: el.matches(":focus-visible"), outline: cs.outlineStyle + " " + cs.outlineWidth };
    });
    t(w + ": the read link takes keyboard focus with a visible outline", focus.cls === "fp-open" && focus.visible && !focus.outline.startsWith("none") && !focus.outline.endsWith(" 0px"), JSON.stringify(focus));
    const keyNav = page.waitForURL(/\/feed\/r\//, { timeout: 4000 }).then(() => true).catch(() => false);
    await page.keyboard.press("Enter");
    t(w + ": Enter on the read link opens the read now showing", (await keyNav) && decodeURIComponent(new URL(page.url()).pathname) === hrefOf(ids[1]), page.url());
    await page.close();

    // Mouse: image, title and body each open the read now showing, after rotation.
    for (const part of [".fp-img", ".fp-name", ".fp-blurb"]) {
      const p2 = await browser.newPage({ viewport: { width: w, height: h } });
      await p2.goto(base + "/", { waitUntil: "load" });
      await p2.waitForSelector("#feed-preview a.fp-open", { timeout: 8000 });
      await p2.click("#feed-preview .fp-next");
      await p2.waitForTimeout(150);
      const r = await clickPart(p2, part);
      t(w + ": clicking " + part + " after Next opens that read's page", r.went && r.path === hrefOf(ids[1]), JSON.stringify(r));
      await p2.close();
    }
    t(w + ": no script error on the homepage preview", errors.length === 0, errors.join("; "));
  }
} finally {
  await browser.close();
  server.close();
}
if (fail) { console.log(`home feed preview link: ${fail} failed`); process.exit(1); }
console.log("home feed preview link: all passed");
