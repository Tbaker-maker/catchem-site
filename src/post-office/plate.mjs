// 1200x675 plate. Cream, black, yellow. No blue.
const CREAM = "#F7F5F0";
const INK = "#161616";
const YELLOW = "#FFD23F";
const DIM = "#5C5346";

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&" + "amp;")
    .replace(/</g, "&" + "lt;")
    .replace(/>/g, "&" + "gt;")
    .replace(/"/g, "&" + "quot;");
}

function hexRgb(hex) {
  let h = String(hex || "").replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (h.length !== 6) return null;
  const n = Number.parseInt(h, 16);
  if (!Number.isFinite(n)) return null;
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function isBlueColor(value) {
  const raw = String(value || "").trim().toLowerCase();
  if (/^(blue|navy|azure|cyan|royalblue|dodgerblue|deepskyblue|cornflowerblue|skyblue)$/.test(raw)) return true;
  const hex = raw.match(/#([0-9a-f]{3}|[0-9a-f]{6})\b/);
  const rgb = hex ? hexRgb("#" + hex[1]) : null;
  const fn = raw.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  const hsl = raw.match(/hsla?\(\s*(\d+)/);
  const color = rgb || (fn ? { r: +fn[1], g: +fn[2], b: +fn[3] } : null);
  if (hsl) {
    const hue = Number(hsl[1]);
    if (hue >= 190 && hue <= 250) return true;
  }
  if (!color) return false;
  return color.b > color.r + 20 && color.b > color.g + 20 && color.b > 70;
}

export function blueHits(text) {
  const src = String(text || "");
  const hits = [];
  const named = src.match(/\b(blue|navy|azure|cyan|royalblue|dodgerblue|deepskyblue|cornflowerblue|skyblue)\b/gi) || [];
  hits.push(...named);
  const bits = src.match(/#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)|hsla?\([^)]+\)/g) || [];
  for (const bit of bits) if (isBlueColor(bit)) hits.push(bit);
  return hits;
}

function priceLine(item) {
  if (!item) return "";
  const bits = [item.priceText, item.dateText, item.source].filter(Boolean);
  return bits.join(", ");
}

function chartPath(series) {
  if (!Array.isArray(series) || series.length < 2) return "";
  const vals = series.map((point) => point[1]);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const x0 = 380;
  const y0 = 430;
  const w = 760;
  const h = 160;
  return series.map((point, i) => {
    const x = x0 + (i / (series.length - 1)) * w;
    const y = y0 - ((point[1] - min) / span) * h;
    return (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
  }).join(" ");
}

export function plateSvg({ draft, primary, secondary = null } = {}) {
  const lines = (draft?.lines || []).filter((row) => row && row[1]).slice(0, 7);
  const text = lines.map((row, i) => `<text x="380" y="${120 + i * 36}" fill="${INK}" font-family="Georgia, serif" font-size="28">${esc(row[0] + ": " + row[1])}</text>`).join("");
  const one = priceLine(primary);
  const two = secondary ? priceLine(secondary) : "";
  const foot = [one, two].filter(Boolean).join("  ");
  const chart = chartPath(primary?.series);
  const picture = primary?.imageUrl
    ? `<image href="${esc(primary.imageUrl)}" x="48" y="72" width="300" height="420" preserveAspectRatio="xMidYMid slice"/>`
    : `<text x="48" y="280" fill="${DIM}" font-family="Georgia, serif" font-size="22">${esc(primary?.imageGap || "Picture not on file")}</text>`;
  const chartSvg = chart ? `<path d="${chart}" fill="none" stroke="${INK}" stroke-width="4"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675" role="img">
<rect width="1200" height="675" fill="${CREAM}"/>
<rect width="1200" height="18" fill="${YELLOW}"/>
${picture}
${text}
${chartSvg}
<text x="48" y="620" fill="${INK}" font-family="Georgia, serif" font-size="24">${esc(foot)}</text>
<text x="980" y="648" fill="${INK}" font-family="Georgia, serif" font-size="18">catchemtcg.com</text>
</svg>`;
}

export function platePngPlan(svg) {
  return { width: 1200, height: 675, svg: String(svg || "") };
}
