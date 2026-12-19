// Daily homepage picks. Pure: no network. Callers pass the board, sold depth, and listings.
import { soldStatsReady } from "./market-depth.mjs";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function dayText(iso) {
  const raw = String(iso || "").slice(0, 10);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!m) return "";
  const month = MONTHS[Number(m[2]) - 1];
  if (!month) return "";
  return `${month} ${Number(m[3])}, ${m[1]}`;
}

export function money(v) {
  return "$" + Number(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => {
    if (c === "&") return "&" + "amp;";
    if (c === "<") return "&" + "lt;";
    if (c === ">") return "&" + "gt;";
    if (c === '"') return "&" + "quot;";
    return "&" + "#39;";
  });
}

function lookup(map, id) {
  if (!map) return null;
  if (typeof map.get === "function") return map.get(id) || map.get(String(id)) || null;
  return map[id] || null;
}

function soldOf(value) {
  if (!value || typeof value !== "object") return null;
  const sold = value.sold && typeof value.sold === "object" ? value.sold : value;
  return soldStatsReady(sold) ? { n: Number(sold.n), median: Number(sold.median), first: String(sold.first).slice(0, 10), last: String(sold.last).slice(0, 10) } : null;
}

function listingsOf(value) {
  if (!value || typeof value !== "object") return null;
  const n = Number(value.n);
  const day = String(value.day || value.date || "").slice(0, 10);
  if (!Number.isFinite(n) || n < 0 || !ISO.test(day)) return null;
  return { n: Math.round(n), day };
}

function srcOf(row) {
  if (row && row.src) return String(row.src);
  const href = String(row && row.href || "");
  if (href.startsWith("/p/")) return "";
  const m = String(row && row.id || "").match(/(\d+)$/);
  return m ? "/api/card-img?pid=" + m[1] : "";
}

export function displayName(row) {
  const name = String(row && row.name || "").trim();
  const num = String(row && (row.number || row.num) || "").trim();
  if (!name) return "";
  if (!num || name.includes(num)) return name;
  return name + " " + num;
}

export function listingsLine(n, day) {
  const count = Math.round(Number(n));
  const when = dayText(day);
  if (!Number.isFinite(count) || count < 0 || !when) return "";
  const word = count === 1 ? "listing available" : "listings available";
  return `${count.toLocaleString("en-US")} ${word}, ${when}`;
}

export function soldLine(sold) {
  const ready = soldOf(sold);
  if (!ready) return "";
  const first = dayText(ready.first);
  const last = dayText(ready.last);
  if (!first || !last) return "";
  const n = Math.round(ready.n);
  const word = n === 1 ? "comp" : "comps";
  return `eBay sold median ${money(ready.median)}, ${n.toLocaleString("en-US")} ${word}, ${first} to ${last}`;
}

function byRank(a, b) {
  const d = Math.abs(Number(b.pct)) - Math.abs(Number(a.pct));
  if (d) return d;
  const ln = Number(b.listingsN || 0) - Number(a.listingsN || 0);
  if (ln) return ln;
  const ai = String(a.id);
  const bi = String(b.id);
  return ai < bi ? -1 : ai > bi ? 1 : 0;
}

function take(list, n, usedSets, usedIds) {
  const out = [];
  for (const item of list) {
    if (out.length >= n) break;
    if (!item || usedIds.has(item.id)) continue;
    const setKey = String(item.set || "").trim();
    if (setKey && usedSets.has(setKey)) continue;
    out.push(item);
    usedIds.add(item.id);
    if (setKey) usedSets.add(setKey);
  }
  return out;
}

