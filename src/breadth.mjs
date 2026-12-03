// Market index and breadth. The share line prints only when up, down and
// unchanged are on the call and add up. The level prints only from a series
// that is already on file. Median, never a mean. No sentiment words.

import { renderRankedTable } from "./ranked-table.mjs";

const WINDOWS = [1, 7, 30];

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&" + "amp;")
    .replace(/</g, "&" + "lt;")
    .replace(/>/g, "&" + "gt;")
    .replace(/"/g, "&" + "quot;");
}

export function median(values) {
  const nums = (Array.isArray(values) ? values : []).filter((n) => Number.isFinite(n)).slice().sort((a, b) => a - b);
  if (!nums.length) return null;
  const mid = Math.floor(nums.length / 2);
  if (nums.length % 2) return nums[mid];
  return (nums[mid - 1] + nums[mid]) / 2;
}

function day(v) {
  const s = String(v || "");
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "";
}

function pct(n) {
  const rounded = Math.round(Number(n) * 10) / 10;
  const body = (Math.round(rounded * 10) / 10).toFixed(1);
  return (rounded > 0 ? "+" : "") + body + "%";
}

function money(n) {
  return "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function shareLine(input) {
  const src = input && typeof input === "object" ? input : {};
  const up = src.up;
  const down = src.down;
  const unchanged = src.unchanged;
  const ints = [up, down, unchanged].every((v) => Number.isInteger(v) && v >= 0);
  if (!ints) return "Share up, down and unchanged is not on file.";
  const n = up + down + unchanged;
  if (src.n != null && src.n !== n) return "Share is not published: the counts do not add up.";
  const date = day(src.countedOn || src.date);
  if (!date) return "Share is not published: the count has no date.";
  return up + " up, " + down + " down, " + unchanged + " unchanged. n = " + n + " on " + date + ".";
}

export function modelFromIndexes(doc) {
  const pts = (Array.isArray(doc && doc.singles) ? doc.singles : []).filter((p) => p && day(p.d) && Number.isFinite(Number(p.v)));
  if (!pts.length) {
    return {
      asOf: day(doc && doc.asOf),
      baseDate: "",
      level: null,
      provisional: false,
      baseNote: "",
    };
  }
  const base = pts.find((p) => Number(p.v) === 100) || pts[0];
  const last = pts[pts.length - 1];
  const asOf = day(doc && doc.asOf) || last.d;
  return {
    asOf,
    baseDate: base.d,
    level: Number(last.v),
    provisional: asOf === last.d,
    baseNote: base.d === "2026-09-25" ? "" : "2026-09-25 is not a point on this file.",
  };
}

function levelLine(model) {
  const src = model && typeof model === "object" ? model : {};
  if (!Number.isFinite(src.level) || !day(src.baseDate)) return "The daily index level is not on file.";
  const provisional = src.provisional ? " Today is provisional." : "";
  const note = src.baseNote ? " " + src.baseNote : "";
  return "Singles index " + src.level + ", base 100 on " + src.baseDate + "." + provisional + note;
}

const STRIP_CSS = `<style>
.breadth{min-width:0;max-width:100%;margin:12px 0;padding:12px 14px;border:1px solid var(--line,#d7d3cb);border-radius:16px}
.breadth h2{margin:0 0 6px;font:600 18px/1.3 var(--sans,sans-serif)}
.breadth p{margin:6px 0;overflow-wrap:anywhere}
.breadth a{min-height:44px;display:inline-flex;align-items:center;color:inherit}
</style>`;

export function renderBreadthStrip(input) {
  const src = input && typeof input === "object" ? input : {};
  const shareSrc = src.share && typeof src.share === "object" ? Object.assign({}, src, src.share) : src;
  const levelSrc = Number.isFinite(Number(src.level)) || day(src.baseDate) ? src : modelFromIndexes(src.indexes);
  const share = shareLine(shareSrc);
  const level = levelLine(levelSrc);
  return `${STRIP_CSS}<section class="breadth" id="breadth-strip">
<h2>Market index</h2>
<p class="breadth-level">${esc(level)}</p>
<p class="breadth-share">${esc(share)}</p>
<p><a href="/movers">Top movers for 1, 7 and 30 days</a></p>
</section>`;
}

export function paintHomeBreadth(html, indexes) {
  const marker = '<div id="home-breadth"></div>';
  const page = String(html || "");
  if (!page.includes(marker)) return page;
  const model = modelFromIndexes(indexes);
  return page.replace(marker, renderBreadthStrip(model));
}

