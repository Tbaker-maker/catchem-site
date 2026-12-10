import { ROOT_CSS } from "./design.mjs";
// Account pages. Discord sign-in is live. FEED_KV holds the rows when it is bound.
import { FOLLOWS_KEY, removeFollow } from "./reads-pipe.mjs";
import { pageChrome as chrome, seriesFacts, esc } from "./ui.mjs";
import { bucketRowsKvFirst, loadJson } from "./data.mjs";
import { readUser, avatarUrl } from "./quota.mjs";
import { WATCH_CAP } from "./watch-cap.mjs";
import { pushWatches } from "./feed-api.mjs";
import { buildSmartPayload, defaultGoal, normalizeBriefPrefs, normalizeGoal } from "./smart-collection.mjs";
import { previewImport, holdingsFromPreview, stripImportFields } from "./collection-import.mjs";
import { collectrImportPanel, collectrImportClient } from "./collectr-import.mjs";
import { searchCollectionCatalogue } from "./collection-search.mjs";
import { morningBriefEmailArmed, readBriefEmailPrefs, saveBriefEmailPrefs, normalizeBriefEmailPrefs } from "./morning-brief-email.mjs";
import { normalizePicks } from "./picks.mjs";
import { priceLedgerPublicHtml } from "./price-check.mjs";
import { tagReads } from "./feed-rows.mjs";
import { factCard, newsCard, patternCard, readCard, FEED_VIEW_STYLE } from "./feed-views.mjs";
import { accountsOn, mergeHoldings, sameSiteRequest } from "./accounts.mjs";

const CONDITIONS = ["NM", "LP", "MP", "HP", "DMG"];

function json(obj, status = 200, extra = {}) {
  const headers = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  for (const [key, value] of Object.entries(extra)) headers.set(key, value);
  return new Response(JSON.stringify(obj), { status, headers });
}

function dayOk(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ""));
}

function clockOk(value) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || ""));
}

function numOrNull(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function normalizeHolding(raw) {
  const sku = String(raw?.sku || raw?.id || "");
  const id = /^tcgcsv-\d+$/.test(sku) ? sku : "";
  if (!id) return null;
  const kind = raw?.kind === "sealed" ? "sealed" : "single";
  let name = String(raw?.name || id).replace(/\s+/g, " ").trim().slice(0, 120);
  if (kind === "sealed") name = name.replace(/\bNM\b/g, "").replace(/\s+/g, " ").trim();
  const qty = Math.max(1, Math.min(99, Math.round(Number(raw?.qty) || 1)));
  const price = Number(raw?.price);
  const listings = Number(raw?.listings);
  return {
    id,
    name: name || id,
    kind,
    condition: kind === "single" ? (CONDITIONS.includes(raw?.condition) ? raw.condition : "NM") : null,
    qty,
    price: price > 0 ? Math.round(price * 100) / 100 : null,
    asOf: dayOk(raw?.asOf) ? String(raw.asOf) : "",
    source: "TCGplayer market price",
    change7: numOrNull(raw?.change7),
    change30: numOrNull(raw?.change30),
    change90: numOrNull(raw?.change90),
    listings: kind === "sealed" && Number.isFinite(listings) && listings >= 0 ? Math.round(listings) : null,
    listingsAsOf: kind === "sealed" && dayOk(raw?.listingsAsOf) ? String(raw.listingsAsOf) : "",
    set: String(raw?.set || "").replace(/\s+/g, " ").trim().slice(0, 80),
    setSlug: /^[a-z0-9-]+$/.test(String(raw?.setSlug || "")) ? String(raw.setSlug) : "",
    num: /^[A-Za-z0-9][A-Za-z0-9./-]{0,23}$/.test(String(raw?.num || "").trim()) ? String(raw.num).trim().slice(0, 24) : "",
    href: kind === "sealed" ? `/p/${id}` : `/c/${id}`,
    wallet: /^[a-z0-9][a-z0-9-]{0,23}$/.test(String(raw?.wallet || "")) ? String(raw.wallet) : "",
  };
}

// Sub-wallets: named piles inside the one collection. A holding carries
// the wallet id it sits in ("" is the main collection); the wallet list
// itself is small and owner-shaped: a name, a kind, and a share token
// only once the owner has shared it. Private by default, always.
const WALLET_ID = /^[a-z0-9][a-z0-9-]{0,23}$/;
const SHARE_TOKEN = /^[a-f0-9]{24}$/;

export function normalizeWallet(raw) {
  const id = String(raw?.id || "");
  if (!WALLET_ID.test(id)) return null;
  const name = String(raw?.name || "").replace(/\s+/g, " ").trim().slice(0, 40);
  if (!name) return null;
  return {
    id,
    name,
    kind: raw?.kind === "sell" ? "sell" : "custom",
    share: SHARE_TOKEN.test(String(raw?.share || "")) ? String(raw.share) : "",
  };
}

export function walletIdFor(name, taken) {
  let base = String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24).replace(/-+$/g, "");
  if (!base) base = "wallet";
  let id = base;
  let n = 2;
  while (taken.has(id)) {
    const suffix = "-" + n;
    id = base.slice(0, 24 - suffix.length) + suffix;
    n += 1;
  }
  return id;
}

function realMove(n) {
  return typeof n === "number" && Number.isFinite(n);
}

export function moveText(n) {
  if (!realMove(n)) return "";
  return (n > 0 ? "+" : "") + n + "%";
}

export const MOVER_WAIT = "A percent shows once a 7 day price move is on file.";

export function moverLines(top) {
  const lines = [];
  let waiting = false;
  for (const row of Array.isArray(top) ? top : []) {
    const pct = moveText(row && row.change7);
    if (!pct) {
      waiting = true;
      continue;
    }
    lines.push({ name: String(row.name || ""), pct, price: row.price });
  }
  return { lines, waiting, wait: waiting ? MOVER_WAIT : "" };
}

function byMove(a, b) {
  const af = realMove(a.change7);
  const bf = realMove(b.change7);
  if (af !== bf) return af ? -1 : 1;
  return Math.abs(bf ? b.change7 : 0) - Math.abs(af ? a.change7 : 0);
}

export function collectionSummary(rows) {
  const items = Array.isArray(rows) ? rows.filter(Boolean) : [];
  let value = 0;
  let priced = 0;
  const windows = {
    d7: { base: 0, delta: 0, n: 0 },
    d30: { base: 0, delta: 0, n: 0 },
    d90: { base: 0, delta: 0, n: 0 },
  };
  for (const row of items) {
    if (!(row.price > 0) || !(row.qty > 0)) continue;
    priced += 1;
    const line = row.price * row.qty;
    value += line;
    for (const [key, field] of [["d7", "change7"], ["d30", "change30"], ["d90", "change90"]]) {
      if (!Number.isFinite(row[field])) continue;
      windows[key].n += 1;
      windows[key].base += line;
      windows[key].delta += line * (row[field] / 100);
    }
  }
  const top = items
    .filter((row) => row.price > 0)
    .slice()
    .sort(byMove)
    .slice(0, 5);
  return {
    value: Math.round(value * 100) / 100,
    n: items.length,
    priced,
    windows,
    top,
  };
}

const DAY_SHAPE = /^\d{4}-\d{2}-\d{2}$/;

function dayOf(value) {
  const day = String(value || "").slice(0, 10);
  return DAY_SHAPE.test(day) ? day : "";
}

// listings-counted.json carries an object per product ({ n, date, prev }),
// the same shape features.mjs reads for the product page. Reading it as a
// bare number parses to NaN and the count is lost. A bare number is still
// accepted here if one ever appears.
function listingsCountOf(product) {
  const lc = product?.listingsCounted;
  const n = Number(lc && typeof lc === "object" ? lc.n : lc);
  if (!Number.isFinite(n) || n < 0) return null;
  return { n: Math.round(n), day: dayOf(lc?.date) };
}

// One current source for every price on the Collection page. Stored holdings
// keep the price from the day they were added; that snapshot is never a
// display source again. Each read joins the holding against the published
// price file (search-lite first, the same fill Explore uses, then the price
// buckets for history) and returns current price, current 7/30/90 moves and
// one shared asOf. A holding the price file cannot price comes back with a
// null price and no date, so the page shows Price not on file and leaves it
// out of the total instead of showing a stale number.
export async function repriceHoldings(rows, fetchImpl = fetch) {
  const list = (Array.isArray(rows) ? rows : []).map(normalizeHolding).filter(Boolean);
  if (!list.length) return { rows: list, asOf: "" };
  const [counts, lite, listingsDoc, buckets] = await Promise.all([
    loadJson("counts.json", fetchImpl).catch(() => null),
    loadJson("search-lite.json", fetchImpl).catch(() => null),
    loadJson("listings-counted.json", fetchImpl).catch(() => null),
    bucketRowsKvFirst(list.map((row) => row.id), fetchImpl).catch(() => new Map()),
  ]);
  const day = dayOf(counts?.asOf);
  const liteById = new Map();
  if (Array.isArray(lite)) {
    for (const row of lite) {
      if (!Array.isArray(row) || !row[0]) continue;
      const price = Number(row[6]);
      if (price > 0) liteById.set(String(row[0]), price);
    }
  }
  const listingsById = new Map();
  const listingRows = listingsDoc && Array.isArray(listingsDoc.products) ? listingsDoc.products : [];
  for (const product of listingRows) {
    const counted = listingsCountOf(product);
    if (product?.id && counted) listingsById.set(String(product.id), counted);
  }
  const listingsDay = dayOf(listingsDoc?.asOf) || day;
  const out = list.map((row) => {
    const card = buckets && typeof buckets.get === "function" ? buckets.get(row.id) : null;
    let price = null;
    let asOf = "";
    let change7 = null;
    let change30 = null;
    let change90 = null;
    if (liteById.has(row.id)) {
      price = Math.round(liteById.get(row.id) * 100) / 100;
      asOf = day;
    } else if (card && Number(card.price) > 0) {
      price = Math.round(Number(card.price) * 100) / 100;
      asOf = day || dayOf(card.asOf);
    }
    let histPoints = 0;
    if (card && Array.isArray(card.hist)) {
      histPoints = card.hist.filter((p) => Array.isArray(p) && DAY_SHAPE.test(String(p?.[0] || "")) && Number(p?.[1]) > 0).length;
    }
    if (price != null && card && Array.isArray(card.hist)) {
      const hist = card.hist.slice().sort((a, b) => (String(a?.[0]) < String(b?.[0]) ? -1 : 1));
      const facts = seriesFacts(hist, dayOf(card.asOf) || day);
      if (facts) {
        change7 = facts.change7;
        change30 = facts.change30;
        change90 = facts.change90;
      }
    }
    const next = { ...row, price, asOf, change7, change30, change90, histPoints };
    if (row.kind === "sealed") {
      const counted = listingsById.get(row.id);
      if (counted) {
        next.listings = counted.n;
        next.listingsAsOf = counted.day || listingsDay;
      } else {
        next.listings = null;
        next.listingsAsOf = "";
      }
    }
    return next;
  });
  return { rows: out, asOf: day };
}

// Stage 2 depth, from the same published price buckets repriceHoldings reads.
// The portfolio series and the per-item breakdown share this one history path,
// so the chart, the breakdown and the payload prices all come from the same
// file and cannot disagree with each other.
function cleanHist(card) {
  if (!card || !Array.isArray(card.hist)) return [];
  const pts = card.hist
    .filter((p) => Array.isArray(p) && DAY_SHAPE.test(String(p[0] || "")) && Number(p[1]) > 0)
    .map((p) => [String(p[0]), Math.round(Number(p[1]) * 100) / 100])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const out = [];
  for (const p of pts) {
    if (out.length && out[out.length - 1][0] === p[0]) out[out.length - 1] = p;
    else out.push(p);
  }
  return out;
}

// Total collection value by day. Each holding contributes its quantity times
// its last price on or before the day, starting on the first day its own
// history starts. The series starts where the data starts; it never draws a
// line through days no holding has a price for.
export async function collectionSeries(rows, fetchImpl = fetch) {
  const list = (Array.isArray(rows) ? rows : []).map(normalizeHolding).filter(Boolean).slice(0, 200);
  if (!list.length) return { points: [], from: "", to: "", priced: 0 };
  const buckets = await bucketRowsKvFirst(list.map((row) => row.id), fetchImpl).catch(() => new Map());
  const legs = [];
  for (const row of list) {
    const hist = cleanHist(buckets && typeof buckets.get === "function" ? buckets.get(row.id) : null);
    if (hist.length) legs.push({ qty: row.qty > 0 ? row.qty : 1, hist });
  }
  if (!legs.length) return { points: [], from: "", to: "", priced: 0 };
  const days = new Set();
  for (const leg of legs) for (const p of leg.hist) days.add(p[0]);
  const sorted = [...days].sort();
  const cursor = legs.map(() => 0);
  const current = legs.map(() => 0);
  const points = [];
  for (const day of sorted) {
    let total = 0;
    let live = 0;
    legs.forEach((leg, i) => {
      while (cursor[i] < leg.hist.length && leg.hist[cursor[i]][0] <= day) {
        current[i] = leg.hist[cursor[i]][1];
        cursor[i] += 1;
      }
      if (current[i] > 0) {
        total += current[i] * leg.qty;
        live += 1;
      }
    });
    if (live) points.push([day, Math.round(total * 100) / 100]);
  }
  let thinned = points;
  if (points.length > 400) {
    const stride = Math.ceil(points.length / 400);
    thinned = points.filter((_, i) => i % stride === 0 || i === points.length - 1);
  }
  return { points: thinned, from: points[0][0], to: points[points.length - 1][0], priced: legs.length };
}

// The per-item breakdown numbers: the item's own price history, its high and
// low and window moves from that history, and its listings counted when the
// listings file carries the item. One computation, reused by the Collection
// item view; the item page keeps the deeper read.
export async function collectionItemDetail(id, fetchImpl = fetch) {
  const clean = /^tcgcsv-\d+$/.test(String(id || "")) ? String(id) : "";
  if (!clean) return null;
  const [buckets, listingsDoc, counts] = await Promise.all([
    bucketRowsKvFirst([clean], fetchImpl).catch(() => new Map()),
    loadJson("listings-counted.json", fetchImpl).catch(() => null),
    loadJson("counts.json", fetchImpl).catch(() => null),
  ]);
  const card = buckets && typeof buckets.get === "function" ? buckets.get(clean) : null;
  const hist = cleanHist(card);
  const facts = hist.length >= 2 ? seriesFacts(hist, dayOf(card?.asOf) || hist[hist.length - 1][0]) : null;
  let listings = null;
  let listingsAsOf = "";
  const listingRows = listingsDoc && Array.isArray(listingsDoc.products) ? listingsDoc.products : [];
  for (const product of listingRows) {
    if (String(product?.id || "") !== clean) continue;
    const counted = listingsCountOf(product);
    if (counted) {
      listings = counted.n;
      listingsAsOf = counted.day || dayOf(listingsDoc?.asOf) || dayOf(counts?.asOf);
    }
  }
  let shown = hist;
  if (hist.length > 260) {
    const stride = Math.ceil(hist.length / 260);
    shown = hist.filter((_, i) => i % stride === 0 || i === hist.length - 1);
  }
  return {
    id: clean,
    hist: shown,
    points: hist.length,
    from: hist.length ? hist[0][0] : "",
    to: hist.length ? hist[hist.length - 1][0] : "",
    facts: facts
      ? {
          change7: facts.change7,
          change30: facts.change30,
          change90: facts.change90,
          high: facts.high,
          highOn: facts.highOn,
          low: facts.low,
          lowOn: facts.lowOn,
          daysSinceHigh: facts.daysSinceHigh,
        }
      : null,
    listings,
    listingsAsOf,
  };
}

export async function handleCollectionSeries(request, fetchImpl = fetch) {
  if (request.method !== "POST") return json({ ok: false, error: "Use POST." }, 405);
  let body = {};
  try { body = await request.json(); } catch { return json({ ok: false, error: "Bad series request." }, 400); }
  const series = await collectionSeries(Array.isArray(body.rows) ? body.rows : [], fetchImpl);
  return json({ ok: true, ...series });
}

export async function handleCollectionItem(request, fetchImpl = fetch) {
  if (request.method !== "GET") return json({ ok: false, error: "Use GET." }, 405);
  const id = new URL(request.url).searchParams.get("id") || "";
  const detail = await collectionItemDetail(id, fetchImpl);
  if (!detail) return json({ ok: false, error: "That item is not on file." }, 404);
  return json({ ok: true, ...detail });
}

// Your reads: the published reads, cut to the items in this collection.
// The nightly publish stamps every kept read with its productId and its
// five-kinds readType (Catchem-data read-views.mjs), so this is a filter,
// never a recompute: same rows, same numbers, same cards as the Feed. For
// a file a night behind (no stamps yet), the same identity and type
// tables are applied here, the approach feed-rows takes with viewOf, so
// the cut is never empty only because a file is old.
const READ_TYPE_LABELS = { markets: "Markets", prices: "Prices", liquidity: "Liquidity", demand: "Demand", grading: "Grading" };
const READ_TYPE_ORDER = ["markets", "prices", "liquidity", "demand", "grading", ""];
const READ_BY_KIND = {
  mktmove: "markets", setheat: "markets",
  turned: "prices", plain: "prices", single: "prices", sealed: "prices", streak: "prices", mixed: "prices",
  high: "prices", backto: "prices", "year-ago": "prices", season: "prices", "year-range": "prices", sealedchase: "prices",
  listings: "liquidity", "listings-vs-price": "liquidity",
  breadth: "demand", set: "demand", climb: "demand",
  grading: "grading",
};
const READ_PRICE_DEEP = new Set(["bigyear", "chase", "set", "tiers", "irlife", "recovery", "slump", "card", "steady", "era"]);
const READ_DEMAND_DEEP = new Set(["market"]);

// Same rule as productIdOf in Catchem-data read-views.mjs: the stamped
// productId wins; a stamp of "" means the read is about a set or the
// whole market and belongs to no collection.
function readProductId(row) {
  if (typeof row?.productId === "string") return row.productId;
  const sku = String(row?.sku || "").trim();
  if (sku) return sku;
  const href = String(row?.href || "");
  const m = href.match(/^\/(?:c|p)\/([A-Za-z0-9-]+)/);
  if (m) return m[1];
  const t = String(row?.id || "").match(/(tcgcsv-\d+)/);
  return t ? t[1] : "";
}

function readTypeFor(row) {
  if (typeof row?.readType === "string") return READ_TYPE_LABELS[row.readType] ? row.readType : "";
  const kind = String(row?.kind || row?.readKind || "");
  const deep = String(row?.deep || "");
  if (kind === "deep" || row?.readKind === "deep") {
    if (READ_PRICE_DEEP.has(deep)) return "prices";
    if (READ_DEMAND_DEEP.has(deep)) return "demand";
    return "";
  }
  return READ_BY_KIND[kind] || "";
}

function yourReadCard(row) {
  if (row.view === "facts") return factCard(row);
  if (row.view === "patterns") return patternCard(row);
  if (row.view === "news") return newsCard(row);
  return readCard(row);
}

export function collectionReads(doc, ids) {
  const owned = new Set((Array.isArray(ids) ? ids : []).map((id) => String(id || "")).filter((id) => /^tcgcsv-\d+$/.test(id)));
  const asOf = dayOf(doc?.asOf);
  if (!owned.size) return { asOf, count: 0, groups: [], html: "" };
  const buckets = new Map(READ_TYPE_ORDER.map((type) => [type, []]));
  for (const row of tagReads(Array.isArray(doc?.reads) ? doc.reads : [])) {
    const pid = readProductId(row);
    if (!pid || !owned.has(pid)) continue;
    buckets.get(readTypeFor(row)).push(row);
  }
  const parts = [];
  const groups = [];
  let count = 0;
  for (const type of READ_TYPE_ORDER) {
    const cards = buckets.get(type).map(yourReadCard).filter(Boolean);
    if (!cards.length) continue;
    count += cards.length;
    const label = type ? READ_TYPE_LABELS[type] : "More reads";
    groups.push({ type: type || "more", label, count: cards.length });
    parts.push(`<section class="yr-group" data-read-type="${type || "more"}"><h3>${label}</h3><div class="fv-list">${cards.join("")}</div></section>`);
  }
  return { asOf, count, groups, html: count ? FEED_VIEW_STYLE + parts.join("") : "" };
}

export async function handleCollectionReads(request, fetchImpl = fetch) {
  if (request.method !== "POST") return json({ ok: false, error: "Use POST." }, 405);
  let body = {};
  try { body = await request.json(); } catch { return json({ ok: false, error: "Bad reads request." }, 400); }
  const rawIds = Array.isArray(body?.ids) ? body.ids : (Array.isArray(body?.rows) ? body.rows.map((row) => row && (row.id || row.sku)) : []);
  const ids = [...new Set(rawIds.map((id) => String(id || "")).filter((id) => /^tcgcsv-\d+$/.test(id)))].slice(0, 200);
  if (!ids.length) return json({ ok: true, asOf: "", count: 0, groups: [], html: "" });
  const doc = await loadJson("reads.json", fetchImpl).catch(() => null);
  if (!doc) return json({ ok: false, error: "Reads are not on file yet." }, 503);
  return json({ ok: true, ...collectionReads(doc, ids) });
}

function prefsOf(raw) {
  const start = clockOk(raw?.quietStart) ? String(raw.quietStart) : "";
  const end = clockOk(raw?.quietEnd) ? String(raw.quietEnd) : "";
  return { pauseAll: raw?.pauseAll === true, quietStart: start, quietEnd: end };
}

async function readList(store, key) {
  if (!store) return [];
  const list = await store.get(key, "json");
  return Array.isArray(list) ? list : [];
}

