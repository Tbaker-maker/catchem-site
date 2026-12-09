// Up next order and the one reason line on each tile.
// Every number comes from the row. A missing fact stays off the line.
// These functions are inlined into the feed script with toString().

import { freshOrder, freshRandom, pickWording } from "./fresh.mjs";
import { pinIds, rankLead, readMove } from "./feed-rank.mjs";

export function dateSeed(day) {
  const s = String(day || "");
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 1;
}

export function familyKey(row) {
  const STOP = {
    the: 1, and: 1, of: 1, with: 1, from: 1, went: 1, days: 1, day: 1,
    collection: 1, box: 1, case: 1, tin: 1, bundle: 1, pack: 1, booster: 1,
    elite: 1, trainer: 1, display: 1, mini: 1, premium: 1, ultra: 1,
    holo: 1, rare: 1, reverse: 1, full: 1, art: 1, secret: 1,
    illustration: 1, special: 1, sealed: 1, product: 1, cards: 1, card: 1,
    holiday: 1, calendar: 1,
  };
  let n = String((row && (row.name || row.headline)) || "").toLowerCase();
  n = n.replace(/\([^)]*\)/g, " ");
  n = n.replace(/#[a-z0-9./-]+/g, " ");
  n = n.replace(/\b(gx|ex|vmax|vstar|lvx|break|promo)\b/g, " ");
  n = n.replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const words = n.split(" ").filter((w) => w.length >= 4 && !STOP[w] && !/^\d+$/.test(w));
  return words[0] || "";
}

export function nearName(a, b) {
  const x = familyKey(a);
  const y = familyKey(b);
  return !!(x && y && x === y);
}

export function spaceReads(rows, lockCount) {
  const list = (rows || []).filter(Boolean).slice();
  const lock = Math.max(0, Number(lockCount) || 0);
  for (let i = 1; i < list.length; i += 1) {
    if (i < lock) continue;
    if (!nearName(list[i - 1], list[i])) continue;
    let swap = -1;
    for (let j = i + 1; j < list.length; j += 1) {
      if (nearName(list[i - 1], list[j])) continue;
      if (j + 1 < list.length && nearName(list[i], list[j + 1])) continue;
      if (j - 1 > i && nearName(list[i], list[j - 1])) continue;
      swap = j;
      break;
    }
    if (swap > 0) {
      const t = list[i];
      list[i] = list[swap];
      list[swap] = t;
      i -= 1;
    }
  }
  return list;
}

export function priceBandLabel(price) {
  const n = Number(price);
  if (!(n > 0)) return "";
  if (n < 25) return "Under $25";
  if (n < 100) return "$25 to $99";
  if (n < 250) return "$100 to $249";
  return "$250 and up";
}

export function windowDaysOf(row) {
  const d = Number(row && row.windowDays);
  if (Number.isFinite(d) && d > 0) return Math.round(d);
  const rec = row && row.receipt && typeof row.receipt === "object" ? row.receipt : {};
  const rd = Number(rec.days || rec.windowDays || rec.window);
  if (Number.isFinite(rd) && rd > 0) return Math.round(rd);
  const id = String((row && row.id) || "");
  const m = id.match(/-(\d{1,3})$/);
  if (m) {
    const n = Number(m[1]);
    if (n === 7 || n === 30 || n === 90 || n === 365) return n;
  }
  return 0;
}

export function periodLabel(days) {
  const d = Number(days);
  if (!(d > 0)) return "";
  if (d === 7) return "7d";
  if (d === 30) return "30d";
  if (d === 90) return "90d";
  if (d === 365 || d === 366) return "1y";
  return d + "d";
}

export function moveFace(row) {
  if (!row) return null;
  const m = readMove(row);
  // The face shows the percent computed from the two prices on the row, and
  // the direction those prices give. A stored changePct from another window
  // never sets the arrow or the number.
  if (!(m.from > 0) || !(m.to > 0) || m.from === m.to) return null;
  const down = m.to < m.from;
  const up = m.to > m.from;
  const pct = m.pct;
  const days = windowDaysOf(row);
  if (!(pct >= 0.05) || !days || (!up && !down)) return null;
  const shown = (Math.round(pct * 10) / 10).toFixed(1);
  return {
    text: (down ? "▼ " : "▲ ") + shown + "% · " + periodLabel(days),
    down: !!down,
    start: m.from > 0 ? m.from : 0,
    days,
  };
}

export function setLabel(row) {
  const set = String((row && row.set) || "").trim();
  if (!set || /^tcgcsv-\d+$/i.test(set) || /^pokemon-[a-z0-9-]+$/i.test(set)) return "";
  return set;
}

export function eraLabel(row) {
  const rec = row && row.receipt && typeof row.receipt === "object" ? row.receipt : {};
  const era = String((row && (row.era || row.eraName)) || rec.era || rec.eraName || "").trim();
  if (!era || era.length > 40) return "";
  return era;
}

export function reasonLine(prev, row) {
  if (!prev || !row) return "";
  const a = setLabel(prev);
  const b = setLabel(row);
  if (a && b && a.toLowerCase() === b.toLowerCase()) return "Same set · " + b;
  const ea = eraLabel(prev);
  const eb = eraLabel(row);
  if (ea && eb && ea.toLowerCase() === eb.toLowerCase()) return "Same era · " + eb;
  const pa = priceBandLabel(readMove(prev).price || prev.price);
  const pb = priceBandLabel(readMove(row).price || row.price);
  if (pa && pb && pa === pb) return "Same price band · " + pb;
  const da = windowDaysOf(prev);
  const db = windowDaysOf(row);
  if (da && db && da === db) return "Same window · " + periodLabel(da);
  return "";
}

export function upNextPicks(rows) {
  const list = rows || [];
  const out = [];
  let prev = list[0] || null;
  for (let i = 1; i < list.length && out.length < 18; i += 1) {
    const row = list[i];
    const face = moveFace(row);
    if (!face) continue;
    const why = reasonLine(prev, row);
    if (!why) continue;
    out.push({ row, why, face });
    prev = row;
  }
  return out;
}

// Same order on two renders: publish-date seed, no seen list, name families split.
export function orderUnranked(rows, day, leadIds) {
  const seed = dateSeed(day);
  const wordRnd = freshRandom((seed ^ 0x9e3779b9) >>> 0);
  const ordered = pinIds(rows, leadIds) || rankLead(rows);
  const tail = freshOrder(ordered.rest, { seed, seen: {} }).map((r) => pickWording(r, wordRnd));
  return spaceReads(ordered.lead.concat(tail), ordered.lead.length);
}