function listingsText(row) {
  const raw = row && (row.listingsCounted != null ? row.listingsCounted : row.listings);
  if (raw == null || raw === "") return "not on file";
  const n = Number(raw);
  if (!Number.isFinite(n)) return "not on file";
  const date = day(row.listingsDate || row.listingsAsOf);
  return date ? n.toLocaleString("en-US") + " on " + date : n.toLocaleString("en-US");
}

function listingsSort(row) {
  const raw = row && (row.listingsCounted != null ? row.listingsCounted : row.listings);
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export function buildWindow(rows, windowDays, opts) {
  const thinMin = opts && Number.isFinite(Number(opts.thinMin)) ? Number(opts.thinMin) : null;
  const ranked = [];
  const unranked = [];
  const seen = new Set();
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row || Number(row.windowDays) !== windowDays) continue;
    const name = String(row.name || row.id || "");
    const id = String(row.id || name);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const samples = Number(row.samples != null ? row.samples : row.n);
    const thin = thinMin != null && Number.isFinite(samples) && samples < thinMin;
    let change = Number(row.changePct);
    let flag = "";
    if (thin) {
      const med = Number(row.median90);
      if (Number.isFinite(med)) {
        change = med;
        flag = "90d median";
      } else {
        unranked.push({ id, cells: { name }, reason: "not ranked: thin window and no 90 day median on file" });
        continue;
      }
    }
    if (!Number.isFinite(change)) {
      unranked.push({ id, cells: { name }, reason: "not ranked: " + windowDays + "d change not on file" });
      continue;
    }
    const price = Number(row.price);
    ranked.push({
      id,
      href: row.href ? String(row.href) : "",
      cells: {
        name,
        price: Number.isFinite(price) && price > 0 ? money(price) : "not on file",
        change: pct(change) + (flag ? " (" + flag + ")" : ""),
        listings: listingsText(row),
      },
      sort: {
        name,
        price: Number.isFinite(price) ? price : null,
        change,
        listings: listingsSort(row),
      },
    });
  }
  return { ranked, unranked, median: median(ranked.map((row) => row.sort.change)) };
}

function moverPool(doc) {
  const src = doc && typeof doc === "object" ? doc : {};
  return []
    .concat(Array.isArray(src.singles) ? src.singles : [])
    .concat(Array.isArray(src.sealed) ? src.sealed : [])
    .concat(Array.isArray(src.rows) ? src.rows : []);
}

function windowCaption(windowDays, built) {
  if (!built.ranked.length && !built.unranked.length) {
    return windowDays + " day change is not on this file.";
  }
  const med = built.median == null ? "Median is not on file for the ranked rows." : "Median change " + pct(built.median) + ". Not a mean.";
  return windowDays + " day window. " + med;
}

export function marketBoardHtml(input) {
  const src = input && typeof input === "object" ? input : {};
  const movers = src.movers && typeof src.movers === "object" ? src.movers : src;
  const model = src.indexes ? modelFromIndexes(src.indexes) : (src.share || src.level != null || src.baseDate ? src : modelFromIndexes(null));
  if (src.share && typeof src.share === "object") {
    model.up = src.share.up;
    model.down = src.share.down;
    model.unchanged = src.share.unchanged;
    model.n = src.share.n;
    model.countedOn = src.share.countedOn || src.share.date;
    model.date = src.share.date;
  }
  const strip = renderBreadthStrip(model);
  const pool = moverPool(movers);
  const win = Number(src.win);
  const active = WINDOWS.includes(win) ? win : 7;
  const tables = WINDOWS.map((windowDays) => {
    const built = buildWindow(pool, windowDays, { thinMin: src.thinMin });
    const useQuery = windowDays === active;
    return renderRankedTable({
      id: "movers-" + windowDays + "d",
      title: "Top movers, " + windowDays + " day",
      caption: windowCaption(windowDays, built),
      columns: [
        { key: "name", label: "Name" },
        { key: "price", label: "Price", numeric: true },
        { key: "change", label: "Change", numeric: true },
        { key: "listings", label: "Listings counted", numeric: true },
      ],
      rows: built.ranked,
      unranked: built.unranked,
      sort: useQuery && src.sort ? String(src.sort) : "change",
      dir: useQuery && src.dir === "asc" ? "asc" : "desc",
      page: useQuery ? Number(src.page) || 1 : 1,
      pageSize: 25,
      href: (q) => "/movers?win=" + windowDays + "&sort=" + q.sort + "&dir=" + q.dir + "&page=" + q.page,
    });
  }).join("");
  return strip + tables;
}
