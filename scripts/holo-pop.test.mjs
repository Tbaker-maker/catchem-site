// Holo Pop: one token file, AA text pairs, no raw hex left in src.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { TOKENS } from "../src/design.mjs";
import worker from "../src/index.mjs";
import { inflateSync } from "node:zlib";
import { readsEmailHtml } from "../src/reads-email.mjs";
import { confirmLetter, launchLetter } from "../src/premium-waitlist.mjs";
import { buildMorningBriefEmail } from "../src/morning-brief-email.mjs";
import { premiumEmailBlock } from "../src/premium-mode.mjs";
import { boardPill } from "../src/premium-ratio.mjs";
import { patternBarsEmail } from "../src/pattern-track.mjs";
import { renderArticle } from "../src/reads-article.mjs";
import { meterEmailBlock } from "../src/market-meter.mjs";
import { render as renderNewsletter } from "../newsletter/build.mjs";

const lum = (hex) => {
  const h = hex.replace("#", "");
  const v = h.match(/../g).map((p) => parseInt(p, 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

let fail = 0;
const t = (name, cond) => {
  console.log(`${cond ? "  ok " : "  FAIL"} ${name}`);
  if (!cond) fail += 1;
};

const textPairs = [
  ["ink", "paper"], ["ink", "surface"], ["ink", "raised"],
  ["dim", "paper"], ["dim", "surface"], ["dim", "raised"],
  ["brandInk", "brand"],
  ["accent", "surface"], ["accent", "paper"],
  ["up", "surface"], ["up", "paper"], ["up", "upBg"],
  ["down", "surface"], ["down", "paper"], ["down", "downBg"],
  ["heatU3Ink", "heatU3"], ["heatU2Ink", "heatU2"], ["heatU1Ink", "heatU1"],
  ["heatFlatInk", "heatFlat"], ["heatD1Ink", "heatD1"], ["heatD2Ink", "heatD2"], ["heatD3Ink", "heatD3"],
];
for (const [fg, bg] of textPairs) {
  const r = ratio(TOKENS[fg], TOKENS[bg]);
  t(`${fg} on ${bg} is AA (${r.toFixed(2)})`, r >= 4.5);
}
const brandOnPaper = ratio(TOKENS.brand, TOKENS.paper);
t("brand yellow is a fill, not text", brandOnPaper < 3);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules") continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith(".mjs") || name.endsWith(".html") || name.endsWith(".css")) out.push(p);
  }
  return out;
}
const hex = /#[0-9A-Fa-f]{6}\b/g;
const hits = [];
for (const file of walk(new URL("../src/", import.meta.url).pathname)) {
  if (file.endsWith("/design.mjs")) continue;
  const text = readFileSync(file, "utf8");
  for (const m of text.matchAll(hex)) {
    const at = m.index;
    const pre = text.slice(Math.max(0, at - 24), at);
    if (pre.includes("data:image")) continue;
    hits.push(`${file}:${text.slice(0, at).split("\n").length} ${m[0]}`);
  }
}
t("no 6 digit hex outside src/design.mjs", hits.length === 0);
if (hits.length) console.log(hits.slice(0, 12).join("\n"));

const env = { ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
const ico = await worker.fetch(new Request("https://catchemtcg.com/favicon.ico"), env);
const png = await worker.fetch(new Request("https://catchemtcg.com/apple-touch-icon.png"), env);
const svg = await worker.fetch(new Request("https://catchemtcg.com/favicon.svg"), env);
const png32 = await worker.fetch(new Request("https://catchemtcg.com/favicon-32.png"), env);
const pngBytes = new Uint8Array(await png.arrayBuffer());
const svgBytes = new Uint8Array(await svg.arrayBuffer());
const png32Bytes = new Uint8Array(await png32.arrayBuffer());
const w = (pngBytes[16] << 24) | (pngBytes[17] << 16) | (pngBytes[18] << 8) | pngBytes[19];
const h = (pngBytes[20] << 24) | (pngBytes[21] << 16) | (pngBytes[22] << 8) | pngBytes[23];
const w32 = (png32Bytes[16] << 24) | (png32Bytes[17] << 16) | (png32Bytes[18] << 8) | png32Bytes[19];
const h32 = (png32Bytes[20] << 24) | (png32Bytes[21] << 16) | (png32Bytes[22] << 8) | png32Bytes[23];
t("favicon.ico is an icon", ico.status === 200 && String(ico.headers.get("content-type")).includes("icon"));
t("favicon.svg serves the Em png", svg.status === 200 && svg.headers.get("content-type") === "image/png" && svgBytes[0] === 137 && svgBytes[1] === 80);
t("favicon-32.png is 32 px", png32.status === 200 && png32.headers.get("content-type") === "image/png" && w32 === 32 && h32 === 32);
t("apple touch icon is a 180 png", png.status === 200 && png.headers.get("content-type") === "image/png" && w === 180 && h === 180);

function idatInflates(bytes) {
  const buf = Buffer.from(bytes);
  let i = 8;
  while (i + 12 <= buf.length) {
    const len = buf.readUInt32BE(i);
    const type = buf.toString("ascii", i + 4, i + 8);
    const data = buf.subarray(i + 8, i + 8 + len);
    if (type === "IDAT") {
      inflateSync(data);
      return true;
    }
    i += 12 + len;
  }
  return false;
}
const icoBytes = new Uint8Array(await ico.arrayBuffer());
t("favicon png inflates without node:zlib in the worker", idatInflates(pngBytes) && idatInflates(icoBytes.subarray(22)));

const newsTpl = readFileSync(new URL("../newsletter/template.html", import.meta.url), "utf8");
const newsWeek = JSON.parse(readFileSync(new URL("../newsletter/sample-week.json", import.meta.url), "utf8"));
const letters = {
  readsEmailHtml: readsEmailHtml({
    lead: "Lead",
    day: "2026-10-19",
    reads: [{ headline: "H", blurb: "B", href: "https://catchemtcg.com/r", chips: [{ text: "Chip" }] }],
    stopUrl: "https://catchemtcg.com/reads/email/stop?id=1&t=abc",
    mailingAddress: "100 Example St",
  }),
  confirmLetter: confirmLetter({ confirmUrl: "https://catchemtcg.com/premium/confirm?t=abc", leaveUrl: "https://catchemtcg.com/premium/leave?t=abc" }),
  launchLetter: launchLetter("https://catchemtcg.com/premium"),
  morningBrief: buildMorningBriefEmail({
    day: "2026-10-28",
    brief: { label: "Collecting", sections: [] },
    stopUrl: "https://catchemtcg.com/collection/brief-email/stop?id=1&t=abcd",
  }).html,
  premiumEmailBlock: premiumEmailBlock("waitlist") + premiumEmailBlock("live"),
  boardPill: boardPill("below") + boardPill("above"),
  patternBarsEmail: patternBarsEmail({ rate: 20, base: 10 }),
  renderArticle: renderArticle({
    emptyPremium: true,
    length: "standard",
    asOf: "2026-10-18",
    lead: "No reads match this filter today.",
    premiumRatio: "",
  }),
  meterEmailBlock: meterEmailBlock({
    asOf: "2026-10-19",
    mood: 68,
    moodBand: "Greed",
    heat: 28,
    heatBand: "Cool",
    used: 4,
    reasons: ["8% of sets at a 90 day high (6 of 78)"],
  }),
  newsletter: renderNewsletter(newsWeek, newsTpl, { mailingAddress: "" }).html,
};
for (const [name, html] of Object.entries(letters)) {
  t(`${name} email has no css variables`, typeof html === "string" && html.length > 0 && !html.includes("var(--"));
}

assert.equal(fail, 0);
console.log(fail ? `${fail} failed` : "holo pop ok");
