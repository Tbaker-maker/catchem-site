// Home mini heatmap. Reads sealed-market-pulse.json. Does not render /heatmap.
// A month with no price at all is left out. A month that only repeats last
// month's price says "No reading", never that dollar.
import { loadJson } from "./data.mjs";

export const HOME_PULSE_MARK = 'id="home-pulse"';

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const TYPE = {
  etb: "ETB",
  "booster-box": "Booster box",
  "pc-etb": "PC ETB",
  tin: "Tin",
  upc: "UPC",
  "booster-bundle": "Bundle",
};

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => {
    if (c === "&") return "&" + "amp;";
    if (c === "<") return "&" + "lt;";
    if (c === ">") return "&" + "gt;";
    if (c === '"') return "&" + "quot;";
    return "&" + "#39;";
  });
}

function prettyAsOf(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  if (!m) return "";
  const name = MONTHS[Number(m[2]) - 1];
  if (!name) return "";
  return `${name} ${Number(m[3])}, ${m[1]}`;
}
function monthLabel(ym) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(ym || ""));
  if (!m) return "";
  const name = MONTHS[Number(m[2]) - 1];
  return name ? `${name} ${m[1].slice(2)}` : "";
}

export function heatStep(pct) {
  const n = Number(pct);
  if (!Number.isFinite(n)) return "flat";
  const mag = Math.abs(n);
  const step = mag >= 15 ? "3" : mag >= 5 ? "2" : mag >= 0.05 ? "1" : "";
  if (!step) return "flat";
  return (n > 0 ? "u" : "d") + step;
}

function priced(cell) {
  return !!(cell && Number(cell.price) > 0);
}

function noNewPrice(cell, prev) {
  if (!cell) return false;
  if (cell.carried === true || cell.missing === "no new price") return true;
  const price = Number(cell.price);
  const earlier = cell.prevPrice != null && cell.prevPrice !== ""
    ? Number(cell.prevPrice)
    : (prev ? Number(prev.price) : NaN);
  if (!(price > 0) || !(earlier > 0) || Math.abs(price - earlier) > 0.001) return false;
  const pct = cell.pct == null ? null : Number(cell.pct);
  if (pct != null && Number.isFinite(pct) && Math.abs(pct) >= 0.05) return false;
  const prevKey = String(cell.prevDate || (prev && (prev.priceDate || prev.month)) || "").slice(0, 7);
  const curKey = String(cell.month || "").slice(0, 7);
  if (prevKey && curKey && prevKey < curKey) return true;
  if (prev && prev.month && cell.month && String(prev.month) < String(cell.month)) return true;
  return false;
}

function money(n) {
  return "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function cellShown(cell) {
  if (!cell) return false;
  if (cell.carried === true || cell.missing === "no new price") return true;
  return priced(cell);
}

function cellText(cell, prev) {
  if (!cellShown(cell)) return "";
  if (noNewPrice(cell, prev)) return "No reading";
  const n = Number(cell.pct);
  if (Number.isFinite(n)) {
    if (n !== 0 && Math.abs(n) < 0.05) {
      const sign = n > 0 ? "+" : "";
      return sign + n.toFixed(2) + "%";
    }
    if (Math.abs(n) < 0.05) return "0.0%";
    return (n > 0 ? "+" : "") + n.toFixed(1) + "%";
  }
  return money(cell.price);
}

