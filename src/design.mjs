// Shared tokens and components. Hex colors live only in TOKENS.
// Pages pass real dated rows. A missing price date or a one point series stays off.

import { allowedImageUrl } from "./brand.mjs";

export const TOKENS = Object.freeze({
  paper: "#12100e",
  surface: "#1a1815",
  raised: "#24201c",
  line: "#2f2b26",
  ink: "#efe9de",
  dim: "#b7b1a6",
  gold: "#d9b779",
  goldInk: "#1a1407",
  up: "#7fc79a",
  down: "#e0675b",
  shadow: "0 8px 24px rgba(0,0,0,.35)",
  focus: "0 0 0 2px #d9b779",
  radiusSm: "8px",
  radiusMd: "14px",
  radiusLg: "22px",
  space1: "4px",
  space2: "8px",
  space3: "12px",
  space4: "16px",
  space5: "24px",
  space6: "32px",
  space7: "48px",
  size1: "13px",
  size2: "15px",
  size3: "17px",
  size4: "22px",
  size5: "28px",
  size6: "40px",
  sans: '"IBM Plex Sans", system-ui, sans-serif',
  display: 'Fraunces, Georgia, serif',
});

const T = TOKENS;

export const DESIGN_CSS = `
.ds-page{background:${T.paper};color:${T.ink}}
.ds-tile{display:grid;grid-template-columns:96px minmax(0,1fr);gap:${T.space3};background:${T.surface};border:1px solid ${T.line};border-radius:${T.radiusMd};padding:${T.space3};color:${T.ink};text-decoration:none}
.ds-tile img,.ds-fall{width:96px;height:132px;object-fit:contain;border-radius:${T.radiusSm};background:${T.raised}}
.ds-fall{display:flex;align-items:flex-end;padding:${T.space2};box-sizing:border-box;color:${T.gold};font:600 ${T.size1}/1.2 ${T.sans}}
.ds-name{margin:0;font:600 ${T.size3}/1.25 ${T.display}}
.ds-meta{margin:${T.space1} 0 0;color:${T.dim};font:500 ${T.size1}/1.3 ${T.sans}}
.ds-price{margin:${T.space2} 0 0;font:600 ${T.size2}/1.3 ${T.sans}}
.ds-chip{display:inline-block;margin-top:${T.space2};border-radius:999px;padding:2px ${T.space2};font:600 ${T.size1}/1.4 ${T.sans}}
.ds-chip.up{color:${T.up};background:${T.raised}}
.ds-chip.down{color:${T.down};background:${T.raised}}
.ds-spark{display:block;width:100%;height:36px;margin-top:${T.space2}}
.ds-section{margin:0 0 ${T.space4}}
.ds-section h2{margin:0;font:600 ${T.size4}/1.2 ${T.display};color:${T.ink}}
.ds-note{margin:${T.space1} 0 0;color:${T.dim};font:500 ${T.size2}/1.4 ${T.sans}}
.ds-note a{color:${T.gold}}
.ds-empty{background:${T.surface};border:1px solid ${T.line};border-radius:${T.radiusLg};padding:${T.space5};color:${T.ink}}
.ds-empty h2{margin:0 0 ${T.space2};font:600 ${T.size4}/1.2 ${T.display}}
.ds-filters{display:flex;flex-wrap:wrap;gap:${T.space2};align-items:center}
.ds-filters a,.ds-filters button,.ds-btn{min-height:44px;min-width:44px;border-radius:999px;padding:0 ${T.space4};font:600 ${T.size2}/44px ${T.sans};text-decoration:none;border:1px solid ${T.line};background:${T.surface};color:${T.ink}}
.ds-btn-primary,.ds-filters [aria-current="true"]{background:${T.gold};color:${T.goldInk};border-color:${T.gold}}
.ds-btn:focus-visible,.ds-tile:focus-visible,.ds-filters a:focus-visible{outline:none;box-shadow:${T.focus}}
.ds-sheet{margin-top:${T.space2}}
.ds-sheet summary{min-height:44px;display:flex;align-items:center;cursor:pointer;color:${T.gold}}
@media (min-width:900px){
  .ds-tile{grid-template-columns:120px minmax(0,1fr)}
  .ds-tile img,.ds-fall{width:120px;height:164px}
  .ds-sheet{display:none}
}
`.trim();

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => {
    if (ch === "&") return "&" + "amp;";
    if (ch === "<") return "&" + "lt;";
    if (ch === ">") return "&" + "gt;";
    if (ch === '"') return "&" + "quot;";
    return "&#" + "39;";
  });
}

function day(value) {
  const m = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? m[0] : "";
}

function money(n) {
  const v = Number(n);
  if (!(v > 0)) return "";
  return "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function sparkPoints(points) {
  const out = [];
  for (const row of points || []) {
    const d = day(Array.isArray(row) ? row[0] : row?.d);
    const v = Number(Array.isArray(row) ? row[1] : row?.v);
    if (!d || !(v > 0)) continue;
    if (out.length && out[out.length - 1][0] === d) out[out.length - 1] = [d, v];
    else out.push([d, v]);
  }
  out.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  return out.length >= 2 ? out : [];
}