function pickThree(pool) {
  const risers = pool.filter((p) => Number(p.pct) > 0).sort(byRank);
  const fallers = pool.filter((p) => Number(p.pct) < 0).sort(byRank);
  const flats = pool.filter((p) => !(Number(p.pct) > 0) && !(Number(p.pct) < 0)).sort(byRank);
  const usedSets = new Set();
  const usedIds = new Set();
  if (!risers.length || !fallers.length) {
    return take([...risers, ...fallers, ...flats].sort(byRank), 3, usedSets, usedIds);
  }
  const riseBigger = byRank(risers[0], fallers[0]) <= 0;
  const primary = riseBigger ? risers : fallers;
  const secondary = riseBigger ? fallers : risers;
  let picks = [...take(primary, 2, usedSets, usedIds), ...take(secondary, 1, usedSets, usedIds)];
  if (picks.length < 3) {
    picks = [...picks, ...take([...primary, ...secondary, ...flats].sort(byRank), 3 - picks.length, usedSets, usedIds)];
  }
  const minor = riseBigger ? -1 : 1;
  if (!picks.some((p) => Math.sign(Number(p.pct)) === minor)) {
    const add = take(secondary, 1, new Set(picks.map((p) => String(p.set || "").trim()).filter(Boolean)), new Set(picks.map((p) => p.id)));
    if (add[0]) {
      if (picks.length >= 3) picks.pop();
      picks.push(add[0]);
    }
  }
  return picks.sort(byRank).slice(0, 3);
}

// Rows on the board that pass the floors and carry both dated figures.
// An item missing listings or sold is skipped. Nothing is filled in.
export function qualify(board, depth, listings) {
  const doc = board && typeof board === "object" ? board : {};
  const held = doc.priceHold && doc.priceHold.ids && typeof doc.priceHold.ids === "object" ? doc.priceHold.ids : {};
  const lists = Array.isArray(doc.rows)
    ? [doc.rows]
    : [doc.singlesRising, doc.singlesFalling, doc.sealedRising, doc.sealedFalling];
  const seen = new Set();
  const out = [];
  for (const list of lists) {
    for (const raw of Array.isArray(list) ? list : []) {
      if (!raw || typeof raw !== "object") continue;
      const id = String(raw.id || "");
      if (!id || seen.has(id) || held[id]) continue;
      const price = Number(raw.price);
      const pct = Number(raw.changePct != null ? raw.changePct : raw.pct);
      const win = Number(raw.windowDays != null ? raw.windowDays : raw.win);
      const href = String(raw.href || "");
      if (!(price > 0) || !Number.isFinite(pct) || !(win > 0)) continue;
      if (!/^\/(c|p)\/[A-Za-z0-9._-]+$/.test(href)) continue;
      if (doc.live) {
        const card = lookup(doc.live, id);
        const now = Number(card && card.price);
        if (!(now > 0) || Math.abs(now - price) > 0.005) continue;
      }
      const src = srcOf(raw);
      if (!src || /_hires/.test(src)) continue;
      const listed = listingsOf(raw.listings) || listingsOf(lookup(listings, id));
      const sold = soldOf(raw.sold) || soldOf(raw) || soldOf(lookup(depth, id));
      if (!listed || !sold) continue;
      seen.add(id);
      out.push({
        id,
        name: String(raw.name || ""),
        number: String(raw.number || raw.num || ""),
        set: String(raw.set || ""),
        href,
        price,
        priceDay: String(raw.priceDay || doc.asOf || "").slice(0, 10),
        pct,
        win,
        src,
        sealed: href.startsWith("/p/"),
        listingsN: listed.n,
        listingsDay: listed.day,
        sold,
      });
    }
  }
  return out;
}

export function pickFan(pool, opts = {}) {
  const featured = String((opts && opts.featuredId) || "");
  const yesterday = new Set(((opts && opts.yesterdayIds) || []).map(String));
  const list = (Array.isArray(pool) ? pool : []).filter((p) => p && p.id && String(p.id) !== featured);
  const fresh = list.filter((p) => !yesterday.has(String(p.id)));
  // Skip yesterday's ids while other qualifiers can fill the fan.
  // If that would leave the day short, yesterday's qualifiers come back.
  const freshPicks = pickThree(fresh);
  if (freshPicks.length >= 3) return freshPicks.sort(byRank);
  const picks = pickThree(list);
  if (picks.length < 2) return [];
  return picks.sort(byRank);
}

