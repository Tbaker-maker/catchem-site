// Em ducks behind the middle card, then returns to the same peek. No new art.
import http from "node:http";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { wallHtml, HOME_WALL_MARK } from "../src/home-wall.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const heroCss = index.slice(index.indexOf("/* HERO (Holo Pop)"), index.indexOf("/* SECTIONS */"));
t("resting Em rule is unchanged", /\.em-fan\{[^}]*translateY\(-77%\)[^}]*pointer-events:none/.test(heroCss));
t("duck leaves and returns to the same peek", heroCss.includes("@keyframes em-duck") && heroCss.includes("0%{transform:translateY(-77%)}") && heroCss.includes("100%{transform:translateY(-77%)}") && heroCss.includes("16%{transform:translateY(8%)}") && heroCss.includes(".em-fan.is-duck{animation:em-duck 2.2s"));
t("reduced motion plays no duck", /prefers-reduced-motion:reduce\)\{\*\{transition:none!important\}\.em-fan,\.em-fan\.is-duck\{animation:none!important\}/.test(index));
const wallSrc = readFileSync(new URL("../src/home-wall.mjs", import.meta.url), "utf8");
t("the duck uses the image already on the middle card", wallSrc.includes('src="/img/em/em-cutout-face.png"') && !index.includes("avatar-1796502072606718506") && !wallSrc.includes("avatar-1796502072606718506"));

const row = (id, name, price, changePct, kind = "single") => ({
  id, name, set: "Fake Set", price, changePct, windowDays: 7, href: (kind === "sealed" ? "/p/" : "/c/") + id, image: "",
});
const doc = {
  asOf: "2026-12-02",
  singlesRising: [row("tcgcsv-101", "Pikachu ex", 12.5, 10.7), row("tcgcsv-102", "Fake Card B", 8, 4), row("tcgcsv-103", "Fake Card C", 9, 3)],
  singlesFalling: [row("tcgcsv-201", "Team Rocket's Mewtwo ex", 21.46, -6.8)],
  sealedRising: [row("tcgcsv-301", "Brilliant Stars Booster Box", 40.5, 5.5, "sealed"), row("tcgcsv-303", "Fake Box Two", 18, 2, "sealed")],
};
const cut = { products: [{ id: "x1", siteId: "tcgcsv-301", pass: true, file: "cutouts/tcgcsv-301.webp" }] };
const pageHtml = index.replace(HOME_WALL_MARK, wallHtml(doc, cut, null));

function chromePath() {
  const found = [];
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
  if (existsSync("/opt/pw-browsers")) walk("/opt/pw-browsers");
  return [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium", ...found].filter(Boolean).find((p) => existsSync(p)) || "";
}
async function loadChromium() {
  try { return (await import("playwright-core")).chromium; } catch { /* next */ }
  const require = createRequire("/workspace/package.json");
  try { return require("playwright-core").chromium; } catch { return null; }
}
const chromium = await loadChromium();
const exe = chromePath();
t("Chrome is available", Boolean(chromium) && Boolean(exe));
if (!chromium || !exe) process.exit(fail ? 1 : 0);

const server = http.createServer((req, res) => {
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(pageHtml);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });

{
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(base + "/", { waitUntil: "load" });
  const before = await page.evaluate(() => {
    const em = document.querySelector(".fan-c .em-fan");
    const cs = getComputedStyle(em);
    return { pe: cs.pointerEvents, duck: em.classList.contains("is-duck"), name: cs.animationName };
  });
  t("Em starts at rest and ignores the pointer", before.pe === "none" && before.duck === false && (before.name === "none" || before.name === ""));
  await page.hover(".fan-c");
  const during = await page.evaluate(() => {
    const em = document.querySelector(".fan-c .em-fan");
    return { duck: em.classList.contains("is-duck"), name: getComputedStyle(em).animationName };
  });
  t("hover starts the duck", during.duck === true && during.name === "em-duck");
  await page.evaluate(() => {
    const em = document.querySelector(".fan-c .em-fan");
    em.dispatchEvent(new Event("animationend", { bubbles: true }));
  });
  const after = await page.evaluate(() => document.querySelector(".fan-c .em-fan").classList.contains("is-duck"));
  t("the duck class leaves when the animation ends", after === false);
  const covered = await page.evaluate(() => {
    const card = document.querySelector(".fan-c .fan-card");
    const problems = [];
    for (const sel of [".price", ".nm", ".chip"]) {
      const el = card.querySelector(sel);
      const r = el.getBoundingClientRect();
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (!top || !card.contains(top)) problems.push(sel);
    }
    return problems;
  });
  t("price, name and chip stay uncovered", covered.length === 0);
  if (covered.length) console.log(covered);
  await page.close();
}
{
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(base + "/", { waitUntil: "load" });
  await page.hover(".fan-c");
  await page.evaluate(() => document.querySelector(".fan-c").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
  const still = await page.evaluate(() => {
    const em = document.querySelector(".fan-c .em-fan");
    const cs = getComputedStyle(em);
    return { duck: em.classList.contains("is-duck"), anim: cs.animationName };
  });
  t("reduced motion does not duck", still.duck === false && (still.anim === "none" || still.anim === ""));
  await page.close();
}

await browser.close();
server.close();
if (fail) process.exit(1);
console.log("em-duck ok");