export function tileSpark(points) {
  const rows = sparkPoints(points);
  if (rows.length < 2) return "";
  const vals = rows.map((row) => row[1]);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const w = 160;
  const h = 36;
  const pts = rows.map((row, i) => {
    const x = rows.length === 1 ? 0 : (i / (rows.length - 1)) * w;
    const y = h - ((row[1] - min) / span) * (h - 4) - 2;
    return x.toFixed(1) + "," + y.toFixed(1);
  });
  const up = rows[rows.length - 1][1] >= rows[0][1];
  const color = up ? T.up : T.down;
  return `<svg class="ds-spark" viewBox="0 0 ${w} ${h}" role="img" aria-label="30 day price"><polyline fill="none" stroke="${color}" stroke-width="2" points="${pts.join(" ")}"/></svg>`;
}

function imageHtml(item) {
  const src = allowedImageUrl(item?.image);
  const name = esc(item?.name || "Item");
  if (!src) return `<div class="ds-fall" role="img" aria-label="${name}">${name}</div>`;
  return `<img src="${esc(src)}" alt="" width="120" height="164">`;
}

export function priceBlock(item) {
  const price = money(item?.price);
  const date = day(item?.priceDate || item?.asOf);
  const source = String(item?.source || "").replace(/\s+/g, " ").trim();
  if (!price || !date || !source) return "";
  return `<p class="ds-price">${esc(price)} <span class="ds-meta">${esc(source)}, ${esc(date)}</span></p>`;
}

export function itemTile(item = {}) {
  const name = String(item.name || "").replace(/\s+/g, " ").trim();
  if (!name) return "";
  const set = String(item.set || "").replace(/\s+/g, " ").trim();
  const num = String(item.number || item.num || "").replace(/\s+/g, " ").trim();
  const meta = [set, num].filter(Boolean).join(" ");
  const pct = Number(item.changePct);
  const window = String(item.changeWindow || "").replace(/\s+/g, " ").trim();
  const chip = Number.isFinite(pct) && window
    ? `<span class="ds-chip ${pct < 0 ? "down" : "up"}">${pct > 0 ? "+" : ""}${pct.toFixed(1)}% ${esc(window)}</span>`
    : "";
  const href = String(item.href || "");
  const inner = `${imageHtml(item)}<div><p class="ds-name">${esc(name)}</p>${meta ? `<p class="ds-meta">${esc(meta)}</p>` : ""}${priceBlock(item)}${tileSpark(item.spark)}${chip}</div>`;
  if (href.startsWith("/")) return `<a class="ds-tile" href="${esc(href)}">${inner}</a>`;
  return `<article class="ds-tile">${inner}</article>`;
}

export function statRow(label, value, note = "") {
  const name = String(label || "").trim();
  const shown = String(value ?? "").trim();
  if (!name || !shown) return "";
  const extra = String(note || "").trim();
  return `<p class="ds-meta"><b>${esc(name)}</b> ${esc(shown)}${extra ? " " + esc(extra) : ""}</p>`;
}

export function sectionHead({ title = "", note = "", href = "", link = "How it's made" } = {}) {
  const head = String(title || "").trim();
  if (!head) return "";
  const line = String(note || "").trim();
  const to = String(href || "");
  const made = to.startsWith("/") ? ` <a href="${esc(to)}">${esc(link)}</a>` : "";
  return `<header class="ds-section"><h2>${esc(head)}</h2>${line || made ? `<p class="ds-note">${esc(line)}${made}</p>` : ""}</header>`;
}

export function emptyState(title, line) {
  const head = String(title || "").trim();
  if (!head) return "";
  const body = String(line || "").trim();
  return `<section class="ds-empty"><h2>${esc(head)}</h2>${body ? `<p class="ds-note">${esc(body)}</p>` : ""}</section>`;
}

export function filterBar({ options = [], active = "", sheet = [] } = {}) {
  const chips = (options || []).map((row) => {
    const href = String(row.href || "");
    if (!href.startsWith("/")) return "";
    const on = row.id === active;
    return `<a href="${esc(href)}"${on ? ' aria-current="true"' : ""}>${esc(row.label || "")}</a>`;
  }).join("");
  const extra = (sheet || []).map((row) => {
    const href = String(row.href || "");
    if (!href.startsWith("/")) return "";
    return `<a href="${esc(href)}">${esc(row.label || "")}</a>`;
  }).join("");
  const panel = extra ? `<details class="ds-sheet"><summary>Filters</summary><div class="ds-filters">${extra}</div></details>` : "";
  return `<div class="ds-filters" role="group">${chips}</div>${panel}`;
}

export function buttonPrimary(label, href) {
  const text = String(label || "").trim();
  const to = String(href || "");
  if (!text || !to.startsWith("/")) return "";
  return `<a class="ds-btn ds-btn-primary" href="${esc(to)}">${esc(text)}</a>`;
}

export function buttonSecondary(label, href) {
  const text = String(label || "").trim();
  const to = String(href || "");
  if (!text || !to.startsWith("/")) return "";
  return `<a class="ds-btn" href="${esc(to)}">${esc(text)}</a>`;
}
