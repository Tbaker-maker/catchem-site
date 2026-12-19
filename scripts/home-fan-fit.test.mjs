// Home fan: three full cards, no covering, one Em on the top mover's top edge.
// Fixture rows only. No price API calls.
import http from "node:http";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { wallHtml, HOME_WALL_MARK } from "../src/home-wall.mjs";
import { renderCard } from "../src/ui.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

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
  const list = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser", ...found].filter(Boolean);
  return list.find((p) => existsSync(p) && statSync(p).isFile()) || "";
}

async function loadChromium() {
  try { return (await import("playwright-core")).chromium; } catch { /* next */ }
  const require = createRequire(process.env.PLAYWRIGHT_ROOT || "/workspace/package.json");
  for (const name of ["playwright-core", "playwright"]) {
    try { return require(name).chromium; } catch { /* next */ }
  }
  return null;
}

const row = (id, name, price, changePct, kind = "single", windowDays = 30) => ({
  id, name, set: name, price, changePct, windowDays, href: (kind === "sealed" ? "/p/" : "/c/") + id, image: "",
  listings: { n: 12, day: "2026-12-18" },
  sold: { n: 8, median: 20, first: "2026-11-29", last: "2026-12-14" },
});
const doc = {
  asOf: "2026-12-02",
  singlesRising: [row("tcgcsv-101", "Pikachu ex - 276/217", 12.5, 10.7, "single", 7), row("tcgcsv-102", "Fake Card B", 8, 4, "single", 7), row("tcgcsv-103", "Fake Card C", 9, 3)],
  singlesFalling: [row("tcgcsv-201", "Team Rocket's Mewtwo ex - 231/182", 21.46, -6.8, "single", 7)],
  sealedRising: [row("tcgcsv-301", "Brilliant Stars Booster Box", 40.5, 5.5, "sealed"), row("tcgcsv-303", "Fake Box Two", 18, 2, "sealed")],
};
const cut = { products: [{ id: "x1", siteId: "tcgcsv-301", pass: true, file: "cutouts/tcgcsv-301.webp" }, { id: "x3", siteId: "tcgcsv-303", pass: true, file: "cutouts/fake-two.webp" }] };
const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const pageHtml = index.replace(HOME_WALL_MARK, wallHtml(doc, cut, null));
const emPng = readFileSync(new URL("../img/em/em-cutout-face.png", import.meta.url));

const chromium = await loadChromium();
const exe = chromePath();
t("a browser driver and Chrome are on this machine", Boolean(chromium) && Boolean(exe));
if (!chromium || !exe) process.exit(1);

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  if (url.pathname === "/img/em/em-cutout-face.png") {
    res.writeHead(200, { "content-type": "image/png" });
    res.end(emPng);
    return;
  }
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(pageHtml);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });

