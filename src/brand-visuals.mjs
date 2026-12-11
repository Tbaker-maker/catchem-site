import { ROOT_CSS, LEGACY_HEAT_CSS } from "./design.mjs";
import { TOKENS } from "./design.mjs";
// Sealed Market Pulse heatmap and the share cards that use the same mark.
// Prices are TCGplayer market figures on file. A finished month is its month
// end figure; the month still running is the latest reading, labelled so far.

import { ALLOWED_IMAGE_HOSTS, allowedImageUrl, BRAND } from "./brand.mjs";
import { sealedCutoutSrc } from "./catalogue-image.mjs";
import { ownerBootTag, poSlot } from "./post-office/owner.mjs";
import { aliasInstall } from "./search-alias.mjs";
import { createRank } from "./catalog-rank.mjs";

export const AS_OF = "2026-10-27";
export const SOURCE = "TCGplayer market";
export const BASELINE = 76;

// Booster boxes are taller than ETBs. Both sit on BASELINE.
export const KIND_HEIGHT = Object.freeze({
  "booster-box": 72,
  "pc-etb": 58,
  etb: 54,
  "booster-pack": 36,
});

const TYPE_LABEL = {
  "booster-box": "Booster box",
  "pc-etb": "PC ETB",
  etb: "ETB",
  "booster-pack": "Booster pack",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function cell(month, pct, price, priceDate) {
  let direction = null;
  if (pct != null && Number.isFinite(Number(pct))) {
    const n = Number(pct);
    direction = n > 0 ? "up" : n < 0 ? "down" : "flat";
  }
  return { month, pct, price, priceDate, direction };
}

export const MARKET_MEDIAN = Object.freeze([
  { ym: "2026-07", pct: -0.5532 },
  { ym: "2026-08", pct: -1.1614 },
  { ym: "2026-09", pct: -0.8687 },
  { ym: "2026-10", pct: -1.6587 },
]);

// Four rows on file, including misses and a down month. Not a win list.
export const PULSE_SAMPLE = Object.freeze([
  {
    id: "tcgcsv-242436",
    name: "Evolving Skies Booster Box",
    set: "Evolving Skies",
    type: "booster-box",
    tcgPlayerId: 242436,
    cells: [
      cell("2026-07", -5.989, 2510.64, "2026-07-31"),
      cell("2026-08", -2.2592, 2453.92, "2026-08-31"),
      cell("2026-09", -6.4146, 2296.51, "2026-09-30"),
      cell("2026-10", -5.1195, 2178.94, "2026-10-27"),
    ],
  },
  {
    id: "tcgcsv-155661",
    name: "Ultra Prism Booster Box",
    set: "Ultra Prism",
    type: "booster-box",
    tcgPlayerId: 155661,
    cells: [
      cell("2026-07", null, null, null),
      cell("2026-08", null, null, null),
      cell("2026-09", null, null, null),
      cell("2026-10", null, 1561.08, "2026-10-27"),
    ],
  },
  {
    id: "tcgcsv-593355",
    name: "Prismatic Evolutions Elite Trainer Box",
    set: "Prismatic Evolutions",
    type: "etb",
    tcgPlayerId: 593355,
    cells: [
      cell("2026-07", -19.4703, 164.49, "2026-07-31"),
      cell("2026-08", -7.5202, 152.12, "2026-08-31"),
      cell("2026-09", -8.204, 139.64, "2026-09-30"),
      cell("2026-10", -14.3011, 119.67, "2026-10-27"),
    ],
  },
  {
    id: "tcgcsv-242811",
    name: "Celebrations Elite Trainer Box",
    set: "Celebrations",
    type: "etb",
    tcgPlayerId: 242811,
    cells: [
      cell("2026-07", -15.4902, 422.49, "2026-07-31"),
      cell("2026-08", -16.372, 353.32, "2026-08-31"),
      cell("2026-09", 0.9963, 356.84, "2026-09-30"),
      cell("2026-10", -6.4146, 333.95, "2026-10-27"),
    ],
  },
]);

export function kindHeight(kind) {
  return KIND_HEIGHT[kind] || 40;
}

// A passed cutout only. A miss is empty so the stage can draw a neutral tile.
// Never the TCGplayer CDN jpg and never a card-img proxy.
export function productImage(row, cutDoc) {
  const cut = sealedCutoutSrc(row, cutDoc);
  const src = cut && cut.src ? String(cut.src) : "";
  if (!src.startsWith("/data/cutouts/")) return "";
  if (/\.jpe?g(?:$|\?)/i.test(src)) return "";
  return src;
}

export function pctLabel(n) {
  if (n == null || !Number.isFinite(Number(n))) return "No reading";
  const v = Number(n);
  if (Math.abs(v) < 0.05) return "0.0%";
  const sign = v > 0 ? "+" : "";
  return sign + v.toFixed(1) + "%";
}

// A later month that reprints the previous price is not a new price.
// The daily file keeps the last TCGplayer market until a different one lands.
export function noNewPrice(cell, prev) {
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

// A month change cell shows that month's signed percent.
// A month with no price of its own says "No reading". It does not repeat
// last month's dollar. A first month on file has its own price and no prior
// month, so the cell shows that price. The dollar for a real percent sits
// on the hover, not in place of the percent.
export function cellLabel(cell, prev) {
  if (noNewPrice(cell, prev)) return "No reading";
  if (cell && cell.pct != null && Number.isFinite(Number(cell.pct))) {
    const v = Number(cell.pct);
    if (v !== 0 && Math.abs(v) < 0.05) {
      const sign = v > 0 ? "+" : "";
      return sign + v.toFixed(2) + "%";
    }
    return pctLabel(cell.pct);
  }
  if (cell && cell.price != null && Number.isFinite(Number(cell.price)) && Number(cell.price) > 0) {
    return money(cell.price);
  }
  return "No reading";
}

export const HEAT_BANDS = [
  ["under-100", "Under $100", (n) => n < 100],
  ["100-499", "$100 to $499", (n) => n >= 100 && n < 500],
  ["500-1999", "$500 to $1,999", (n) => n >= 500 && n < 2000],
  ["2000-up", "$2,000 and up", (n) => n >= 2000],
];

export function heatBand(price) {
  const n = Number(price);
  if (!(n > 0)) return "";
  const hit = HEAT_BANDS.find((row) => row[2](n));
  return hit ? hit[0] : "";
}

export function lastMonths(months, range) {
  const all = (months || []).filter(Boolean);
  const n = range === "3" ? 3 : range === "6" ? 6 : all.length;
  return n >= all.length ? all.slice() : all.slice(-n);
}

export function latestCell(cells, months, needPct) {
  const want = new Set(months || []);
  const list = (cells || []).filter((c) => {
    if (!c || !want.has(c.month)) return false;
    if (needPct) return c.pct != null && Number.isFinite(Number(c.pct));
    return c.price != null && Number(c.price) > 0;
  });
  list.sort((a, b) => (a.month < b.month ? -1 : a.month > b.month ? 1 : 0));
  return list.length ? list[list.length - 1] : null;
}

export function foldHeatQuery(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function cellReason(cell, release) {
  if (quietBlank(cell, release)) return "Before release";
  if (cell && cell.missing === "before release") return "Before release";
  if (cell && cell.pct != null && Number.isFinite(Number(cell.pct))) return "";
  if (cell && cell.price != null && Number.isFinite(Number(cell.price)) && Number(cell.price) > 0) {
    return cell.missing === "no prior month" ? "No prior month on file" : "";
  }
  return "No price on file";
}

export function rowSearchText(row) {
  return foldHeatQuery([row && row.set, row && row.name, TYPE_LABEL[(row && row.type) || ""], row && row.era].filter(Boolean).join(" "));
}

export function rowMatchesHeat(row, months, query) {
  const q = query || {};
  const vis = lastMonths(months, q.range);
  const priced = latestCell(row && row.cells, vis, false);
  if (q.hideEmpty && !priced) return false;
  if (q.type && (row && row.type) !== q.type) return false;
  if (q.era && (row && row.era) !== q.era) return false;
  if (q.band && heatBand(priced && priced.price) !== q.band) return false;
  if (q.move) {
    const moved = latestCell(row && row.cells, vis, true);
    const dir = moved && moved.direction ? moved.direction : "";
    if (dir !== q.move) return false;
  }
  const needle = foldHeatQuery(q.q);
  if (needle) {
    const hay = rowSearchText(row);
    if (!needle.split(" ").every((part) => hay.includes(part))) return false;
  }
  return true;
}

export function sortHeatRows(rows, months, sort, range) {
  const vis = lastMonths(months, range);
  const indexed = (rows || []).map((row, i) => ({ row, i }));
  const key = String(sort || "file");
  indexed.sort((a, b) => {
    if (key === "name") {
      const cmp = String(a.row.set || "").localeCompare(String(b.row.set || ""), "en");
      return cmp || a.i - b.i;
    }
    if (key === "price") {
      const ap = Number((latestCell(a.row.cells, vis, false) || {}).price) || 0;
      const bp = Number((latestCell(b.row.cells, vis, false) || {}).price) || 0;
      if (ap !== bp) return bp - ap;
      return a.i - b.i;
    }
    if (key === "move") {
      const maxAbs = (row) => {
        let best = -1;
        for (const c of row.cells || []) {
          if (!vis.includes(c.month) || c.pct == null || !Number.isFinite(Number(c.pct))) continue;
          const abs = Math.abs(Number(c.pct));
          if (abs > best) best = abs;
        }
        return best;
      };
      const av = maxAbs(a.row);
      const bv = maxAbs(b.row);
      if (av !== bv) return bv - av;
      return a.i - b.i;
    }
    return a.i - b.i;
  });
  return indexed.map((item) => item.row);
}

export function prettyDay(iso) {
  const d = String(iso || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return "";
  return MONTHS[Number(d.slice(5, 7)) - 1] + " " + Number(d.slice(8, 10)) + ", " + d.slice(0, 4);
}

// A real YYYY-MM-DD only. Empty stays empty. Never the clock.
function isoAsOf(value) {
  const d = String(value ?? "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : "";
}

function dataDateLine(asOf) {
  const iso = isoAsOf(asOf);
  if (!iso) return "";
  const shown = prettyDay(iso) || iso;
  return `<p class="bv-asof" data-as-of="${esc(iso)}"><span>Data date</span> ${esc(shown)}.</p>`;
}

function brandBand(asOf) {
  return `<header class="bv-band" data-first-screen="390 1280"><a class="bv-mark" href="https://catchemtcg.com/">${esc(BRAND.wordmark)}</a>${dataDateLine(asOf)}</header>`;
}

export function foldSetName(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/&/g, " and ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function setTail(name) {
  const raw = String(name || "");
  if (raw.includes(":")) return raw.split(":").slice(1).join(":");
  if (raw.includes(" - ")) return raw.split(" - ").slice(1).join(" - ");
  return raw;
}

export function releaseForSet(name, sets) {
  const want = foldSetName(name);
  if (!want) return null;
  let best = null;
  for (const row of sets || []) {
    if (!row || !/^\d{4}-\d{2}-\d{2}$/.test(String(row.release || ""))) continue;
    const tail = foldSetName(setTail(row.name)).replace(/ base set$/, "");
    const full = foldSetName(row.name);
    let ok = tail === want || full === want;
    if (want === "sun and moon" && (tail === "sm base set" || full === "sm base set")) ok = true;
    if (want === "151" && /\b151\b/.test(full) && !full.includes("promo")) ok = true;
    if (!ok) continue;
    const len = tail.length || full.length;
    if (!best || len < best.len) best = { release: String(row.release), len };
  }
  return best ? best.release : null;
}

export function attachReleases(doc, setsDoc) {
  const sets = setsDoc && Array.isArray(setsDoc.sets) ? setsDoc.sets : [];
  const rows = (doc && Array.isArray(doc.rows) ? doc.rows : []).map((row) => {
    if (!row || typeof row !== "object") return row;
    const release = row.release || releaseForSet(row.set, sets);
    return release ? { ...row, release } : row;
  });
  return { ...(doc || {}), rows };
}

// A month before release with no percent is a quiet blank. A real percent stays.
export function quietBlank(cell, release) {
  if (!cell) return false;
  const hasPct = cell.pct != null && Number.isFinite(Number(cell.pct));
  if (hasPct) return false;
  if (cell.missing === "before release") return true;
  const rel = String(release || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(rel) || !cell.month) return false;
  return cell.month < rel.slice(0, 7);
}

// Pulse doc flag stays off. Only a proven icon may render, and only when it is on.
export const MOMENTUM_LABELS = Object.freeze({
  "momentum-picking-up": "Picking up",
  "momentum-slowing": "Slowing",
  "momentum-flat": "Flat",
  "duration-longer": "Longer than usual",
  "duration-shorter": "Shorter than usual",
  "duration-usual": "About usual",
  "pattern-same": "Same as last time",
  "pattern-different": "Different from last time",
});

export function momentumOn(doc) {
  return !!(doc && doc.flag === "on");
}

export function visibleMomentum(row, flagOn) {
  if (flagOn !== true) return [];
  const list = Array.isArray(row && row.momentum) ? row.momentum : [];
  const out = [];
  for (const icon of list) {
    if (!icon || icon.proven !== true) continue;
    const label = MOMENTUM_LABELS[icon.id];
    if (!label) continue;
    out.push({ id: icon.id, label });
  }
  return out;
}

function monthLabel(ym) {
  const [y, m] = String(ym).split("-");
  return MONTHS[Number(m) - 1] + " " + String(y);
}

// The last day of a YYYY-MM month as a YYYY-MM-DD string, from the calendar
// alone. Never the clock: every date here comes from the data file.
function monthEndIso(ym) {
  const month = String(ym || "").slice(0, 7);
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  if (!y || !(m >= 1 && m <= 12)) return "";
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return month + "-" + String(last).padStart(2, "0");
}

// A month is still in progress when the data date falls inside it, before its
// last day. A data date on the last day, or in a later month, closes it, and
// a missing data date claims nothing either way.
export function monthInProgress(ym, asOf) {
  const iso = isoAsOf(asOf);
  const month = String(ym || "").slice(0, 7);
  if (!iso || !/^\d{4}-\d{2}$/.test(month)) return false;
  if (iso.slice(0, 7) !== month) return false;
  return iso < monthEndIso(month);
}

const MONTHS_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// The page heading. A finished month keeps the month end framing. The month
// still running is named as so far, never as month end.
export function marketHeading(lastYm, asOf) {
  if (monthInProgress(lastYm, asOf)) {
    const m = Number(String(lastYm).slice(5, 7));
    return (MONTHS_FULL[m - 1] || "") + " so far.";
  }
  return "Month end market.";
}

// Phone headers: the full "Dec 2026" on desktop, and on phones a short stack, month over two digit
// year, that sticks just right of the sticky Product column so the month stays readable when the
// column slides under it. A stack that cannot fit whole in the visible part of its column is hidden.
function monthStack(ym) {
  const [y, m] = String(ym).split("-");
  return `<span class="bv-hh-full" aria-hidden="true">${esc(monthLabel(ym))}</span><span class="bv-hh-label" aria-hidden="true"><span>${esc(MONTHS[Number(m) - 1] || "")}</span><span>${esc(String(y).slice(-2))}</span></span>`;
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"]/g, (c) => {
    if (c === "&") return "&" + "amp;";
    if (c === "<") return "&" + "lt;";
    if (c === ">") return "&" + "gt;";
    if (c === '"') return "&" + "quot;";
    return c;
  });
}

function money(n) {
  if (!(Number(n) > 0)) return "";
  return "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// Each cutout is about 110 KB and there are 50 or more rows. Only the rows on screen at load fetch right
// away and ahead of the rest; the others wait until they scroll near, so the first rows are not queued
// behind megabytes of images below the fold.
const EAGER_ROWS = 8;

function stage(row, cutDoc, index = 99) {
  const h = kindHeight(row.type);
  const src = productImage(row, cutDoc);
  // The picture's own width and height let the page reserve its width before a lazy picture loads. Without them
  // an unloaded picture is 0 wide and the row jumps when it arrives.
  const cut = src ? sealedCutoutSrc(row, cutDoc) : null;
  const dims = cut && cut.width > 0 && cut.height > 0 ? ` width="${cut.width}" height="${cut.height}"` : "";
  const load = index < EAGER_ROWS ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';
  const inner = src
    ? `<img alt=""${dims} style="height:${h}px" ${load} decoding="async" src="${esc(src)}">`
    : `<span class="bv-ph" style="height:${h}px" aria-hidden="true"></span>`;
  return `<span class="bv-stage" data-baseline="${BASELINE}" data-kind="${esc(row.type)}" data-h="${h}">${inner}</span>`;
}

function monthsOf(rows) {
  const seen = [];
  for (const row of rows) {
    for (const c of row.cells || []) {
      if (c && c.month && !seen.includes(c.month)) seen.push(c.month);
    }
  }
  return seen;
}

// Chart view slot for one product and month. Same cell, same call as the grid:
// a month with no reading of its own gets no bar, only the grid's own label.
// A before release month gets no bar and no label, like the grid's blank.
// Bar height is the month change against the biggest move on the page, so
// bars compare across products. The percent itself is always printed.
function chartSlot(row, month, scaleMax) {
  const rowCells = row.cells || [];
  const c = rowCells.find((item) => item.month === month) || { month, pct: null };
  const prev = rowCells
    .filter((item) => item && item.month && item.month < month)
    .sort((a, b) => (a.month < b.month ? 1 : a.month > b.month ? -1 : 0))[0] || null;
  const mon = `<span class="bv-bar-mon">${esc(MONTHS[Number(String(month).slice(5, 7)) - 1] || "")}</span>`;
  const lab = (text, none) => `<div class="bv-bar-lab"><span class="bv-bar-pct${none ? " bv-bar-none" : ""}">${esc(text)}</span>${mon}</div>`;
  const zones = (up, dn) => `<div class="bv-zone bv-zone-up">${up}</div><div class="bv-zone bv-zone-dn">${dn}</div>`;
  if (quietBlank(c, row.release)) {
    return `<div class="bv-slot" data-month="${esc(month)}" title="Before release">${zones("", "")}${lab("", true)}</div>`;
  }
  const held = noNewPrice(c, prev);
  const label = cellLabel(c, prev);
  const hasPct = !held && c.pct != null && Number.isFinite(Number(c.pct));
  if (!hasPct) {
    return `<div class="bv-slot" data-month="${esc(month)}" title="${esc(label)}">${zones("", "")}${lab(label, true)}</div>`;
  }
  const v = Number(c.pct);
  const tip = `${row.set} ${monthLabel(month)} ${label}`;
  if (v === 0) {
    return `<div class="bv-slot" data-month="${esc(month)}" title="${esc(tip)}">${zones(`<span class="bv-bar bv-bar-flat"></span>`, "")}${lab(label, false)}</div>`;
  }
  const h = Math.max(4, Math.round((Math.abs(v) / scaleMax) * 1000) / 10);
  if (v > 0) {
    return `<div class="bv-slot" data-month="${esc(month)}" title="${esc(tip)}">${zones(`<span class="bv-bar bv-bar-up" style="--h:${h}%"></span>`, "")}${lab(label, false)}</div>`;
  }
  return `<div class="bv-slot" data-month="${esc(month)}" title="${esc(tip)}">${zones("", `<span class="bv-bar bv-bar-dn" style="--h:${h}%"></span>`)}${lab(label, false)}</div>`;
}

export function heatmapHtml(rows = PULSE_SAMPLE, opts = {}) {
  const months = monthsOf(rows);
  const cutDoc = opts.cutouts || null;
  const showMomentum = opts.momentum === true;
  const head = `<div class="bv-head"><div class="bv-hh">Product</div>`
    + months.map((m) => `<div class="bv-hh" data-month="${esc(m)}" aria-label="${esc(monthLabel(m))}">${monthStack(m)}</div>`).join("")
    + `</div>`;
  const body = rows.map((row, index) => {
    const icons = visibleMomentum(row, showMomentum);
    const mom = icons.length
      ? `<span class="bv-mom">${icons.map((icon) => `<span class="bv-chip">${esc(icon.label)}</span>`).join("")}</span>`
      : "";
    const name = `<div class="bv-name">${stage(row, cutDoc, index)}<span class="bv-copy"><strong title="${esc(row.set)}">${esc(row.set)}</strong><span>${esc(TYPE_LABEL[row.type] || "Sealed")}</span>${mom}</span>${poSlot(row.id, "sealed", { overflow: true })}</div>`;
    const cells = months.map((month) => {
      const rowCells = row.cells || [];
      const c = rowCells.find((item) => item.month === month) || { month, pct: null };
      const prev = rowCells
        .filter((item) => item && item.month && item.month < month)
        .sort((a, b) => (a.month < b.month ? 1 : a.month > b.month ? -1 : 0))[0] || null;
      const held = noNewPrice(c, prev);
      if (quietBlank(c, row.release)) {
        return `<span class="bv-blank" data-month="${esc(month)}" title="${esc("Before release")}"></span>`;
      }
      const label = cellLabel(c, prev);
      const reason = cellReason(c, row.release);
      const up = !held && c.direction === "up";
      const down = !held && c.direction === "down";
      const cls = up ? "bv-cell bv-up" : down ? "bv-cell bv-down" : "bv-cell";
      const wash = (up || down) ? Math.min(0.88, 0.42 + Math.abs(Number(c.pct)) / 40 * 0.46).toFixed(2) : "0";
      const mirrored = c.priceSource === "archived-market" || c.mirrored === true;
      const readDay = c.readAt || c.priceDate || "";
      const srcBits = [];
      const rawSource = String(c.priceSource || "");
      if (mirrored) srcBits.push("Archived TCGplayer market");
      else if (/tcgcsv-daily|tcgsv-daily|archived-market/i.test(rawSource)) srcBits.push("TCGplayer market");
      else if (rawSource) srcBits.push(rawSource);
      if (readDay) srcBits.push("read " + prettyDay(readDay));
      if (c.listingsCount != null && Number.isFinite(Number(c.listingsCount))) {
        const n = Number(c.listingsCount);
        srcBits.push(n === 1 ? "1 listing counted" : `${n} listings counted`);
      }
      const priceBit = held ? "" : money(c.price);
      const tipCore = (priceBit && label !== priceBit) ? priceBit + " " + label : label;
      const why = reason && (label === "No reading" || label === priceBit) ? ". " + reason : (reason ? ". " + reason : "");
      const srcNote = !held && srcBits.length ? " (" + srcBits.join(", ") + ")" : "";
      const tip = tipCore + why + srcNote;
      const priced = !held && c.price != null && Number(c.price) > 0 ? "1" : "0";
      const pctVal = !held && c.pct != null && Number.isFinite(Number(c.pct)) ? String(c.pct) : "";
      const dir = held ? "" : (c.direction || "");
      return `<button type="button" class="${cls}" style="--wash:${wash}" data-month="${esc(month)}" data-priced="${priced}" data-pct="${esc(pctVal)}" data-dir="${esc(dir)}" data-price="${!held && c.price != null && Number(c.price) > 0 ? String(c.price) : ""}" aria-label="${esc(row.set + " " + monthLabel(month) + " " + tip)}" title="${esc(tip)}">${esc(label)}</button>`;
    }).join("");
    return `<div class="bv-row" data-i="${index}" data-type="${esc(row.type || "")}" data-era="${esc(row.era || "")}" data-search="${esc(rowSearchText(row))}">${name}${cells}</div>`;
  }).join("");
  let scaleMax = 0;
  for (const row of rows) {
    for (const c of row.cells || []) {
      if (c && c.pct != null && Number.isFinite(Number(c.pct))) scaleMax = Math.max(scaleMax, Math.abs(Number(c.pct)));
    }
  }
  const charts = `<div class="bv-charts" id="heat-charts" hidden>` + rows.map((row, index) => {
    const slots = months.map((month) => chartSlot(row, month, scaleMax)).join("");
    const name = `<div class="bv-chart-name"><span class="bv-copy"><strong title="${esc(row.set)}">${esc(row.set)}</strong><span>${esc(TYPE_LABEL[row.type] || "Sealed")}</span></span></div>`;
    return `<div class="bv-chart" data-i="${index}" data-type="${esc(row.type || "")}" data-era="${esc(row.era || "")}" data-search="${esc(rowSearchText(row))}">${name}<div class="bv-chart-scroll"><div class="bv-bars" style="--m:${months.length}">${slots}</div></div></div>`;
  }).join("") + `</div>`;
  const viewSwitch = `<div class="bv-viewrow"><div class="bv-view" role="group" aria-label="Heatmap view"><button type="button" id="heat-view-grid" class="bv-view-btn is-on" aria-pressed="true">Grid</button><button type="button" id="heat-view-chart" class="bv-view-btn" aria-pressed="false">Chart</button></div></div>`;
  const last = opts.median || MARKET_MEDIAN[MARKET_MEDIAN.length - 1];
  const medText = last.pct == null ? "not published: no new prices in that month" : pctLabel(last.pct);
  const source = opts.source || SOURCE;
  const asOf = Object.prototype.hasOwnProperty.call(opts, "asOf") ? isoAsOf(opts.asOf) : AS_OF;
  const day = prettyDay(asOf);
  const sourceBit = day ? `${esc(source)}, ${esc(day)}` : esc(source);
  const types = [...new Set(rows.map((r) => r.type).filter((key) => TYPE_LABEL[key]))];
  const eras = [...new Set(rows.map((r) => r.era).filter(Boolean))].sort((a, b) => a.localeCompare(b, "en"));
  const typeOpts = types.map((key) => `<option value="${esc(key)}">${esc(TYPE_LABEL[key])}</option>`).join("");
  const eraOpts = eras.map((name) => `<option value="${esc(name)}">${esc(name)}</option>`).join("");
  const bandOpts = HEAT_BANDS.map((band) => `<option value="${esc(band[0])}">${esc(band[1])}</option>`).join("");
  const chip = (key, value, label) => `<button type="button" class="bv-chip" data-filter="${esc(key)}" data-value="${esc(value)}">${esc(label)}</button>`;
  const typeChips = chip("type", "", "All types") + types.map((key) => chip("type", key, TYPE_LABEL[key])).join("");
  const eraChips = chip("era", "", "All eras") + eras.map((name) => chip("era", name, name)).join("");
  const moveChips = chip("move", "", "All moves") + chip("move", "up", "Up") + chip("move", "down", "Down") + chip("move", "flat", "Flat");
  const bandChips = chip("band", "", "All prices") + HEAT_BANDS.map((band) => chip("band", band[0], band[1])).join("");
  const rangeChips = chip("range", "all", "All months") + chip("range", "6", "Last 6 months") + chip("range", "3", "Last 3 months");
  const sortChips = chip("sort", "file", "On file") + chip("sort", "name", "Name") + chip("sort", "price", "Highest price") + chip("sort", "move", "Biggest move");
  const tools = `<div class="bv-tools">${poSlot("heatmap", "sealed")}
      <div class="bv-search">
        <input id="heat-q" class="bv-q" type="search" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="heat-finder" enterkeyhint="search" placeholder="Search sets or products" aria-label="Search sets or products" autocomplete="off">
        <div id="heat-finder" class="bv-finder" role="listbox" hidden></div>
        <p id="heat-didyou" class="bv-didyou" hidden>Did you mean</p>
      </div>
      <div class="bv-toolrow">
        <button type="button" id="heat-filters" class="bv-filters-btn" aria-expanded="false" aria-controls="heat-filter-panel">Filters</button>
        <button type="button" id="heat-hide-empty" class="bv-switch" role="switch" aria-checked="true">Hide empty rows <span class="bv-switch-state">On</span></button>
        ${viewSwitch}
      </div>
      <div id="heat-pills" class="bv-pills"></div>
      <div id="heat-filter-panel" class="bv-panel" hidden>
        <div class="bv-group" role="group" aria-labelledby="heat-type-lab"><p id="heat-type-lab">Product type</p>${typeChips}</div>
        <div class="bv-group" role="group" aria-labelledby="heat-era-lab"><p id="heat-era-lab">Era</p>${eraChips}</div>
        <div class="bv-group" role="group" aria-labelledby="heat-move-lab"><p id="heat-move-lab">Latest move</p>${moveChips}</div>
        <div class="bv-group" role="group" aria-labelledby="heat-band-lab"><p id="heat-band-lab">Price</p>${bandChips}</div>
        <div class="bv-group" role="group" aria-labelledby="heat-range-lab"><p id="heat-range-lab">Months</p>${rangeChips}</div>
        <div class="bv-group" role="group" aria-labelledby="heat-sort-lab"><p id="heat-sort-lab">Sort</p>${sortChips}</div>
        <div class="bv-native">
          <select id="heat-type" aria-label="Product type"><option value="">All types</option>${typeOpts}</select>
          <select id="heat-era" aria-label="Era"><option value="">All eras</option>${eraOpts}</select>
          <select id="heat-move" aria-label="Latest move"><option value="">All moves</option><option value="up">Up</option><option value="down">Down</option><option value="flat">Flat</option></select>
          <select id="heat-band" aria-label="Price band"><option value="">All prices</option>${bandOpts}</select>
          <select id="heat-range" aria-label="Months on the grid"><option value="all">All months</option><option value="6">Last 6 months</option><option value="3">Last 3 months</option></select>
          <select id="heat-sort" aria-label="Sort rows"><option value="file">On file</option><option value="name">Name</option><option value="price">Highest price</option><option value="move">Biggest move</option></select>
        </div>
      </div>
      <button type="button" id="heat-clear" class="bv-clear" hidden>Clear all</button>
      <p class="bv-count" id="heat-count">Showing ${rows.length} products</p>
      <p class="bv-empty" id="heat-empty" hidden>Nothing matches these filters.</p>
    </div>`;
  const legend = `<div class="bv-legend" role="group" aria-label="Color scale for month change">
      <span class="bv-legend-k">Month change</span>
      <span class="bv-swatch bv-swatch-down" aria-hidden="true"></span>
      <span class="bv-legend-lab">Down</span>
      <span class="bv-swatch bv-swatch-mid" aria-hidden="true"></span>
      <span class="bv-legend-lab">Flat</span>
      <span class="bv-swatch bv-swatch-up" aria-hidden="true"></span>
      <span class="bv-legend-lab">Up</span>
      <span class="bv-swatch bv-swatch-empty" aria-hidden="true"></span>
      <span class="bv-legend-lab">No reading</span>
    </div>`;
  const medLead = monthInProgress(last.ym, asOf)
    ? `${esc(monthLabel(last.ym))} so far, sealed market median ${esc(medText)}`
    : `${esc(monthLabel(last.ym))} sealed market median ${esc(medText)}`;
  return `<section class="bv-card" id="heat">
    <p class="bv-median" id="heat-median">${medLead}. ${sourceBit}.</p>
    ${tools}
    <div class="bv-scroll">
      <div class="bv-heat" style="--m:${months.length}">${head}${body}</div>
    </div>
    ${charts}
    ${legend}
    <p class="bv-note">A month with no price of its own says No reading. A repeated price stays out of the median. A month before release is blank. These rows are on file.</p>
  </section>`;
}

export const BRAND_CSS = `
.bv-page{margin:0;background:${BRAND.paper};color:${BRAND.ink};font:16px/1.4 ${BRAND.font};padding:20px 16px 48px}
.bv-mark{color:${TOKENS.ink};font:600 28px/1 ${BRAND.font};letter-spacing:-0.03em;text-decoration:none;min-height:44px;display:inline-flex;align-items:center}
.bv-band{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px;position:sticky;top:0;z-index:30;background:${BRAND.paper};padding:0 0 8px}
.bv-band .bv-asof{margin:0}
@media (max-width:390px){.bv-band{display:flex;position:sticky;top:0;background:${BRAND.paper}}}
@media (min-width:1280px){.bv-band{display:flex;position:sticky;top:0;background:${BRAND.paper}}}
.bv-nav{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 4px}
.bv-nav a{min-height:44px;display:inline-flex;align-items:center;padding:0 14px;border-radius:999px;border:1px solid ${BRAND.line};color:${BRAND.ink};text-decoration:none;font:600 15px/1 ${BRAND.font}}
.bv-nav a[aria-current="page"]{background:${BRAND.gold};color:var(--brand-ink);border-color:${BRAND.gold}}
.bv-kicker{margin:14px 0 0;color:${TOKENS.ink};font:600 12px/1 ${BRAND.font};letter-spacing:.08em;text-transform:uppercase}
.bv-page h1{margin:8px 0 6px;font:600 34px/1.05 ${BRAND.font};letter-spacing:-0.03em}
.bv-src{margin:0 0 2px;color:${BRAND.dim};font:15px/1.4 ${BRAND.font}}
.bv-asof{margin:0 0 16px;color:${BRAND.ink};font:600 20px/1.3 ${BRAND.font};letter-spacing:-0.02em}
.bv-asof span{color:${TOKENS.ink}}
.bv-card{background:var(--surface);border:1px solid ${BRAND.line};border-radius:22px;padding:14px}
.bv-scroll{overflow:auto;max-height:calc(100vh - 220px);border-radius:16px;-webkit-overflow-scrolling:touch}
.bv-heat{display:flex;flex-direction:column;gap:6px;min-width:calc(var(--name-w,280px) + var(--m) * 102px)}
.bv-head,.bv-row{display:grid;grid-template-columns:var(--name-w,280px) repeat(var(--m), minmax(96px, 1fr));gap:6px}
.bv-row[hidden]{display:none}
.bv-head{position:sticky;top:0;z-index:3;background:var(--surface);padding-bottom:2px}
.bv-hh{min-height:44px;display:flex;align-items:flex-end;color:${BRAND.dim};font:600 13px/1.2 ${BRAND.font}}
.bv-hh:first-child{position:sticky;left:0;background:var(--surface);z-index:4}
.bv-hh-label{display:none}
.bv-name{display:flex;gap:8px;align-items:flex-end;min-height:76px;position:sticky;left:0;background:var(--surface);z-index:2;overflow:visible;padding-right:6px;box-shadow:6px 0 8px -6px rgba(0,0,0,.55)}
.bv-tools{margin:0 0 12px}
.bv-search{position:relative;margin:0 0 8px}
.bv-q{box-sizing:border-box;width:100%;max-width:420px;height:44px;min-height:44px;border-radius:14px;border:1px solid ${BRAND.line};background:var(--paper);color:${BRAND.ink};font:15px/1.2 ${BRAND.font};padding:0 12px}
.bv-finder{position:absolute;z-index:40;left:0;right:0;max-width:420px;top:48px;background:var(--surface);border:1px solid ${BRAND.line};border-radius:16px;max-height:280px;overflow:auto;padding:6px}
.bv-finder[hidden]{display:none}
.bv-finder a{display:flex;align-items:center;gap:10px;min-height:44px;padding:6px 8px;border-radius:12px;color:${BRAND.ink};text-decoration:underline;text-underline-offset:2px}
.bv-finder img{width:36px;height:50px;object-fit:contain;background:var(--paper);border-radius:6px;flex:none}
.bv-finder b,.bv-finder span{display:block}
.bv-didyou{margin:6px 0 0;color:${BRAND.ink};font:15px/1.3 ${BRAND.font}}
.bv-didyou[hidden]{display:none}
.bv-didyou button{min-height:44px;margin-left:6px;padding:0 12px;border-radius:999px;border:1px solid ${BRAND.ink};background:var(--paper);color:${BRAND.ink};font:600 15px/1 ${BRAND.font}}
.bv-toolrow{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.bv-filters-btn,.bv-switch,.bv-chip,.bv-pill,.bv-clear{min-height:44px;border-radius:999px;border:1px solid ${BRAND.line};background:var(--paper);color:${BRAND.ink};font:600 15px/1 ${BRAND.font};padding:0 14px}
.bv-filters-btn[aria-expanded="true"],.bv-chip.is-on,.bv-switch[aria-checked="true"]{background:${BRAND.gold};color:${BRAND.ink};border-color:${BRAND.ink}}
.bv-panel{display:grid;gap:10px;margin:8px 0;padding:12px;border:1px solid ${BRAND.line};border-radius:16px;background:var(--paper)}
.bv-panel[hidden]{display:none}
.bv-group{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.bv-group p{flex:1 0 100%;margin:0;font:600 13px/1.2 ${BRAND.font};color:${BRAND.ink}}
.bv-pills{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 0}
.bv-pills:empty{display:none}
.bv-native{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.bv-median{margin:0 0 12px;color:${BRAND.ink};font:600 18px/1.35 ${BRAND.font}}
@media (max-width:390px){.bv-q{max-width:none}.bv-finder{max-width:none}.bv-toolrow{width:100%}}
@media (min-width:1280px){.bv-q{max-width:420px}.bv-toolrow{flex-wrap:nowrap}}
.bv-filters{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.bv-filters input[type=search],.bv-filters select,.bv-filters .bv-clear{min-height:44px;border-radius:14px;border:1px solid ${BRAND.line};background:var(--paper);color:${BRAND.ink};font:15px/1.2 ${BRAND.font};padding:0 12px}
.bv-filters input[type=search]{flex:1 1 220px;min-width:180px}
.bv-filters select{flex:0 1 auto}
.bv-filters .bv-clear{border-radius:999px;padding:0 18px;background:${BRAND.gold};color:var(--brand-ink);font-weight:600;border-color:${BRAND.gold}}
.bv-toggle{display:inline-flex;align-items:center;gap:8px;min-height:44px;color:${BRAND.ink};font:15px/1.3 ${BRAND.font}}
.bv-toggle input{width:18px;height:18px;accent-color:${TOKENS.ink}}
.bv-count,.bv-empty{margin:8px 0 0;color:${BRAND.dim};font:14px/1.4 ${BRAND.font}}
.bv-stage{height:${BASELINE}px;display:flex;align-items:flex-end;justify-content:center;flex:0 0 auto;width:72px;padding:4px 4px 0;border-radius:12px;background:rgba(239,233,222,.16)}
.bv-stage img,.bv-ph{width:auto;max-width:64px;display:block;object-fit:contain;object-position:center bottom;border-radius:8px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.65)) drop-shadow(0 0 1px rgba(0,0,0,.4))}
.bv-ph{width:62%;min-width:28px;border-radius:10px;background:var(--paper)}
.bv-copy{display:flex;flex-direction:column;min-width:0;padding-bottom:4px;overflow:visible}
.bv-copy strong{font-weight:600;font-size:14px;line-height:1.25;font-family:${BRAND.font};letter-spacing:-0.02em;white-space:normal;overflow-wrap:normal;word-break:normal;hyphens:none;-webkit-hyphens:none}
.bv-row a,.bv-row a:visited,.bv-row a:hover,a.po-make,a.po-make:visited,a.po-make:hover{color:var(--ink);text-decoration:underline;text-underline-offset:2px}
.bv-copy > span:not(.bv-mom){color:${BRAND.dim};font:12px/1.3 ${BRAND.font}}
.bv-mom{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}
.bv-chip{border:1px solid ${BRAND.line};border-radius:999px;padding:3px 8px;color:${BRAND.ink};font:600 11px/1.2 ${BRAND.font}}
.bv-cell{min-width:44px;min-height:44px;border:0;border-radius:14px;background:rgba(239,233,222,.06);color:${BRAND.dim};font-family:${BRAND.font};font-size:15px;font-weight:600;line-height:1.15;padding:8px 4px}
.bv-blank{min-width:44px;min-height:44px;border-radius:14px;background:transparent}
.bv-up{background:rgba(46,110,72,var(--wash));color:${BRAND.ink}}
.bv-down{background:rgba(140,55,55,var(--wash));color:${BRAND.ink}}
.bv-cell:focus-visible{outline:2px solid ${TOKENS.ink};outline-offset:2px}
.bv-legend{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:12px 2px 0;color:${BRAND.dim};font:13px/1.3 ${BRAND.font}}
.bv-legend-k{color:${TOKENS.ink};font-weight:600;letter-spacing:.04em;text-transform:uppercase;font-size:11px;margin-right:4px}
.bv-legend-lab{margin-right:4px}
.bv-swatch{width:18px;height:18px;border-radius:6px;display:inline-block;flex:0 0 auto}
.bv-swatch-down{background:rgba(140,55,55,.75)}
.bv-swatch-mid{background:rgba(239,233,222,.12)}
.bv-swatch-up{background:rgba(46,110,72,.75)}
.bv-swatch-empty{background:rgba(239,233,222,.08);box-shadow:inset 0 0 0 1px ${BRAND.line}}
.bv-scroll[hidden]{display:none}
.bv-viewrow{margin:10px 0 0}
.bv-view{display:inline-flex;border:1px solid ${BRAND.line};border-radius:999px;overflow:hidden;background:var(--paper)}
.bv-view-btn{min-height:44px;padding:0 20px;border:0;background:transparent;color:${BRAND.ink};font:600 15px/1 ${BRAND.font};cursor:pointer}
.bv-view-btn.is-on{background:${BRAND.gold};color:var(--brand-ink)}
.bv-view-btn:focus-visible{outline:2px solid ${TOKENS.ink};outline-offset:2px}
.bv-charts{display:flex;flex-direction:column;gap:18px}
.bv-charts[hidden]{display:none}
.bv-chart{border-top:1px solid ${BRAND.line};padding-top:12px}
.bv-chart:first-child{border-top:0;padding-top:2px}
.bv-chart[hidden]{display:none}
.bv-chart-name{display:flex;align-items:center;min-height:44px}
.bv-chart-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}
.bv-bars{display:flex;gap:6px;height:148px;margin-top:10px;min-width:calc(var(--m,1)*54px)}
.bv-slot{flex:1 1 0;min-width:0;display:flex;flex-direction:column}
.bv-slot[hidden]{display:none}
.bv-zone{flex:1 1 0;min-height:0;display:flex;justify-content:center}
.bv-zone-up{align-items:flex-end;border-bottom:2px solid ${BRAND.line}}
.bv-zone-dn{align-items:flex-start}
.bv-bar{display:block;width:min(28px,72%);height:var(--h,0%)}
.bv-bar-up{background:rgba(46,110,72,.85);border-radius:6px 6px 0 0}
.bv-bar-dn{background:rgba(140,55,55,.85);border-radius:0 0 6px 6px}
.bv-bar-flat{height:5px;border-radius:3px;background:${BRAND.dim}}
.bv-bar-lab{display:flex;flex-direction:column;align-items:center;gap:1px;margin-top:6px;text-align:center}
.bv-bar-pct{color:${BRAND.ink};font:600 13px/1.2 ${BRAND.font};white-space:nowrap}
.bv-bar-pct.bv-bar-none{color:${BRAND.dim};font-weight:400;font-size:12px}
.bv-bar-mon{color:${BRAND.dim};font:12px/1.2 ${BRAND.font}}
@media (prefers-reduced-motion:reduce){.bv-page *{scroll-behavior:auto!important;transition:none!important;animation:none!important}}
.bv-note{margin:12px 0 0;color:${BRAND.dim};font:14px/1.4 ${BRAND.font}}
.bv-foot{margin:28px 0 0;padding-top:14px;border-top:1px solid ${BRAND.line};color:${BRAND.dim};font:13px/1.4 ${BRAND.font}}
.bv-shares{display:grid;gap:14px;margin-top:22px}
@media (max-width:1023px){.bv-heat{--name-w:240px}}
@media (max-width:520px){
.bv-heat{--name-w:200px}
.bv-scroll{overflow:auto;overflow-x:auto;-webkit-overflow-scrolling:touch;border-radius:0}
.bv-heat{min-width:calc(200px + var(--m) * 78px)}
.bv-heat{min-width:calc(var(--name-w,200px) + var(--m) * 78px)}
.bv-head,.bv-row{grid-template-columns:var(--name-w,200px) repeat(var(--m),minmax(72px,1fr))}
.bv-hh{min-height:44px;height:auto;overflow:visible;font-size:12px;line-height:1.25;align-items:center;padding:6px 3px}
.bv-hh:first-child,.bv-name{position:sticky;left:0;z-index:4;background:var(--surface)}
.bv-head .bv-hh[data-month]{justify-content:flex-start}
.bv-hh-full{display:none}
.bv-hh-label{position:sticky;left:calc(var(--bv-prod-w,var(--name-w,200px)) + 4px);display:inline-flex;flex-direction:column;align-items:center;line-height:1.15;white-space:nowrap}
.bv-hh-label.is-cut{visibility:hidden}
.bv-name{min-height:72px;margin-top:0;box-shadow:6px 0 8px -6px rgba(0,0,0,.55);overflow:visible}
.bv-filters{flex-direction:column;align-items:stretch}
.bv-filters input[type=search],.bv-filters select,.bv-filters .bv-clear,.bv-toggle{width:100%}
.bv-stage{width:56px;padding:2px}
.bv-stage img{max-width:52px}
.bv-ph{max-width:40px}
.bv-copy strong{font-size:12px}
.bv-copy span{font-size:11px}
.bv-cell{font-size:12px;line-height:1.2;padding:4px 2px;overflow:visible;height:auto;display:flex;align-items:center;justify-content:center;text-align:center;white-space:normal}
.bv-bars{height:124px}
.bv-bar-pct{font-size:11px}
.bv-bar-mon{font-size:11px}
.bv-legend{gap:6px 10px}
.bv-page{padding-bottom:calc(88px + env(safe-area-inset-bottom, 0px))}
.bv-foot{padding-bottom:calc(24px + env(safe-area-inset-bottom, 0px))}
}
.bv-shares svg{width:100%;height:auto;border-radius:22px;min-height:320px}
`.trim();



export const MIRROR_NOTE = "Pulse history before Oct 14, 2026 comes from archived TCGplayer market prices. Each point shows its source and the date we read it.";
export const SITE_FOOTER = "Prices and counts are informational. Each number shows its source and date.";

export function rowsFromPulseDoc(doc) {
  const rows = Array.isArray(doc && doc.rows) ? doc.rows : [];
  return rows
    .filter((r) => r && r.set && Array.isArray(r.cells) && r.cells.length)
    .map((r) => ({
      id: r.id,
      name: r.name,
      set: r.set,
      type: r.type || "etb",
      era: r.era || null,
      tcgPlayerId: r.tcgPlayerId != null ? Number(r.tcgPlayerId) : null,
      logo: r.logo || null,
      about: r.about || null,
      usedMirror: !!r.usedMirror,
      release: r.release || null,
      momentum: Array.isArray(r.momentum) ? r.momentum : null,
      cells: (r.cells || []).map((c) => {
        const pct = c && c.pct != null && Number.isFinite(Number(c.pct)) ? Number(c.pct) : null;
        const built = cell(c.month, pct, c.price != null ? Number(c.price) : null, c.priceDate || null);
        built.priceSource = c.priceSource || null;
        built.mirrored = c.mirrored === true || c.priceSource === "archived-market";
        built.readAt = c.readAt || c.readDate || null;
        built.listingsCount = c.listingsCount != null ? c.listingsCount : null;
        built.missing = c.missing || null;
        return built;
      }),
    }));
}

export function medianFromDoc(doc) {
  const med = doc && doc.marketMedian;
  if (!med || typeof med !== "object") return MARKET_MEDIAN;
  return Object.keys(med)
    .sort()
    .map((ym) => ({ ym, pct: med[ym] }));
}

// The stored median counts a repeated price as 0. Drop those rows and use the
// median of the months that actually changed. If none changed, publish nothing.
export function adjustMedian(rows, stored) {
  if (!stored || !stored.ym) return stored;
  let carried = 0;
  const pcts = [];
  for (const row of rows || []) {
    const cells = (row.cells || []).filter((item) => item && item.month).slice().sort((a, b) => (a.month < b.month ? -1 : a.month > b.month ? 1 : 0));
    const idx = cells.findIndex((item) => item.month === stored.ym);
    if (idx < 0) continue;
    const cur = cells[idx];
    const prev = idx > 0 ? cells[idx - 1] : null;
    if (noNewPrice(cur, prev)) {
      carried += 1;
      continue;
    }
    if (cur.pct != null && Number.isFinite(Number(cur.pct))) pcts.push(Number(cur.pct));
  }
  if (!carried) return stored;
  if (!pcts.length) return { ym: stored.ym, pct: null };
  pcts.sort((a, b) => a - b);
  const mid = Math.floor(pcts.length / 2);
  const med = pcts.length % 2 ? pcts[mid] : (pcts[mid - 1] + pcts[mid]) / 2;
  return { ym: stored.ym, pct: Math.round(med * 10000) / 10000 };
}

export function brandPageFromDoc(doc, opts = {}) {
  const rows = rowsFromPulseDoc(doc);
  const use = rows.length ? rows : PULSE_SAMPLE;
  const cutouts = opts.cutouts || null;
  const asOf = isoAsOf(doc && doc.asOf);
  const source = (doc && doc.source) || SOURCE;
  const about = (doc && doc.about) || "";
  const medians = medianFromDoc(doc);
  const lastStored = medians[medians.length - 1] || MARKET_MEDIAN[MARKET_MEDIAN.length - 1];
  const last = adjustMedian(use, lastStored);
  const heat = heatmapHtml(use, { asOf, source, median: last, about, cutouts, momentum: momentumOn(doc) });
  const lineRows = medians.slice(-4).map((row, i, arr) => (i === arr.length - 1 && row.ym === last.ym ? last : row));
  const pulse = {
    id: "pulse-median",
    title: "Sealed market median",
    big: last.pct == null ? "not published" : pctLabel(last.pct),
    sealed: true,
    lines: lineRows.map((row) => monthLabel(row.ym) + " " + (row.pct == null ? "not published" : pctLabel(row.pct))),
    source,
    date: prettyDay(asOf),
    href: "https://catchemtcg.com/heatmap",
  };
  const lead = use[0];
  const leadCells = lead && lead.cells ? lead.cells : [];
  const leadCell = leadCells.length ? leadCells[leadCells.length - 1] : null;
  const leadPrev = leadCells.length > 1 ? leadCells[leadCells.length - 2] : null;
  const leadChange = noNewPrice(leadCell, leadPrev) ? cellLabel(leadCell, leadPrev) : pctLabel(leadCell && leadCell.pct);
  const sealed = {
    id: "sealed-box",
    title: lead ? lead.name : "Sealed",
    big: money(leadCell && leadCell.price),
    sealed: true,
    imageUrl: lead ? productImage(lead, cutouts) : "",
    lines: ["Month change " + leadChange],
    source,
    date: prettyDay(asOf),
    href: "https://catchemtcg.com/heatmap",
  };
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Heatmap</title><style>${ROOT_CSS}${BRAND_CSS}
.bv-skip{position:absolute;left:8px;top:-60px;z-index:1000;background:var(--paper);color:var(--ink);padding:8px 12px;border-radius:6px}
.bv-skip:focus{top:8px}
</style></head><body class="bv-page">
<a class="bv-skip" href="#main">Skip to content</a>
${brandBand(asOf)}
<nav class="bv-nav" aria-label="Site">
  <a href="/">Back</a>
  <a href="/collection">Collection</a>
  <a href="/heatmap" aria-current="page">Heatmap</a>
  <a href="/rip">Rip value</a>
  <a href="/reads">Reads</a>
</nav>
<main id="main" tabindex="-1">
<p class="bv-kicker">Heatmap</p>
<h1>${esc(marketHeading(last.ym, asOf))}</h1>
<p class="bv-src">${esc(source)}.</p>
${heat}
<p class="bv-note">${esc(MIRROR_NOTE)}</p>
<section class="bv-shares" id="shares" aria-labelledby="shares-h">
  <h2 id="shares-h">Share cards</h2>
  ${brandShareSvg(pulse)}
  ${brandShareSvg(sealed)}
</section>
</main>
<footer class="bv-foot">${esc(SITE_FOOTER)}</footer>
<script>var s=document.querySelector(".bv-scroll");if(s){var reduce=window.matchMedia("(prefers-reduced-motion:reduce)").matches;if(!reduce)s.scrollLeft=s.scrollWidth;}
function parkHeatScroll(scroller){
  if(!scroller) return;
  var narrow=window.matchMedia("(max-width:520px)").matches;
  var reduce=window.matchMedia("(prefers-reduced-motion:reduce)").matches;
  if(narrow){
    var heat=scroller.querySelector(".bv-heat");
    if(heat){
      heat.style.setProperty("--name-w","200px");
      var shown=[];
      var months=scroller.querySelectorAll(".bv-head .bv-hh[data-month]");
      for(var i=0;i<months.length;i++){ if(!months[i].hidden) shown.push(months[i]); }
      if(shown.length){
        var monthW=shown[0].getBoundingClientRect().width;
        var pitch=monthW;
        if(shown.length>1){
          var lefts=shown[1].getBoundingClientRect().left-shown[0].getBoundingClientRect().left;
          if(lefts>monthW) pitch=lefts;
        }
        var client=scroller.clientWidth;
        var gutter=8;
        var best=200;
        function pick(w,p){
          var chosen=200;
          for(var n=1;n<24;n++){
            var lane=w+(n-1)*p+gutter;
            var nameW=Math.floor(client-lane);
            if(nameW>=132 && nameW<=220) chosen=nameW;
          }
          return chosen;
        }
        best=pick(monthW,pitch);
        heat.style.setProperty("--name-w", best+"px");
        var monthW2=shown[0].getBoundingClientRect().width;
        if(Math.abs(monthW2-monthW)>1){
          var pitch2=pitch;
          if(shown.length>1){
            var lefts2=shown[1].getBoundingClientRect().left-shown[0].getBoundingClientRect().left;
            if(lefts2>monthW2) pitch2=lefts2;
          }
          heat.style.setProperty("--name-w", pick(monthW2,pitch2)+"px");
        }
      }
    }
  }
  if(!reduce) scroller.scrollLeft=scroller.scrollWidth;
  if(!narrow) return;
  var guard=0;
  while(guard<8){
    var product=scroller.querySelector(".bv-head .bv-hh");
    if(!product) break;
    var nameRight=product.getBoundingClientRect().right;
    var heads=scroller.querySelectorAll(".bv-head .bv-hh[data-month]");
    var hit=null;
    for(var j=0;j<heads.length;j++){
      if(heads[j].hidden) continue;
      var r=heads[j].getBoundingClientRect();
      if(r.width<2) continue;
      if(r.left<nameRight-0.5 && r.right>nameRight+0.5){ hit=r; break; }
    }
    if(!hit) break;
    var hideBy=hit.right-nameRight;
    var room=scroller.scrollWidth-scroller.clientWidth-scroller.scrollLeft;
    if(room>hideBy+0.5) scroller.scrollLeft=scroller.scrollLeft+hideBy;
    else scroller.scrollLeft=Math.max(0, scroller.scrollLeft-(nameRight-hit.left));
    guard++;
  }
}
if(s) parkHeatScroll(s);
(function(){
  var scroller=document.querySelector(".bv-scroll");
  var heat=scroller&&scroller.querySelector(".bv-heat");
  if(!scroller||!heat) return;
  var narrow=window.matchMedia("(max-width:520px)");
  function syncMonthLabels(){
    var heads=[].slice.call(scroller.querySelectorAll(".bv-head .bv-hh"));
    if(heads.length<2) return;
    if(!narrow.matches){
      heads.forEach(function(h){ var l=h.querySelector(".bv-hh-label"); if(l) l.classList.remove("is-cut"); });
      return;
    }
    var prod=heads[0].getBoundingClientRect();
    var sr=scroller.getBoundingClientRect();
    heat.style.setProperty("--bv-prod-w",(prod.right-sr.left-scroller.clientLeft)+"px");
    var laneR=sr.left+scroller.clientLeft+scroller.clientWidth;
    for(var i=1;i<heads.length;i++){
      var lab=heads[i].querySelector(".bv-hh-label");
      if(!lab) continue;
      lab.classList.remove("is-cut");
      if(heads[i].hidden) continue;
      var cell=heads[i].getBoundingClientRect();
      var visL=Math.max(cell.left,prod.right);
      var visR=Math.min(cell.right,laneR);
      var lr=lab.getBoundingClientRect();
      if(visR-visL<1||lr.left<visL-0.5||lr.right>visR+0.5) lab.classList.add("is-cut");
    }
  }
  scroller.addEventListener("scroll",syncMonthLabels,{passive:true});
  window.addEventListener("resize",syncMonthLabels);
  if(narrow.addEventListener) narrow.addEventListener("change",syncMonthLabels);
  syncMonthLabels();
  requestAnimationFrame(syncMonthLabels);
})();
</script>
<script>
function __name(t,v){try{Object.defineProperty(t,"name",{value:v,configurable:true})}catch(e){}return t}
${aliasInstall.toString()}
var aliasApi=aliasInstall();
var aliasExpand=aliasApi.aliasExpand;
var aliasPairs=aliasApi.aliasPairs;
var didYouMean=aliasApi.didYouMean;
var heatRank=(${createRank.toString()})();
</script>
<script>
(function(){
  var heat=document.querySelector(".bv-heat");
  if(!heat) return;
  var qEl=document.getElementById("heat-q");
  var typeEl=document.getElementById("heat-type");
  var eraEl=document.getElementById("heat-era");
  var moveEl=document.getElementById("heat-move");
  var bandEl=document.getElementById("heat-band");
  var rangeEl=document.getElementById("heat-range");
  var sortEl=document.getElementById("heat-sort");
  var hideEl=document.getElementById("heat-hide-empty");
  var countEl=document.getElementById("heat-count");
  var emptyEl=document.getElementById("heat-empty");
  var clearBtn=document.getElementById("heat-clear");
  var chartsEl=document.getElementById("heat-charts");
  var scrollEl=document.querySelector(".bv-scroll");
  var viewGridBtn=document.getElementById("heat-view-grid");
  var viewChartBtn=document.getElementById("heat-view-chart");
  var chartByI={};
  if(chartsEl){
    var blocks=chartsEl.querySelectorAll(".bv-chart");
    for(var bi=0;bi<blocks.length;bi++) chartByI[blocks[bi].getAttribute("data-i")]=blocks[bi];
  }
  var total=heat.querySelectorAll(".bv-row").length;
  function fold(s){return String(s||"").toLowerCase().replace(/[^a-z0-9]+/g," ").replace(/\s+/g," ").trim();}
  function lastN(months, range){
    var n=range==="3"?3:range==="6"?6:months.length;
    return n>=months.length?months.slice():months.slice(-n);
  }
  function bandOf(price){
    var n=Number(price);
    if(!(n>0)) return "";
    if(n<100) return "under-100";
    if(n<500) return "100-499";
    if(n<2000) return "500-1999";
    return "2000-up";
  }
  function monthsOn(){
    return lastN([].map.call(heat.querySelectorAll(".bv-head [data-month]"), function(el){ return el.getAttribute("data-month"); }), rangeEl?rangeEl.value:"all");
  }
  function latest(row, months, needPct){
    var want={};
    months.forEach(function(m){ want[m]=1; });
    var best=null;
    row.querySelectorAll("[data-month]").forEach(function(el){
      var m=el.getAttribute("data-month");
      if(!want[m]) return;
      if(needPct){
        var p=el.getAttribute("data-pct");
        if(p==="") return;
        if(!best||m>best.month) best={month:m,dir:el.getAttribute("data-dir")||"",pct:Number(p)};
      } else {
        if(el.getAttribute("data-priced")!=="1") return;
        if(!best||m>best.month) best={month:m,price:Number(el.getAttribute("data-price")||0)};
      }
    });
    return best;
  }
  function hideOn(){
    if(!hideEl) return true;
    if(hideEl.getAttribute("role")==="switch") return hideEl.getAttribute("aria-checked")!=="false";
    return !!hideEl.checked;
  }
  function setHide(on){
    if(!hideEl) return;
    if(hideEl.getAttribute("role")==="switch"){
      hideEl.setAttribute("aria-checked", on?"true":"false");
      var state=hideEl.querySelector(".bv-switch-state");
      if(state) state.textContent=on?"On":"Off";
    } else hideEl.checked=!!on;
  }
  function optionLabel(el){
    if(!el||!el.options||el.selectedIndex<0) return "";
    return el.options[el.selectedIndex].textContent||"";
  }
  function paintChrome(){
    var box=document.getElementById("heat-pills");
    if(box){
      var items=[];
      function add(key, fallback, label){
        if(!label||label===fallback) return;
        items.push('<button type="button" class="bv-pill" data-filter="'+key+'" data-value="">'+label+' <span>Remove</span></button>');
      }
      add("type","All types", optionLabel(typeEl));
      add("era","All eras", optionLabel(eraEl));
      add("move","All moves", optionLabel(moveEl));
      add("band","All prices", optionLabel(bandEl));
      add("range","All months", optionLabel(rangeEl));
      add("sort","On file", optionLabel(sortEl));
      box.innerHTML=items.join("");
    }
    var chips=document.querySelectorAll(".bv-chip");
    for(var ci=0;ci<chips.length;ci++){
      var btn=chips[ci];
      var key=btn.getAttribute("data-filter");
      var val=btn.getAttribute("data-value");
      var el=key==="type"?typeEl:key==="era"?eraEl:key==="move"?moveEl:key==="band"?bandEl:key==="range"?rangeEl:sortEl;
      btn.classList.toggle("is-on", !!el && el.value===val);
    }
    var hint=document.getElementById("heat-didyou");
    if(hint && typeof didYouMean==="function"){
      var say=didYouMean(qEl?qEl.value:"");
      if(say){
        hint.hidden=false;
        hint.innerHTML='Did you mean <button type="button" data-q="'+say+'">'+say+'</button>';
      } else hint.hidden=true;
    }
  }
  function apply(){
    var raw=qEl&&qEl.value||"";
    var q=fold(typeof aliasExpand==="function"?aliasExpand(fold(raw)):raw);
    var type=typeEl?typeEl.value:"";
    var era=eraEl?eraEl.value:"";
    var move=moveEl?moveEl.value:"";
    var band=bandEl?bandEl.value:"";
    var range=rangeEl?rangeEl.value:"all";
    var sort=sortEl?sortEl.value:"file";
    var hide=hideOn();
    var vis=monthsOn();
    var visSet={};
    vis.forEach(function(m){ visSet[m]=1; });
    heat.querySelectorAll("[data-month]").forEach(function(el){
      var on=!!visSet[el.getAttribute("data-month")];
      el.classList.toggle("is-on", on);
      el.hidden=!on;
    });
    if(chartsEl){
      chartsEl.querySelectorAll("[data-month]").forEach(function(el){
        el.hidden=!visSet[el.getAttribute("data-month")];
      });
    }
    heat.style.setProperty("--m", String(vis.length||1));
    var rows=[].slice.call(heat.querySelectorAll(".bv-row"));
    var shown=0;
    var ranked=rows.map(function(row,i){
      var priced=latest(row, vis, false);
      var moved=latest(row, vis, true);
      var ok=true;
      if(hide&&!priced) ok=false;
      if(ok&&type&&row.getAttribute("data-type")!==type) ok=false;
      if(ok&&era&&row.getAttribute("data-era")!==era) ok=false;
      if(ok&&band&&bandOf(priced&&priced.price)!==band) ok=false;
      if(ok&&move&&((moved&&moved.dir)||"")!==move) ok=false;
      if(ok&&q){
        var hay=row.getAttribute("data-search")||"";
        if(!q.split(" ").every(function(part){ return hay.indexOf(part)!==-1; })) ok=false;
      }
      var key=0;
      if(sort==="price") key=priced&&priced.price||0;
      if(sort==="move"){
        key=-1;
        row.querySelectorAll("[data-month]").forEach(function(el){
          if(!visSet[el.getAttribute("data-month")]) return;
          var p=el.getAttribute("data-pct");
          if(p==="") return;
          var abs=Math.abs(Number(p));
          if(abs>key) key=abs;
        });
      }
      return {row:row,i:i,ok:ok,name:row.querySelector("strong")?row.querySelector("strong").textContent:"",key:key};
    });
    ranked.sort(function(a,b){
      if(sort==="name") return a.name.localeCompare(b.name,"en")||a.i-b.i;
      if(sort==="price"||sort==="move") return (b.key-a.key)||a.i-b.i;
      return a.i-b.i;
    });
    ranked.forEach(function(item){
      item.row.hidden=!item.ok;
      if(item.ok) shown++;
      heat.appendChild(item.row);
      var ch=chartByI[item.i];
      if(ch){ ch.hidden=!item.ok; chartsEl.appendChild(ch); }
    });
    if(countEl) countEl.textContent="Showing "+shown+" of "+total+" products";
    if(emptyEl) emptyEl.hidden=shown!==0;
    var active=!!(raw||type||era||move||band||(range&&range!=="all")||(sort&&sort!=="file")||!hide);
    if(clearBtn) clearBtn.hidden=!active;
    paintChrome();
    if(s) parkHeatScroll(s);
  }
  function resetAll(){
    if(qEl) qEl.value="";
    [typeEl,eraEl,moveEl,bandEl].forEach(function(el){ if(el) el.value=""; });
    if(rangeEl) rangeEl.value="all";
    if(sortEl) sortEl.value="file";
    setHide(true);
    var finder=document.getElementById("heat-finder");
    if(finder){ finder.hidden=true; finder.innerHTML=""; }
    if(qEl) qEl.setAttribute("aria-expanded","false");
    apply();
  }
  [typeEl,eraEl,moveEl,bandEl,rangeEl,sortEl].forEach(function(el){ if(el) el.addEventListener("change", apply); });
  if(hideEl && hideEl.getAttribute("role")==="switch") hideEl.addEventListener("click", function(){ setHide(!hideOn()); apply(); });
  else if(hideEl) hideEl.addEventListener("change", apply);
  if(qEl) qEl.addEventListener("input", function(){ apply(); clearTimeout(suggest.t); suggest.t=setTimeout(suggest, 80); });
  if(clearBtn) clearBtn.addEventListener("click", resetAll);
  var filtersBtn=document.getElementById("heat-filters");
  var panel=document.getElementById("heat-filter-panel");
  if(filtersBtn&&panel) filtersBtn.addEventListener("click", function(){
    var open=panel.hidden;
    panel.hidden=!open;
    filtersBtn.setAttribute("aria-expanded", open?"true":"false");
  });
  var card=document.getElementById("heat");
  if(card) card.addEventListener("click", function(ev){
    var mean=ev.target.closest&&ev.target.closest("#heat-didyou button");
    if(mean&&qEl){ qEl.value=mean.getAttribute("data-q")||""; apply(); suggest(); return; }
    var chip=ev.target.closest&&ev.target.closest("[data-filter]");
    if(!chip) return;
    var key=chip.getAttribute("data-filter");
    var val=chip.getAttribute("data-value")||"";
    var map={type:typeEl,era:eraEl,move:moveEl,band:bandEl,range:rangeEl,sort:sortEl};
    if(map[key]){ map[key].value=val; apply(); }
  });
  var finderBox=document.getElementById("heat-finder");
  var liteP=null;
  function suggest(){
    if(!finderBox||!qEl||typeof heatRank==="undefined") return;
    var q=qEl.value.trim();
    if(q.length<2){ finderBox.hidden=true; finderBox.innerHTML=""; qEl.setAttribute("aria-expanded","false"); return; }
    if(!liteP) liteP=fetch("/data/search-lite.json").then(function(r){ return r.ok?r.json():[]; }).catch(function(){ return []; });
    liteP.then(function(rows){
      if(!qEl||qEl.value.trim()!==q) return;
      var hits=heatRank.rankCatalog(q, rows, 6)||[];
      if(!hits.length){ finderBox.hidden=true; finderBox.innerHTML=""; qEl.setAttribute("aria-expanded","false"); return; }
      finderBox.hidden=false;
      qEl.setAttribute("aria-expanded","true");
      finderBox.innerHTML=hits.map(function(r){
        var href=(r[5]==="sealed"?"/p/":"/c/")+encodeURIComponent(r[0]);
        var pid=String(r[0]||"").match(/[0-9]+$/);
        var img=pid?'<img alt="" width="36" height="50" src="/api/card-img?pid='+pid[0]+'">':"";
        var name=String(r[1]||"").replace(/[&<>]/g,"");
        var set=String(r[2]||"").replace(/[&<>]/g,"");
        return '<a role="option" href="'+href+'">'+img+'<span><b>'+name+'</b><span>'+set+'</span></span></a>';
      }).join("");
    });
  }
  function setView(chart){
    if(scrollEl) scrollEl.hidden=!!chart;
    if(chartsEl) chartsEl.hidden=!chart;
    if(viewGridBtn){ viewGridBtn.classList.toggle("is-on",!chart); viewGridBtn.setAttribute("aria-pressed",chart?"false":"true"); }
    if(viewChartBtn){ viewChartBtn.classList.toggle("is-on",!!chart); viewChartBtn.setAttribute("aria-pressed",chart?"true":"false"); }
    if(!chart&&s) parkHeatScroll(s);
  }
  if(viewGridBtn) viewGridBtn.addEventListener("click",function(){ setView(false); });
  if(viewChartBtn) viewChartBtn.addEventListener("click",function(){ setView(true); });
  apply();
})();
</script>
${ownerBootTag()}
</body></html>`;
}

export function brandPage(rows = PULSE_SAMPLE) {
  return brandPageFromDoc({ asOf: AS_OF, source: SOURCE, marketMedian: Object.fromEntries(MARKET_MEDIAN.map((m) => [m.ym, m.pct])), rows });
}

export function legacyHeatmapHtml(rows = PULSE_SAMPLE) {
  const months = monthsOf(rows);
  const head = `<div class="lg-h">Product</div>` + months.map((m) => `<div class="lg-h">${esc(monthLabel(m))}</div>`).join("");
  const body = rows.map((row) => {
    const src = productImage(row);
    const img = src ? `<img alt="" style="height:36px;width:36px" src="${esc(src)}">` : "";
    const cells = months.map((month) => {
      const c = (row.cells || []).find((item) => item.month === month) || {};
      const label = c.pct == null ? "" : pctLabel(c.pct);
      const cls = c.direction === "down" ? "lg-c lg-down" : c.direction === "up" ? "lg-c lg-up" : "lg-c";
      return `<div class="${cls}">${esc(label)}</div>`;
    }).join("");
    return `<div class="lg-name">${img}<span>${esc(row.set)}</span></div>` + cells;
  }).join("");
  return `<div class="lg-heat" style="--m:${months.length}">${head}${body}</div>`;
}

export const LEGACY_CSS = LEGACY_HEAT_CSS;

export function legacyPage(rows = PULSE_SAMPLE) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pulse before</title><style>${LEGACY_CSS}</style></head><body class="lg-page">${legacyHeatmapHtml(rows)}</body></html>`;
}

function shareTitleLines(title, maxWidth, fontSize) {
  const text = String(title || "").replace(/\s+/g, " ").trim();
  if (!text) return [""];
  const charW = fontSize * 0.58;
  const words = text.split(" ");
  const lines = [];
  let cur = "";
  for (const word of words) {
    const next = cur ? cur + " " + word : word;
    if (cur && next.length * charW > maxWidth) {
      lines.push(cur);
      cur = word;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

export function brandShareSvg(card) {
  const lines = card.lines || [];
  const hasImg = Boolean(card.imageUrl);
  // Pack hero + months under the title. Four or more months go two-up.
  // A light plate behind the product hides white CDN paper (Celebrations ETB).
  // The gold mark and the wordmark keep their own band. The title starts below it.
  const col = lines.length >= 4;
  const monthRows = col ? Math.ceil(lines.length / 2) : Math.max(lines.length, 1);
  const heroH = 150;
  const gap = 28;
  const titleSize = 40;
  const titleLead = 52;
  const titleY = 228;
  const titleMax = hasImg ? 600 : 936;
  const titleLines = shareTitleLines(card.title, titleMax, titleSize);
  const titleBottom = titleY + (titleLines.length - 1) * titleLead + 16;
  const blockTop = Math.max(280, titleBottom + 36);
  const bigY = blockTop + heroH - 20;
  const lineStart = bigY + gap + 20;
  const footY = Math.min(980, lineStart + monthRows * 52 + 80);
  const img = hasImg
    ? `<defs><clipPath id="shareImg"><rect x="700" y="${blockTop}" width="280" height="280" rx="24"/></clipPath></defs><rect x="700" y="${blockTop}" width="280" height="280" rx="24" fill="var(--line)"/><image href="${esc(card.imageUrl)}" x="700" y="${blockTop}" width="280" height="280" preserveAspectRatio="xMidYMid meet" clip-path="url(#shareImg)"/>`
    : "";
  const lineHtml = lines.map((line, i) => {
    const second = col && i >= Math.ceil(lines.length / 2);
    const x = second ? 560 : 72;
    const row = second ? i - Math.ceil(lines.length / 2) : i;
    return `<text x="${x}" y="${lineStart + row * 52}" fill="${BRAND.ink}" font-family="${BRAND.font}" font-size="36">${esc(line)}</text>`;
  }).join("");
  // A wrapped line keeps its trailing space in the text, so a title read as
  // plain text (a screen reader, a text crawl) keeps its words apart instead
  // of running the last word of one line into the first of the next.
  const titleHtml = titleLines.map((line, i) => `<tspan x="72" y="${titleY + i * titleLead}">${esc(line)}${i < titleLines.length - 1 ? " " : ""}</tspan>`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080" role="img">
<title>${esc(card.title)}</title>
<rect width="1080" height="1080" rx="48" fill="${BRAND.paper}"/>
<rect x="28" y="28" width="1024" height="1024" rx="36" fill="none" stroke="${TOKENS.ink}" stroke-width="8"/>
<g id="share-brand">
<rect x="72" y="118" width="28" height="36" rx="4" fill="${BRAND.gold}" stroke="${TOKENS.ink}" stroke-width="3" transform="rotate(-8 86 136)"/>
<text x="112" y="148" fill="${TOKENS.ink}" font-family="${BRAND.font}" font-size="40">${esc(BRAND.wordmark)}</text>
</g>
<text id="share-title" fill="${BRAND.ink}" font-family="${BRAND.font}" font-size="${titleSize}">${titleHtml}</text>
${img}
<text x="72" y="${bigY}" fill="${BRAND.ink}" font-family="${BRAND.font}" font-size="156">${esc(card.big)}</text>
${lineHtml}
<text x="72" y="${footY}" fill="${BRAND.dim}" font-family="${BRAND.font}" font-size="30">${esc(card.source)}</text>
<text x="72" y="${footY + 44}" fill="${BRAND.dim}" font-family="${BRAND.font}" font-size="30">${esc(card.date)}</text>
<text x="72" y="${footY + 94}" fill="${TOKENS.ink}" font-family="${BRAND.font}" font-size="30">${esc(String(card.href || "").replace("https://", ""))}</text>
</svg>`;
}

export function pulseShareCard() {
  const last = MARKET_MEDIAN[MARKET_MEDIAN.length - 1];
  return {
    id: "pulse-median",
    title: "Sealed market median",
    big: pctLabel(last.pct),
    sealed: true,
    lines: MARKET_MEDIAN.map((row) => monthLabel(row.ym) + " " + pctLabel(row.pct)),
    source: SOURCE,
    date: prettyDay(AS_OF),
    href: "https://catchemtcg.com/heatmap",
  };
}

export function sealedShareCard() {
  const row = PULSE_SAMPLE[0];
  const oct = row.cells[row.cells.length - 1];
  // The page stays on a neutral tile until a cutout passes. The share card
  // still clips that cutout into the plate, the same way the product PNG
  // draws a plate only when a photo is present.
  const cutouts = {
    products: [
      { id: row.id, siteId: row.id, tcgPlayerId: row.tcgPlayerId, pass: true, file: "cutouts/swsh7-booster-box.webp" },
    ],
  };
  return {
    id: "sealed-box",
    title: row.name,
    big: money(oct.price),
    sealed: true,
    imageUrl: productImage(row, cutouts) || "",
    lines: ["Month change " + pctLabel(oct.pct)],
    source: SOURCE,
    date: prettyDay(AS_OF),
    href: "https://catchemtcg.com/heatmap",
  };
}

export { ALLOWED_IMAGE_HOSTS };


export async function sealedPulseResponse(request, env = {}) {
  const { loadJson } = await import("./data.mjs");
  const fetchImpl = env.PUBLIC_FETCH || fetch;
  let doc = null;
  let cuts = null;
  let sets = null;
  try { doc = await loadJson("sealed-market-pulse.json", fetchImpl); } catch { doc = null; }
  try { cuts = await loadJson("sealed-cutouts.json", fetchImpl); } catch { cuts = null; }
  try { sets = await loadJson("sets.json", fetchImpl); } catch { sets = null; }
  const base = doc || { asOf: AS_OF, source: SOURCE, marketMedian: Object.fromEntries(MARKET_MEDIAN.map((m) => [m.ym, m.pct])), rows: PULSE_SAMPLE };
  const html = brandPageFromDoc(attachReleases(base, sets), { cutouts: cuts });
  return new Response(html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=300",
    },
  });
}
