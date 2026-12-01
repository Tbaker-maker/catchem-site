// Holo Pop: one token file, AA text pairs, no raw hex left in src.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { TOKENS } from "../src/design.mjs";
import worker from "../src/index.mjs";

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
const pngBytes = new Uint8Array(await png.arrayBuffer());
const w = (pngBytes[16] << 24) | (pngBytes[17] << 16) | (pngBytes[18] << 8) | pngBytes[19];
const h = (pngBytes[20] << 24) | (pngBytes[21] << 16) | (pngBytes[22] << 8) | pngBytes[23];
t("favicon.ico is an icon", ico.status === 200 && String(ico.headers.get("content-type")).includes("icon"));
t("favicon.svg is svg", svg.status === 200 && svg.headers.get("content-type") === "image/svg+xml");
t("apple touch icon is a 180 png", png.status === 200 && png.headers.get("content-type") === "image/png" && w === 180 && h === 180);

assert.equal(fail, 0);
console.log(fail ? `${fail} failed` : "holo pop ok");