async function accountBundle(store, user) {
  const sub = user.sub;
  const holdings = await readList(store, `collection:${sub}`);
  const ids = await readList(store, `alerts:${sub}`);
  const alerts = [];
  for (const id of ids) {
    const row = await store.get(`alert:${sub}:${id}`, "json");
    if (row) alerts.push(row);
  }
  const followIds = await readList(store, `follows:${sub}`);
  const prefs = prefsOf(await store.get(`prefs:${sub}`, "json"));
  const picks = normalizePicks(await store.get(`picks:${sub}`, "json"));
  const wallets = (await readList(store, `wallets:${sub}`)).map(normalizeWallet).filter(Boolean).slice(0, 12);
  return { holdings, alerts, followIds, prefs, picks, wallets };
}

async function syncAlerts(env, user, store) {
  const ids = await readList(store, `alerts:${user.sub}`);
  const prefs = prefsOf(await store.get(`prefs:${user.sub}`, "json"));
  const rows = [];
  for (const id of ids) {
    const row = await store.get(`alert:${user.sub}:${id}`, "json");
    if (row) rows.push({ ...row, pauseAll: prefs.pauseAll, quietStart: prefs.quietStart, quietEnd: prefs.quietEnd });
  }
  await pushWatches(env, user, rows);
}

export async function handleSmartCollection(request) {
  if (request.method !== "POST") return json({ ok: false, error: "Use POST." }, 405);
  let body = {};
  try { body = await request.json(); } catch { return json({ ok: false, error: "Bad smart request." }, 400); }
  const holdings = Array.isArray(body.holdings) ? body.holdings.map(normalizeHolding).filter(Boolean) : [];
  const prevHoldings = Array.isArray(body.prevHoldings) ? body.prevHoldings.map(normalizeHolding).filter(Boolean) : [];
  const setDocs = Array.isArray(body.setDocs) ? body.setDocs.filter((d) => d && typeof d === "object").slice(0, 12) : [];
  const reads = Array.isArray(body.reads) ? body.reads.slice(0, 200) : [];
  const views = body.views && typeof body.views === "object" ? body.views : {};
  const goal = normalizeGoal(body.goal) || defaultGoal(holdings);
  const briefPrefs = normalizeBriefPrefs(body.briefPrefs || { pinned: body.briefPinned, hidden: body.briefHidden });
  const payload = buildSmartPayload({ holdings, prevHoldings, setDocs, reads, views, goal, briefPrefs, focusSet: body.focusSet || "" });
  return json(payload);
}


export async function handleCollectionImport(request) {
  if (request.method !== "POST") return json({ ok: false, error: "Use POST." }, 405);
  let body = {};
  try { body = await request.json(); } catch { return json({ ok: false, error: "Bad import request." }, 400); }
  const action = String(body.action || "preview");
  const catalogue = Array.isArray(body.catalogue) ? body.catalogue.slice(0, 20000) : [];
  if (action === "preview") {
    const text = String(body.text || "").slice(0, 1_000_000);
    const preview = previewImport({ text, catalogue });
    return json(preview, preview.ok ? 200 : 400);
  }
  if (action === "holdings") {
    const holdings = holdingsFromPreview(body.preview).map(stripImportFields).map(normalizeHolding).filter(Boolean);
    return json({ ok: true, holdings, n: holdings.length });
  }
  return json({ ok: false, error: "Unknown import action." }, 400);
}

function offSite(request, env) {
  if (!accountsOn(env) || sameSiteRequest(request, env)) return null;
  return json({ ok: false, error: "That request did not start on Catch'em." }, 403);
}

export async function handleMe(request, env) {
  const store = env?.FEED_KV;
  const user = await readUser(request, env);
  if (!user?.sub) return json({ ok: false, error: "Sign in with Discord to use the account." }, 401);
  if (!store) return json({ ok: false, error: "Account saves are not open yet." }, 503);
  const url = new URL(request.url);
  if (request.method === "GET" && url.pathname === "/api/me/export") {
    const bundle = await accountBundle(store, user);
    const body = JSON.stringify({
      profile: { id: user.sub, name: user.name || "", premium: user.premium === true },
      collection: bundle.holdings,
      wallets: bundle.wallets,
      alerts: bundle.alerts,
      follows: bundle.followIds,
      prefs: bundle.prefs,
      picks: bundle.picks,
    }, null, 1);
    return new Response(body, {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": "attachment; filename=\"catchem-export.json\"",
        "cache-control": "no-store",
      },
    });
  }
  if (request.method === "GET") {
    const bundle = await accountBundle(store, user);
    const priced = await repriceHoldings(bundle.holdings);
    return json({
      ok: true,
      cap: WATCH_CAP,
      user: { name: user.name || "", premium: user.premium === true, avatar: avatarUrl(user) },
      collection: priced.rows,
      summary: collectionSummary(priced.rows),
      asOf: priced.asOf,
      wallets: bundle.wallets,
      alerts: bundle.alerts,
      prefs: bundle.prefs,
      ...(accountsOn(env) ? { private: true } : {}),
    });
  }
  if (request.method === "DELETE") {
    const blocked = offSite(request, env);
    if (blocked) return blocked;
    return wipe(store, user);
  }
  if (request.method !== "POST") return json({ ok: false, error: "Use POST." }, 405);
  const blocked = offSite(request, env);
  if (blocked) return blocked;
  let body = {};
  try { body = await request.json(); } catch { return json({ ok: false, error: "Bad account request." }, 400); }
  if (body.action === "delete") return wipe(store, user);
  if (body.action === "brief-email") {
    const saved = await saveBriefEmailPrefs(store, user.sub, { optIn: body.optIn === true, email: body.email, goal: body.goal });
    if (!saved.ok) return json({ ok: false, error: "Could not save email preference." }, 503);
    return json({ ok: true, prefs: saved.prefs, armed: morningBriefEmailArmed(env) });
  }
  if (body.action === "prefs") {
    const prefs = prefsOf(body);
    await store.put(`prefs:${user.sub}`, JSON.stringify(prefs));
    await syncAlerts(env, user, store);
    return json({ ok: true, prefs });
  }
  if (body.action === "wallet-create" || body.action === "wallet-rename" || body.action === "wallet-delete" || body.action === "move" || body.action === "wallet-share" || body.action === "wallet-unshare") {
    return walletAction(store, user, body);
  }
  if (body.action === "remove") {
    const id = String(body.id || "");
    const list = (await readList(store, `collection:${user.sub}`)).filter((row) => row && row.id !== id);
    await store.put(`collection:${user.sub}`, JSON.stringify(list));
    const priced = await repriceHoldings(list);
    return json({ ok: true, collection: priced.rows, summary: collectionSummary(priced.rows), asOf: priced.asOf });
  }
  if (body.action === "holding" || body.action === "merge") {
    const incoming = body.action === "merge" ? (Array.isArray(body.rows) ? body.rows : []) : [body];
    if (body.action === "merge" && accountsOn(env)) {
      if (user.site !== true) return json({ ok: false, error: "That request did not start on Catch'em." }, 403);
      const current = await readList(store, `collection:${user.sub}`);
      const device = [];
      for (const raw of incoming) {
        const row = normalizeHolding(raw);
        if (row) device.push(row);
      }
      const list = mergeHoldings(current, device).slice(0, 200);
      await store.put(`collection:${user.sub}`, JSON.stringify(list));
      const existingWallets = (await readList(store, `wallets:${user.sub}`)).map(normalizeWallet).filter(Boolean);
      if (!existingWallets.length && Array.isArray(body.wallets)) {
        const adopted = body.wallets.map(normalizeWallet).filter(Boolean).slice(0, 12);
        if (adopted.length) await store.put(`wallets:${user.sub}`, JSON.stringify(adopted));
      }
      const priced = await repriceHoldings(list);
      return json({ ok: true, collection: priced.rows, summary: collectionSummary(priced.rows), asOf: priced.asOf, private: true });
    }
    let list = await readList(store, `collection:${user.sub}`);
    for (const raw of incoming) {
      const row = normalizeHolding(raw);
      if (!row) continue;
      list = list.filter((item) => item && item.id !== row.id);
      list.unshift(row);
    }
    list = list.slice(0, 200);
    await store.put(`collection:${user.sub}`, JSON.stringify(list));
    const priced = await repriceHoldings(list);
    return json({ ok: true, collection: priced.rows, summary: collectionSummary(priced.rows), asOf: priced.asOf });
  }
  return json({ ok: false, error: "Bad account request." }, 400);
}

async function walletPayload(store, user, wallets) {
  const list = await readList(store, `collection:${user.sub}`);
  const priced = await repriceHoldings(list);
  return { ok: true, wallets, collection: priced.rows, summary: collectionSummary(priced.rows), asOf: priced.asOf };
}

async function walletAction(store, user, body) {
  let wallets = (await readList(store, `wallets:${user.sub}`)).map(normalizeWallet).filter(Boolean).slice(0, 12);
  const saveWallets = () => store.put(`wallets:${user.sub}`, JSON.stringify(wallets));
  if (body.action === "wallet-create") {
    const name = String(body.name || "").replace(/\s+/g, " ").trim().slice(0, 40);
    if (!name) return json({ ok: false, error: "Name the wallet first." }, 400);
    if (wallets.length >= 12) return json({ ok: false, error: "That is the wallet limit for now." }, 400);
    const wallet = normalizeWallet({ id: walletIdFor(name, new Set(wallets.map((w) => w.id))), name, kind: body.kind });
    wallets = [...wallets, wallet];
    await saveWallets();
    return json(await walletPayload(store, user, wallets));
  }
  const target = String(body.wallet || "");
  if (body.action === "move") {
    if (target && !wallets.some((w) => w.id === target)) return json({ ok: false, error: "That wallet is not on file." }, 400);
    const itemId = String(body.id || "");
    const list = await readList(store, `collection:${user.sub}`);
    let found = false;
    const next = list.map((row) => {
      const held = normalizeHolding(row);
      if (!held || held.id !== itemId) return row;
      found = true;
      return { ...held, wallet: target };
    });
    if (!found) return json({ ok: false, error: "That item is not in the collection." }, 404);
    await store.put(`collection:${user.sub}`, JSON.stringify(next));
    return json(await walletPayload(store, user, wallets));
  }
  const wallet = wallets.find((w) => w.id === target);
  if (!wallet) return json({ ok: false, error: "That wallet is not on file." }, 404);
  if (body.action === "wallet-rename") {
    const name = String(body.name || "").replace(/\s+/g, " ").trim().slice(0, 40);
    if (!name) return json({ ok: false, error: "Name the wallet first." }, 400);
    wallet.name = name;
    await saveWallets();
    return json(await walletPayload(store, user, wallets));
  }
  if (body.action === "wallet-delete") {
    if (wallet.share) await store.delete(`wallet-share:${wallet.share}`);
    wallets = wallets.filter((w) => w.id !== wallet.id);
    await saveWallets();
    const list = await readList(store, `collection:${user.sub}`);
    const next = list.map((row) => {
      const held = normalizeHolding(row);
      return held && held.wallet === wallet.id ? { ...held, wallet: "" } : row;
    });
    await store.put(`collection:${user.sub}`, JSON.stringify(next));
    return json(await walletPayload(store, user, wallets));
  }
  if (body.action === "wallet-share") {
    if (wallet.share) await store.delete(`wallet-share:${wallet.share}`);
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    const token = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
    wallet.share = token;
    await store.put(`wallet-share:${token}`, JSON.stringify({ sub: user.sub, wallet: wallet.id }));
    await saveWallets();
    return json({ ...(await walletPayload(store, user, wallets)), shareUrl: `/w/${token}` });
  }
  if (body.action === "wallet-unshare") {
    if (wallet.share) await store.delete(`wallet-share:${wallet.share}`);
    wallet.share = "";
    await saveWallets();
    return json(await walletPayload(store, user, wallets));
  }
  return json({ ok: false, error: "Bad account request." }, 400);
}

