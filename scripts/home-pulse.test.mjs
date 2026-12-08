import { readFileSync } from "node:fs";
import { flagLine } from "../src/advice-rules.mjs";
import { resetJsonCache } from "../src/data.mjs";
import { heatStep, miniHeatmap, paintHomePulse } from "../src/home-pulse.mjs";
import worker from "../src/index.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

t("flat under 0.05", heatStep(0) === "flat" && heatStep(0.04) === "flat" && heatStep(null) === "flat");
t("up steps", heatStep(1) === "u1" && heatStep(6) === "u2" && heatStep(20) === "u3");
t("down steps", heatStep(-1) === "d1" && heatStep(-8) === "d2" && heatStep(-20) === "d3");

const doc = {
  asOf: "2026-12-02",
  source: "TCGplayer market",
  rows: [
    { set: "Alpha", type: "etb", cells: [
      { month: "2026-10", price: 10, pct: 1 },
      { month: "2026-11", price: null, pct: null },
      { month: "2026-12", price: 12, pct: 20 },
    ] },
    { set: "Beta", type: "booster-box", cells: [
      { month: "2026-10", price: 0, pct: null },
      { month: "2026-11", price: null },
      { month: "2026-12", price: 40, pct: -16 },
    ] },
  ],
};
const html = miniHeatmap(doc);
t("hides a month with no price", html.includes("Oct 26") && html.includes("Dec 26") && !html.includes("Nov") && !html.includes("2026-11"));
t("never writes No data or No reading", !html.includes("No data") && !html.includes("No reading"));
t("prints source, asOf, and the full heatmap link", html.includes("TCGplayer market, Dec 2, 2026") && html.includes('href="/heatmap"') && html.includes("Full heatmap"));
t("colors the percent and leaves a blank cell empty", html.includes("hp-u1") && html.includes("+1.0%") && html.includes("hp-u3") && html.includes("+20.0%") && html.includes("hp-d3") && html.includes("-16.0%") && html.includes('class="hp-cell" aria-hidden="true"'));
const frozen = miniHeatmap({
  asOf: "2026-12-03",
  source: "TCGplayer market",
  rows: [{ set: "Team Up", type: "booster-box", cells: [
    { month: "2026-11", price: 11950, pct: 1.8, priceDate: "2026-11-30" },
    { month: "2026-12", price: 11950, pct: 0, priceDate: "2026-12-03", prevPrice: 11950, prevDate: "2026-11-30" },
  ] }],
});
t("a repeated December price is No reading, not a carried dollar", frozen.includes("No reading") && !frozen.includes("last price") && !frozen.includes("$") && !frozen.includes("0.0%"));
t("uses heat tokens, not a raw hex", html.includes("var(--heat-u3)") && html.includes("var(--heat-d3)") && html.includes("minmax(0,1fr)") && !/#[0-9A-Fa-f]{6}/.test(html));
t("no em dash", !/[\u2013\u2014]/.test(html));
for (const line of ["Sealed, month by month", "Full heatmap", "TCGplayer market, Dec 2, 2026"]) {
  t("advice clean: " + line, flagLine(line).length === 0);
}
t("bad files draw nothing", miniHeatmap(null) === "" && miniHeatmap({}) === "" && miniHeatmap({ asOf: "soon", source: "x", rows: doc.rows }) === "" && miniHeatmap({ asOf: "2026-12-02", source: "", rows: doc.rows }) === "");

const many = {
  asOf: "2026-12-02",
  source: "TCGplayer market",
  rows: Array.from({ length: 10 }, (_, i) => ({
    set: "Set " + i,
    type: "etb",
    cells: [{ month: "2026-12", price: 5 + i, pct: 1 }],
  })),
};
const capped = miniHeatmap(many);
t("caps at 8 products", (capped.match(/class="hp-name"/g) || []).length === 8 && capped.includes("8 of 10 products on file") && !capped.includes("Set 8"));

const shell = "<!doctype html><html><body><div id=\"home-pulse\"></div></body></html>";
resetJsonCache();
const painted = await paintHomePulse(shell, async (url) => {
  if (String(url).includes("sealed-market-pulse.json")) return { ok: true, status: 200, json: async () => doc };
  return { ok: false, status: 404, json: async () => null };
});
t("paint swaps the slot", painted.includes('id="home-pulse"') && !painted.includes('<div id="home-pulse"></div>') && painted.includes("Alpha"));
t("paint again leaves the painted block", (await paintHomePulse(painted, async () => { throw new Error("no"); })) === painted);
resetJsonCache();
const missed = await paintHomePulse(shell, async () => { throw new Error("missing"); });
t("a missing file leaves the slot empty", missed === shell.replace('<div id="home-pulse"></div>', "") && !missed.includes("No data"));

const index = readFileSync(new URL("../src/index.mjs", import.meta.url), "utf8");
t("both home paths paint the pulse", index.split("paintHomePulse(").length - 1 === 2);
const visuals = readFileSync(new URL("../src/brand-visuals.mjs", import.meta.url), "utf8");
t("the full heatmap renderer is not this module", !visuals.includes("miniHeatmap") && !visuals.includes("home-pulse"));

const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const env = {
  ASSETS: { fetch: async () => new Response(page, { headers: { "content-type": "text/html; charset=utf-8" } }) },
  PUBLIC_FETCH: async (url) => {
    if (String(url).includes("sealed-market-pulse.json")) return { ok: true, status: 200, json: async () => doc, text: async () => JSON.stringify(doc) };
    return { ok: false, status: 404, json: async () => null, text: async () => "" };
  },
};
resetJsonCache();
const off = await worker.fetch(new Request("https://catchemtcg.com/"), env);
const offHtml = await off.text();
t("feed off home no longer paints the mini heatmap", off.status === 200 && !offHtml.includes('id="home-pulse"') && !offHtml.includes("TCGplayer market, Dec 2, 2026") && offHtml.includes('id="home-tools"') && offHtml.includes('href="/heatmap"') && !offHtml.includes("No data"));
resetJsonCache();
const on = await worker.fetch(new Request("https://catchemtcg.com/"), { ...env, FEED_ENABLED: "true" });
const onHtml = await on.text();
t("feed on home no longer paints the mini heatmap", on.status === 200 && !onHtml.includes('id="home-pulse"') && onHtml.includes('id="home-tools"') && onHtml.includes('href="/heatmap"') && !onHtml.includes("No data"));
t("paintHomePulse is a no-op on the feature home", (await paintHomePulse(page, async () => doc)) === page);

if (fail) { console.error(fail + " failed"); process.exit(1); }
console.log("home-pulse tests passed");
