// Palette guard. Fails CI when a blue color is painted outside heatmap cell backgrounds.
// Blue means a named blue, or hue 180 to 260 with saturation at least 0.18.
// Near-black and near-white are ignored.
// Heatmap green and red stay only as cell backgrounds. Anchors, text, and borders in a heatmap row are checked.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { BRAND_CSS, heatmapHtml, PULSE_SAMPLE } from "../src/brand-visuals.mjs";
import { withOwnerButtons } from "../src/post-office/owner.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

const ALLOW = new Set([
  "#0b7a43", "#5dbb85", "#cdebd8", "#08311c", "#0b4a2a",
  "#eeebe4", "#545a6e",
  "#f9d3ce", "#7a1710", "#ec8a80", "#4a0d08", "#c2261d",
  "#e2f5ea", "#fde7e4", "#ffffff",
]);

const NAMED = "blue|navy|azure|cyan|royalblue|dodgerblue|deepskyblue|cornflowerblue|skyblue|mediumblue|darkblue|lightblue|steelblue|cadetblue";

function hueSat(r, g, b) {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === R) h = ((G - B) / d) % 6;
    else if (max === G) h = (B - R) / d + 2;
    else h = (R - G) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return { h, s, l };
}

function hexRgb(hex) {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (h.length === 8) h = h.slice(0, 6);
  if (h.length !== 6) return null;
  const n = Number.parseInt(h, 16);
  if (!Number.isFinite(n)) return null;
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function isBlueRgb(r, g, b) {
  const { h, s, l } = hueSat(r, g, b);
  if (l < 0.08 || l > 0.93) return false;
  if (s < 0.18) return false;
  return h >= 180 && h <= 260;
}

function literalBlue(raw) {
  const bit = String(raw || "").trim().toLowerCase();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(bit)) {
    const short = bit.length >= 7 ? bit.slice(0, 7) : bit;
    if (ALLOW.has(short)) return false;
    const rgb = hexRgb(bit);
    return rgb ? isBlueRgb(rgb.r, rgb.g, rgb.b) : false;
  }
  const rgb = bit.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (rgb) return isBlueRgb(+rgb[1], +rgb[2], +rgb[3]);
  const hsl = bit.match(/^hsla?\(\s*([\d.]+)\s*,\s*([\d.]+)%/);
  if (hsl) {
    const hue = Number(hsl[1]);
    const sat = Number(hsl[2]) / 100;
    return sat >= 0.18 && hue >= 180 && hue <= 260;
  }
  return false;
}

function walk(dir, out = []) {
  let names = [];
  try { names = readdirSync(dir); } catch { return out; }
  for (const name of names) {
    if (name === "node_modules" || name === ".git" || name === "data") continue;
    const p = join(dir, name);
    let st;
    try { st = statSync(p); } catch { continue; }
    if (st.isDirectory()) walk(p, out);
    else if (/\.(mjs|html|css|svg)$/.test(name)) out.push(p);
  }
  return out;
}

function inHeatmapCellBackground(file, text, index) {
  if (!file.endsWith("brand-visuals.mjs") && !file.endsWith("design.mjs")) return false;
  const before = text.slice(0, index);
  const open = before.lastIndexOf("{");
  if (open < 0) return false;
  const prevClose = before.lastIndexOf("}");
  const sel = text.slice(prevClose + 1, open);
  if (!/\.bv-cell|\.bv-up|\.bv-down|\.bv-blank|\.bv-swatch|\.heat-/.test(sel)) return false;
  if (/\bpo-make\b|\ba\b/.test(sel)) return false;
  const propStart = Math.max(before.lastIndexOf(";"), before.lastIndexOf("{"));
  const prop = text.slice(propStart + 1, index);
  return /background/.test(prop) && !/border/.test(prop);
}

const root = new URL("..", import.meta.url).pathname;
const files = [
  ...walk(join(root, "src")),
  ...walk(join(root, "newsletter")),
  join(root, "index.html"),
  join(root, "favicon.svg"),
];
const colorRe = /#[0-9A-Fa-f]{8}\b|#[0-9A-Fa-f]{6}\b|rgba?\([^)]+\)|hsla?\([^)]+\)/g;
const namedRe = new RegExp("(?:color|fill|stroke|background(?:-color)?|border(?:-color)?|outline(?:-color)?|stop-color|accent-color)\\s*[:=]\\s*[\"']?(" + NAMED + ")\\b", "gi");
const hits = [];
for (const file of files) {
  let text = "";
  try { text = readFileSync(file, "utf8"); } catch { continue; }
  for (const m of text.matchAll(colorRe)) {
    if (inHeatmapCellBackground(file, text, m.index)) continue;
    if (literalBlue(m[0])) {
      const line = text.slice(0, m.index).split("\n").length;
      hits.push(`${file}:${line} ${m[0]}`);
    }
  }
  for (const m of text.matchAll(namedRe)) {
    const line = text.slice(0, m.index).split("\n").length;
    hits.push(`${file}:${line} named ${m[1]}`);
  }
}
t("no blue outside heatmap cell backgrounds", hits.length === 0);
if (hits.length) console.log(hits.slice(0, 40).join("\n"));

const LINK_BLUE = /#0000ee\b|#551a8b\b|#2d5bff\b|#14182b\b|rgba?\(\s*0\s*,\s*0\s*,\s*238|rgba?\(\s*45\s*,\s*91\s*,\s*255|rgba?\(\s*20\s*,\s*24\s*,\s*43|\b(?:blue|navy|azure|cyan|royalblue|dodgerblue)\b/i;

function heatmapRowLinkIsBlue(css) {
  const rules = [...String(css || "").matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  const linkRules = rules.filter((m) => /po-make|\.bv-row\s+a|\.bv-name\s+a/.test(m[1]));
  if (linkRules.some((m) => LINK_BLUE.test(m[2]) || LINK_BLUE.test(m[1]))) return true;
  const covered = linkRules.some((m) => {
    const sel = m[1];
    const body = m[2];
    const states = /:visited/.test(sel) && /:hover/.test(sel);
    const ink = /color:\s*(?:var\(--ink\)|#161616)/.test(body);
    const line = /text-decoration:\s*underline/.test(body);
    return states && ink && line;
  });
  return !covered;
}

const heatRow = withOwnerButtons(heatmapHtml(PULSE_SAMPLE.slice(0, 1)), true);
t("owner mode paints one Make a post in the heatmap toolbar", (heatRow.match(/class="po-make"/g) || []).length === 1 && heatRow.includes('data-po-id="heatmap"') && !/class="bv-row"[\s\S]*class="po-make"/.test(heatRow));
t("a blue link inside a heatmap row fails", heatmapRowLinkIsBlue(".bv-row a,.bv-row a:visited,.bv-row a:hover{color:#2D5BFF;text-decoration:underline}"));
t("a heatmap row link with no color fails", heatmapRowLinkIsBlue(".bv-cell{background:#0B7A43}"));
t("heatmap Make a post is ink and underlined", heatmapRowLinkIsBlue(BRAND_CSS) === false);

const accent = readFileSync(join(root, "src/design.mjs"), "utf8");
t("accent token is black", /accent:\s*"#161616"/.test(accent) && !/#2D5BFF/i.test(accent));
t("focus ring is black", /focus:\s*"0 0 0 3px #161616"/.test(accent));

if (fail) { console.log(fail + " failed"); process.exit(1); }
console.log("palette guard ok");
