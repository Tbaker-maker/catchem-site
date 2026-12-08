// Pictures and layout: Explore rows, set header, rip button, card read labels.
// Fixture copy only. No price API calls.
import http from "node:http";
import { existsSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { renderExplore } from "../src/explorer.mjs";
import { renderSetShell } from "../src/ui.mjs";
import { deepLeadMarkup } from "../src/deep-lead.mjs";
import { itemReadBlock } from "../src/item-read.mjs";
import { ripBody } from "../src/rip.mjs";
import { withOwnerButtons } from "../src/post-office/owner.mjs";

let fail = 0;
const t = (name, ok, extra = "") => { console.log((ok ? "ok   " : "FAIL ") + name + (ok ? "" : " " + extra)); if (!ok) fail++; };

const explore = renderExplore([
  {
    kind: "set",
    name: "Scarlet & Violet 151",
    detail: "Scarlet & Violet",
    source: "TCGplayer market",
    date: "2023-09-22",
    dateKind: "released",
    href: "/sets/sv-scarlet-and-violet-151",
    logo: "/img/sv3pt5/logo.png",
  },
  {
    kind: "single",
    id: "tcgcsv-541813",
    name: "Oricorio - 2023 (Vance Kelley)",
    detail: "World Championship Decks",
    num: "042/264",
    price: 0.83,
    source: "TCGplayer market",
    date: "2026-12-07",
    dateKind: "prices",
    href: "/c/tcgcsv-541813",
  },
], {});
t("explore keeps the full championship name and number", explore.includes("Oricorio - 2023 (Vance Kelley)") && explore.includes("042/264") && explore.includes("World Championship Decks") && explore.includes("$0.83"));
t("explore set row has a logo image", explore.includes('src="/img/sv3pt5/logo.png"') && explore.includes('class="ex-img"'));

const shell = renderSetShell("sv-scarlet-and-violet-151", "", { title: "SV: Scarlet & Violet 151", logo: "/img/sv3pt5/logo.png" });
t("set header puts the logo beside the name", shell.includes('class="set-head"') && shell.includes('class="set-head-logo"') && shell.includes('src="/img/sv3pt5/logo.png?v=2"') && shell.includes("<h1 id=\"title\">SV: Scarlet &" + "amp; Violet 151</h1>"));

const lead = deepLeadMarkup("Oricorio moved", "/cards/oricorio.png");
t("the lead is one picture and one heading", (lead.match(/<img /g) || []).length === 1 && (lead.match(/<h2>/g) || []).length === 1 && !lead.includes("one-line"));

const read = itemReadBlock({
  asOf: "2026-12-07",
  kind: "single",
  line: "A separate lead.",
  breakdown: { sections: [
    { title: "At the high", text: "It matches the high on file." },
    { title: "Listings counted", text: "12 on Dec 7, 2026." },
  ] },
});
t("card read labels keep a colon", read.includes("<strong>At the high:</strong>") && read.includes("<strong>Listings counted:</strong>") && read.includes(".rd-spark-x{display:flex"));

const rip = ripBody({
  asOf: "2026-12-07",
  label: "Rip value",
  rows: [
    { id: "tcgcsv-1", name: "151 Elite Trainer Box", set: "151", setSlug: "sv", subtype: "etb", price: 80, priceAsOf: "2026-12-07", priceSource: "TCGplayer market" },
    { id: "tcgcsv-2", name: "151 Booster Box", set: "151", setSlug: "sv", subtype: "booster-box", price: 90, priceAsOf: "2026-12-07", priceSource: "TCGplayer market" },
  ],
}, {});
const owned = withOwnerButtons(rip, true);
t("rip keeps one Make a post", (owned.match(/class="po-make"/g) || []).length === 1 && (rip.match(/data-po-overflow="1"/g) || []).length === 2);

function chromePath() {
  const found = [];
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
  if (existsSync("/opt/pw-browsers")) walk("/opt/pw-browsers");
  const list = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium", ...found].filter(Boolean);
  return list.find((path) => existsSync(path) && statSync(path).isFile()) || "";
}
async function loadChromium() {
  try { return (await import("playwright-core")).chromium; } catch { /* next */ }
  const require = createRequire("/workspace/package.json");
  try { return require("playwright-core").chromium; } catch { return null; }
}

const explorePage = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0">${explore}</body></html>`;
const setPage = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>:root{--paper:#F7F5F0;--ink:#161616;--brand:#FFD23F;--sans:Inter,system-ui,sans-serif}body{margin:0;background:var(--paper);color:var(--ink)}</style></head><body>${shell}</body></html>`;

const chromium = await loadChromium();
const exe = chromePath();
t("a browser driver and Chrome are on this machine", Boolean(chromium) && Boolean(exe));
if (chromium && exe) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    const body = url.pathname === "/set" ? setPage : explorePage;
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(body);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port;
  const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
  for (const width of [390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    const errors = [];
    page.on("pageerror", (err) => errors.push(String(err)));
    await page.goto(base + "/explore", { waitUntil: "load" });
    const exploreFit = await page.evaluate(() => {
      const problems = [];
      if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) problems.push("page overflow");
      const face = document.querySelector(".ex-face");
      if (!face || face.getBoundingClientRect().width > 72) problems.push("face wider than 72");
      const id = document.querySelector(".ex-id");
      const text = id ? id.textContent : "";
      if (!text.includes("Oricorio - 2023 (Vance Kelley)") || !text.includes("042/264")) problems.push("identity " + text);
      return problems;
    });
    await page.goto(base + "/set", { waitUntil: "load" });
    const setFit = await page.evaluate(() => {
      const problems = [];
      if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) problems.push("page overflow");
      const logo = document.querySelector(".set-head-logo");
      const title = document.querySelector("#title");
      if (!logo || !title) problems.push("missing logo or title");
      else {
        const a = logo.getBoundingClientRect();
        const b = title.getBoundingClientRect();
        if (a.width < 20 || a.width > 120) problems.push("logo width " + a.width);
        if (a.right > b.left + 2) problems.push("logo overlaps the title");
      }
      return problems;
    });
    t("explore and set page fit at " + width, exploreFit.length === 0 && setFit.length === 0 && errors.length === 0, exploreFit.concat(setFit, errors).join("; "));
    await page.close();
  }
  await browser.close();
  server.close();
}

if (fail) process.exit(1);
console.log("picture-layout ok");
