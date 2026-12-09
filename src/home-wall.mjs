// Home hero product wall. Reads movers.json rows that are already on file.
// Singles use the small TCGplayer photo by product id. Sealed uses only a passed cutout.
// Held prices are left out. Fewer than three usable rows draws no wall and no numbers.
import { sealedCutoutSrc, tcgPid } from "./catalogue-image.mjs";
import { loadJson, bucketRowsKvFirst } from "./data.mjs";

export const HOME_WALL_MARK = '<div class="wall" id="home-wall"></div>';

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => {
    if (c === "&") return "&" + "amp;";
    if (c === "<") return "&" + "lt;";
    if (c === ">") return "&" + "gt;";
    if (c === '"') return "&" + "quot;";
    return "&" + "#39;";
  });
}

function money(v) {
  return "$" + Number(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// "Dec 2, 2026". The wall stamp always carries the year.
function dayText(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  return m && MONTHS[Number(m[2]) - 1] ? `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}` : "";
}

// live: Map of product id to the published card row (the same row the product page reads), or null.
// A price shows on the wall only when that row still carries the same price. Movers.json can keep a
// last known price after the card row stops carrying one, and the product page then says "Price being checked".
function usable(row, held, sealed, cutDoc, live) {
  if (!row || typeof row !== "object" || held[row.id]) return null;
  const price = Number(row.price);
  if (live) {
    const card = live.get(String(row.id));
    const now = Number(card && card.price);
    if (!(now > 0) || Math.abs(now - price) > 0.005) return null;
  }
  const pct = Number(row.changePct);
  const win = Number(row.windowDays);
  if (!(price > 0) || !Number.isFinite(pct) || !(win > 0)) return null;
  if (!/^\/(c|p)\/[A-Za-z0-9._-]+$/.test(String(row.href || ""))) return null;
  let src = "";
  if (sealed) {
    const cut = sealedCutoutSrc({ ...row, kind: "sealed" }, cutDoc);
    src = cut ? cut.src : "";
  } else {
    const pid = tcgPid(row);
    src = pid ? "/api/card-img?pid=" + pid : "";
  }
  if (!src) return null;
  return { id: String(row.id), name: String(row.name || ""), href: String(row.href), price, pct, win, src, sealed };
}

// The fan shows three cards. Em sits on the one with the highest move.
// A tie, or no finite move, falls back to the middle card.
export function emSlotIndex(rows) {
  const list = Array.isArray(rows) ? rows : [];
  let best = null;
  let idx = -1;
  let ties = 0;
  for (let i = 0; i < list.length; i++) {
    const pct = Number(list[i] && list[i].pct);
    if (!Number.isFinite(pct)) continue;
    if (best === null || pct > best) {
      best = pct;
      idx = i;
      ties = 1;
    } else if (pct === best) ties += 1;
  }
  const middle = list.length > 1 ? 1 : 0;
  if (idx < 0 || ties !== 1) return middle;
  return idx;
}

// The text a fan card carries: its price, its name, and the move line under
// the name. Tyler's rule (Dec 9, 2026): the middle slot goes to the card
// with the least text on the whole card, the name plus the text under it,
// because that combined text is what makes one card's text block bigger
// than another's. It is not the name alone.
export function cardText(row) {
  const r = row || {};
  const parts = [];
  const price = Number(r.price);
  if (price > 0) parts.push(money(price));
  parts.push(String(r.name || "").trim());
  const pct = Number(r.pct);
  const win = Number(r.win);
  if (Number.isFinite(pct) && win > 0) {
    const mag = Math.abs(Math.round(pct * 10) / 10);
    parts.push(`${pct >= 0 ? "\u25B2" : "\u25BC"} ${mag}% ${win}d`);
  }
  return parts.join(" ");
}

// Fan slot order: the card with the least combined text sits in the middle,
// so the two text-heavier cards balance on the sides. The other two keep
// their mover order, the higher ranked on the left. A tie for shortest goes
// to the higher ranked card. Em is placed after this, on the highest move,
// in whichever slot that card lands.
export function fanOrder(rows) {
  const list = Array.isArray(rows) ? rows.slice(0, 3) : [];
  if (list.length < 3) return list;
  let mid = 0;
  for (let i = 1; i < list.length; i++) {
    if (cardText(list[i]).length < cardText(list[mid]).length) mid = i;
  }
  const rest = list.filter((_, i) => i !== mid);
  return [rest[0], list[mid], rest[1]];
}

export function pickWall(doc, cutDoc, hold, live = null) {
  const held = hold && hold.ids && typeof hold.ids === "object" ? hold.ids : {};
  const list = (key, sealed) => (Array.isArray(doc && doc[key]) ? doc[key] : []).map((row) => usable(row, held, sealed, cutDoc, live)).filter(Boolean);
  const rise = list("singlesRising", false);
  const fall = list("singlesFalling", false);
  const box = list("sealedRising", true);
  const order = [rise[0], box[0], rise[1], box[1], fall[0], rise[2]];
  const seen = new Set();
  const out = [];
  for (const row of order) {
    if (!row || seen.has(row.id)) continue;
    seen.add(row.id);
    out.push(row);
  }
  return out.length >= 3 ? out : [];
}

export function wallHtml(doc, cutDoc, hold, live = null) {
  const day = dayText(doc && doc.asOf);
  const rows = day ? pickWall(doc, cutDoc, hold, live) : [];
  if (!rows.length) return HOME_WALL_MARK;
  const picked = rows.length >= 5 ? [rows[0], rows[1], rows[4]] : rows.slice(0, 3);
  const shown = fanOrder(picked);
  const slots = ["fan-l", "fan-c", "fan-r"];
  const emAt = emSlotIndex(shown);
  const cards = shown.map((row, i) => {
    const up = row.pct >= 0;
    const mag = Math.abs(Math.round(row.pct * 10) / 10);
    const chip = `<span class="chip ${up ? "mv-up" : "mv-down"}" aria-label="${up ? "up" : "down"} ${mag} percent in ${row.win} days">${up ? "\u25B2" : "\u25BC"} ${mag}% <small>${row.win}d</small></span>`;
    const eager = i < 2 ? ' loading="eager" fetchpriority="high"' : ' loading="lazy"';
    const em = i === emAt ? `<img class="em-fan" src="/img/em/em-cutout-face.png" alt="" width="1170" height="1416">` : "";
    const slot = i === emAt ? `${slots[i]} em-home` : slots[i];
    return `<div class="fan-slot ${slot}">${em}<a class="fan-card" href="${esc(row.href)}"><div class="art"><img class="fan-photo" src="${esc(row.src)}" alt="${esc(row.name)}" width="245" height="342"${eager}></div><div class="price">${money(row.price)}</div><div class="nm">${esc(row.name)}</div>${chip}</a></div>`;
  }).join("");
  return `<div class="wall fan" id="home-wall" aria-label="Featured products">${cards}<p class="wall-src">TCGplayer market, ${esc(day)}.</p></div>`;
}

export async function paintHomeWall(html, fetchImpl = fetch) {
  const src = String(html || "");
  if (!src.includes(HOME_WALL_MARK)) return src;
  let block = HOME_WALL_MARK;
  try {
    const [doc, cut, hold] = await Promise.all([
      loadJson("movers.json", fetchImpl),
      loadJson("sealed-cutouts.json", fetchImpl).catch(() => null),
      loadJson("price-hold.json", fetchImpl).catch(() => null),
    ]);
    const ids = [];
    for (const [key, n] of [["singlesRising", 5], ["sealedRising", 4], ["singlesFalling", 3]]) {
      for (const row of (Array.isArray(doc && doc[key]) ? doc[key] : []).slice(0, n)) if (row && row.id) ids.push(String(row.id));
    }
    const live = await bucketRowsKvFirst(ids, fetchImpl);
    block = wallHtml(doc, cut, hold, live);
  } catch {
    block = HOME_WALL_MARK;
  }
  return src.replace(HOME_WALL_MARK, () => block);
}