function productIdOf(read) {
  if (!read || typeof read !== "object") return "";
  if (read.productId) return String(read.productId);
  const sku = String(read.sku || "");
  if (/^tcgcsv-\d+$/.test(sku)) return sku;
  const href = String(read.href || "");
  const m = href.match(/^\/(?:c|p)\/([A-Za-z0-9._-]+)/);
  return m ? m[1] : "";
}

export function pickFeatured(readsDoc, pool, opts = {}) {
  const options = opts || {};
  const doc = Array.isArray(readsDoc) ? { reads: readsDoc } : (readsDoc || {});
  const boardAsOf = String(options.boardAsOf || doc.asOf || "").slice(0, 10);
  const byId = new Map((Array.isArray(pool) ? pool : []).filter((p) => p && p.id).map((p) => [String(p.id), p]));
  const cands = [];
  for (const read of Array.isArray(doc.reads) ? doc.reads : []) {
    if (!read || read.stale) continue;
    const id = String(read.id || "");
    const headline = String(read.headline || "").trim();
    const image = String(read.image || "").trim();
    if (!id || !headline || !image) continue;
    const day = String(read.asOf || "").slice(0, 10);
    if (!boardAsOf || day !== boardAsOf) continue;
    const pid = productIdOf(read);
    const item = byId.get(pid);
    if (!item) continue;
    const href = String(read.href || item.href || "");
    if (!/^\/(c|p)\//.test(href)) continue;
    cands.push({ read, item });
  }
  const yesterday = String(options.yesterdayId || "");
  let list = cands;
  const fresh = cands.filter((c) => String(c.read.id) !== yesterday);
  if (fresh.length) list = fresh;
  list.sort((a, b) => {
    const d = byRank(a.item, b.item);
    if (d) return d;
    const ai = String(a.read.id);
    const bi = String(b.read.id);
    return ai < bi ? -1 : ai > bi ? 1 : 0;
  });
  return list[0] || null;
}

export function fanSlots(picks) {
  const ranked = Array.isArray(picks) ? picks.filter(Boolean) : [];
  if (ranked.length < 2) return [];
  if (ranked.length === 2) {
    return [
      { row: ranked[1], slot: "fan-l", em: false },
      { row: ranked[0], slot: "fan-c", em: true },
    ];
  }
  return [
    { row: ranked[1], slot: "fan-l", em: false },
    { row: ranked[0], slot: "fan-c", em: true },
    { row: ranked[2], slot: "fan-r", em: false },
  ];
}

const EM_FAN = '<img class="em-fan" src="/img/em/em-cutout-face.png" alt="" width="1170" height="1416">';
const EM_ASIDE = '<img class="em-aside" src="/img/em/em-cutout-face.png" alt="" width="1170" height="1416">';

// Narrow fan cards: each "Mon D, YYYY" date stays on one line (no-break spaces, word joiner after the comma).
function keepDate(text) {
  return esc(text).replace(/([A-Z][a-z]{2}) (\d{1,2}), (\d{4})/g, "$1\u00a0$2,\u2060\u00a0$3");
}

function cardHtml(row, slot, em, index) {
  const up = Number(row.pct) >= 0;
  const mag = Math.abs(Math.round(Number(row.pct) * 10) / 10);
  const chip = `<span class="chip ${up ? "mv-up" : "mv-down"}" aria-label="${up ? "up" : "down"} ${mag} percent in ${row.win} days">${up ? "\u25B2" : "\u25BC"} ${mag}% <small>${row.win}d</small></span>`;
  const eager = index < 2 ? ' loading="eager" fetchpriority="high"' : ' loading="lazy"';
  const face = em ? EM_FAN : "";
  const cls = em ? `${slot} em-home` : slot;
  const priceDay = dayText(row.priceDay);
  const priceLine = priceDay ? `<p class="fan-line">TCGplayer market, ${keepDate(priceDay)}</p>` : "";
  const listed = listingsLine(row.listingsN, row.listingsDay);
  const sold = soldLine(row.sold);
  return `<div class="fan-slot ${cls}">${face}<a class="fan-card" href="${esc(row.href)}"><div class="art"><img class="fan-photo" src="${esc(row.src)}" alt="${esc(displayName(row))}" width="245" height="342"${eager}></div><div class="price">${money(row.price)}</div>${priceLine}<div class="nm">${esc(displayName(row))}</div>${chip}${listed ? `<p class="fan-line">${keepDate(listed)}</p>` : ""}${sold ? `<p class="fan-line">${keepDate(sold)}</p>` : ""}</a></div>`;
}

export function renderFan(picks, boardAsOf) {
  const slots = fanSlots(picks);
  const day = dayText(boardAsOf);
  if (slots.length < 2 || !day) return "";
  const cards = slots.map((s, i) => cardHtml(s.row, s.slot, s.em, i)).join("");
  const caption = `TCGplayer market, eBay listings available and eBay sold, as of ${day}.`;
  return `<div class="wall fan" id="home-wall" aria-label="Featured products">${cards}<p class="wall-src">${esc(caption)}</p></div>`;
}

export function renderFeatured(picked, boardAsOf) {
  if (!picked || !picked.read || !picked.item) return "";
  const read = picked.read;
  const item = picked.item;
  const boardDay = dayText(boardAsOf || read.asOf);
  const priceDay = dayText(read.priceAsOf || item.priceDay || read.asOf);
  const listed = listingsLine(item.listingsN, item.listingsDay);
  const sold = soldLine(item.sold);
  if (!boardDay || !priceDay || !listed || !sold) return "";
  const id = encodeURIComponent(String(read.id));
  const caveat = item.sealed ? "" : `<p class="home-read-note">eBay sold comps are raw copies in any condition.</p>`;
  return `<article class="home-read" id="home-featured"><a class="home-read-link" href="/feed/r/${id}"><p class="k">One market read · ${esc(boardDay)}</p><h2>${esc(read.headline)}</h2>${read.image ? `<img class="home-read-img" src="${esc(read.image)}" alt="" width="88" height="120">` : ""}<p class="home-read-fig">TCGplayer market ${money(item.price)}, ${esc(priceDay)}</p><p class="home-read-fig">${esc(sold)}</p><p class="home-read-fig">${esc(listed)}</p>${caveat}</a></article>`;
}

// The page carries one Em image. On the fan it sits on the centre card.
// With no fan it sits beside the featured read, or on its own when that block is out.
export function withSingleEm(fanHtml, featuredHtml) {
  const fan = String(fanHtml || "");
  let featured = String(featuredHtml || "").replace(/<img class="em-(?:fan|aside)"[^>]*>/g, "");
  if (fan.includes("/img/em/em-cutout-face.png")) return { fan, featured };
  if (featured.includes("home-read")) {
    return { fan, featured: `<div class="home-read-row">${EM_ASIDE}${featured}</div>` };
  }
  return { fan, featured: `<div class="home-em-only" id="home-featured">${EM_ASIDE}</div>` };
}

export const HOME_PICKS_KEY = "home-picks:latest";

export async function readYesterdayPicks(env, boardAsOf) {
  const empty = { fanIds: [], featuredId: "" };
  try {
    const raw = env && env.FEED_KV && env.FEED_KV.get ? await env.FEED_KV.get(HOME_PICKS_KEY, "json") : null;
    if (!raw || !raw.asOf || String(raw.asOf) === String(boardAsOf || "")) return empty;
    return {
      fanIds: Array.isArray(raw.fanIds) ? raw.fanIds.map(String) : [],
      featuredId: String(raw.featuredId || ""),
    };
  } catch {
    return empty;
  }
}

export async function writeTodayPicks(env, payload) {
  try {
    if (!env || !env.FEED_KV || !env.FEED_KV.put || !payload || !ISO.test(String(payload.asOf || ""))) return;
    await env.FEED_KV.put(HOME_PICKS_KEY, JSON.stringify({
      asOf: String(payload.asOf),
      fanIds: Array.isArray(payload.fanIds) ? payload.fanIds.map(String) : [],
      featuredId: String(payload.featuredId || ""),
    }));
  } catch { /* the page still renders */ }
}