const views = [
  { width: 320, height: 700 },
  { width: 360, height: 780 },
  { width: 380, height: 844 },
  { width: 390, height: 844 },
  { width: 500, height: 900 },
  { width: 768, height: 1800 },
  { width: 820, height: 1800 },
  { width: 1024, height: 1800 },
  { width: 1280, height: 1400 },
  { width: 1920, height: 1800 },
];
for (const view of views) {
  const width = view.width;
  const page = await browser.newPage({ viewport: view });
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  await page.goto(base + "/", { waitUntil: "load" });
  await page.locator(".fan").scrollIntoViewIfNeeded();
  const report = await page.evaluate(() => {
    const problems = [];
    const cards = [...document.querySelectorAll(".fan-card")];
    if (cards.length !== 3) problems.push("card count " + cards.length);
    if (cards.length === 3) {
      const ws = cards.map((c) => c.offsetWidth);
      if (Math.max(...ws) - Math.min(...ws) > 1) problems.push("card widths differ " + ws.join("/"));
    }
    const nmOf = (sel) => { const el = document.querySelector(sel + " .nm"); return el ? el.textContent.trim() : ""; };
    const leftNm = nmOf(".fan-l"), midNm = nmOf(".fan-c"), rightNm = nmOf(".fan-r");
    if (midNm !== "Pikachu ex - 276/217") problems.push("centre name " + midNm);
    if (leftNm !== "Team Rocket's Mewtwo ex - 231/182") problems.push("left name " + leftNm);
    if (rightNm !== "Brilliant Stars Booster Box") problems.push("right name " + rightNm);
    const phone = window.innerWidth < 760;
    for (const line of document.querySelectorAll(".fan-line")) {
      const size = parseFloat(getComputedStyle(line).fontSize);
      if (!(size >= 12)) problems.push("date size " + size);
    }
    if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) problems.push("horizontal overflow");
    const samples = (el) => {
      const r = el.getBoundingClientRect();
      const pts = [];
      for (const ix of [0.35, 0.5, 0.65]) {
        for (const iy of [0.45, 0.6]) pts.push([r.left + r.width * ix, r.top + r.height * iy]);
      }
      return pts;
    };
    for (const card of cards) {
      for (const part of [card.querySelector(".art"), card.querySelector(".price"), card.querySelector(".nm"), card.querySelector(".chip"), ...card.querySelectorAll(".fan-line")]) {
        if (!part) { problems.push("missing part"); continue; }
        const label = part.className || "card";
        for (const [x, y] of samples(part)) {
          const top = document.elementFromPoint(x, y);
          if (!top) { problems.push(label + " offscreen"); continue; }
          const owner = top.closest(".fan-card");
          if (owner !== card) problems.push(label + " covered");
        }
      }
    }
    const src = document.querySelector(".wall-src");
    if (!src) problems.push("missing source");
    else {
      for (const [x, y] of samples(src)) {
        const top = document.elementFromPoint(x, y);
        if (!top) { problems.push("source offscreen"); continue; }
        if (top.closest(".fan-card") || top.closest(".em-fan")) problems.push("source covered");
      }
    }
    const ems = [...document.querySelectorAll(".em-fan")];
    if (ems.length !== 1) problems.push("em count " + ems.length);
    const em = ems[0];
    const slot = em && em.closest(".fan-slot");
    const card = slot && slot.querySelector(".fan-card");
    if (!slot || !slot.classList.contains("fan-c") || !slot.classList.contains("em-home")) problems.push("em not on the middle mover");
    if (em && card) {
      const er = em.getBoundingClientRect();
      const cr = card.getBoundingClientRect();
      const peek = card.offsetHeight ? (cr.top - er.top) / card.offsetHeight : 0;
      const peekMin = window.innerWidth <= 520 ? 0.16 : 0.24;
      const peekMax = window.innerWidth <= 520 ? 0.28 : 0.40;
      if (!(peek > peekMin && peek < peekMax)) problems.push("peek " + peek.toFixed(3));
      if (!(er.top < cr.top - 4)) problems.push("face not above the card");
      if (!(er.bottom > cr.top + 8 && er.bottom < cr.bottom - 2)) problems.push("bottom not behind the card");
      const over = (Math.min(er.bottom, cr.bottom) - cr.top) / er.height;
      if (!(over > 0.20 && over < 0.36)) problems.push("tuck " + over.toFixed(3));
      const eyeY = er.top + er.height * 0.62;
      if (!(eyeY < cr.top - 1)) problems.push("eyes below the edge");
      const eye = document.elementFromPoint(er.left + er.width * 0.42, eyeY);
      if (!eye || !eye.classList.contains("em-fan")) problems.push("eyes covered");
      if (er.left < cr.left - 2 || er.right > cr.right + 2) problems.push("hand outside");
      const face = document.elementFromPoint(er.left + er.width * 0.5, er.top + er.height * 0.28);
      if (!face || !face.classList.contains("em-fan")) problems.push("face covered");
      const tucked = document.elementFromPoint(er.left + er.width * 0.5, er.bottom - 6);
      if (!tucked || tucked.classList.contains("em-fan")) problems.push("bottom still visible");
      for (const sel of [".price", ".nm", ".chip"]) {
        const part = card.querySelector(sel);
        if (!part) { problems.push("missing " + sel); continue; }
        const pr = part.getBoundingClientRect();
        const hit = !(er.right < pr.left || er.left > pr.right || er.bottom < pr.top || er.top > pr.bottom);
        if (hit) problems.push("covers " + sel);
      }
      const fan = document.querySelector(".fan").getBoundingClientRect();
      if (er.top < fan.top - 1) problems.push("em leaves the fan");
      const copy = document.querySelector(".hero-copy");
      if (copy) {
        const br = copy.getBoundingClientRect();
        const covers = !(er.right < br.left || er.left > br.right || er.bottom < br.top || er.top > br.bottom);
        if (covers) problems.push("em covers the copy");
      }
    }
    const arts = cards.map((card) => card.querySelector(".art").getBoundingClientRect());
    if (arts.some((r) => r.height < 96 || r.width < 64)) problems.push("art too small");
    const angle = (el) => {
      const tr = getComputedStyle(el).transform;
      if (!tr || tr === "none") return 0;
      const m = tr.match(/matrix\(([^)]+)\)/);
      if (!m) return 0;
      const [a, b] = m[1].split(",").map(Number);
      return Math.atan2(b, a) * 180 / Math.PI;
    };
    const deg = [".fan-l", ".fan-c", ".fan-r"].map((sel) => angle(document.querySelector(sel)));
    if (phone) {
      // Tyler, Dec 18: homepage featured cards stay compact, all three visible together as the fan. Never stacked.
      if (Math.abs(deg[0] + 3) > 0.6 || Math.abs(deg[1]) > 0.6 || Math.abs(deg[2] - 3) > 0.6) problems.push("phone fan tilt " + deg.map((n) => n.toFixed(2)).join(","));
      const c = document.querySelector(".fan-c .fan-card").getBoundingClientRect();
      const l = document.querySelector(".fan-l .fan-card").getBoundingClientRect();
      const r = document.querySelector(".fan-r .fan-card").getBoundingClientRect();
      if (!(l.right <= c.left + 2 && c.right <= r.left + 2)) problems.push("phone fan not side by side");
      const overlapY = Math.min(l.bottom, c.bottom, r.bottom) - Math.max(l.top, c.top, r.top);
      if (!(overlapY > Math.min(l.height, c.height, r.height) * 0.6)) problems.push("phone fan not on one row");
      if (!(c.top < l.top && c.top < r.top)) problems.push("phone centre not highest");
      const vw = document.documentElement.clientWidth;
      for (const [name, box] of [["left", l], ["centre", c], ["right", r]]) {
        if (box.left < -0.5 || box.right > vw + 0.5) problems.push("phone " + name + " card cut at the edge");
      }
      // 320px preview, Dec 19: each "Mon D, YYYY" date on a fan card stays on one line and inside its card, and the 30d label stays inside its chip.
      for (const card of document.querySelectorAll(".fan-card")) {
        const cr = card.getBoundingClientRect();
        const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          const re = /[A-Z][a-z]{2}[\s\u00a0]\d{1,2},[\u2060\s\u00a0]*\d{4}/g;
          let m;
          while ((m = re.exec(node.textContent))) {
            const rg = document.createRange();
            rg.setStart(node, m.index);
            rg.setEnd(node, m.index + m[0].length);
            const rects = [...rg.getClientRects()].filter((x) => x.width > 0.5);
            const tops = new Set(rects.map((x) => Math.round(x.top / 3)));
            const label = m[0].replace(/[\u00a0\u2060]/g, " ");
            if (tops.size > 1) problems.push("date split across lines: " + label);
            if (rects.some((x) => x.width > cr.width + 0.5)) problems.push("date wider than its card: " + label);
          }
        }
      }
      for (const ch of document.querySelectorAll(".fan-card .chip")) {
        const chr = ch.getBoundingClientRect();
        for (const nd of ch.childNodes) {
          const rg = document.createRange();
          rg.selectNodeContents(nd);
          if ([...rg.getClientRects()].some((x) => x.right > chr.right + 0.5 || x.left < chr.left - 0.5)) problems.push("chip label outside its chip: " + ch.textContent.trim());
        }
      }
      const together = Math.max(l.bottom, c.bottom, r.bottom) - Math.min(l.top, c.top, r.top);
      if (!(together <= window.innerHeight)) problems.push("phone fan taller than the screen " + Math.round(together));
      if (getComputedStyle(document.querySelector(".fan")).flexDirection === "column") problems.push("phone stack");
    } else if (Math.abs(deg[0] + 5) > 0.6 || Math.abs(deg[1]) > 0.6 || Math.abs(deg[2] - 5) > 0.6) {
      problems.push("tilt " + deg.map((n) => n.toFixed(2)).join(","));
    }
    const mid = document.querySelector(".fan-c .fan-card");
    const leftCard = document.querySelector(".fan-l .fan-card");
    const rightCard = document.querySelector(".fan-r .fan-card");
    if (!phone) {
      if (!(mid && leftCard && rightCard)) problems.push("missing fan card for height check");
      else {
        const midBox = mid.getBoundingClientRect();
        const leftBox = leftCard.getBoundingClientRect();
        const rightBox = rightCard.getBoundingClientRect();
        const dropL = leftBox.top - midBox.top;
        const dropR = rightBox.top - midBox.top;
        const minDrop = midBox.height * 0.04;
        if (!(dropL >= minDrop && dropR >= minDrop)) problems.push("middle not highest L " + dropL.toFixed(1) + " R " + dropR.toFixed(1) + " need " + minDrop.toFixed(1));
      }
    }
    return { problems, deg };
  });
  t(width + "x" + view.height + " Em is sized to the card, tucked, and clear of price, name, and chip", report.problems.length === 0 && errors.length === 0);
  if (report.problems.length || errors.length) console.log(width, report.problems, errors);
  if (report.problems.length || errors.length) console.log("::error::fan-fit " + width + " problems=" + JSON.stringify(report.problems) + " errors=" + JSON.stringify(errors));
  await page.close();
}

