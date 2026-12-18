// Home hero product wall. Reads movers.json rows that are already on file.
// Singles use the small TCGplayer photo by product id. Sealed uses only a passed cutout.
// Held prices are left out. Fewer than two qualifying rows draws no wall and no numbers.
import { sealedCutoutSrc, tcgPid } from "./catalogue-image.mjs";
import { loadJson, bucketRowsKvFirst, fetchRepo, itemLine } from "./data.mjs";
import { resolveListings, loadProductListings } from "./listings-count.mjs";
import { marketDepthFor } from "./market-depth.mjs";
import { qualify, pickFan, renderFan, pickFeatured, renderFeatured, withSingleEm, dayText, readYesterdayPicks, writeTodayPicks } from "./home-landing.mjs";

export const HOME_WALL_MARK = '<div class="wall" id="home-wall"></div>';
export const HOME_FEATURED_MARK = '<div id="home-featured"></div>';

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

// Em sits on the #1 mover. That card is placed in the centre slot.
export function emSlotIndex(rows) {
  const shown = fanOrder(rows);
  return shown.length > 1 ? 1 : 0;
}

// The text a fan card carries: its price, its name, and the move line under the name.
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

// Visual order: #2 on the left, #1 (largest absolute move) in the centre, #3 on the right.
export function fanOrder(rows) {
  const list = (Array.isArray(rows) ? rows : []).filter(Boolean).slice(0, 3);
  if (list.length < 2) return list;
  const ranked = list.slice().sort((a, b) => {
    const d = Math.abs(Number(b.pct) || 0) - Math.abs(Number(a.pct) || 0);
    if (d) return d;
    return String(a.id || "").localeCompare(String(b.id || ""));
  });
  if (ranked.length === 2) return [ranked[1], ranked[0]];
  return [ranked[1], ranked[0], ranked[2]];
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

function floorRows(doc, cutDoc, hold, live) {
  const held = hold && hold.ids && typeof hold.ids === "object" ? hold.ids : {};
  const rows = [];
  const keys = [["singlesRising", false], ["singlesFalling", false], ["sealedRising", true], ["sealedFalling", true]];
  for (const [key, sealed] of keys) {
    for (const raw of Array.isArray(doc && doc[key]) ? doc[key] : []) {
      const base = usable(raw, held, sealed, cutDoc, live);
      if (!base) continue;
      rows.push({
        ...raw,
        id: base.id,
        name: base.name,
        href: base.href,
        price: base.price,
        changePct: base.pct,
        windowDays: base.win,
        src: base.src,
        number: raw.number || raw.num || "",
        priceDay: raw.priceDay || (doc && doc.asOf) || "",
      });
    }
  }
  return rows;
}

function poolFromDoc(doc, cutDoc, hold, live) {
  return qualify({ asOf: doc && doc.asOf, rows: floorRows(doc, cutDoc, hold, live) }, doc && doc.depth, doc && doc.listings);
}

export function wallHtml(doc, cutDoc, hold, live = null) {
  const day = dayText(doc && doc.asOf);
  if (!day) return HOME_WALL_MARK;
  const pool = poolFromDoc(doc, cutDoc, hold, live);
  const picks = pickFan(pool, { featuredId: doc && doc.featuredId, yesterdayIds: doc && doc.yesterdayIds });
  return renderFan(picks, doc.asOf) || HOME_WALL_MARK;
}

async function mapPool(list, limit, fn) {
  const rows = Array.isArray(list) ? list : [];
  for (let i = 0; i < rows.length; i += limit) {
    await Promise.all(rows.slice(i, i + limit).map(fn));
  }
}

async function hydrateFacts(rows, live, fetchImpl) {
  const pending = rows.filter((row) => !(row.listings && row.listings.n >= 0 && row.listings.day) || !(row.sold && row.sold.n >= 5));
  const singles = pending.filter((row) => !String(row.href || "").startsWith("/p/"));
  const bySlug = new Map();
  for (const row of singles) {
    const card = live && live.get && live.get(row.id);
    const slug = String((card && card.setSlug) || row.setSlug || "").replace(/[^A-Za-z0-9._-]/g, "_");
    if (card && card.num && !row.number) row.number = String(card.num);
    if (card && card.asOf) row.priceDay = String(card.asOf).slice(0, 10);
    if (card && card.set && !row.set) row.set = String(card.set);
    if (!slug) continue;
    if (!bySlug.has(slug)) bySlug.set(slug, []);
    bySlug.get(slug).push(row);
  }
  await Promise.all([...bySlug.entries()].map(async ([slug, list]) => {
    let text = "";
    try {
      const res = await fetchRepo(`research/assets/public/feed/items/${slug}.json`, fetchImpl);
      if (res && res.ok) text = "\n" + await res.text();
    } catch { text = ""; }
    for (const row of list) {
      const item = itemLine(text, row.id);
      const listed = item && item.listings;
      const fig = resolveListings({ kind: "single", itemListings: listed ? { n: listed.n, day: listed.date || listed.day } : null });
      if (fig) row.listings = fig;
    }
  }));
  await mapPool(pending.filter((row) => String(row.href || "").startsWith("/p/")), 4, async (row) => {
    const card = live && live.get && live.get(row.id);
    if (card && card.asOf) row.priceDay = String(card.asOf).slice(0, 10);
    if (card && card.set && !row.set) row.set = String(card.set);
    try {
      const fig = await loadProductListings({ id: row.id, kind: "sealed" }, fetchImpl);
      if (fig) row.listings = fig;
    } catch { /* skip the row */ }
  });
  await mapPool(pending, 8, async (row) => {
    if (row.sold && row.sold.n >= 5 && row.sold.median > 0 && row.sold.first && row.sold.last) return;
    try {
      const depth = await marketDepthFor({ id: row.id }, fetchImpl);
      if (depth && depth.sold) row.sold = depth.sold;
    } catch { /* skip the row */ }
  });
}

function ledeParagraph(items) {
  const n = Number(items);
  if (!(n > 0)) return '<p class="lede" id="home-lede">Look up cards and sealed products, free, no account.</p>';
  const rounded = Math.round(n / 1000) * 1000;
  return `<p class="lede" id="home-lede">Look up about <span id="lede-n">${rounded.toLocaleString("en-US")}</span> cards and sealed products, free, no account.</p>`;
}

export async function paintHomeWall(html, fetchImpl = fetch, env = null) {
  const src = String(html || "");
  if (!src.includes(HOME_WALL_MARK) && !src.includes('id="home-lede"') && !src.includes(HOME_FEATURED_MARK)) return src;
  let next = src;
  try {
    const [doc, cut, hold, counts, reads] = await Promise.all([
      loadJson("movers.json", fetchImpl),
      loadJson("sealed-cutouts.json", fetchImpl).catch(() => null),
      loadJson("price-hold.json", fetchImpl).catch(() => null),
      loadJson("counts.json", fetchImpl).catch(() => null),
      loadJson("reads.json", fetchImpl).catch(() => null),
    ]);
    const ids = [];
    for (const key of ["singlesRising", "singlesFalling", "sealedRising", "sealedFalling"]) {
      for (const row of Array.isArray(doc && doc[key]) ? doc[key] : []) if (row && row.id) ids.push(String(row.id));
    }
    const live = await bucketRowsKvFirst(ids, fetchImpl);
    const draft = floorRows(doc, cut, hold, live);
    await hydrateFacts(draft, live, fetchImpl);
    const pool = qualify({ asOf: doc && doc.asOf, rows: draft });
    const yesterday = await readYesterdayPicks(env, doc && doc.asOf);
    const featured = pickFeatured(reads || {}, pool, { boardAsOf: doc && doc.asOf, yesterdayId: yesterday.featuredId });
    const picks = pickFan(pool, { featuredId: featured && featured.item && featured.item.id, yesterdayIds: yesterday.fanIds });
    const pieces = withSingleEm(renderFan(picks, doc && doc.asOf), renderFeatured(featured, doc && doc.asOf));
    if (src.includes(HOME_WALL_MARK)) next = next.replace(HOME_WALL_MARK, () => pieces.fan || HOME_WALL_MARK);
    if (src.includes(HOME_FEATURED_MARK)) next = next.replace(HOME_FEATURED_MARK, () => pieces.featured || "");
    if (src.includes('id="home-lede"')) next = next.replace(/<p class="lede" id="home-lede">[\s\S]*?<\/p>/, () => ledeParagraph(counts && counts.items));
    await writeTodayPicks(env, { asOf: doc && doc.asOf, fanIds: picks.map((p) => p.id), featuredId: featured && featured.read ? featured.read.id : "" });
  } catch {
    if (src.includes(HOME_WALL_MARK)) next = src.replace(HOME_WALL_MARK, () => HOME_WALL_MARK);
  }
  return next;
}