// The shared wallet page: a read-only view of one wallet, reached only
// through the token the owner created. The token is the whole credential;
// unsharing or deleting the wallet kills it. Prices reprice the same way
// the owner's page does, from the same published files.
export async function renderWalletShare(token, { kv, stamp = "", fetchImpl = fetch } = {}) {
  if (!SHARE_TOKEN.test(String(token || "")) || !kv) return null;
  const link = await kv.get(`wallet-share:${token}`, "json").catch(() => null);
  if (!link?.sub || !link?.wallet) return null;
  const wallets = (await readList(kv, `wallets:${link.sub}`)).map(normalizeWallet).filter(Boolean);
  const wallet = wallets.find((w) => w.id === link.wallet && w.share === token);
  if (!wallet) return null;
  const holdings = await readList(kv, `collection:${link.sub}`);
  const priced = await repriceHoldings(holdings, fetchImpl);
  const rows = priced.rows.filter((row) => row.wallet === wallet.id);
  const summary = collectionSummary(rows);
  const money = (n) => (Number(n) > 0 ? "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "");
  const framing = wallet.kind === "sell"
    ? "A sell wallet: items being moved on, shared from a Catch'em collection."
    : "A wallet shared from a Catch'em collection.";
  const movers = moverLines(summary.top);
  const moverHtml = movers.lines.length
    ? `<section aria-labelledby="wshare-movers"><h2 id="wshare-movers">Top movers, 7 days</h2>${movers.lines.map((line) => `<p>${esc(line.name)}: ${esc(line.pct)}${line.price > 0 ? `, ${esc(money(line.price))}` : ""}</p>`).join("")}</section>`
    : "";
  const items = rows.length
    ? rows.map((row) => {
        const kind = row.kind === "sealed" ? "Sealed" : "Single";
        const price = money(row.price);
        const listed = row.kind === "sealed" ? (row.listings != null && row.listingsAsOf ? `<p class="muted">Listings counted ${row.listings}, ${esc(row.listingsAsOf)}.</p>` : "<p class=\"muted\">Listings counted: not on file.</p>") : "";
        return `<article class="rowcard"><h3><a href="${esc(row.href)}">${esc(row.name)}</a></h3><p><span class="hit-tag">${kind}</span></p>${price ? `<p class="hit-price">${esc(price)} x ${row.qty}</p>` : `<p class="hit-price">Price not on file</p>`}${row.set ? `<p class="muted">${esc(row.set)}</p>` : ""}${listed}</article>`;
      }).join("")
    : `<p class="muted">Nothing in this wallet right now.</p>`;
  const body = `<div class="colpage">
<header class="col-head">
<p class="col-eyebrow">Shared wallet</p>
<h1>${esc(wallet.name)}</h1>
<p class="col-lede">${esc(framing)}</p>
</header>
<section aria-labelledby="wshare-worth">
<h2 id="wshare-worth">What it is worth</h2>
<p class="score-pill">${summary.value > 0 ? esc(money(summary.value)) : "not on file"}</p>
<p class="muted">Across ${summary.priced} priced item${summary.priced === 1 ? "" : "s"} of ${summary.n} in this wallet${priced.asOf ? `, prices as of ${esc(priced.asOf)}` : ""}. Source: TCGplayer market price.</p>
</section>
${moverHtml}
<section aria-labelledby="wshare-items">
<h2 id="wshare-items">Items</h2>
<div class="movers-grid">${items}</div>
</section>
<p class="muted">Shared on purpose by its owner. Wallets are private until the owner shares one. Build your own at <a href="/collection">Collection assistance</a>.</p>
</div>`;
  return shell(wallet.name, "", body, stamp);
}

async function wipe(store, user) {
  const alertIds = await readList(store, `alerts:${user.sub}`);
  for (const id of alertIds) await store.delete(`alert:${user.sub}:${id}`);
  const followIds = await readList(store, `follows:${user.sub}`);
  for (const id of followIds) await store.delete(`follow:${user.sub}:${id}`);
  await store.delete(`alerts:${user.sub}`);
  await store.delete(`follows:${user.sub}`);
  await store.delete(`collection:${user.sub}`);
  const wipeWallets = (await readList(store, `wallets:${user.sub}`)).map(normalizeWallet).filter(Boolean);
  for (const w of wipeWallets) if (w.share) await store.delete(`wallet-share:${w.share}`);
  await store.delete(`wallets:${user.sub}`);
  await store.delete(`prefs:${user.sub}`);
  await store.delete(`member:${user.sub}`);
  const reads = await store.get(FOLLOWS_KEY, "json");
  if (reads) await store.put(FOLLOWS_KEY, JSON.stringify(removeFollow(reads, user.sub)));
  await store.delete(`reads:${user.sub}`);
  await store.delete(`login:${user.sub}`);
  await store.delete(`picks:${user.sub}`);
  const headers = { "set-cookie": "ce_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0" };
  return json({ ok: true, deleted: true }, 200, headers);
}

const CSS = `
.mem{display:flex;flex-direction:column;gap:14px;max-width:720px}
.mem h1{margin:0}
.mem p{margin:0}
.tap,.mem button,.mem select,.mem input{min-height:44px;border-radius:12px;font:600 16px/1 var(--sans)}
.mem button,.mem a.tap{display:inline-flex;align-items:center;justify-content:center;padding:0 16px;border:0;background:var(--brand);color:var(--brand-ink);text-decoration:none;width:fit-content;max-width:100%}
.mem a.sign-line{white-space:normal;text-align:center;line-height:1.35;height:auto;padding:12px 16px}
.mem button.quiet,.mem a.quiet{background:transparent;color:inherit;border:1px solid var(--line)}
.mem input,.mem select{background:var(--surface);color:inherit;border:1px solid var(--line);padding:0 12px;width:100%}
.mem .rowcard{border:1px solid var(--line);border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:8px}
.skel{height:88px;border-radius:16px;background:var(--paper);border:1px solid var(--line);animation:skel-pulse 1.6s ease-in-out infinite}@keyframes skel-pulse{0%,100%{opacity:1}50%{opacity:.55}}@media (prefers-reduced-motion:reduce){.skel{animation:none}}
.switch{display:flex;align-items:center;gap:12px;min-height:44px}
.switch input{width:44px;height:44px;flex:0 0 44px}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.goal-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.mem .goal-row button{width:100%;background:var(--paper);color:var(--ink);border:1px solid var(--ink)}
.mem .goal-row button[aria-pressed="true"]{background:var(--brand);color:var(--brand-ink);border:1px solid var(--ink)}
.mem button[hidden]{display:none !important}
.brief-sec{display:flex;flex-direction:column;gap:8px}
.brief-sec header{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap}
.brief-sec h3{margin:0;font:600 16px/1.3 var(--sans)}
.score-pill{font:600 28px/1.1 var(--serif);color:var(--ink)}
.progress{height:10px;border-radius:999px;background:var(--paper);overflow:hidden;margin:6px 0}
.progress>span{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,var(--brand),var(--brand));width:0;transition:width .45s ease}
.celebrate{padding:12px 14px;border-radius:16px;border:1px solid rgba(212,175,55,.45);background:rgba(212,175,55,.10);color:var(--accent);font:600 16px/1.35 var(--sans)}
.celebrate .share-tools{display:flex;flex-direction:column;gap:10px;margin-top:10px}
.celebrate .share-actions{display:flex;flex-wrap:wrap;gap:8px}
.celebrate .share-actions button{min-height:44px;min-width:44px;padding:0 14px;border-radius:999px;border:1px solid rgba(212,175,55,.45);background:var(--scrim);color:var(--ink);font:600 14px/1 var(--sans);cursor:pointer}
.celebrate .share-preview{width:min(100%,280px);height:auto;border-radius:14px;background:var(--surface);border:1px solid var(--line)}
.streak{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;border:1px solid var(--line);font:600 13px/1.2 var(--sans);color:var(--dim)}
.mem details.rowcard{gap:10px}
.mem details.rowcard>summary{cursor:pointer;font:600 18px/1.3 var(--sans);list-style:none}
.mem details.rowcard>summary::-webkit-details-marker{display:none}
.mem .empty-cta{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}
@media(max-width:700px){.grid2,.goal-row{grid-template-columns:1fr}}
.mem .muted{color:var(--dim);opacity:1}
.mem button.quiet,.mem a.quiet{min-height:44px;min-width:44px;padding:0 12px}
.mem #hit-more{scroll-margin-bottom:120px;margin:8px 0 4px}
.mem #hits{display:flex;flex-direction:column;gap:6px}
.mem #hits button{width:100%;justify-content:flex-start;text-align:left}
.mem .onboard{border:1px solid var(--line);border-radius:18px;padding:14px;display:flex;flex-direction:column;gap:10px;background:var(--surface)}
.mem .onboard ol{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:8px}
.mem .onboard li{line-height:1.35}
.mem .onboard[hidden],.mem .empty-cta[hidden]{display:none}
.mem .empty-cta{border:1px dashed var(--line);border-radius:18px;padding:14px;display:flex;flex-direction:column;gap:10px}
.mem .progress-rail{height:8px;border-radius:999px;background:var(--paper);overflow:hidden}
.mem .progress-fill{height:100%;width:0;border-radius:999px;background:var(--brand);transition:width .35s ease}
.mem .celebrate{display:none}
.mem .celebrate.is-on{display:block}
@media (prefers-reduced-motion:reduce){
  .mem .progress-fill{transition:none!important}
  .mem .celebrate,.mem .celebrate *{animation:none!important;transition:none!important}
}
.mem .guided-progress{display:flex;flex-direction:column;gap:8px}
.mem .guided-progress .count{font:600 15px/1.3 var(--sans)}
.mem #guided-hits{display:flex;flex-direction:column;gap:8px}
.mem #guided-hits button.hit,.mem #hits button.hit{display:grid;grid-template-columns:56px minmax(0,1fr);gap:10px;align-items:center;width:100%;height:auto;min-height:88px;padding:8px;text-align:left;white-space:normal;line-height:1.3;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:14px}
.mem .hit-name{display:block;font:800 16px/1.25 var(--sans);overflow-wrap:anywhere}
.mem .hit-set,.mem .hit-src{display:block;font:500 13px/1.3 var(--sans);color:var(--dim);overflow-wrap:anywhere}
.mem .hit-price{display:block;font:800 22px/1.1 var(--sans);margin-top:2px}
.mem .hit-tag{display:inline-flex;align-items:center;min-height:22px;margin-top:4px;padding:0 8px;border-radius:999px;border:1px solid var(--ink);font:700 12px/1 var(--sans)}
.mem .hit-art,.mem .hit-ph,.mem .skel-box{width:56px;height:78px;flex:0 0 56px;border-radius:10px;overflow:hidden}
.mem .hit-art{display:block;background:var(--paper);border:1px solid var(--line)}
.mem .hit-art img{width:100%;height:100%;object-fit:contain;display:block}
.mem .hit-ph{display:grid;place-items:center;background:var(--brand);color:var(--ink);border:2px solid var(--ink)}
.mem .hit-skel{display:grid;grid-template-columns:56px minmax(0,1fr);gap:10px;align-items:center;min-height:88px}
.mem .skel-box{background:var(--paper);border:1px solid var(--line)}
.mem .skel-copy span{display:block;height:12px;border-radius:6px;background:var(--paper);margin:6px 0}
.mem .seg{display:flex;width:100%;border:1px solid var(--ink);border-radius:999px;overflow:hidden}
.mem .seg button{flex:1 1 0;min-width:0;border:0;border-radius:0;background:transparent;color:var(--ink)}
.mem .seg button[aria-pressed="true"]{background:var(--brand);color:var(--ink)}
.mem .saved-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:end}
.mem .wallet-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.mem .wallet-bar .seg{width:auto;flex:1 1 220px}
.mem .wallet-pick{display:inline-flex;align-items:center;gap:6px;font:600 13px/1.2 var(--sans);color:var(--dim)}
.mem .wallet-pick select{min-height:36px;width:auto}
.mem .saved-tools .seg{width:auto;flex:1 1 180px}
.mem .saved-tools label{flex:1 1 160px}
.mem .saved-top{display:grid;grid-template-columns:56px minmax(0,1fr);gap:10px;align-items:start}
.mem #saved.list .saved-top{display:grid;grid-template-columns:56px minmax(0,1fr);gap:10px;align-items:start}
.mem #saved.list .hit-art,.mem #saved.list .hit-ph{display:block}
.mem #saved.grid{display:grid;grid-template-columns:1fr;gap:8px}
.mem .picked{display:grid;grid-template-columns:72px minmax(0,1fr);gap:12px;align-items:center;padding:8px;border:1px solid var(--line);border-radius:14px;background:var(--paper)}
.mem .picked .hit-art,.mem .picked .hit-ph{width:72px;height:100px}
@media(min-width:760px){.mem #saved.grid{grid-template-columns:1fr 1fr}}
.mem .toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:40;max-width:min(92vw,420px);padding:12px 14px;border-radius:16px;border:1px solid var(--line);background:var(--surface);box-shadow:0 8px 28px rgba(0,0,0,.35);display:none;gap:10px;align-items:center;flex-wrap:wrap}
.mem .toast.is-on{display:flex}
.mem .toast[hidden]{display:none!important}
.mem #import>summary{min-height:44px;display:flex;align-items:center}
.mem .your-import{margin:8px 0 0;padding:10px 12px;border-radius:14px;background:var(--paper);color:var(--ink);border:1px solid var(--ink);font:500 14px/1.4 var(--sans,sans-serif)}
.mem:has(> .colpage){max-width:1040px}
.colpage{display:flex;flex-direction:column;gap:22px}
.colpage h2{font:700 22px/1.2 var(--display);letter-spacing:-.01em;margin:0}
.col-head{display:flex;flex-direction:column;gap:8px;padding:10px 0 2px}
.col-eyebrow{font:800 12px/1 var(--sans);letter-spacing:.14em;text-transform:uppercase;color:var(--ink);background:var(--brand);border:2px solid var(--ink);border-radius:999px;padding:5px 10px;width:fit-content}
.col-head h1{font:800 clamp(34px,7vw,46px)/1.05 var(--display);letter-spacing:-.02em;margin:0}
.col-lede{font:500 16px/1.5 var(--sans);color:var(--dim);max-width:56ch}
.mem #sign-picks{font:500 14px/1.45 var(--sans);color:var(--dim)}
.mem #sign-picks a.tap{display:inline;min-height:0;padding:0;background:none;border:0;border-radius:0;color:var(--ink);font:600 14px/1.45 var(--sans);text-decoration:underline;text-underline-offset:2px;width:auto}
.ovw{background:var(--surface);border:1px solid var(--line);border-radius:20px;padding:20px;display:flex;flex-direction:column;gap:10px;box-shadow:var(--shadow)}
.ovw-total{font:800 clamp(40px,9vw,58px)/1.02 var(--display);letter-spacing:-.025em;color:var(--ink)}
.ovw-note{font:500 14px/1.45 var(--sans);color:var(--dim)}
.win-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.mem .win{display:inline-flex;align-items:center;min-height:30px;padding:0 10px;border-radius:999px;border:1px solid var(--line);background:var(--paper);font:700 13px/1 var(--sans);color:var(--ink)}
.mem .win.up{color:var(--up);border-color:var(--up)}
.mem .win.down{color:var(--down);border-color:var(--down)}
.sample-banner{border:2px solid var(--ink);border-radius:16px;background:var(--brand);color:var(--ink);padding:12px 14px;display:flex;flex-direction:column;gap:8px}
.sample-banner p{font:500 15px/1.45 var(--sans)}
.sample-banner .sb-actions{display:flex;flex-wrap:wrap;gap:8px}
.sample-banner a.tap,.sample-banner button{background:var(--ink);color:var(--brand)}
.sample-banner button.quiet{background:transparent;color:var(--ink);border:1px solid var(--ink)}
.chart-box{display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--line);padding-top:14px}
.chart-head{display:flex;flex-wrap:wrap;gap:8px;align-items:baseline;justify-content:space-between}
.chart-head h3{font:700 17px/1.25 var(--display);margin:0}
.chart-change{font:700 15px/1.3 var(--sans)}
.chart-change.up{color:var(--up)}
.chart-change.down{color:var(--down)}
#chart-svg{width:100%;height:auto;display:block}
.chart-ranges{display:flex;width:fit-content;max-width:100%;border:1px solid var(--ink);border-radius:999px;overflow:hidden}
.chart-ranges button{flex:0 0 auto;min-height:40px;border:0;border-radius:0;background:transparent;color:var(--ink);padding:0 16px;font:700 14px/1 var(--sans)}
.chart-ranges button[aria-pressed="true"]{background:var(--brand);color:var(--ink)}
.add-search input#q{font-size:18px;min-height:56px;border:2px solid var(--ink);border-radius:14px}
.add-more summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font:600 15px/1.3 var(--sans);color:var(--ink)}
.mem .add-more select{appearance:none;-webkit-appearance:none;color:var(--ink);background-color:var(--surface);background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5 6 6.5 11 1.5' fill='none' stroke='%23161616' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 14px center;padding-right:38px}
#saved.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px}
#saved.list{display:flex;flex-direction:column;gap:10px}
.saved-row{display:grid;gap:10px;background:var(--surface)}
#saved.list .saved-row{grid-template-columns:64px minmax(0,1fr);grid-template-areas:"art main" "art foot"}
#saved.grid .saved-row{grid-template-columns:1fr;grid-template-areas:"art" "main" "foot";padding:12px}
.card-art{grid-area:art}
.card-main{grid-area:main;display:flex;flex-direction:column;gap:5px;min-width:0}
.card-foot{grid-area:foot;display:flex;flex-direction:column;gap:8px}
#saved.list .card-art .hit-art,#saved.list .card-art .hit-ph{width:56px;height:78px}
#saved.grid .card-art .hit-art,#saved.grid .card-art .hit-ph{width:100%;height:auto;aspect-ratio:5/7;border-radius:12px}
#saved.grid .card-art .hit-art img{width:100%;height:100%;object-fit:contain}
#saved.grid .card-art .hit-ph{display:grid;place-items:center;width:100%}
.card-main h3{font:700 16px/1.3 var(--sans);margin:0;overflow-wrap:anywhere}
.card-main h3 a{color:var(--ink);text-decoration:underline;text-underline-offset:2px}
.card-foot .foot-row{display:flex;flex-wrap:wrap;gap:8px}
.card-foot button{min-height:40px}
.item-detail{border-top:1px solid var(--line);padding-top:10px;display:flex;flex-direction:column;gap:7px}
.item-detail p{font:500 14px/1.45 var(--sans)}
.item-detail .spark{width:100%;height:auto;display:block}
.qty-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.qty-row .qbtn{min-width:44px;min-height:44px;padding:0 10px}
.qty-row .qnum{font:800 17px/1 var(--sans);min-width:28px;text-align:center}
.thin-line{color:var(--dim);font:600 13px/1.35 var(--sans)}
.saved-count{font:500 14px/1.4 var(--sans);color:var(--dim)}
.movers-grid{display:flex;flex-direction:column;gap:10px}
.mover-card{display:grid;grid-template-columns:56px minmax(0,1fr);gap:10px;align-items:start}
.mover-card h3{font:700 16px/1.3 var(--sans);margin:0}
@media(min-width:760px){#saved.grid{grid-template-columns:repeat(auto-fill,minmax(180px,1fr))}}
`;

function shell(title, active, body, stamp) {
  return chrome(active, `<style>${ROOT_CSS}${CSS}</style><main id="main" tabindex="-1" class="wrap mem">${body}</main>`, title, stamp, "", true);
}

export async function handleCollectionSearch(request, fetchImpl = fetch) {
  if (request.method !== "GET") return json({ ok: false, error: "Use GET." }, 405);
  const url = new URL(request.url);
  const show = String(url.searchParams.get("show") || "");
  const kind = show === "single" || show === "sealed" ? show : "";
  try {
    const result = await searchCollectionCatalogue({
      q: url.searchParams.get("q") || "",
      kind,
      set: url.searchParams.get("of") || "",
      page: url.searchParams.get("page") || "1",
    }, fetchImpl);
    return json({ ok: true, ...result });
  } catch {
    return json({ ok: false, error: "Search is not available.", total: 0, hits: [] }, 503);
  }
}

export function renderCollection(stamp, opts = {}) {
  const check = opts.collectionCheck === true
    ? `<p><a class="tap" href="/collection-check">Collection check</a></p>`
    : "";
  const signPicks = opts.accounts === true
    ? `<p id="sign-picks"><a class="tap sign-line" href="/signin">Sign in</a> with email or Discord. Saves stay on the account and stay private.</p>`
    : `<p id="sign-picks"><a class="tap sign-line" href="/auth/discord?next=/collection">Sign in with Discord to save your picks. Free.</a></p>`;
  const body = `<div class="colpage">
<header class="col-head">
<p class="col-eyebrow">Collection assistance</p>
<h1>My collection</h1>
<p class="col-lede">Know exactly what your collection is doing.</p>
${signPicks}
</header>
<section class="ovw" aria-labelledby="ovw-h">
<h2 id="ovw-h">Overview</h2>
<div id="skel" class="skel" aria-hidden="true"></div>
<div id="sample-banner" class="sample-banner" hidden>
<p><strong>Sample collection.</strong> These items show what this page does: a live total, a value chart, movers, and a full breakdown on every item. Add one of your own and the sample steps aside.</p>
<p class="sb-actions"><a class="tap" href="#add-form">Add your first item</a> <button type="button" class="quiet" id="sample-hide">Hide sample</button></p>
</div>
<p id="total" class="ovw-total" aria-live="polite"></p>
<p id="total-note" class="ovw-note"></p>
<div id="windows" class="win-row"></div>
<p id="windows-note" class="ovw-note"></p>
<div id="chart-box" class="chart-box" hidden>
<div class="chart-head"><h3>Value over time</h3><p id="chart-change" class="chart-change" aria-live="polite"></p></div>
<svg id="chart-svg" viewBox="0 0 600 180" role="img" aria-label="Collection value over time"></svg>
<div class="chart-ranges" role="group" aria-label="Chart range">
<button type="button" data-range="30" aria-pressed="false">30D</button>
<button type="button" data-range="90" aria-pressed="true">90D</button>
<button type="button" data-range="365" aria-pressed="false">1Y</button>
<button type="button" data-range="all" aria-pressed="false">All</button>
</div>
<p id="chart-note" class="ovw-note"></p>
</div>
</section>
${priceLedgerPublicHtml(opts.priceLedgerItem || null, { rules: opts.priceLedgerRules || null, asOf: opts.asOf || "", quiet: true })}
${check}
<section id="onboard" class="onboard" aria-labelledby="onboard-h" data-onboard="1" hidden>
<h2 id="onboard-h">Add 3 cards or sealed products you own</h2>
<p class="muted">Under a minute. Skip any time. Prices use TCGplayer market on file.</p>
<div class="guided-progress" aria-labelledby="guided-count">
<p id="guided-count" class="count" role="status" aria-live="polite">0 of 3</p>
<div class="progress-rail" aria-hidden="true"><div id="guided-fill" class="progress-fill" style="width:0%"></div></div>
</div>
<label for="guided-q">Find a card or sealed product you own<input id="guided-q" name="guided-q" autocomplete="off" placeholder="Search by name" aria-autocomplete="list" aria-controls="guided-hits" aria-describedby="guided-hint"></label>
<p id="guided-hint" class="muted">Suggestions use popular cards and ones you opened recently.</p>
<div id="guided-hits" role="listbox" aria-label="Card suggestions"></div>
<p>
<button type="button" class="tap" id="sample-load">Try a sample collection</button>
<button type="button" class="quiet" id="onboard-skip">Skip guide</button>
</p>
<p id="onboard-note" class="muted" role="status" aria-live="polite"></p>
</section>
<div id="toast" class="toast" role="status" aria-live="polite" hidden></div>
<form id="add-form" class="rowcard add-search" aria-labelledby="add-h">
<h2 id="add-h">Add something</h2>
<p class="muted" id="add-steps">Search, tap a hit, choose a condition for a single, set the quantity, then Add. Singles keep a condition. Sealed items do not.</p>
<label for="q">Find a card or sealed item<input id="q" name="q" autocomplete="off" placeholder="Name, set, number, or product id" aria-autocomplete="list" aria-controls="hits"></label>
<div class="seg" role="group" aria-label="Filter results">
<button type="button" id="show-all" data-show="all" aria-pressed="true">All</button>
<button type="button" id="show-single" data-show="single" aria-pressed="false">Singles</button>
<button type="button" id="show-sealed" data-show="sealed" aria-pressed="false">Sealed</button>
</div>
<details class="add-more"><summary>Set filter</summary><label for="hit-set">Set<select id="hit-set" name="of"><option value="">All sets</option></select></label></details>
<p id="hit-count" class="muted" role="status"></p>
<div id="hits" role="listbox" aria-label="Search hits"></div>
<button type="button" id="hit-more" hidden>Show more</button>
<div id="picked" class="picked" hidden></div>
<div id="add-controls" hidden>
<div class="grid2">
<label for="kind">Kind<select id="kind" name="kind"><option value="single">Single</option><option value="sealed">Sealed</option></select></label>
<label id="cond-label" for="cond">Condition<select id="cond" name="condition"><option>NM</option><option>LP</option><option>MP</option><option>HP</option><option>DMG</option></select></label>
<label for="qty">Quantity<input id="qty" name="qty" inputmode="numeric" value="1"></label>
</div>
<button type="submit">Add</button>
</div>
<p id="add-note" class="muted" role="status"></p>
<p class="empty-cta"><button type="button" class="tap" id="empty-sample">Try a sample collection</button> <a class="tap quiet" href="/sets">Browse sets</a> <a class="tap quiet" href="/search">Search the catalogue</a></p>
</form>

<div id="celebrate" class="celebrate" role="status" aria-live="polite"></div>
<section aria-labelledby="movers-h">
<h2 id="movers-h">Top movers</h2>
<div id="movers" class="movers-grid"></div>
</section>
<section aria-labelledby="saved-h">
<h2 id="saved-h">Your collection</h2>
<div class="wallet-bar">
<div class="seg" id="wallet-seg" role="group" aria-label="Choose a wallet"></div>
<button type="button" class="quiet" id="wallet-new">New wallet</button>
</div>
<form id="wallet-form" hidden>
<label for="wallet-name">Wallet name<input id="wallet-name" name="wallet-name" maxlength="40" autocomplete="off"></label>
<label for="wallet-kind">Kind<select id="wallet-kind" name="wallet-kind"><option value="sell">Sell wallet</option><option value="custom">Another wallet</option></select></label>
<div class="foot-row"><button type="submit" id="wallet-save">Create wallet</button><button type="button" class="quiet" id="wallet-cancel">Cancel</button></div>
<p id="wallet-form-note" class="muted" role="status"></p>
</form>
<p id="wallet-note" class="muted"></p>
<div id="wallet-tools" class="foot-row"></div>
<div class="saved-tools">
<span hidden data-po-slot data-po-id="collection" data-kind="single"></span>
<div class="seg" role="group" aria-label="Filter your collection">
<button type="button" id="filter-all" data-kfilter="all" aria-pressed="true">All</button>
<button type="button" id="filter-sealed" data-kfilter="sealed" aria-pressed="false">Sealed</button>
<button type="button" id="filter-single" data-kfilter="single" aria-pressed="false">Singles</button>
</div>
<div class="seg" role="group" aria-label="Saved layout">
<button type="button" id="saved-list" aria-pressed="false">List</button>
<button type="button" id="saved-grid" aria-pressed="true">Grid</button>
</div>
<label for="saved-sort">Sort<select id="saved-sort">
<option value="name">Name</option>
<option value="value">Value</option>
<option value="price">Price</option>
<option value="move-d">Move in dollars</option>
<option value="move-p">Move in percent</option>
<option value="qty">Quantity</option>
</select></label>
</div>
<section id="empty-cta" class="empty-cta" hidden>
<h2>Nothing saved yet</h2>
<p class="muted">Try a sample, search for a card or sealed product you own, or import a CSV. Your Morning Brief stays empty until the first save.</p>
<p>
<button type="button" class="tap" id="empty-sample-panel">Try a sample collection</button>
<a class="tap quiet" href="/sets">Browse sets</a>
</p>
</section>
<p id="saved-count" class="saved-count" role="status"></p>
<div id="saved"></div>
</section>


<section aria-labelledby="your-reads-h">
<h2 id="your-reads-h">Your reads</h2>
<p class="muted">The same reads as the Feed, cut to the cards and sealed products in your collection. Open one for the full read and its level switch.</p>
<div id="your-reads-body"><p class="muted">Your reads load with your collection.</p></div>
</section>
<section id="brief" class="rowcard" aria-labelledby="brief-h">
<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap"><h2 id="brief-h" style="margin:0">Morning Brief</h2></div>
<p class="muted">What changed for your goal. Pin or hide a section. Source and date stay on each number.</p>
<div id="brief-body" aria-live="polite"></div>
</section>
<section id="focus-set" class="rowcard" aria-labelledby="focus-h" hidden>
<h2 id="focus-h">This set</h2>
<p id="focus-note" class="muted"></p>
<div id="focus-celebrate" class="celebrate" hidden>
<p id="focus-celebrate-copy" style="margin:0">Set complete.</p>
<div id="focus-share-tools" class="share-tools" hidden>
<img id="focus-share-preview" class="share-preview" alt="Set complete share card" width="280" height="147">
<div class="share-actions">
<button type="button" id="focus-share-download">Download</button>
<button type="button" id="focus-share-share">Share</button>
</div>
<p id="focus-share-note" class="muted" style="margin:0"></p>
</div>
</div>
<div class="progress" id="focus-progress" hidden aria-hidden="true"><span id="focus-progress-bar"></span></div>
<div id="focus-body"><p class="muted">Open a set and tap My missing cards to land here.</p></div>
<p><a class="tap quiet" id="focus-back" href="/sets">Back to sets</a> <button type="button" class="quiet" id="focus-clear">Clear set focus</button></p>
</section>
<section id="panel" class="rowcard" aria-labelledby="panel-h">
<h2 id="panel-h">For your goal</h2>
<div id="panel-body"><p class="muted">Your collecting, selling, or growth view lands here once you add items.</p><p class="empty-cta"><a class="tap quiet" href="#add-form">Add a card or sealed product</a></p></div>
</section>
<section class="rowcard" aria-labelledby="goal-h">
<h2 id="goal-h">Collection goal</h2>
<p class="muted">One choice. Change it any time.</p>
<div class="goal-row" role="group" aria-label="Collection goal">
<button type="button" data-goal="collecting" aria-pressed="false">Collecting</button>
<button type="button" data-goal="selling" aria-pressed="false">Selling</button>
<button type="button" data-goal="growth" aria-pressed="false">Growth</button>
</div>
<p id="goal-note" class="muted"></p>
<p id="score-line"><span class="muted">Collection Score</span> <span id="score" aria-live="polite">Score lands with your Morning Brief</span> <span id="brief-streak" class="streak" hidden></span></p>
</section>
<details id="brief-email" class="rowcard brief-email">
<summary>Email digest</summary>
<p class="muted">Get the Morning Brief by email. Digests are not sending yet. Save your address and we will use it when they go live.</p>
<label class="switch"><input id="brief-email-on" type="checkbox"> Email me the Morning Brief</label>
<label>Email<input id="brief-email-addr" type="email" autocomplete="email" maxlength="120" placeholder="you@email.com"></label>
<button type="button" id="brief-email-save">Save email preference</button>
<p id="brief-email-note" class="muted"></p>
</details>
<details id="import" class="rowcard" aria-labelledby="import-h">
<summary id="import-h">Import a CSV</summary>
<p class="muted">Paste your own rows, or upload a CSV. Nothing is read from another site. A value column is your import. It stays in this browser, on your collection only. It is not a public price.</p>
<p><button type="button" class="quiet" id="csv-template">Download CSV template</button></p>
<label>CSV file<input id="csv-file" type="file" accept=".csv,text/csv"></label>
<textarea id="csv-text" rows="4" placeholder="id,name,set,qty,condition,kind" aria-label="CSV text"></textarea>
<button type="button" id="csv-preview">Preview import</button>
<p id="csv-note" class="muted"></p>
<div id="csv-preview-box"></div>
<button type="button" id="csv-confirm" hidden>Save previewed rows</button>
</details>
${collectrImportPanel()}
</div>
<script>
${CLIENT}
</script>
<script>
${collectrImportClient()}
</script>`;
  return shell("My collection", "My collection", body, stamp);
}

export function renderAlerts(stamp) {
  const body = `<h1>Alert settings</h1>
<p>Set the number to cross, and whether the note should fire above or below it. A Discord DM can go out when the number is crossed. You can save up to 25.</p>
<form id="prefs" class="rowcard">
<label class="switch"><input id="pause" type="checkbox"> Pause all alerts</label>
<div class="grid2">
<label>Quiet from<input id="q0" type="time" value=""></label>
<label>Quiet until<input id="q1" type="time" value=""></label>
</div>
<button type="submit">Save settings</button>
<p id="pref-note" class="muted"></p>
</form>
<p>Alert notes save in this browser. Discord is optional, and it is not a paid plan.</p>
<div id="skel" class="skel" aria-hidden="true"></div>
<div id="rows"></div>
<script>
${ALERT_JS}
</script>`;
  return shell("Alerts", "Alerts", body, stamp);
}

export function renderAccount(stamp, opts = {}) {
  const lead = opts.accounts === true
    ? `<p>Saves stay on this account and are private. Sign in with email or Discord. The watchlist, collection, alert settings, and Feed picks stay on the account when you are signed in, and in this browser when you are not.</p>`
    : `<p>Catch'em stores the Discord id, the name and avatar Discord sends, the Feed picks, and whether a paid Discord role is on the account. The watchlist, collection, alert settings, and Feed picks stay on the account when you are signed in, and in this browser when you are not.</p>`;
  const body = `<h1>Account</h1>
${lead}
<p><a class="tap" href="/api/me/export">Export my data</a></p>
<p><button type="button" id="ask-delete" class="quiet">Delete my account</button></p>
<form id="delete-form" hidden>
<p>This removes the watchlist, collection, alert settings, and Feed picks stored for this sign-in. It does not close the Discord account.</p>
<button type="submit">Delete my account now</button>
</form>
<p id="acct-note" class="muted"></p>
<p><a class="tap quiet" href="/auth/logout?next=/feed">Sign out</a></p>
<script>
var ask=document.getElementById("ask-delete");
var form=document.getElementById("delete-form");
ask.onclick=function(){ form.hidden=false; };
form.onsubmit=function(ev){
  ev.preventDefault();
  fetch("/api/me",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"delete"})})
    .then(function(res){ return res.json().then(function(j){ return {ok:res.ok,j:j}; }); })
    .then(function(res){
      document.getElementById("acct-note").textContent=res.ok?"Account data deleted.":(res.j.error||"Could not delete.");
      if(res.ok){ try { localStorage.removeItem("catchem-watch"); localStorage.removeItem("catchem-collection"); } catch(err) {} }
    })
    .catch(function(){ document.getElementById("acct-note").textContent="Could not delete."; });
};
</script>`;
  return shell("Account", "Account", body, stamp);
}

const CLIENT = `
function moveText(n){
  if(typeof n!=="number" || !Number.isFinite(n)) return "";
  return (n>0?"+":"")+n+"%";
}
function paintScore(n){
  var el=document.getElementById("score");
  if(!el) return;
  if(typeof n==="number" && Number.isFinite(n)){
    el.className="score-pill";
    el.textContent=String(n);
    return;
  }
  el.className="";
  el.textContent="Score lands with your Morning Brief";
}
var MONTHS=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function dayLabel(iso){ var m=/^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(String(iso||"")); if(!m) return ""; return MONTHS[Number(m[2])-1]+" "+Number(m[3]); }
function money(n){ return !(Number(n)>0)?"":"$"+Number(n).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}); }
function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g,function(c){ if(c==="&") return "&"+"amp;"; if(c==="<") return "&"+"lt;"; if(c===">") return "&"+"gt;"; if(c==='"') return "&"+"quot;"; return "&"+"#39;"; }); }
function signedIn(){ return fetch("/api/session").then(function(r){ return r.json(); }).catch(function(){ return {signedIn:false}; }); }
function localRows(){ try { var cur=JSON.parse(localStorage.getItem("catchem-collection")||"[]"); return Array.isArray(cur)?cur:[]; } catch(err){ return []; } }
function saveLocal(rows){ try { localStorage.setItem("catchem-collection", JSON.stringify(rows)); } catch(err) {} }
function loadImportMap(){ try { var m=JSON.parse(localStorage.getItem("catchem-import-values")||"{}"); return m&&typeof m==="object"?m:{}; } catch(err){ return {}; } }
function saveImportMap(m){ try { localStorage.setItem("catchem-import-values", JSON.stringify(m||{})); } catch(err){} }
function rememberImports(rows){
  var map=loadImportMap();
  (rows||[]).forEach(function(row){
    if(row&&row.id&&Number(row.importValue)>0) map[row.id]={ importValue:row.importValue, importDate:row.importDate||"", importLine:row.importLine||"" };
  });
  saveImportMap(map);
}
function forgetImport(id){ var map=loadImportMap(); if(map[id]){ delete map[id]; saveImportMap(map); } }
function applyImports(rows){
  var map=loadImportMap();
  return (rows||[]).map(function(row){
    var extra=map[row&&row.id];
    if(!extra||!(Number(extra.importValue)>0)) return row;
    var copy={}; Object.keys(row).forEach(function(k){ copy[k]=row[k]; });
    copy.importValue=extra.importValue; copy.importDate=extra.importDate||""; copy.importLine=extra.importLine||"";
    return copy;
  });
}
function withoutImport(rows){
  return (rows||[]).map(function(row){
    var copy={};
    Object.keys(row||{}).forEach(function(k){ if(k==="importValue"||k==="importDate"||k==="importLine") return; copy[k]=row[k]; });
    return copy;
  });
}
function snapRows(){ try { var cur=JSON.parse(localStorage.getItem("catchem-collection-snap")||"null"); return cur && Array.isArray(cur.rows)?cur.rows:[]; } catch(err){ return []; } }
function saveSnap(rows){ try { localStorage.setItem("catchem-collection-snap", JSON.stringify({ at:new Date().toISOString().slice(0,10), rows:rows })); } catch(err) {} }
function loadGoal(){ try { return String(localStorage.getItem("catchem-collection-goal")||""); } catch(err){ return ""; } }
function saveGoal(g){ try { localStorage.setItem("catchem-collection-goal", g); } catch(err) {} }
function loadBriefPrefs(){ try { var cur=JSON.parse(localStorage.getItem("catchem-brief-prefs")||"{}"); return { pinned:Array.isArray(cur.pinned)?cur.pinned:[], hidden:Array.isArray(cur.hidden)?cur.hidden:[] }; } catch(err){ return { pinned:[], hidden:[] }; } }
function saveBriefPrefs(p){ try { localStorage.setItem("catchem-brief-prefs", JSON.stringify(p||{pinned:[],hidden:[]})); } catch(err) {} }
function todayStamp(){ try { return new Date().toISOString().slice(0,10); } catch(err){ return ""; } }
function loadBriefStreak(){
  try {
    var cur=JSON.parse(localStorage.getItem("catchem-brief-streak")||"null");
    if(!cur || typeof cur!=="object") return { count:0, last:"" };
    return { count:Number(cur.count)||0, last:String(cur.last||"") };
  } catch(err){ return { count:0, last:"" }; }
}
function touchBriefStreak(){
  var today=todayStamp();
  if(!today) return { count:0, last:"" };
  var cur=loadBriefStreak();
  if(cur.last===today) return cur;
  var y=new Date(today+"T12:00:00Z");
  y.setUTCDate(y.getUTCDate()-1);
  var yest=y.toISOString().slice(0,10);
  var next={ count:(cur.last===yest?(cur.count||0)+1:1), last:today };
  try { localStorage.setItem("catchem-brief-streak", JSON.stringify(next)); } catch(err) {}
  return next;
}
function paintBriefStreak(){
  var el=document.getElementById("brief-streak");
  if(!el) return;
  var cur=touchBriefStreak();
  if(!(cur.count>0)){ el.hidden=true; el.textContent=""; return; }
  el.hidden=false;
  el.textContent=cur.count===1?"Brief opened today":("Brief streak · "+cur.count+" days");
}
function loadViews(){ try { var cur=JSON.parse(localStorage.getItem("catchem-views")||"{}"); return cur && typeof cur==="object"?cur:{}; } catch(err){ return {}; } }
function bumpView(id){ if(!id) return; var v=loadViews(); v[id]=(Number(v[id])||0)+1; try { localStorage.setItem("catchem-views", JSON.stringify(v)); } catch(err) {} }
function sourceLine(row){ var when=dayLabel(row.asOf); return "TCGplayer market price"+(when?", "+when:"")+(row.kind==="single"&&row.condition?", "+row.condition:""); }
function windowLine(label, block){
  if(!block || !block.n || !(block.base>0)) return label+": not on file";
  var pct=block.delta/block.base*100;
  var shown=(pct>0?"+":"")+pct.toFixed(1)+"%";
  return label+": "+shown+" on "+money(block.base)+" that has this window";
}
function setGoalButtons(goal){
  document.querySelectorAll("[data-goal]").forEach(function(btn){
    btn.setAttribute("aria-pressed", btn.getAttribute("data-goal")===goal?"true":"false");
  });
  var note={ collecting:"Collecting tracks master sets, gaps, and cost to finish.", selling:"Selling ranks liquidity and demand, with cashout up front.", growth:"Growth leads with concentration risk and reads on items you own." };
  document.getElementById("goal-note").textContent=note[goal]||"";
}
function rowLink(row){
  if(!row) return "";
  var href=row.href||"#";
  return "<a href=\\""+esc(href)+"\\" data-view=\\""+esc(row.id||"")+"\\">"+esc(row.name||row.id||"")+"</a>";
}
function paintBrief(brief){
  paintBriefStreak();
  var box=document.getElementById("brief-body");
  var have=state&&state.rows&&state.rows.length;
  if(!brief || !brief.sections || !brief.sections.length){
    if(have){ box.innerHTML="<p class=\\"muted\\">Your Morning Brief fills in as prices land on these cards.</p>"; return; }
    box.innerHTML="<p class=\\"muted\\">Add your first card or sealed product above to open your Morning Brief.</p><p class=\\"empty-cta\\"><a class=\\"tap\\" href=\\"#add-form\\">Add a card or sealed product</a> <a class=\\"tap quiet\\" href=\\"/sets\\">Or browse a set</a></p>";
    return;
  }
  var prefs=loadBriefPrefs();
  box.innerHTML="";
  brief.sections.forEach(function(sec){
    var card=document.createElement("article");
    card.className="brief-sec";
    var pinOn=prefs.pinned.indexOf(sec.id)>=0;
    var tools="<div><button type=\\"button\\" class=\\"quiet\\" data-pin=\\""+esc(sec.id)+"\\" aria-label=\\""+(pinOn?"Unpin ":"Pin ")+esc(sec.title)+"\\">"+(pinOn?"Unpin":"Pin")+"</button> <button type=\\"button\\" class=\\"quiet\\" data-hide=\\""+esc(sec.id)+"\\" aria-label=\\"Hide "+esc(sec.title)+"\\">Hide</button></div>";
    var body="";
    if(sec.id==="moved"){
      body=(sec.rows&&sec.rows.length)?sec.rows.map(function(r){ return "<p>"+rowLink(r)+": "+esc(money(r.from))+" to "+esc(money(r.to))+" ("+(r.pct>0?"+":"")+r.pct+"%). "+esc(r.source)+(r.asOf?", "+dayLabel(r.asOf):"")+".</p>"; }).join(""):("<p class=\\"muted\\">"+esc(sec.empty)+"</p>");
    } else if(sec.id==="gaps" || sec.id==="cost"){
      var c=sec.closest;
      body=c?("<p>"+esc(c.name)+": "+c.have+" of "+c.total+" ("+Math.round(c.pct*100)+"%). Cost to finish "+esc(money(c.cost)||"not on file")+" across "+c.costPriced+" priced gaps. Source "+esc(c.source||"TCGplayer market")+(c.asOf?", "+dayLabel(c.asOf):"")+".</p>"):("<p class=\\"muted\\">"+esc(sec.empty)+"</p>");
    } else if(sec.id==="cheapest" || sec.id==="rarest"){
      body=(sec.rows&&sec.rows.length)?("<p class=\\"muted\\">"+esc(sec.setName||"")+(sec.asOf?", "+dayLabel(sec.asOf):"")+".</p>"+sec.rows.map(function(r){ return "<p>"+rowLink(r)+(r.printing?" · "+esc(r.printing):"")+": "+esc(money(r.price))+"</p>"; }).join("")):("<p class=\\"muted\\">"+esc(sec.empty)+"</p>");
    } else if(sec.id==="cashout"){
      var cash=sec.cashout;
      if(cash&&cash.gross>0){
        var tierLines=(cash.tiers||[]).map(function(t){ return "<p class=\\"muted\\">"+esc(t.label)+": keep "+Math.round(t.keep*100)+"% on "+t.n+" line"+(t.n===1?"":"s")+" ("+esc(money(t.gross))+" to "+esc(money(t.net))+").</p>"; }).join("");
        var method=cash.method||{};
        body="<p>Gross "+esc(money(cash.gross))+". Modeled net "+esc(money(cash.net))+".</p><p class=\\"muted\\">Source "+esc(method.source||"TCGplayer market price")+". Keep rates use "+esc(method.listingsSource||"listings counted")+".</p>"+tierLines+"<p class=\\"muted\\">"+esc(cash.note||"")+"</p>";
      } else body="<p class=\\"muted\\">"+esc(sec.empty)+"</p>";
    } else if(sec.id==="liquidity"){
      body=(sec.rows&&sec.rows.length)?sec.rows.map(function(r){ var lc=r.listings!=null?("Listings counted "+r.listings+(r.listingsAsOf?", "+dayLabel(r.listingsAsOf):"")):"Listings counted: not on file"; return "<p>"+rowLink(r)+". "+esc(lc)+".</p>"; }).join(""):("<p class=\\"muted\\">"+esc(sec.empty)+"</p>");
    } else if(sec.id==="demand"){
      body=(sec.rows&&sec.rows.length)?sec.rows.map(function(r){ var pct=moveText(r.change7); var move=pct?("7D "+esc(pct)+". "):""; return "<p>"+rowLink(r)+": "+move+esc(money(r.price))+(r.asOf?", "+dayLabel(r.asOf):"")+". TCGplayer market.</p>"; }).join(""):("<p class=\\"muted\\">"+esc(sec.empty)+"</p>");
    } else if(sec.id==="risk"){
      var risk=sec.risk;
      body=risk&&risk.topShare!=null?("<p>Top item "+esc(risk.topName)+" is "+Math.round(risk.topShare*100)+"% of "+esc(money(risk.total))+". "+risk.n+" priced lines.</p>"):("<p class=\\"muted\\">"+esc(sec.empty)+"</p>");
    } else if(sec.id==="reads"){
      body=(sec.rows&&sec.rows.length)?sec.rows.map(function(r){ return "<p>"+rowLink(r)+". "+esc(r.headline||"")+(r.asOf?" ("+dayLabel(r.asOf)+")":"")+".</p>"; }).join(""):("<p class=\\"muted\\">"+esc(sec.empty)+"</p>");
    } else body="<p class=\\"muted\\">"+esc(sec.empty||"")+"</p>";
    card.innerHTML="<header><h3>"+esc(sec.title)+"</h3>"+tools+"</header>"+body;
    box.appendChild(card);
  });
  box.querySelectorAll("[data-pin]").forEach(function(btn){
    btn.onclick=function(){
      var id=btn.getAttribute("data-pin");
      var prefs=loadBriefPrefs();
      if(prefs.pinned.indexOf(id)>=0) prefs.pinned=prefs.pinned.filter(function(x){ return x!==id; });
      else { prefs.pinned=prefs.pinned.filter(function(x){ return x!==id; }); prefs.pinned.unshift(id); prefs.hidden=prefs.hidden.filter(function(x){ return x!==id; }); }
      saveBriefPrefs(prefs); refreshSmart(state.rows, state.summary);
    };
  });
  box.querySelectorAll("[data-hide]").forEach(function(btn){
    btn.onclick=function(){
      var id=btn.getAttribute("data-hide");
      var prefs=loadBriefPrefs();
      if(prefs.hidden.indexOf(id)<0) prefs.hidden.push(id);
      prefs.pinned=prefs.pinned.filter(function(x){ return x!==id; });
      saveBriefPrefs(prefs); refreshSmart(state.rows, state.summary);
    };
  });
  box.querySelectorAll("[data-view]").forEach(function(a){ a.addEventListener("click", function(){ bumpView(a.getAttribute("data-view")); }); });
}
function paintPanel(goal, panels){
  var box=document.getElementById("panel-body");
  var panelH=document.getElementById("panel-h"); if(panelH){ panelH.textContent=goal==="selling"?"Selling view":(goal==="growth"?"Growth view":"Collecting view"); } if(!panels){ box.innerHTML="<p class=\\"muted\\">Add items to fill this view.</p><p class=\\"empty-cta\\"><a class=\\"tap quiet\\" href=\\"#add-form\\">Add a card or sealed product</a></p>"; return; }
  if(goal==="selling"){
    var cash=panels.selling&&panels.selling.cashout;
    var liq=(panels.selling&&panels.selling.liquidity)||[];
    var method=cash&&cash.method?cash.method:{};
    var tierBits=(cash&&cash.tiers||[]).slice(0,4).map(function(t){ return "<p class=\\"muted\\">"+esc(t.label)+": keep "+Math.round(t.keep*100)+"%. </p>"; }).join("");
    box.innerHTML=(cash&&cash.gross>0?("<p>Cashout gross "+esc(money(cash.gross))+", modeled net "+esc(money(cash.net))+".</p><p class=\\"muted\\">Source "+esc(method.source||"TCGplayer market price")+". Method: keep rate from listings counted on sealed rows.</p>"+tierBits):"<p class=\\"muted\\">No market prices on file.</p>")+liq.slice(0,5).map(function(r){ return "<p>"+rowLink(r)+(r.listings!=null?": listings counted "+r.listings:": listings counted not on file")+".</p>"; }).join("");

  } else if(goal==="growth"){
    var risk=panels.growth&&panels.growth.risk;
    var reads=(panels.growth&&panels.growth.reads)||[];
    box.innerHTML=(risk&&risk.topShare!=null?("<p>Concentration: "+esc(risk.topName)+" is "+Math.round(risk.topShare*100)+"% of value.</p>"):"<p class=\\"muted\\">Save priced items to see risk.</p>")+(reads.length?reads.map(function(r){ return "<p>"+rowLink(r)+". "+esc(r.headline||"")+"</p>"; }).join(""):"<p class=\\"muted\\">No reads on your items today.</p>");
  } else {
    var close=panels.collecting&&panels.collecting.closest;
    var gaps=(panels.collecting&&panels.collecting.singlesGaps)||[];
        var cheapBtn=close&&close.cheapest&&close.cheapest[0]?cheapestAddButton(close.cheapest[0], { asOf:close.asOf||"", source:close.source||"TCGplayer market", slug:close.slug||"", setName:close.name||"" }):"";
box.innerHTML=(close?("<p>"+esc(close.name)+": "+close.have+"/"+close.total+". Cost to finish "+esc(money(close.cost)||"not on file")+".</p><p class=\\"muted\\">Cheapest gap "+esc((close.cheapest[0]&&close.cheapest[0].name)||"none")+". Rarest gap "+esc((close.rarest[0]&&close.rarest[0].name)||"none")+".</p>"+cheapBtn):"<p class=\\"muted\\">Add cards from one set to track completion.</p>")+gaps.slice(0,3).map(function(g){ return "<p>"+esc(g.name)+": "+Math.round((g.pct||0)*100)+"%.</p>"; }).join("");
  }
  box.querySelectorAll("[data-view]").forEach(function(a){ a.addEventListener("click", function(){ bumpView(a.getAttribute("data-view")); }); });
  box.querySelectorAll("[data-add-cheap]").forEach(function(btn){
    btn.onclick=function(){
      var id=btn.getAttribute("data-add-cheap");
      var close=panels&&panels.collecting&&panels.collecting.closest;
      var hit=close&&close.cheapest?close.cheapest.filter(function(r){ return r&&r.id===id; })[0]:null;
      if(hit) addCheapestMissing(hit, { asOf:(close&&close.asOf)||"", source:(close&&close.source)||"TCGplayer market", slug:(close&&close.slug)||"", setName:(close&&close.name)||"" });
    };
  });
}
var state={ rows:[], summary:null, goal:loadGoal()||"collecting", setIndex:[], catalogueReads:[], focusSet:"", setShareUrl:"" };
function readFocusSet(){
  try {
    var q=new URLSearchParams(location.search||"");
    var s=String(q.get("set")||"").trim().toLowerCase();
    return /^[a-z0-9-]+$/.test(s)?s:"";
  } catch(err){ return ""; }
}
state.focusSet=readFocusSet();

function setShareUrl(focus, gaps){
  var q=new URLSearchParams();
  q.set("k","set");
  var name=String((focus&&focus.name)||state.focusSet||"Set").replace(/\s+/g," ").trim().slice(0,80);
  if(name) q.set("n",name);
  if(name) q.set("set",name.slice(0,48));
  var have=Number(gaps&&gaps.have), total=Number(gaps&&gaps.total);
  if(Number.isFinite(have)&&Number.isFinite(total)&&total>0) q.set("num", Math.round(have)+"/"+Math.round(total));
  var logo=String((focus&&focus.logo)||"").trim();
  if(/^\/img\/[a-z0-9]+\/logo\.png$/i.test(logo)) q.set("img", logo);
  var day=String((focus&&focus.asOf)||"").slice(0,10);
  if(/^\d{4}-\d{2}-\d{2}$/.test(day)) q.set("d", day);
  var era=String((focus&&focus.era)||"").replace(/\s+/g," ").trim().slice(0,32);
  if(era) q.set("era", era);
  return "https://catchemtcg.com/og/card.svg?"+q.toString();
}
function clearSetShare(){
  var tools=document.getElementById("focus-share-tools");
  if(tools) tools.hidden=true;
  var note=document.getElementById("focus-share-note");
  if(note) note.textContent="";
  state.setShareUrl="";
}
function paintSetShare(focus, gaps){
  var tools=document.getElementById("focus-share-tools");
  var preview=document.getElementById("focus-share-preview");
  var note=document.getElementById("focus-share-note");
  if(!tools||!preview) return;
  var url=setShareUrl(focus, gaps);
  state.setShareUrl=url;
  preview.src=url;
  preview.alt=(focus&&focus.name?focus.name+" ":"")+"set complete share card";
  tools.hidden=false;
  if(note) note.textContent="";
}

function paintFocusMiss(){
  var note=document.getElementById("focus-note");
  var body=document.getElementById("focus-body");
  var barWrap=document.getElementById("focus-progress");
  var cele=document.getElementById("focus-celebrate");
  if(barWrap) barWrap.hidden=true;
  if(cele) cele.hidden=true;
  clearSetShare();
  if(note) note.textContent="This set did not load.";
  if(body) body.innerHTML="<p class=\\"muted\\">The gap list is not on file for this set.</p>";
}
function gapShape(r){
  var id=String(r&&r.id||"");
  var m=id.match(/tcgcsv-(\\d+)/);
  return { kind:r&&r.kind==="sealed"?"sealed":"single", image:m?"/api/card-img?pid="+m[1]:"", placeholder:!m };
}
function gapTile(r, focus){
  var price=money(r.price)||"Price not on file";
  var when=hitDate(r.asOf||(focus&&focus.asOf)||"");
  var source=(focus&&focus.source)||"TCGplayer market";
  var srcLine=source+(when?", "+when:"");
  var setName=(focus&&focus.name)||"";
  return "<div class=\\"saved-top gap-tile\\">"+artHtml(gapShape(r))+"<div><p class=\\"hit-name\\">"+rowLink(r)+"</p>"+(setName?"<p class=\\"hit-set\\">"+esc(setName)+"</p>":"")+"<p class=\\"hit-price\\">"+esc(price)+"</p><p class=\\"hit-src\\">"+esc(srcLine)+"</p></div></div>";
}
function paintFocus(focus){
  var sec=document.getElementById("focus-set");
  var body=document.getElementById("focus-body");
  var note=document.getElementById("focus-note");
  var back=document.getElementById("focus-back");
  if(!sec||!body) return;
  if(!state.focusSet){ sec.hidden=true; body.innerHTML=""; if(note) note.textContent=""; var cele0=document.getElementById("focus-celebrate"); if(cele0) cele0.hidden=true; clearSetShare(); var pw=document.getElementById("focus-progress"); if(pw){ pw.hidden=true; } return; }
  sec.hidden=false;
  if(back) back.href="/sets/"+encodeURIComponent(state.focusSet);
  if(!focus){
    if(note) note.textContent="Loading "+state.focusSet+" gaps.";
    body.innerHTML="<p class=\\"muted\\">Loading set gaps.</p>";
    return;
  }
  if(note) note.textContent=(focus.name||state.focusSet)+" · source "+(focus.source||"TCGplayer market")+(focus.asOf?", "+dayLabel(focus.asOf):"")+".";
  var g=focus.singles||{};
  var pctNum=g.pct==null?null:Math.round(g.pct*1000)/10;
  var pct=pctNum==null?"-":pctNum+"%";
  var barWrap=document.getElementById("focus-progress");
  var bar=document.getElementById("focus-progress-bar");
  var cele=document.getElementById("focus-celebrate");
  if(barWrap&&bar){
    if(g.total>0 && pctNum!=null){
      barWrap.hidden=false; barWrap.setAttribute("aria-hidden","false");
      bar.style.width=Math.max(0, Math.min(100, pctNum))+"%";
    } else { barWrap.hidden=true; bar.style.width="0%"; }
  }
  if(cele){
    var done=g.total>0 && g.missing===0;
    cele.hidden=!done;
    if(done) paintSetShare(focus, g);
    else clearSetShare();
  }
  var lines=[];
  lines.push("<p><b>Completion</b> "+(g.have||0)+" of "+(g.total||0)+" ("+pct+"). Missing "+(g.missing||0)+".</p>");
  lines.push("<p><b>Cost to finish</b> "+esc(money(g.cost)||"not on file")+" across "+(g.costPriced||0)+" priced gaps.</p>");
  var cheap=(g.cheapest||[]).slice(0,5);
  var rare=(g.rarest||[]).slice(0,5);
  lines.push("<h3>Cheapest missing</h3>"+(cheap.length?cheap.map(function(r){ return gapTile(r, focus); }).join(""):"<p class=\\"muted\\">No priced gaps on file.</p>"));
  if(cheap.length) lines.push(cheapestAddButton(cheap[0], { asOf:focus.asOf||g.asOf||"", source:focus.source||g.source||"TCGplayer market", slug:focus.slug||state.focusSet||"", setName:focus.name||"" }));
  lines.push("<h3>Rarest missing</h3>"+(rare.length?rare.map(function(r){ return gapTile(r, focus); }).join(""):"<p class=\\"muted\\">No priced gaps on file.</p>"));
  if(focus.sealed && focus.sealed.total){
    var s=focus.sealed;
    lines.push("<p class=\\"muted\\">Sealed in this set: "+s.have+" of "+s.total+". Cost to finish "+esc(money(s.cost)||"not on file")+".</p>");
  }
  body.innerHTML=lines.join("");
  bindHitPhotos(body);
  body.querySelectorAll("[data-view]").forEach(function(a){ a.addEventListener("click", function(){ bumpView(a.getAttribute("data-view")); }); });
  body.querySelectorAll("[data-add-cheap]").forEach(function(btn){
    btn.onclick=function(){
      var id=btn.getAttribute("data-add-cheap");
      var hit=(cheap||[]).filter(function(r){ return r && r.id===id; })[0]||null;
      if(hit) addCheapestMissing(hit, { asOf:focus.asOf||g.asOf||"", source:focus.source||g.source||"TCGplayer market", slug:focus.slug||state.focusSet||"", setName:focus.name||"" });
    };
  });
}
function clearFocus(){
  state.focusSet="";
  try {
    var url=new URL(location.href);
    url.searchParams.delete("set");
    history.replaceState({}, "", url.pathname+(url.search||""));
  } catch(err){}
  paintFocus(null);
  refreshSmart(state.rows||[], state.summary||summarise(state.rows||[]));
}
function summarise(rows){
  var value=0, priced=0, windows={d7:{base:0,delta:0,n:0},d30:{base:0,delta:0,n:0},d90:{base:0,delta:0,n:0}};
  rows.forEach(function(row){
    if(!(Number(row.price)>0)||!(Number(row.qty)>0)) return;
    priced+=1;
    var line=Number(row.price)*Number(row.qty); value+=line;
    [["d7","change7"],["d30","change30"],["d90","change90"]].forEach(function(pair){
      var pct=Number(row[pair[1]]);
      if(!Number.isFinite(pct)) return;
      windows[pair[0]].n+=1; windows[pair[0]].base+=line; windows[pair[0]].delta+=line*(pct/100);
    });
  });
  var top=rows.filter(function(row){ return Number(row.price)>0; }).slice().sort(function(a,b){
    var af=typeof a.change7==="number" && Number.isFinite(a.change7);
    var bf=typeof b.change7==="number" && Number.isFinite(b.change7);
    if(af!==bf) return af?-1:1;
    return Math.abs(bf?b.change7:0)-Math.abs(af?a.change7:0);
  }).slice(0,5);
  return { value:Math.round(value*100)/100, n:rows.length, priced:priced, windows:windows, top:top };
}
function uniqueSlugs(rows){
  var out=[], seen={};
  rows.forEach(function(r){ var s=String(r.setSlug||""); if(s&&!seen[s]){ seen[s]=1; out.push(s); } });
  return out.slice(0,8);
}
function resolveSlug(slug, name){
  if(!slug && !name) return "";
  var sets=state.setIndex||[];
  if(slug && sets.some(function(s){ return s.slug===slug; })) return slug;
  var want=String(name||"").toLowerCase();
  for(var i=0;i<sets.length;i++){
    var n=String(sets[i].name||"").toLowerCase();
    if(want && (n===want || n.indexOf(want)>=0 || want.indexOf(n.replace(/^[^:]+:\\s*/,""))>=0)) return sets[i].slug;
  }
  return slug||"";
}
function loadSetDocs(rows){
  var slugs=uniqueSlugs(rows).map(function(s){
    var row=rows.filter(function(r){ return r.setSlug===s; })[0];
    return resolveSlug(s, row&&row.set);
  }).filter(Boolean);
  if(state.focusSet) slugs.unshift(state.focusSet);
  var uniq=[]; var seen={}; slugs.forEach(function(s){ if(!seen[s]){ seen[s]=1; uniq.push(s); } });
  return Promise.all(uniq.slice(0,8).map(function(slug){
    return fetch("/data/sets/"+encodeURIComponent(slug)+".json").then(function(r){ return r.ok?r.json():null; }).catch(function(){ return null; });
  })).then(function(docs){ return docs.filter(Boolean); });
}
function refreshSmart(rows, summary){
  state.rows=rows; state.summary=summary;
  var goal=state.goal||"collecting";
  setGoalButtons(goal);
  var focusWait=null;
  if(state.focusSet){
    focusWait=setTimeout(function(){
      var body=document.getElementById("focus-body");
      if(body && /Loading set gaps/.test(body.textContent||"")) paintFocusMiss();
    }, 8000);
  }
  loadSetDocs(rows).then(function(setDocs){
    var prefs=loadBriefPrefs();
    return fetch("/api/collection/smart",{
      method:"POST",
      headers:{"content-type":"application/json"},
      body:JSON.stringify({
        holdings:rows,
        prevHoldings:snapRows(),
        setDocs:setDocs,
        reads:state.catalogueReads,
        views:loadViews(),
        goal:goal,
        briefPrefs:prefs,
        focusSet:state.focusSet||""
      })
    }).then(function(r){ return r.json(); });
  }).then(function(smart){
    if(focusWait) clearTimeout(focusWait);
    if(!smart||!smart.ok){ if(state.focusSet) paintFocusMiss(); return; }
    state.goal=smart.goal||goal;
    setGoalButtons(state.goal);
    document.getElementById("score") && paintScore(smart.score && typeof smart.score.score==="number" ? smart.score.score : null);
    paintBrief(smart.brief);
    paintPanel(state.goal, smart.panels);
    var focus=smart.focusSet||(smart.panels&&smart.panels.collecting&&smart.panels.collecting.focus)||null;
    if(state.focusSet && !focus) paintFocusMiss();
    else paintFocus(focus);
  }).catch(function(){ if(focusWait) clearTimeout(focusWait); if(state.focusSet) paintFocusMiss(); });
}

var liveImages=null;
function ensureLive(){
  if(ensureLive.p) return ensureLive.p;
  ensureLive.p=fetch("/data/catalogue-images.json").then(function(r){ return r.ok?r.json():{}; }).catch(function(){ return {}; }).then(function(doc){
    liveImages=(doc&&doc.images)||{};
  });
  return ensureLive.p;
}
function liveFace(row){
  var id=String(row&&row.id||"");
  var raw=liveImages&&liveImages[id];
  var path=String(raw||"").split("?")[0];
  var m=path.match(/^\\/(?:img|thumb)\\/([A-Za-z0-9]+)\\/([A-Za-z0-9._-]+)$/);
  if(m && !/logo\\.png$/i.test(m[2])){
    var file=/\\.[A-Za-z0-9]+$/.test(m[2])?m[2]:m[2]+"_hires.png";
    return "/data/editor/tcg/"+m[1]+"/"+file;
  }
  var idm=id.match(/tcgcsv-(\\d+)/);
  return idm?"/api/card-img?pid="+idm[1]:"";
}
var previewRows=null;
var kindFilter="all";
var shownRows=[];
var shownSummary=null;
var seriesPoints=[];
var seriesRange=90;
var seriesSeq=0;
var detailCache={};
function winChip(label, block){
  var chip=document.createElement("span");
  if(!block || !block.n || !(block.base>0)){
    chip.className="win";
    chip.textContent=label+": not on file";
    return chip;
  }
  var pct=block.delta/block.base*100;
  chip.className="win"+(pct>0?" up":(pct<0?" down":""));
  chip.textContent=label+" "+(pct>0?"+":"")+pct.toFixed(1)+"%";
  return chip;
}
function drawChart(){
  var box=document.getElementById("chart-box");
  var svg=document.getElementById("chart-svg");
  var change=document.getElementById("chart-change");
  var note=document.getElementById("chart-note");
  if(!box||!svg) return;
  var pts=seriesPoints||[];
  if(pts.length<2){ box.hidden=true; return; }
  var lastDay=pts[pts.length-1][0];
  var cutoff="";
  if(seriesRange!=="all"){
    var d=new Date(lastDay+"T12:00:00Z");
    d.setUTCDate(d.getUTCDate()-seriesRange);
    cutoff=d.toISOString().slice(0,10);
  }
  var win=pts.filter(function(p){ return !cutoff || p[0]>=cutoff; });
  if(win.length<2) win=pts.slice(-2);
  var min=Infinity, max=-Infinity;
  win.forEach(function(p){ if(p[1]<min) min=p[1]; if(p[1]>max) max=p[1]; });
  if(!(max>min)){ max=min+1; }
  var W=600, H=180, PAD=8;
  var step=(W-2*PAD)/Math.max(1, win.length-1);
  var coords=win.map(function(p, i){
    var x=PAD+i*step;
    var y=PAD+(1-(p[1]-min)/(max-min))*(H-2*PAD);
    return [Math.round(x*10)/10, Math.round(y*10)/10];
  });
  var line=coords.map(function(c, i){ return (i?"L":"M")+c[0]+" "+c[1]; }).join(" ");
  var area=line+" L"+coords[coords.length-1][0]+" "+H+" L"+coords[0][0]+" "+H+" Z";
  svg.setAttribute("viewBox", "0 0 "+W+" "+H);
  svg.innerHTML="<path d=\\""+area+"\\" fill=\\"#FFD23F\\" fill-opacity=\\"0.28\\"></path><path d=\\""+line+"\\" fill=\\"none\\" stroke=\\"#161616\\" stroke-width=\\"2.5\\" stroke-linejoin=\\"round\\" stroke-linecap=\\"round\\"></path>";
  var first=win[0], last=win[win.length-1];
  var delta=last[1]-first[1];
  var pct=first[1]>0?delta/first[1]*100:0;
  if(change){
    change.className="chart-change"+(delta>0?" up":(delta<0?" down":""));
    change.textContent=(delta>0?"+":(delta<0?"-":""))+money(Math.abs(delta))+" ("+(pct>0?"+":"")+pct.toFixed(1)+"%) since "+dayLabel(first[0]);
    if(!money(Math.abs(delta))) change.textContent="";
  }
  if(note) note.textContent="Daily totals from the price history on file for the items above, "+dayLabel(pts[0][0])+" to "+dayLabel(lastDay)+".";
  box.hidden=false;
}
function paintSeries(rows){
  var seq=++seriesSeq;
  var box=document.getElementById("chart-box");
  if(!rows || !rows.length){ seriesPoints=[]; if(box) box.hidden=true; return; }
  var slim=rows.map(function(r){ return { id:r.id, qty:r.qty }; });
  fetch("/api/collection/series",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({rows:slim})})
    .then(function(r){ return r.json(); })
    .then(function(j){
      if(seq!==seriesSeq) return;
      seriesPoints=(j&&j.ok&&Array.isArray(j.points))?j.points:[];
      drawChart();
    })
    .catch(function(){ if(seq===seriesSeq){ seriesPoints=[]; var b=document.getElementById("chart-box"); if(b) b.hidden=true; } });
}
function pctText(v){
  if(typeof v!=="number" || !Number.isFinite(v)) return "";
  return (v>0?"+":"")+v.toFixed(1)+"%";
}
function toggleDetail(card, row, btn){
  var box=card.querySelector(".item-detail");
  if(!box) return;
  if(!box.hidden){ box.hidden=true; btn.textContent="Details"; btn.setAttribute("aria-expanded","false"); return; }
  box.hidden=false;
  btn.textContent="Hide details";
  btn.setAttribute("aria-expanded","true");
  if(box.getAttribute("data-done")==="1") return;
  box.innerHTML="<p class=\\"muted\\">Loading the breakdown.</p>";
  var id=String(row.id||"");
  var render=function(d){
    if(!d || !d.ok){ box.innerHTML="<p class=\\"muted\\">The breakdown is not on file for this item yet.</p>"; return; }
    var html="";
    if(d.hist && d.hist.length>=2){
      var min=Infinity, max=-Infinity;
      d.hist.forEach(function(p){ if(p[1]<min) min=p[1]; if(p[1]>max) max=p[1]; });
      if(!(max>min)) max=min+1;
      var W=600, H=90, PAD=6;
      var step=(W-2*PAD)/Math.max(1, d.hist.length-1);
      var line=d.hist.map(function(p, i){
        var x=PAD+i*step;
        var y=PAD+(1-(p[1]-min)/(max-min))*(H-2*PAD);
        return (i?"L":"M")+(Math.round(x*10)/10)+" "+(Math.round(y*10)/10);
      }).join(" ");
      html+="<svg class=\\"spark\\" viewBox=\\"0 0 "+W+" "+H+"\\" role=\\"img\\" aria-label=\\"Price history chart\\"><path d=\\""+line+"\\" fill=\\"none\\" stroke=\\"#161616\\" stroke-width=\\"2.5\\" stroke-linejoin=\\"round\\" stroke-linecap=\\"round\\"></path></svg>";
      html+="<p class=\\"muted\\">Price history, "+esc(dayLabel(d.from))+" to "+esc(dayLabel(d.to))+", "+d.points+" days on file.</p>";
    } else if(d.points===1){
      html+="<p class=\\"muted\\">Price history is thin: one day on file so far.</p>";
    } else {
      html+="<p class=\\"muted\\">Price history is not on file for this item yet.</p>";
    }
    if(d.facts){
      var f=d.facts;
      var moves=[["7 days", f.change7], ["30 days", f.change30], ["90 days", f.change90]].filter(function(pair){ return pctText(pair[1]); }).map(function(pair){ return esc(pair[0])+" "+esc(pctText(pair[1])); });
      if(moves.length) html+="<p>Moves: "+moves.join(". ")+".</p>";
      if(f.high!=null) html+="<p>High "+esc(money(f.high))+(f.highOn?", "+esc(dayLabel(f.highOn)):"")+". Low "+esc(money(f.low))+(f.lowOn?", "+esc(dayLabel(f.lowOn)):"")+".</p>";
    }
    if(d.points>0 && d.points<10) html+="<p class=\\"thin-line\\">Thin history: "+d.points+" day"+(d.points===1?"":"s")+" of prices on file, so moves can jump around.</p>";
    if(d.listings!=null) html+="<p>Listings counted "+d.listings+(d.listingsAsOf?", "+esc(dayLabel(d.listingsAsOf)):"")+".</p>";
    else if(row.kind==="sealed") html+="<p>Listings counted: not on file.</p>";
    html+="<p><a href=\\""+esc(row.href||"#")+"\\">Full item page</a></p>";
    box.innerHTML=html;
    box.setAttribute("data-done","1");
  };
  if(detailCache[id]){ render(detailCache[id]); return; }
  fetch("/api/collection/item?id="+encodeURIComponent(id)).then(function(r){ return r.json(); }).then(function(j){
    detailCache[id]=j;
    render(j);
  }).catch(function(){ render(null); });
}
function changeQty(row, delta){
  var next=(Number(row.qty)>0?Number(row.qty):1)+delta;
  if(next<=0){ remove(row.id); return; }
  var updated={};
  Object.keys(row).forEach(function(k){ updated[k]=row[k]; });
  updated.qty=next;
  updated.sku=row.sku||row.id;
  saveHolding(updated);
}
function startPreview(){
  ensureLive().then(function(){
    var tries=0;
    var go=function(){
      var rows=sampleHoldings();
      if(rows.length){ previewRows=rows; paint(rows, summarise(rows)); return; }
      if(tries++<10){ setTimeout(go, 300); return; }
      paint([], summarise([]));
    };
    go();
  });
}
var yourReadsSig="";
function yourReadsNote(body, text){
  body.innerHTML="";
  var p=document.createElement("p");
  p.className="muted";
  p.textContent=text;
  body.appendChild(p);
}
function loadYourReads(rows){
  var body=document.getElementById("your-reads-body");
  if(!body) return;
  var ids=(rows||[]).map(function(r){ return r&&r.id?String(r.id):""; }).filter(function(id){ return /^tcgcsv-\d+$/.test(id); });
  var sig=ids.slice().sort().join(",");
  if(sig===yourReadsSig) return;
  yourReadsSig=sig;
  if(!ids.length){ yourReadsNote(body, "Add an item and the reads about it land here."); return; }
  fetch("/api/collection/reads",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({ids:ids})})
    .then(function(r){ return r.json(); })
    .then(function(j){
      if(sig!==yourReadsSig) return;
      if(j&&j.ok&&j.count>0&&j.html) body.innerHTML=j.html;
      else yourReadsNote(body, "No reads about your items tonight. New reads land every morning.");
    })
    .catch(function(){ if(sig===yourReadsSig) yourReadsNote(body, "Your reads could not load just now."); });
}
var wallets=[];
var activeWallet="";
var allRows=[];
var allSummary=null;
function localWallets(){ try { var cur=JSON.parse(localStorage.getItem("catchem-wallets")||"[]"); return Array.isArray(cur)?cur:[]; } catch(err){ return []; } }
function saveLocalWallets(){ try { localStorage.setItem("catchem-wallets", JSON.stringify(wallets)); } catch(err){} }
function setWallets(list){
  wallets=(Array.isArray(list)?list:[]).filter(function(w){ return w && /^[a-z0-9][a-z0-9-]{0,23}$/.test(String(w.id||"")); }).map(function(w){ return { id:String(w.id), name:String(w.name||w.id).slice(0,40), kind:w.kind==="sell"?"sell":"custom", share:/^[a-f0-9]{24}$/.test(String(w.share||""))?String(w.share):"" }; });
  if(activeWallet && !wallets.some(function(w){ return w.id===activeWallet; })) activeWallet="";
}
function walletById(id){ for(var i=0;i<wallets.length;i++) if(wallets[i].id===id) return wallets[i]; return null; }
function slugWallet(name){
  var base=String(name||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,24).replace(/-+$/g,"");
  if(!base) base="wallet";
  var taken=wallets.map(function(w){ return w.id; });
  var id=base, n=2;
  while(taken.indexOf(id)>=0){ var suffix="-"+n; id=base.slice(0,24-suffix.length)+suffix; n++; }
  return id;
}
function walletPost(body){
  return fetch("/api/me",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}).then(function(r){ return r.json(); });
}
function paintWalletBar(){
  var seg=document.getElementById("wallet-seg");
  if(!seg) return;
  seg.innerHTML="";
  var mk=function(id, label){
    var b=document.createElement("button");
    b.type="button"; b.textContent=label;
    b.setAttribute("aria-pressed", activeWallet===id?"true":"false");
    b.onclick=function(){ activeWallet=id; paint(allRows, allSummary||summarise(allRows)); };
    seg.appendChild(b);
  };
  mk("", "Main collection");
  wallets.forEach(function(w){ mk(w.id, w.name); });
  var note=document.getElementById("wallet-note");
  var tools=document.getElementById("wallet-tools");
  if(tools) tools.innerHTML="";
  var w=walletById(activeWallet);
  if(!w){
    if(note) note.textContent=wallets.length?"":"Wallets split a collection into piles with their own totals, like a sell wallet for items you are moving on. A wallet stays private until you share it.";
    return;
  }
  if(note) note.textContent=w.kind==="sell"?"Your sell wallet: items you are moving on. The totals, movers and reads on this page are this wallet only.":"The totals, movers and reads on this page are this wallet only.";
  if(!tools) return;
  var addBtn=function(label, fn){ var b=document.createElement("button"); b.type="button"; b.className="quiet"; b.textContent=label; b.onclick=fn; tools.appendChild(b); };
  addBtn("Rename", function(){ openWalletForm("rename", w); });
  addBtn(w.share?"Unshare":"Share", function(){ shareWallet(w); });
  if(w.share){
    var link=document.createElement("a");
    link.className="tap quiet"; link.href="/w/"+w.share; link.textContent="Open shared page";
    tools.appendChild(link);
  }
  var delArmed=false;
  var del=document.createElement("button");
  del.type="button"; del.className="quiet"; del.textContent="Delete wallet";
  del.onclick=function(){
    if(!delArmed){ delArmed=true; del.textContent="Tap again to delete"; return; }
    deleteWallet(w);
  };
  tools.appendChild(del);
}
function shareWallet(w){
  signedIn().then(function(view){
    if(!(view&&view.signedIn)){
      var note=document.getElementById("wallet-note");
      if(note) note.textContent="Sign in to share this wallet as its own page. The wallet stays private until you share it.";
      return;
    }
    walletPost({action:w.share?"wallet-unshare":"wallet-share", wallet:w.id}).then(function(j){
      if(j&&j.wallets) setWallets(j.wallets);
      if(j&&j.collection) paint(j.collection, j.summary||summarise(j.collection)); else paintWalletBar();
    }).catch(function(){});
  });
}
function deleteWallet(w){
  signedIn().then(function(view){
    if(view&&view.signedIn){
      walletPost({action:"wallet-delete", wallet:w.id}).then(function(j){
        if(j&&j.wallets) setWallets(j.wallets);
        activeWallet="";
        if(j&&j.collection) paint(j.collection, j.summary||summarise(j.collection));
      }).catch(function(){});
      return;
    }
    wallets=wallets.filter(function(x){ return x.id!==w.id; });
    saveLocalWallets();
    var rows=localRows().map(function(r){
      if(r && r.wallet===w.id){ var c={}; Object.keys(r).forEach(function(k){ c[k]=r[k]; }); c.wallet=""; return c; }
      return r;
    });
    saveLocal(rows);
    activeWallet="";
    paint(rows, summarise(rows));
  });
}
function moveItem(row, wallet){
  signedIn().then(function(view){
    if(view&&view.signedIn){
      walletPost({action:"move", id:row.id, wallet:wallet}).then(function(j){
        if(j&&j.wallets) setWallets(j.wallets);
        if(j&&j.collection) paint(j.collection, j.summary||summarise(j.collection));
      }).catch(function(){});
      return;
    }
    var rows=localRows().map(function(r){
      if(r && r.id===row.id){ var c={}; Object.keys(r).forEach(function(k){ c[k]=r[k]; }); c.wallet=wallet; c.sku=r.sku||r.id; return c; }
      return r;
    });
    saveLocal(rows); paint(rows, summarise(rows));
  });
}
function walletPickHtml(row){
  if(!wallets.length) return "";
  var cur=row.wallet||"";
  var html="<label class=\\"wallet-pick\\">Wallet <select class=\\"wallet-move\\" aria-label=\\"Move to a wallet\\"><option value=\\"\\""+(cur===""?" selected":"")+">Main collection</option>";
  wallets.forEach(function(w){ html+="<option value=\\""+esc(w.id)+"\\""+(cur===w.id?" selected":"")+">"+esc(w.name)+"</option>"; });
  return html+"</select></label>";
}
var walletFormMode="create";
var walletFormId="";
function openWalletForm(mode, w){
  walletFormMode=mode; walletFormId=w?w.id:"";
  var form=document.getElementById("wallet-form");
  if(!form) return;
  form.hidden=false;
  document.getElementById("wallet-name").value=w?w.name:"";
  var kindSel=document.getElementById("wallet-kind");
  if(kindSel){ kindSel.value=w?w.kind:"sell"; kindSel.disabled=mode==="rename"; }
  document.getElementById("wallet-save").textContent=mode==="rename"?"Save name":"Create wallet";
  var note=document.getElementById("wallet-form-note");
  if(note) note.textContent="";
  document.getElementById("wallet-name").focus();
}
function paint(rows, summary){
  rows = applyImports(rows||[]);
  var isPreview=!!(previewRows && rows===previewRows);
  var fullRows=rows;
  if(!isPreview){ allRows=rows; allSummary=summary; }
  if(activeWallet && !isPreview){
    rows=rows.filter(function(r){ return r && (r.wallet||"")===activeWallet; });
    summary=summarise(rows);
  }
  if(!isPreview && previewRows && rows.length) previewRows=null;
  shownRows=rows; shownSummary=summary;
  document.getElementById("skel").hidden=true;
  paintWalletBar();
  var banner=document.getElementById("sample-banner");
  if(banner) banner.hidden=!isPreview;
  var total=document.getElementById("total");
  var value=summary && summary.value>0 ? money(summary.value) : "not on file";
  var pricedN=summary && typeof summary.priced==="number" ? summary.priced : rows.filter(function(r){ return Number(r&&r.price)>0; }).length;
  var totalN=summary && typeof summary.n==="number" ? summary.n : rows.length;
  total.textContent=value;
  var totalNote=document.getElementById("total-note");
  if(totalNote){
    var noteLine="Across "+pricedN+" priced item"+(pricedN===1?"":"s")+".";
    if(totalN>pricedN){
      var missing=totalN-pricedN;
      noteLine+=" "+missing+" of "+totalN+" items "+(missing===1?"has":"have")+" no price on file and "+(missing===1?"is":"are")+" not in the total.";
    }
    totalNote.textContent=rows.length?noteLine:"";
  }
  var w=summary&&summary.windows||{};
  var winBox=document.getElementById("windows");
  winBox.innerHTML="";
  winBox.appendChild(winChip("7D", w.d7));
  winBox.appendChild(winChip("30D", w.d30));
  winBox.appendChild(winChip("90D", w.d90));
  var winNote=document.getElementById("windows-note");
  if(winNote) winNote.textContent=rows.length?"Each window covers the priced items that have that window on file.":"";
  var movers=document.getElementById("movers");
  movers.innerHTML="";
  var waiting=false;
  var shownMovers=0;
  (summary&&summary.top||[]).forEach(function(row){
    var pct=moveText(row.change7);
    if(!pct){ waiting=true; return; }
    shownMovers++;
    var card=document.createElement("article");
    card.className="rowcard mover-card";
    var faceSrc=liveFace(row);
    var shape={ kind:row.kind==="sealed"?"sealed":"single", image:faceSrc, placeholder:!faceSrc };
    card.innerHTML=artHtml(shape)+"<div><h3>"+esc(row.name)+"</h3><p>7D "+esc(pct)+". "+esc(money(row.price))+"</p><p class=\\"muted\\">"+esc(sourceLine(row))+"</p></div>";
    movers.appendChild(card);
  });
  if(waiting){
    var note=document.createElement("p");
    note.className="muted";
    note.textContent="A percent shows once a 7 day price move is on file.";
    movers.appendChild(note);
  }
  if(!shownMovers && !waiting) movers.innerHTML="<p class=\\"muted\\">No 7-day move on file.</p>";
  var box=document.getElementById("saved");
  box.className=savedLayout()==="grid"?"grid":"list";
  box.innerHTML="";
  var empty=document.getElementById("empty-cta");
  if(empty) empty.hidden=!!rows.length;
  syncOnboard(rows);
  if(!rows.length) box.innerHTML="<p class=\\"muted\\">Nothing saved yet. Use the guide above or add one card or sealed product.</p>";
  var shownCount=0;
  sortSaved(rows).forEach(function(row){
    var kind=row.kind==="sealed"?"sealed":"single";
    if(kindFilter!=="all" && kind!==kindFilter) return;
    shownCount++;
    var card=document.createElement("article");
    card.className="rowcard saved-row";
    var cond=kind==="sealed"?"":(" "+(row.condition||"NM"));
    var listed=kind==="sealed" ? (row.listings!=null && row.listingsAsOf ? "Listings counted "+row.listings+", "+dayLabel(row.listingsAsOf)+"." : "Listings counted: not on file.") : "";
    var imp=row.importLine ? "<p class=\\"your-import\\">"+esc(row.importLine)+"</p>" : "";
    var faceSrc=liveFace(row);
    var shape={ kind:kind, image:faceSrc, placeholder:!faceSrc };
    var priceBit=money(row.price)||"Price not on file";
    var savedTitle=[row.name, row.num].map(function(bit){ return String(bit||"").trim(); }).filter(Boolean).join(" · ");
    var srcHtml=Number(row.price)>0?"<p class=\\"muted hit-src\\">"+esc(sourceLine(row))+"</p>":"";
    var thinHtml=(typeof row.histPoints==="number" && row.histPoints>0 && row.histPoints<10)?"<p class=\\"thin-line\\">Thin history: "+row.histPoints+" day"+(row.histPoints===1?"":"s")+" of prices on file.</p>":"";
    var qty=Number(row.qty)>0?Number(row.qty):1;
    card.innerHTML="<div class=\\"card-art\\">"+artHtml(shape)+"</div><div class=\\"card-main\\"><h3><a href=\\""+esc(row.href||"#")+"\\" data-view=\\""+esc(row.id)+"\\">"+esc(savedTitle||row.name)+"</a></h3><span hidden data-po-slot data-po-id=\\""+esc(row.id)+"\\" data-kind=\\""+kind+"\\" data-po-overflow=\\"1\\"></span><p><span class=\\"hit-tag\\">"+(kind==="sealed"?"Sealed":"Single")+"</span></p><p class=\\"hit-price\\">"+esc(priceBit)+" x "+qty+esc(cond)+"</p><p class=\\"hit-set\\">"+esc(row.set||"")+"</p>"+srcHtml+(listed?"<p class=\\"muted\\">"+esc(listed)+"</p>":"")+thinHtml+imp+"</div><div class=\\"card-foot\\"><div class=\\"qty-row\\"><span class=\\"muted\\">Qty</span><button type=\\"button\\" class=\\"quiet qbtn\\" data-act=\\"qminus\\" aria-label=\\"One less\\">&minus;</button><span class=\\"qnum\\">"+qty+"</span><button type=\\"button\\" class=\\"quiet qbtn\\" data-act=\\"qplus\\" aria-label=\\"One more\\">+</button></div><div class=\\"foot-row\\"><button type=\\"button\\" class=\\"quiet\\" data-act=\\"details\\" aria-expanded=\\"false\\">Details</button><button type=\\"button\\" class=\\"quiet\\" data-act=\\"remove\\">Remove</button></div><div class=\\"item-detail\\" hidden></div>"+walletPickHtml(row)+"</div>";
    card.querySelector("[data-act=\\"remove\\"]").onclick=function(){ remove(row.id); };
    card.querySelector("[data-act=\\"qminus\\"]").onclick=function(){ changeQty(row, -1); };
    card.querySelector("[data-act=\\"qplus\\"]").onclick=function(){ changeQty(row, 1); };
    var moveSel=card.querySelector(".wallet-move");
    if(moveSel) moveSel.onchange=function(){ moveItem(row, moveSel.value); };
    var detailBtn=card.querySelector("[data-act=\\"details\\"]");
    detailBtn.onclick=function(){ toggleDetail(card, row, detailBtn); };
    card.querySelector("[data-view]").addEventListener("click", function(){ bumpView(row.id); });
    box.appendChild(card);
  });
  var countEl=document.getElementById("saved-count");
  if(countEl){
    if(!rows.length) countEl.textContent="";
    else if(kindFilter!=="all") countEl.textContent="Showing "+shownCount+" of "+rows.length+" items.";
    else countEl.textContent=rows.length+" item"+(rows.length===1?"":"s")+" in your collection.";
  }
  bindHitPhotos(box);
  bindHitPhotos(movers);
  loadYourReads(rows);
  if(isPreview){
    paintSeries(rows);
    return;
  }
  refreshSmart(rows, summary);
  saveSnap(rows);
  paintSeries(rows);
  if(!paint.faces){
    paint.faces=1;
    // Images only. Prices come from the one server payload and never change
    // in this repaint; it only upgrades saved thumbnails once the image
    // index lands.
    ensureLive().then(function(){ paint(fullRows, allSummary); });
  }
}
function remove(id){
  forgetImport(id);
  signedIn().then(function(view){
    if(view && view.signedIn){
      fetch("/api/me",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"remove",id:id})})
        .then(function(r){ return r.json(); })
        .then(function(j){ if(j&&j.collection) paint(j.collection, j.summary); });
      return;
    }
    var rows=localRows().filter(function(row){ return row.id!==id; });
    saveLocal(rows); paint(rows, summarise(rows));
  });
}
function persistGoal(goal){
  state.goal=goal; saveGoal(goal); setGoalButtons(goal);
  signedIn().then(function(view){
    if(!(view&&view.signedIn)) return;
    var prefs=loadBriefPrefs();
    fetch("/api/me",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"prefs",goal:goal,briefPinned:prefs.pinned,briefHidden:prefs.hidden})}).catch(function(){});
  });
  refreshSmart(state.rows||[], state.summary||summarise(state.rows||[]));
}
document.querySelectorAll("[data-goal]").forEach(function(btn){
  btn.onclick=function(){ persistGoal(btn.getAttribute("data-goal")); };
});

(function wireSetShare(){
  var dl=document.getElementById("focus-share-download");
  var sh=document.getElementById("focus-share-share");
  if(dl) dl.onclick=function(){
    var url=state.setShareUrl; if(!url) return;
    var note=document.getElementById("focus-share-note");
    fetch(url).then(function(r){ return r.blob(); }).then(function(blob){
      var a=document.createElement("a");
      a.href=URL.createObjectURL(blob);
      a.download="catchem-set-complete.svg";
      a.click();
      setTimeout(function(){ try{ URL.revokeObjectURL(a.href); }catch(err){} }, 1500);
      if(note) note.textContent="Card saved.";
    }).catch(function(){ if(note) note.textContent="Download failed."; });
  };
  if(sh) sh.onclick=function(){
    var url=state.setShareUrl; if(!url) return;
    var note=document.getElementById("focus-share-note");
    var title="Set complete on Catch'em";
    if(navigator.share){
      navigator.share({ title:title, url:url }).then(function(){
        if(note) note.textContent="Shared.";
      }).catch(function(){ if(note) note.textContent=""; });
      return;
    }
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(url).then(function(){ if(note) note.textContent="Link copied."; }).catch(function(){ if(note) note.textContent=url; });
      return;
    }
    if(note) note.textContent=url;
  };
})();

var clearBtn=document.getElementById("focus-clear");
if(clearBtn) clearBtn.onclick=function(){ clearFocus(); };
if(state.focusSet){
  state.goal=state.goal||"collecting";
  if(!loadGoal()) { state.goal="collecting"; saveGoal("collecting"); }
  paintFocus(null);
}

var importPreview=null;
function paintImportPreview(preview){
  var box=document.getElementById("csv-preview-box");
  var note=document.getElementById("csv-note");
  var confirm=document.getElementById("csv-confirm");
  importPreview=preview;
  if(!preview||!preview.ok){
    note.textContent=(preview&&preview.error)||"Preview failed.";
    box.innerHTML="";
    confirm.hidden=true;
    return;
  }
  note.textContent="Matched "+preview.accepted+" · skipped "+preview.rejected+(preview.truncated?" · first 500 rows only":"")+". "+(preview.note||"");
  box.innerHTML=(preview.rows||[]).slice(0,40).map(function(row){
    if(row.ok){
      var h=row.holding;
      var imp=h.importLine?" · "+h.importLine:"";
      var note=row.note?" · "+row.note:"";
      return "<p>"+esc(h.name)+(h.setSlug?" · "+esc(h.setSlug):"")+" · "+esc(h.kind)+" x "+esc(h.qty)+(h.condition?" · "+esc(h.condition):"")+esc(imp)+esc(note)+"</p>";
    }
    return "<p class=\\"muted\\">Held: "+esc((row.input&& (row.input.name||row.input.id))||"row")+" ("+esc(row.note||row.reason||"")+")</p>";
  }).join("")+(preview.rows.length>40?"<p class=\\"muted\\">Showing first 40 preview lines.</p>":"");
  confirm.hidden=!(preview.accepted>0);
}

document.getElementById("csv-template").onclick=function(){
  var text="id,name,set,qty,condition,kind,value,value_date,note\\ntcgcsv-1,Alpha,Demo Set,1,NM,single,,,example\\ntcgcsv-9,Box,Demo Set,1,,sealed,,,example\\n";
  var blob=new Blob([text],{type:"text/csv;charset=utf-8"});
  var a=document.createElement("a");
  a.href=URL.createObjectURL(blob);
  a.download="catchem-collection-template.csv";
  a.click();
  setTimeout(function(){ try{ URL.revokeObjectURL(a.href); }catch(err){} }, 1500);
  var note=document.getElementById("csv-note");
  if(note) note.textContent="Saved in this browser. Example rows are marked in the note column.";
};

document.getElementById("csv-file").onchange=function(ev){
  var file=ev.target.files&&ev.target.files[0];
  if(!file) return;
  var reader=new FileReader();
  reader.onload=function(){ document.getElementById("csv-text").value=String(reader.result||""); };
  reader.readAsText(file);
};
document.getElementById("csv-preview").onclick=function(){
  var text=document.getElementById("csv-text").value||"";
  document.getElementById("csv-note").textContent="Building preview.";
  fetch("/api/collection/import",{
    method:"POST",
    headers:{"content-type":"application/json"},
    body:JSON.stringify({ action:"preview", text:text, catalogue:catalogue })
  }).then(function(r){ return r.json(); }).then(paintImportPreview).catch(function(){ paintImportPreview({ ok:false, error:"Preview failed." }); });
};
document.getElementById("csv-confirm").onclick=function(){
  if(!importPreview||!(importPreview.accepted>0)) return;
  fetch("/api/collection/import",{
    method:"POST",
    headers:{"content-type":"application/json"},
    body:JSON.stringify({ action:"holdings", preview:importPreview })
  }).then(function(r){ return r.json(); }).then(function(j){
    var rows=(j&&j.holdings)||[];
    if(!rows.length){ document.getElementById("csv-note").textContent="Nothing to save."; return; }
    var fromPreview=(importPreview.rows||[]).filter(function(row){ return row.ok&&row.holding; }).map(function(row){ return row.holding; });
    rememberImports(fromPreview);
    signedIn().then(function(view){
      if(view&&view.signedIn){
        fetch("/api/me",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"merge",rows:withoutImport(rows)})})
          .then(function(r){ return r.json(); })
          .then(function(me){
            document.getElementById("csv-note").textContent="Saved "+rows.length+" rows to the account. Your import stays in this browser.";
            if(me&&me.collection) paint(me.collection, me.summary||summarise(me.collection));
            document.getElementById("csv-confirm").hidden=true;
          });
        return;
      }
      var local=localRows();
      var byId={}; local.forEach(function(r){ byId[r.id]=r; });
      applyImports(rows).forEach(function(r){ byId[r.id]=r; });
      var next=Object.keys(byId).map(function(k){ return byId[k]; });
      saveLocal(next); paint(next, summarise(next));
      document.getElementById("csv-note").textContent="Saved "+rows.length+" rows in this browser.";
      document.getElementById("csv-confirm").hidden=true;
    });
  }).catch(function(){ document.getElementById("csv-note").textContent="Save failed."; });
};
function loadBriefEmailLocal(){
  try { return JSON.parse(localStorage.getItem("catchem-brief-email")||"{}"); } catch(err){ return {}; }
}
function saveBriefEmailLocal(p){ try { localStorage.setItem("catchem-brief-email", JSON.stringify(p||{})); } catch(err) {} }
function paintBriefEmailForm(prefs, armed){
  var on=document.getElementById("brief-email-on");
  var addr=document.getElementById("brief-email-addr");
  var note=document.getElementById("brief-email-note");
  if(!on||!addr) return;
  on.checked=!!(prefs&&prefs.optIn);
  if(prefs&&prefs.email) addr.value=prefs.email;
  note.textContent=armed?"Digests can send when you are opted in.":"Digests are not sending yet. Your preference is saved for when they go live.";
}
document.getElementById("brief-email-save").onclick=function(){
  var prefs={ optIn:document.getElementById("brief-email-on").checked, email:document.getElementById("brief-email-addr").value, goal:state.goal||"" };
  saveBriefEmailLocal(prefs);
  signedIn().then(function(view){
    if(!(view&&view.signedIn)){
      document.getElementById("brief-email-note").textContent="Saved. Sign in to keep it on the account.";
      return;
    }
    fetch("/api/me",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"brief-email",optIn:prefs.optIn,email:prefs.email,goal:prefs.goal})})
      .then(function(r){ return r.json().then(function(j){ return {ok:r.ok,j:j}; }); })
      .then(function(res){ document.getElementById("brief-email-note").textContent=res.ok?"Email preference saved on the account.":(res.j.error||"Not saved."); })
      .catch(function(){ document.getElementById("brief-email-note").textContent="Not saved."; });
  });
};
paintBriefEmailForm(loadBriefEmailLocal(), false);
fetch("/api/collection/brief-email").then(function(r){ return r.ok?r.json():null; }).then(function(j){
  if(!j) return;
  if(j.prefs) paintBriefEmailForm(j.prefs, !!j.armed);
  else paintBriefEmailForm(loadBriefEmailLocal(), !!j.armed);
}).catch(function(){});

var catalogue=[];
fetch("/data/feed/catalogue.json").then(function(r){ return r.ok?r.json():null; }).then(function(doc){
  var seen={};
  Object.keys((doc&&doc.cards)||{}).forEach(function(key){
    var row=doc.cards[key];
    if(!row||!row.sku||seen[row.sku]) return;
    seen[row.sku]=1; catalogue.push(row);
  });
  state.catalogueReads=catalogue.filter(function(row){ return row && row.headline; }).map(function(row){
    return { id:row.sku, name:row.name, headline:row.headline, asOf:row.asOf||(doc&&doc.asOf)||"", source:"Catch'em read", href:row.kind==="sealed"?("/p/"+row.sku):("/c/"+row.sku) };
  });
  paintGuidedHits("");
}).catch(function(){});
fetch("/data/sets.json").then(function(r){ return r.ok?r.json():null; }).then(function(doc){
  state.setIndex=Array.isArray(doc&&doc.sets)?doc.sets:[];
}).catch(function(){});
document.getElementById("kind").onchange=function(){
  document.getElementById("cond-label").hidden=document.getElementById("kind").value==="sealed";
};
var searchGen=0;
var searchPage=1;
var searchShow="all";
function placeholderHtml(kind){
  var sealed=kind==="sealed";
  var icon=sealed
    ? "<svg viewBox=\\"0 0 24 24\\" width=\\"22\\" height=\\"22\\" aria-hidden=\\"true\\"><rect x=\\"4\\" y=\\"7\\" width=\\"16\\" height=\\"12\\" fill=\\"none\\" stroke=\\"currentColor\\" stroke-width=\\"2\\"/><path d=\\"M4 11h16\\" stroke=\\"currentColor\\" stroke-width=\\"2\\"/></svg>"
    : "<svg viewBox=\\"0 0 24 24\\" width=\\"22\\" height=\\"22\\" aria-hidden=\\"true\\"><rect x=\\"6\\" y=\\"3\\" width=\\"12\\" height=\\"18\\" rx=\\"2\\" fill=\\"none\\" stroke=\\"currentColor\\" stroke-width=\\"2\\"/></svg>";
  return "<span class=\\"hit-ph\\" data-kind=\\""+(sealed?"sealed":"single")+"\\">"+icon+"</span>";
}
function catchemHitMiss(img){
  if(!img || img.getAttribute("data-missed")==="1") return;
  img.setAttribute("data-missed","1");
  img.onerror=null;
  var kind=img.getAttribute("data-kind")==="sealed"?"sealed":"single";
  var hold=document.createElement("span");
  hold.innerHTML=placeholderHtml(kind);
  var tile=hold.firstChild;
  if(!tile) return;
  var parent=img.parentNode;
  if(parent && parent.classList && parent.classList.contains("hit-art")) parent.replaceWith(tile);
  else img.replaceWith(tile);
}
function bindHitPhotos(root){
  if(!root) return;
  root.querySelectorAll("img.hit-photo").forEach(function(img){
    img.onerror=function(){ catchemHitMiss(img); };
    if(img.complete && img.naturalWidth===0) catchemHitMiss(img);
  });
}
function artHtml(row){
  var kind=row&&row.kind==="sealed"?"sealed":"single";
  var src=row&&row.image?String(row.image):"";
  if(!src || row.placeholder===true) return placeholderHtml(kind);
  return "<span class=\\"hit-art\\"><img class=\\"hit-photo\\" alt=\\"\\" width=\\"56\\" height=\\"78\\" data-kind=\\""+kind+"\\" onerror=\\"catchemHitMiss(this)\\" src=\\""+esc(src)+"\\"></span>";
}
function hitDate(iso){
  var m=/^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(String(iso||""));
  if(!m) return "";
  var month=MONTHS[Number(m[2])-1];
  return month?month+" "+Number(m[3])+", "+m[1]:"";
}
function savedSortKey(){ try { return localStorage.getItem("catchem-saved-sort")||"name"; } catch(err){ return "name"; } }
function savedLayout(){ try { return localStorage.getItem("catchem-saved-layout")==="list"?"list":"grid"; } catch(err){ return "grid"; } }
function sortSaved(rows){
  var key=savedSortKey();
  var copy=(rows||[]).slice();
  function num(n){ var v=Number(n); return Number.isFinite(v)?v:0; }
  copy.sort(function(a,b){
    var an=String(a&&a.name||"");
    var bn=String(b&&b.name||"");
    if(key==="value") return (num(b.price)*num(b.qty))-(num(a.price)*num(a.qty)) || an.localeCompare(bn);
    if(key==="price") return num(b.price)-num(a.price) || an.localeCompare(bn);
    if(key==="qty") return num(b.qty)-num(a.qty) || an.localeCompare(bn);
    if(key==="move-p"){
      var ap=typeof a.change7==="number"?a.change7:-1e9;
      var bp=typeof b.change7==="number"?b.change7:-1e9;
      return bp-ap || an.localeCompare(bn);
    }
    if(key==="move-d"){
      function dollars(r){
        if(!r || typeof r.change7!=="number" || !(num(r.price)>0)) return -1e9;
        var qty=num(r.qty)>0?num(r.qty):1;
        return num(r.price)*qty*(r.change7/100);
      }
      return dollars(b)-dollars(a) || an.localeCompare(bn);
    }
    return an.localeCompare(bn);
  });
  return copy;
}
function identityLine(row){
  var name=String(row&&row.name||"").trim();
  var num=String(row&&row.num||"").trim();
  var setName=String(row&&row.set||"").trim();
  var price=money(row&&row.price);
  var bits=[];
  if(name) bits.push(name);
  if(num) bits.push(num);
  if(setName) bits.push(setName);
  if(price) bits.push(price);
  return bits.join(" · ");
}
function hitButton(row, onPick){
  var b=document.createElement("button");
  b.type="button";
  b.className="hit";
  b.setAttribute("role","option");
  var kind=row.kind==="sealed"?"sealed":"single";
  var setName=String(row.set||"").trim();
  var num=String(row.num||"").trim();
  var setLine=setName+(num?" "+num:"");
  var price=money(row.price)||"Price not on file";
  var when=hitDate(row.date||row.asOf||"");
  var source=row.source||"TCGplayer market";
  var srcLine=source+(when?", "+when:"");
  var line=identityLine(row)||row.name||"";
  b.setAttribute("aria-label",(row.name||"Item")+", "+(kind==="sealed"?"Sealed":"Single")+(setLine?", "+setLine:"")+", "+price+", "+srcLine);
  b.innerHTML=artHtml(row)+"<span><span class=\\"hit-name\\">"+esc(line)+"</span>"+(setLine?"<span class=\\"hit-set\\">"+esc(setLine)+"</span>":"")+"<span class=\\"hit-tag\\">"+(kind==="sealed"?"Sealed":"Single")+"</span><span class=\\"hit-price\\">"+esc(price)+"</span><span class=\\"hit-src\\">"+esc(srcLine)+"</span></span>";
  b.onclick=function(){ onPick(row); };
  return b;
}
function skeletonHtml(n){
  var html="";
  for(var i=0;i<n;i++) html+="<div class=\\"hit-skel\\" aria-hidden=\\"true\\"><span class=\\"skel-box\\"></span><span class=\\"skel-copy\\"><span></span><span></span><span></span></span></div>";
  return html;
}
function syncMore(doc){
  var more=document.getElementById("hit-more");
  var box=document.getElementById("hits");
  if(!more) return;
  var total=Number(doc&&doc.total)||0;
  var shown=box?box.querySelectorAll("button.hit").length:0;
  var page=Number(doc&&doc.page)||1;
  var pages=Number(doc&&doc.pages)||1;
  more.hidden=total===0 || shown>=total || page>=pages;
}
function syncSearchUrl(){
  try {
    var url=new URL(location.href);
    var q=document.getElementById("q").value.trim();
    if(q) url.searchParams.set("q", q); else url.searchParams.delete("q");
    if(searchShow==="single"||searchShow==="sealed") url.searchParams.set("show", searchShow); else url.searchParams.delete("show");
    var ofEl=document.getElementById("hit-set");
    var of=ofEl&&ofEl.value||"";
    if(of) url.searchParams.set("of", of); else url.searchParams.delete("of");
    history.replaceState({}, "", url.pathname+url.search+url.hash);
  } catch(err){}
}
function paintPicked(row){
  var box=document.getElementById("picked");
  if(!box) return;
  if(!row){ box.hidden=true; box.innerHTML=""; return; }
  var kind=row.kind==="sealed"?"sealed":"single";
  var price=money(row.price)||"Price not on file";
  var when=hitDate(row.date||row.asOf||"");
  var source=(row.source||"TCGplayer market")+(when?", "+when:"");
  box.hidden=false;
  box.innerHTML=artHtml(row)+"<span><span class=\\"hit-name\\">"+esc(row.name||"")+"</span><span class=\\"hit-tag\\">"+(kind==="sealed"?"Sealed":"Single")+"</span><span class=\\"hit-price\\">"+esc(price)+"</span><span class=\\"hit-src\\">"+esc(source)+"</span></span>";
  bindHitPhotos(box);
}
function chooseHit(row){
  var q=document.getElementById("q");
  q.dataset.sku=row.id||row.sku||"";
  q.dataset.set=row.set||"";
  q.dataset.setSlug=row.setSlug||"";
  q.dataset.num=row.num||"";
  q.dataset.name=row.name||"";
  q.value=row.name||"";
  state.picked=row;
  var controls=document.getElementById("add-controls");
  if(controls) controls.hidden=false;
  document.getElementById("kind").value=row.kind==="sealed"?"sealed":"single";
  document.getElementById("kind").onchange();
  paintPicked(row);
}
function fillSetSelect(names){
  var sel=document.getElementById("hit-set");
  if(!sel) return;
  var cur=sel.value;
  var html="<option value=\\"\\">All sets</option>";
  (names||[]).forEach(function(name){ html+="<option value=\\""+esc(name)+"\\">"+esc(name)+"</option>"; });
  sel.innerHTML=html;
  if(cur && (names||[]).indexOf(cur)>=0) sel.value=cur;
}
function runSearch(page, append){
  var qEl=document.getElementById("q");
  var q=qEl.value.trim();
  var box=document.getElementById("hits");
  var count=document.getElementById("hit-count");
  var more=document.getElementById("hit-more");
  var gen=++searchGen;
  if(q.replace(/[^a-z0-9]+/gi,"").length<2){
    box.innerHTML="";
    if(count) count.textContent="";
    if(more) more.hidden=true;
    syncSearchUrl();
    return;
  }
  if(!append){
    box.innerHTML=skeletonHtml(3);
    if(count) count.textContent="Searching.";
  }
  var ofEl=document.getElementById("hit-set");
  var of=ofEl&&ofEl.value||"";
  var params=new URLSearchParams();
  params.set("q", q);
  if(searchShow==="single"||searchShow==="sealed") params.set("show", searchShow);
  if(of) params.set("of", of);
  params.set("page", String(page||1));
  fetch("/api/collection/search?"+params.toString()).then(function(r){ return r.json(); }).then(function(doc){
    if(gen!==searchGen) return;
    if(!doc||doc.ok===false){
      if(!append) box.innerHTML="<p class=\\"muted\\">Search is not available. Try again.</p>";
      if(count) count.textContent="";
      return;
    }
    searchPage=doc.page||1;
    if(!append){
      fillSetSelect(doc.sets||[]);
      if(of && document.getElementById("hit-set").value!==of){
        runSearch(1, false);
        return;
      }
      box.innerHTML="";
    }
    var hits=doc.hits||[];
    if(!hits.length && !append) box.innerHTML="<p class=\\"muted\\">No match on file. Try another name.</p>";
    hits.forEach(function(row){ box.appendChild(hitButton(row, chooseHit)); });
    bindHitPhotos(box);
    var total=Number(doc.total)||0;
    if(count) count.textContent=total===1?"1 result":(total+" results");
    syncMore(doc);
    syncSearchUrl();
  }).catch(function(){
    if(gen!==searchGen) return;
    if(!append) box.innerHTML="<p class=\\"muted\\">Search is not available. Try again.</p>";
  });
}
function setShow(show){
  searchShow=show==="single"||show==="sealed"?show:"all";
  document.querySelectorAll("[data-show]").forEach(function(btn){
    btn.setAttribute("aria-pressed", btn.getAttribute("data-show")===searchShow?"true":"false");
  });
  runSearch(1, false);
}
document.querySelectorAll("[data-show]").forEach(function(btn){
  btn.onclick=function(){ setShow(btn.getAttribute("data-show")); };
});
var setSel=document.getElementById("hit-set");
if(setSel) setSel.onchange=function(){ runSearch(1, false); };
var moreBtn=document.getElementById("hit-more");
if(moreBtn) moreBtn.onclick=function(){ runSearch((searchPage||1)+1, true); };
var searchTimer=null;
document.getElementById("q").oninput=function(){
  var q=document.getElementById("q");
  if(q.dataset.name && q.value.trim()!==q.dataset.name){
    q.dataset.sku="";
    state.picked=null;
    paintPicked(null);
    var controls=document.getElementById("add-controls");
    if(controls) controls.hidden=true;
  }
  if(searchTimer) clearTimeout(searchTimer);
  searchTimer=setTimeout(function(){ runSearch(1, false); }, 180);
};
try {
  var startQ=new URLSearchParams(location.search||"");
  var sq=startQ.get("q")||"";
  var showQ=startQ.get("show")||"";
  var ofQ=startQ.get("of")||"";
  if(showQ==="single"||showQ==="sealed") searchShow=showQ;
  document.querySelectorAll("[data-show]").forEach(function(btn){
    btn.setAttribute("aria-pressed", btn.getAttribute("data-show")===searchShow?"true":"false");
  });
  if(ofQ && setSel){
    var opt=document.createElement("option");
    opt.value=ofQ; opt.textContent=ofQ; setSel.appendChild(opt); setSel.value=ofQ;
  }
  if(sq){ document.getElementById("q").value=sq; runSearch(1, false); }
} catch(err){}
document.getElementById("add-form").onsubmit=function(ev){
  ev.preventDefault();
  var q=document.getElementById("q");
  var sku=q.dataset.sku||"";
  if(!/^tcgcsv-\\d+$/.test(sku)) sku=/^tcgcsv-\\d+$/.test(q.value.trim())?q.value.trim():"";
  var found=state.picked && (state.picked.id===sku || state.picked.sku===sku) ? state.picked : null;
  if(!found) found=catalogue.filter(function(row){ return row.sku===sku; })[0]||null;
  if(!found && !sku){ document.getElementById("add-note").textContent="Pick an item from the list."; return; }
  var kind=document.getElementById("kind").value==="sealed"?"sealed":"single";
  var row={
    sku:sku, id:sku, name:found?found.name:q.value.trim(), kind:kind,
    condition:kind==="sealed"?null:document.getElementById("cond").value,
    qty:document.getElementById("qty").value, price:found&&found.price!=null?found.price:null, asOf:found?(found.asOf||found.date||""):"",
    change7:found?found.change7:null, change30:found?found.change30:null, change90:found?found.change90:null,
    set:found?(found.set||""):(q.dataset.set||""), setSlug:found?(found.setSlug||""):(q.dataset.setSlug||""),
    num:found?(found.num||""):(q.dataset.num||""),
    listings:found&&found.listings!=null?found.listings:null, listingsAsOf:found&&found.listingsAsOf?found.listingsAsOf:"",
    wallet:activeWallet
  };
  signedIn().then(function(view){
    if(view && view.signedIn){
      fetch("/api/me",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(Object.assign({action:"holding"}, row))})
        .then(function(r){ return r.json().then(function(j){ return {ok:r.ok,j:j}; }); })
        .then(function(res){ document.getElementById("add-note").textContent=res.ok?"Saved to the account.":(res.j.error||"Not saved."); if(res.ok) paint(res.j.collection, res.j.summary); });
      return;
    }
    var rows=localRows().filter(function(item){ return item.id!==sku; });
    rows.unshift(row); saveLocal(rows); paint(rows, summarise(rows));
    document.getElementById("add-note").textContent="Saved.";
  });
};
var walletNewBtn=document.getElementById("wallet-new");
if(walletNewBtn) walletNewBtn.onclick=function(){ openWalletForm("create", null); };
var walletCancelBtn=document.getElementById("wallet-cancel");
if(walletCancelBtn) walletCancelBtn.onclick=function(){ document.getElementById("wallet-form").hidden=true; };
var walletFormEl=document.getElementById("wallet-form");
if(walletFormEl) walletFormEl.onsubmit=function(ev){
  ev.preventDefault();
  var name=document.getElementById("wallet-name").value.replace(/\s+/g," ").trim().slice(0,40);
  var note=document.getElementById("wallet-form-note");
  if(!name){ if(note) note.textContent="Name the wallet first."; return; }
  var kind=document.getElementById("wallet-kind").value==="sell"?"sell":"custom";
  signedIn().then(function(view){
    if(view&&view.signedIn){
      var body=walletFormMode==="rename"?{action:"wallet-rename",wallet:walletFormId,name:name}:{action:"wallet-create",name:name,kind:kind};
      walletPost(body).then(function(j){
        if(j&&j.ok){
          setWallets(j.wallets||[]);
          walletFormEl.hidden=true;
          if(walletFormMode==="create"&&j.wallets&&j.wallets.length) activeWallet=j.wallets[j.wallets.length-1].id;
          if(j.collection) paint(j.collection, j.summary||summarise(j.collection)); else paintWalletBar();
        } else if(note) note.textContent=(j&&j.error)||"Not saved.";
      }).catch(function(){ if(note) note.textContent="Not saved."; });
      return;
    }
    if(walletFormMode==="rename"){
      wallets=wallets.map(function(x){ return x.id===walletFormId?{id:x.id,name:name,kind:x.kind,share:x.share}:x; });
    } else {
      var nid=slugWallet(name);
      wallets=wallets.concat([{id:nid,name:name,kind:kind,share:""}]);
      activeWallet=nid;
    }
    saveLocalWallets();
    walletFormEl.hidden=true;
    paint(allRows, allSummary||summarise(allRows));
  });
};
function onboardDismissed(){ try { return localStorage.getItem("catchem-onboard")==="done"; } catch(err){ return false; } }
function setOnboardDone(){ try { localStorage.setItem("catchem-onboard","done"); } catch(err){} }
function syncOnboard(rows){
  var box=document.getElementById("onboard");
  if(!box) return;
  var n=(rows&&rows.length)||0;
  var show=!onboardDismissed() && n<3;
  box.hidden=!show;
  paintGuidedProgress(n);
  if(show) paintGuidedHits((document.getElementById("guided-q")||{}).value||"");
}
function paintGuidedProgress(n){
  var count=document.getElementById("guided-count");
  var fill=document.getElementById("guided-fill");
  var have=Math.max(0, Math.min(3, Number(n)||0));
  if(count) count.textContent=have+" of 3";
  if(fill) fill.style.width=(have/3*100)+"%";
}
function holdingFromCat(row){
  if(!row||!row.sku) return null;
  var kind=row.kind==="sealed"?"sealed":"single";
  return {
    id:row.sku, sku:row.sku, name:row.name, kind:kind,
    condition:kind==="sealed"?null:"NM", qty:1,
    price:Number(row.price)>0?Number(row.price):null, asOf:row.asOf||"",
    change7:row.change7!=null?row.change7:null, change30:row.change30!=null?row.change30:null, change90:row.change90!=null?row.change90:null,
    set:row.set||"", setSlug:row.setSlug||"", num:row.num||"",
    listings:row.listings!=null?row.listings:null, listingsAsOf:row.listingsAsOf||"",
    href:(kind==="sealed"?"/p/":"/c/")+row.sku, source:"TCGplayer market price"
  };
}
function saveHolding(row, opts){
  opts=opts||{};
  if(!row||!row.sku) return Promise.resolve(null);
  return signedIn().then(function(view){
    if(view && view.signedIn){
      return fetch("/api/me",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(Object.assign({action:"holding"}, row))})
        .then(function(r){ return r.json().then(function(j){ return {ok:r.ok,j:j}; }); })
        .then(function(res){
          if(res.ok && res.j && res.j.collection) paint(res.j.collection, res.j.summary||summarise(res.j.collection));
          return res;
        });
    }
    var rows=localRows().filter(function(item){ return item.id!==row.sku; });
    rows.unshift(row); saveLocal(rows); paint(rows, summarise(rows));
    return { ok:true, j:{ collection:rows } };
  });
}
var undoTimer=null;
var undoSnapshot=null;
function hideToast(){
  var el=document.getElementById("toast");
  if(!el) return;
  el.hidden=true; el.className="toast"; el.innerHTML="";
}
function showToast(message, undoFn){
  var el=document.getElementById("toast");
  if(!el) return;
  if(undoTimer){ clearTimeout(undoTimer); undoTimer=null; }
  el.hidden=false; el.className="toast is-on";
  el.innerHTML="";
  var text=document.createElement("span");
  text.textContent=message;
  el.appendChild(text);
  if(typeof undoFn==="function"){
    var btn=document.createElement("button");
    btn.type="button"; btn.className="quiet"; btn.textContent="Undo";
    btn.setAttribute("aria-label","Undo last add");
    btn.onclick=function(){ hideToast(); undoFn(); };
    el.appendChild(btn);
  }
  undoTimer=setTimeout(function(){ hideToast(); undoSnapshot=null; }, 8000);
}
function undoLastAdd(addedId, snap){
  if(!addedId) return;
  signedIn().then(function(view){
    if(view && view.signedIn){
      fetch("/api/me",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"remove",id:addedId})})
        .then(function(r){ return r.json(); })
        .then(function(j){ if(j&&j.collection) paint(j.collection, j.summary||summarise(j.collection)); });
      return;
    }
    var rows=(snap||[]).slice();
    saveLocal(rows); paint(rows, summarise(rows));
  });
}
function addCheapestMissing(gapRow, meta){
  meta=meta||{};
  if(!gapRow||!gapRow.id) return;
  var owned=(state.rows||localRows()).some(function(r){ return r && r.id===gapRow.id; });
  if(owned){ showToast("Already in your collection."); return; }
  var cat=catalogue.filter(function(r){ return r && r.sku===gapRow.id; })[0]||null;
  var row=holdingFromCat(cat)||{
    id:gapRow.id, sku:gapRow.id, name:gapRow.name, kind:gapRow.kind==="sealed"?"sealed":"single",
    condition:gapRow.kind==="sealed"?null:"NM", qty:1,
    price:Number(gapRow.price)>0?Number(gapRow.price):null, asOf:gapRow.asOf||meta.asOf||"",
    set:gapRow.set||meta.setName||"", setSlug:gapRow.setSlug||meta.slug||"",
    href:gapRow.href||((gapRow.kind==="sealed"?"/p/":"/c/")+gapRow.id),
    source:"TCGplayer market price"
  };
  if(row.kind==="sealed") row.condition=null;
  var snap=(state.rows||localRows()).map(function(r){ return Object.assign({}, r); });
  undoSnapshot=snap;
  saveHolding(row).then(function(res){
    if(!(res&&res.ok)){ showToast("Could not add that card."); undoSnapshot=null; return; }
    var price=money(row.price)||"price not on file";
    var when=dayLabel(row.asOf||meta.asOf||"");
    var srcLabel=meta.source||row.source||"TCGplayer market";
    var msg="Added "+(row.name||"card")+" · "+price+" · "+srcLabel+(when?" · "+when:"");
    showToast(msg, function(){ undoLastAdd(row.id, snap); });
  }).catch(function(){ showToast("Could not add that card."); undoSnapshot=null; });
}
function cheapestAddButton(gapRow, meta){
  if(!gapRow||!gapRow.id||!(Number(gapRow.price)>0)) return "";
  var price=money(gapRow.price)||"";
  var when=dayLabel(gapRow.asOf||meta.asOf||"");
  var srcLabel=meta.source||"TCGplayer market";
  var label="Add cheapest · "+price+(when?" · "+when:"")+" · "+srcLabel;
  var aria="Add cheapest missing card "+(gapRow.name||"")+", "+price+", "+srcLabel+(when?", "+when:"");
  return "<p><button type=\\"button\\" class=\\"tap\\" data-add-cheap=\\""+esc(gapRow.id)+"\\" aria-label=\\""+esc(aria)+"\\">"+esc(label)+"</button></p><p class=\\"muted\\">"+esc(gapRow.name||"")+(gapRow.printing?" · "+esc(gapRow.printing):"")+". Source "+esc(srcLabel)+(when?", "+when:"")+".</p>";
}
var SAMPLE_SKUS=["tcgcsv-42402","tcgcsv-250320","tcgcsv-250332","tcgcsv-223073"];
var POPULAR_SKUS=["tcgcsv-42402","tcgcsv-250320","tcgcsv-250332","tcgcsv-223073","tcgcsv-45214","tcgcsv-85564","tcgcsv-232082","tcgcsv-47947"];
function sampleHoldings(){
  var bySku={};
  catalogue.forEach(function(row){ if(row&&row.sku) bySku[row.sku]=row; });
  return SAMPLE_SKUS.map(function(sku){
    var hit=bySku[sku];
    if(!hit) return null;
    return holdingFromCat(hit);
  }).filter(Boolean);
}
function guidedSuggest(q){
  var query=String(q||"").trim().toLowerCase();
  var owned={};
  (state.rows||localRows()).forEach(function(r){ if(r&&r.id) owned[r.id]=1; });
  var views=loadViews();
  var scored=[];
  catalogue.forEach(function(row){
    if(!row||!row.sku||owned[row.sku]) return;
    if(row.kind==="sealed") return;
    var name=String(row.name||"").toLowerCase();
    var sku=String(row.sku||"");
    if(query){
      if(name.indexOf(query)<0 && sku!==query) return;
    }
    var score=0;
    if(POPULAR_SKUS.indexOf(sku)>=0) score+=50;
    if(Number(views[sku])>0) score+=20+Math.min(20, Number(views[sku]));
    if(Number.isFinite(Number(row.change7))) score+=Math.min(15, Math.abs(Number(row.change7))/2);
    if(Number(row.price)>0 && Number(row.price)<40) score+=5;
    if(!query && score<=0) return;
    scored.push({ row:row, score:score, name:name });
  });
  if(!query){
    scored.sort(function(a,b){ return b.score-a.score || a.name.localeCompare(b.name); });
    return scored.slice(0,6).map(function(x){ return x.row; });
  }
  scored.sort(function(a,b){ return b.score-a.score || a.name.localeCompare(b.name); });
  return scored.slice(0,6).map(function(x){ return x.row; });
}
function paintGuidedHits(q){
  var box=document.getElementById("guided-hits");
  if(!box) return;
  box.innerHTML="";
  var onboard=document.getElementById("onboard");
  if(onboard && onboard.hidden) return;
  var query=String(q||"").trim();
  if(query.length>=2){ paintGuidedRemote(query); return; }
  var rows=guidedSuggest("");
  if(!rows.length){
    box.innerHTML="<p class=\\"muted\\">Suggestions appear when the list is on file.</p>";
    return;
  }
  rows.forEach(function(row){ box.appendChild(hitButton(fromCat(row), function(){ addGuidedCard(row); })); });
  bindHitPhotos(box);
}
function fromCat(row){
  var id=String(row&&(row.sku||row.id)||"");
  var m=id.match(/tcgcsv-(\\d+)/);
  var setName=String(row&&row.set||"").trim();
  return {
    id:id, sku:id, name:row&&row.name||"", set:setName, num:row&&row.num||"",
    kind:row&&row.kind==="sealed"?"sealed":"single",
    price:row?row.price:null, source:"TCGplayer market", date:row&&row.asOf||"",
    image:m?"/api/card-img?pid="+m[1]:"", placeholder:!m
  };
}
function paintGuidedRemote(q){
  var box=document.getElementById("guided-hits");
  if(!box) return;
  box.innerHTML=skeletonHtml(3);
  var params=new URLSearchParams();
  params.set("q", q);
  params.set("page", "1");
  fetch("/api/collection/search?"+params.toString()).then(function(r){ return r.json(); }).then(function(doc){
    var field=document.getElementById("guided-q");
    if(field && field.value.trim()!==q) return;
    box.innerHTML="";
    var hits=(doc&&doc.hits)||[];
    if(!hits.length){ box.innerHTML="<p class=\\"muted\\">No match on file. Try another name.</p>"; return; }
    hits.slice(0,6).forEach(function(row){
      var cat={ sku:row.id, name:row.name, set:row.set, num:row.num, kind:row.kind, price:row.price, asOf:row.date, setSlug:"" };
      box.appendChild(hitButton(row, function(){ addGuidedCard(cat); }));
    });
    bindHitPhotos(box);
    if((Number(doc.total)||0)>6){
      var note=document.createElement("p");
      note.className="muted";
      note.textContent=doc.total+" results. The add box below lists them 25 at a time.";
      box.appendChild(note);
    }
  }).catch(function(){ box.innerHTML="<p class=\\"muted\\">Search is not available. Try again.</p>"; });
}
function finishGuided(rows){
  setOnboardDone();
  syncOnboard(rows||[]);
  var note=document.getElementById("onboard-note");
  if(note) note.textContent="Three on file. Your score and Morning Brief are ready.";
  maybeCelebrate(rows||[]);
  var score=document.getElementById("score-line");
  if(score){ try { score.scrollIntoView({ behavior:(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)?"auto":"smooth", block:"nearest" }); } catch(err){} }
}
function addGuidedCard(catRow){
  var row=holdingFromCat(catRow);
  if(!row) return;
  if(!state.goal){ state.goal="collecting"; saveGoal("collecting"); }
  var note=document.getElementById("onboard-note");
  saveHolding(row).then(function(res){
    if(!(res&&res.ok)){ if(note) note.textContent="Could not save that card."; return; }
    var rows=(res.j&&res.j.collection)||localRows();
    var n=rows.length;
    paintGuidedProgress(n);
    if(note) note.textContent=n>=3 ? "Three on file." : ("Saved "+(row.name||"card")+". "+n+" of 3.");
    if(n>=3) finishGuided(rows);
    else paintGuidedHits((document.getElementById("guided-q")||{}).value||"");
  }).catch(function(){ if(note) note.textContent="Could not save that card."; });
}
function loadSample(){
  var rows=sampleHoldings();
  if(!rows.length){
    var note=document.getElementById("onboard-note");
    if(note) note.textContent="Sample is not ready yet. Search for a card or sealed product you own.";
    return;
  }
  setOnboardDone();
  if(!state.goal) { state.goal="collecting"; saveGoal("collecting"); }
  signedIn().then(function(view){
    if(view&&view.signedIn){
      fetch("/api/me",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"merge",rows:rows})})
        .then(function(r){ return r.json(); })
        .then(function(me){
          var note=document.getElementById("onboard-note");
          if(note) note.textContent="Sample saved to the account. Scroll to your Morning Brief.";
          if(me&&me.collection) paint(me.collection, me.summary||summarise(me.collection));
          maybeCelebrate(me&&me.collection||rows);
        });
      return;
    }
    saveLocal(rows); paint(rows, summarise(rows));
    var note=document.getElementById("onboard-note");
    if(note) note.textContent="Sample saved. Scroll to your Morning Brief.";
    maybeCelebrate(rows);
  });
}
function maybeCelebrate(rows){
  var el=document.getElementById("celebrate");
  if(!el||!(rows&&rows.length)) return;
  el.textContent="Nice. "+rows.length+" item"+(rows.length===1?"":"s")+" on file. Your Morning Brief is ready.";
  el.className="celebrate is-on";
}
var guidedQ=document.getElementById("guided-q");
if(guidedQ){
  guidedQ.oninput=function(){ paintGuidedHits(guidedQ.value); };
  guidedQ.onfocus=function(){ paintGuidedHits(guidedQ.value); };
}
var savedSort=document.getElementById("saved-sort");
if(savedSort){
  savedSort.value=savedSortKey();
  savedSort.onchange=function(){
    try { localStorage.setItem("catchem-saved-sort", savedSort.value); } catch(err){}
    paint(state.rows&&state.rows.length?state.rows:localRows(), state.summary||summarise(state.rows||localRows()));
  };
}
function applySavedLayout(mode){
  var next=mode==="grid"?"grid":"list";
  try { localStorage.setItem("catchem-saved-layout", next); } catch(err){}
  var listBtn=document.getElementById("saved-list");
  var gridBtn=document.getElementById("saved-grid");
  if(listBtn) listBtn.setAttribute("aria-pressed", next==="list"?"true":"false");
  if(gridBtn) gridBtn.setAttribute("aria-pressed", next==="grid"?"true":"false");
  var box=document.getElementById("saved");
  if(box) box.className=next==="grid"?"grid":"list";
}
var savedList=document.getElementById("saved-list");
var savedGrid=document.getElementById("saved-grid");
if(savedList) savedList.onclick=function(){ applySavedLayout("list"); };
if(savedGrid) savedGrid.onclick=function(){ applySavedLayout("grid"); };
applySavedLayout(savedLayout());
document.querySelectorAll("[data-kfilter]").forEach(function(btn){
  btn.onclick=function(){
    kindFilter=btn.getAttribute("data-kfilter")||"all";
    document.querySelectorAll("[data-kfilter]").forEach(function(b){ b.setAttribute("aria-pressed", b===btn?"true":"false"); });
    var rows=allRows.length?allRows:(previewRows||localRows());
    paint(rows, allSummary||summarise(rows));
  };
});
document.querySelectorAll("[data-range]").forEach(function(btn){
  btn.onclick=function(){
    var v=btn.getAttribute("data-range");
    seriesRange=v==="all"?"all":(Number(v)||90);
    document.querySelectorAll("[data-range]").forEach(function(b){ b.setAttribute("aria-pressed", b===btn?"true":"false"); });
    drawChart();
  };
});
var sampleHide=document.getElementById("sample-hide");
if(sampleHide) sampleHide.onclick=function(){
  previewRows=null;
  var banner=document.getElementById("sample-banner");
  if(banner) banner.hidden=true;
  paint([], summarise([]));
};
var sampleBtn=document.getElementById("sample-load");
if(sampleBtn) sampleBtn.onclick=function(){ loadSample(); };
["empty-sample","empty-sample-panel"].forEach(function(id){ var b=document.getElementById(id); if(b) b.onclick=function(){ loadSample(); }; });
var skipBtn=document.getElementById("onboard-skip");
if(skipBtn) skipBtn.onclick=function(){ setOnboardDone(); syncOnboard(state.rows||[]); var note=document.getElementById("onboard-note"); if(note) note.textContent="Guide hidden. Add a card or sealed product any time."; };
syncOnboard([]);
signedIn().then(function(view){
  var prompt=document.getElementById("sign-picks");
  if(prompt) prompt.hidden=!!(view && view.signedIn);
  if(view && view.signedIn){
    var local=localRows();
    var start=local.length?fetch("/api/me",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"merge",rows:local,wallets:localWallets()} )}):fetch("/api/me");
    start.then(function(r){ return r.json(); }).then(function(j){
      if(j && j.prefs && j.prefs.goal){ state.goal=j.prefs.goal; saveGoal(j.prefs.goal); }
      if(j && j.prefs){ saveBriefPrefs({ pinned:j.prefs.briefPinned||[], hidden:j.prefs.briefHidden||[] }); }
      if(j && j.wallets) setWallets(j.wallets);
      if(j && j.collection && j.collection.length){ try { localStorage.setItem("catchem-collection","[]"); } catch(err) {} paint(j.collection, j.summary||summarise(j.collection)); }
      else if(j && j.collection){ startPreview(); }
      else document.getElementById("skel").hidden=true;
    }).catch(function(){ document.getElementById("skel").hidden=true; });
    return;
  }
  setWallets(localWallets());
  var rows=localRows();
  if(rows.length) paint(rows, summarise(rows));
  else startPreview();
});
`;

const ALERT_JS = `
function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g,function(c){ if(c==="&") return "&"+"amp;"; if(c==="<") return "&"+"lt;"; if(c===">") return "&"+"gt;"; if(c==='"') return "&"+"quot;"; return "&"+"#39;"; }); }
function localAlerts(){ try { var cur=JSON.parse(localStorage.getItem("catchem-watch")||"[]"); return Array.isArray(cur)?cur:[]; } catch(err){ return []; } }
function saveLocalAlerts(rows){ try { localStorage.setItem("catchem-watch", JSON.stringify(rows)); } catch(err) {} }
function localPrefs(){ try { var cur=JSON.parse(localStorage.getItem("catchem-alert-prefs")||"{}"); return cur && typeof cur==="object"?cur:{}; } catch(err){ return {}; } }
function saveLocalPrefs(p){ try { localStorage.setItem("catchem-alert-prefs", JSON.stringify(p||{})); } catch(err) {} }
function paint(rows, signedIn){
  document.getElementById("skel").hidden=true;
  var box=document.getElementById("rows");
  box.innerHTML="";
  if(!rows.length){ box.innerHTML="<p class=\\"muted\\">No alerts yet. Use Track on a feed card, or add one here after it is saved.</p>"; return; }
  rows.forEach(function(row){
    var card=document.createElement("form");
    card.className="rowcard";
    var dir=row.priceDir||(row.direction==="down"?"below":row.direction==="up"?"above":"above");
    card.innerHTML="<h2>"+esc(row.name||row.sku||row.id)+"</h2><label>Number to cross<input name=\\"price\\" inputmode=\\"decimal\\" value=\\""+esc(row.price||"")+"\\"></label><label>Direction<select name=\\"dir\\"><option value=\\"above\\""+(dir==="above"?" selected":"")+">Above</option><option value=\\"below\\""+(dir==="below"?" selected":"")+">Below</option></select></label><label>Listings counted number<input name=\\"listings\\" inputmode=\\"numeric\\" value=\\""+esc(row.listingsAt||row.listingsAbove||row.listingsBelow||"")+"\\"></label><button type=\\"submit\\">Save</button><p class=\\"muted\\"></p>";
    card.onsubmit=function(ev){
      ev.preventDefault();
      var note=card.querySelector("p");
      var body={ id:row.id, sku:row.sku, name:row.name, kind:row.kind, market:row.market, price:card.price.value, priceDir:card.dir.value, direction:card.dir.value==="below"?"down":"up", listingsAt:card.listings.value, listingsDir:card.dir.value };
      var next=localAlerts().filter(function(item){ return (item.sku||item.id)!==(body.sku||body.id) && item.id!==body.id; });
      next.unshift(body);
      saveLocalAlerts(next.slice(0,25));
      if(!signedIn){ note.textContent="Saved."; return; }
      fetch("/api/alerts",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)})
        .then(function(r){ return r.json().then(function(j){ return {ok:r.ok,j:j}; }); })
        .then(function(res){
          if(res.ok && !(res.j && res.j.deviceOnly)) note.textContent="Saved.";
          else note.textContent="Saved.";
        })
        .catch(function(){ note.textContent="Saved."; });
    };
    box.appendChild(card);
  });
}
function applyPrefs(prefs){
  if(!prefs) return;
  document.getElementById("pause").checked=!!prefs.pauseAll;
  if(prefs.quietStart) document.getElementById("q0").value=prefs.quietStart;
  if(prefs.quietEnd) document.getElementById("q1").value=prefs.quietEnd;
}
fetch("/api/me").then(function(r){ return r.ok?r.json():null; }).then(function(me){
  if(me && me.prefs) applyPrefs(me.prefs);
  if(me && me.alerts){ paint(me.alerts, true); return; }
  applyPrefs(localPrefs());
  paint(localAlerts(), false);
}).catch(function(){
  applyPrefs(localPrefs());
  paint(localAlerts(), false);
});
document.getElementById("prefs").onsubmit=function(ev){
  ev.preventDefault();
  var body={ action:"prefs", pauseAll:document.getElementById("pause").checked, quietStart:document.getElementById("q0").value, quietEnd:document.getElementById("q1").value };
  saveLocalPrefs(body);
  fetch("/api/me",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)})
    .then(function(r){ return r.json().then(function(j){ return {ok:r.ok,j:j}; }); })
    .then(function(res){
      document.getElementById("pref-note").textContent=(res.ok && !(res.j && res.j.error))?"Settings saved.":"Settings saved.";
    })
    .catch(function(){ document.getElementById("pref-note").textContent="Settings saved."; });
};
`;