const cardHtml = renderCard({
  id: "tcgsv-88746",
  name: "Rhyperior",
  kind: "single",
  set: "Supreme Victors",
  setSlug: "supreme-victors",
  num: "10",
  rarity: "Rare Holo",
  price: 4.7,
  asOf: "2026-12-07",
  hist: [["2026-12-01", 4.5], ["2026-12-07", 4.7]],
}, "Updated Dec 7, 2026", {});
for (const view of [{ width: 390, height: 844 }, { width: 1280, height: 900 }]) {
  const page = await browser.newPage({ viewport: view });
  await page.setContent(cardHtml, { waitUntil: "domcontentloaded" });
  const overlap = await page.evaluate(() => {
    const root = document.querySelector(".cp-id");
    if (!root) return ["missing header"];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const rects = [];
    let node;
    while ((node = walker.nextNode())) {
      if (!node.parentElement || !node.parentElement.closest(".cp-set, h1")) continue;
      if (!node.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) {
        if (r.width > 1 && r.height > 1) rects.push({ t: node.textContent.trim().slice(0, 48), x: r.x, y: r.y, r: r.right, b: r.bottom });
      }
    }
    const problems = [];
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i];
        const b = rects[j];
        const ix = Math.min(a.r, b.r) - Math.max(a.x, b.x);
        const iy = Math.min(a.b, b.b) - Math.max(a.y, b.y);
        if (ix > 2 && iy > 2) problems.push(a.t + " overlaps " + b.t);
      }
    }
    return problems;
  });
  t(view.width + " header text does not overlap", overlap.length === 0);
  if (overlap.length) console.log(view.width, overlap);
  if (overlap.length) console.log("::error::fan-fit header " + view.width + " overlaps=" + JSON.stringify(overlap));
  await page.close();
}

await browser.close();
server.close();
if (fail) process.exit(1);
console.log("home-fan-fit ok");