const CSS = `<style id="home-pulse-css">
.home-pulse{margin:0 0 28px;padding:14px 14px 12px;border:1px solid var(--line);border-radius:22px;background:var(--surface)}
.hp-head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin:0 0 12px}
.hp-head h2{margin:0;font:600 22px/1.2 var(--display);letter-spacing:-.02em;color:var(--ink)}
.hp-head a{min-height:44px;display:inline-flex;align-items:center;font:600 15px/1 var(--sans);color:var(--accent);text-decoration:none}
.hp-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}
.hp-grid{display:grid;grid-template-columns:minmax(120px,1.5fr) repeat(var(--m),minmax(72px,1fr));gap:6px}
.hp-hh{min-height:44px;display:flex;align-items:flex-end;color:var(--dim);font:600 12px/1.2 var(--sans)}
.hp-name{min-height:44px;display:flex;flex-direction:column;justify-content:center;min-width:0;position:sticky;left:0;background:var(--surface);z-index:1}
.hp-name strong{font:600 14px/1.2 var(--sans);color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hp-name span{color:var(--dim);font:500 12px/1.2 var(--sans)}
.hp-cell{min-height:44px;display:flex;align-items:center;justify-content:center;border-radius:12px;font:600 13px/1 var(--sans);padding:4px 2px}
.hp-flat{background:var(--heat-flat);color:var(--heat-flat-ink)}
.hp-u1{background:var(--heat-u1);color:var(--heat-u1-ink)}
.hp-u2{background:var(--heat-u2);color:var(--heat-u2-ink)}
.hp-u3{background:var(--heat-u3);color:var(--heat-u3-ink)}
.hp-d1{background:var(--heat-d1);color:var(--heat-d1-ink)}
.hp-d2{background:var(--heat-d2);color:var(--heat-d2-ink)}
.hp-d3{background:var(--heat-d3);color:var(--heat-d3-ink)}
.hp-src{margin:10px 0 0;color:var(--dim);font:500 13px/1.4 var(--sans)}
@media (max-width:759px){
.home-pulse{padding:12px}
.hp-grid{grid-template-columns:minmax(84px,.8fr) repeat(var(--m),minmax(0,1fr))}
.hp-cell{font-size:12px;padding:2px}
.hp-hh{font-size:11px;min-height:32px}
.hp-name strong{font-size:13px}
}
</style>`;

export function miniHeatmap(doc) {
  const asOf = String(doc && doc.asOf || "");
  const source = String(doc && doc.source || "").trim();
  const rows = Array.isArray(doc && doc.rows) ? doc.rows : [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf) || !source) return "";
  const usable = rows.filter((row) => row && (row.set || row.name) && Array.isArray(row.cells));
  const monthSet = new Set();
  for (const row of usable) {
    for (const cell of row.cells) {
      if (cellShown(cell) && /^\d{4}-\d{2}$/.test(String(cell.month || ""))) monthSet.add(cell.month);
    }
  }
  const months = [...monthSet].sort().slice(-4);
  if (!months.length) return "";
  const picked = [];
  for (const row of usable) {
    const hit = months.some((month) => cellShown((row.cells || []).find((cell) => cell && cell.month === month)));
    if (!hit) continue;
    picked.push(row);
    if (picked.length >= 8) break;
  }
  if (!picked.length) return "";
  const head = `<div class="hp-hh"></div>` + months.map((month) => `<div class="hp-hh">${esc(monthLabel(month))}</div>`).join("");
  const body = picked.map((row) => {
    const label = String(row.set || row.name);
    const kind = TYPE[row.type] || "Sealed";
    const name = `<div class="hp-name"><strong>${esc(label)}</strong><span>${esc(kind)}</span></div>`;
    const cells = months.map((month) => {
      const cell = (row.cells || []).find((item) => item && item.month === month) || null;
      const prev = (row.cells || [])
        .filter((item) => item && item.month && item.month < month)
        .sort((a, b) => (a.month < b.month ? 1 : a.month > b.month ? -1 : 0))[0] || null;
      const text = cellText(cell, prev);
      if (!text) return `<span class="hp-cell" aria-hidden="true"></span>`;
      const step = noNewPrice(cell, prev) ? "flat" : heatStep(cell.pct);
      const tip = `${label}, ${monthLabel(month)}, ${text}`;
      return `<span class="hp-cell hp-${step}" title="${esc(tip)}">${esc(text)}</span>`;
    }).join("");
    return name + cells;
  }).join("");
  const day = prettyAsOf(asOf);
  if (!day) return "";
  const noun = usable.length === 1 ? "product" : "products";
  const note = `${esc(source)}, ${esc(day)}. ${picked.length} of ${usable.length} ${noun} on file.`;
  return `${CSS}<section class="home-pulse" id="home-pulse" aria-labelledby="home-pulse-h">
<div class="hp-head"><h2 id="home-pulse-h">Sealed, month by month</h2><a href="/heatmap">Full heatmap</a></div>
<div class="hp-scroll"><div class="hp-grid" style="--m:${months.length}">${head}${body}</div></div>
<p class="hp-src">${note}</p>
</section>`;
}

export async function paintHomePulse(html, fetchImpl = fetch) {
  const src = String(html || "");
  if (!src.includes('<div id="home-pulse"></div>')) return src;
  let block = "";
  try {
    block = miniHeatmap(await loadJson("sealed-market-pulse.json", fetchImpl));
  } catch {
    block = "";
  }
  return src.replace('<div id="home-pulse"></div>', block);
}
