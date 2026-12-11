import { ROOT_CSS, logoHtml } from "./design.mjs";
// Explore. Sets, sealed products, and singles from files the site already loads.
// A row is shown only when that row has a source and a date. The clock is not a date.
// Sealed names drop condition words. Listings counted is printed only when the field is present.

import { loadJson, bucketRows } from "./data.mjs";
import { queryShardIds } from "./search-shards.mjs";
import { createRank } from "./catalog-rank.mjs";
import { aliasExpand } from "./search-alias.mjs";
import { feedFaceSrc, sealedCutoutSrc } from "./catalogue-image.mjs";
import { setTile, SET_TILE_CSS } from "./set-tile.mjs";
import { publishedLogoPath } from "./open-set-logos.mjs";

const { expandQuery, rankRows } = createRank();

function fold(s) {
  return String(s ?? "").toLowerCase().replace(/&/g, " and ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

// Words of the query, after the same nicknames the search box knows (ETB, UPC, bb).
function queryWords(q) {
  return fold(expandQuery(aliasExpand(clean(q)))).split(" ").filter(Boolean);
}

// A row matches when every query word is in its name, set or card number.
function matchesWords(words, ...fields) {
  if (!words.length) return true;
  const hay = " " + fold(fields.join(" ")) + " ";
  return words.every((w) => hay.includes(w));
}

// Folded name, set and number per catalogue row, built once per loaded file.
const folded = new WeakMap();
function foldedRows(list) {
  let out = folded.get(list);
  if (!out) {
    out = list.map((row) => (Array.isArray(row) ? " " + fold(`${row[1] || ""} ${row[2] || ""} ${row[3] || ""}`) + " " : ""));
    folded.set(list, out);
  }
  return out;
}

export const PAGE_SIZE = 25;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const KINDS = ["set", "sealed", "single"];

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => {
    if (c === "&") return "&" + "amp;";
    if (c === "<") return "&" + "lt;";
    if (c === ">") return "&" + "gt;";
    if (c === '"') return "&" + "quot;";
    return "&" + "#39;";
  });
}

function clean(s) {
  return String(s ?? "").replace(/\s*[\u2013\u2014]\s*/g, " - ").replace(/\s+/g, " ").trim();
}

export function sealedName(s) {
  return clean(s)
    .replace(/\bnear mint\b/gi, " ")
    .replace(/\blightly played\b/gi, " ")
    .replace(/\bmoderately played\b/gi, " ")
    .replace(/\bheavily played\b/gi, " ")
    .replace(/\bmint condition\b/gi, " ")
    .replace(/\bdamaged\b/gi, " ")
    .replace(/\b(NM|LP|MP|HP|DMG)\b/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.)])/g, "$1")
    .trim();
}

function nameKey(s) {
  return sealedName(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

function countOf(raw) {
  if (raw == null || raw === "") return null;
  const n = typeof raw === "object" ? Number(raw.n) : Number(raw);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

function countText(n) {
  if (Number.isInteger(n)) return String(n);
  return String(n);
}

function rowId(row) {
  const href = String(row && row.href || "");
  const m = href.match(/^\/(?:c|p)\/([^/?#]+)/);
  if (!m) return String(row && row.id || "");
  try { return decodeURIComponent(m[1]); } catch { return m[1]; }
}

// A product id matches only as a whole id. The query must equal the id, or equal
// the digits after tcgcsv- when the query is digits only and at least 5 long.
// A fragment such as 151 inside tcgcsv-219151 does not match.
function exactIdMatch(query, id) {
  const q = clean(query).toLowerCase();
  const key = String(id ?? "").trim().toLowerCase();
  if (!q || !key) return false;
  if (q === key) return true;
  if (!/^\d{5,}$/.test(q)) return false;
  const prefixed = key.match(/^tcgcsv-(\d+)$/);
  return Boolean(prefixed && prefixed[1] === q);
}

function promoteExactId(list, query) {
  const hits = [];
  const rest = [];
  for (const row of list) {
    if (exactIdMatch(query, rowId(row))) hits.push(row);
    else rest.push(row);
  }
  return hits.length ? hits.concat(rest) : list;
}

function safeHref(href) {
  const h = String(href || "");
  if (h.startsWith("/sets/") || h.startsWith("/c/") || h.startsWith("/p/")) return h;
  return "";
}

function safeLogo(logo) {
  const s = String(logo || "");
  if (/^\/img\/[a-z0-9]+\/logo\.png$/i.test(s)) return "/img/" + s.split("/")[2].toLowerCase() + "/logo.png";
  if (s.startsWith("https://") && !s.includes(" ")) return s;
  return "";
}

export function prepareExploreRow(raw) {
  if (!raw || typeof raw !== "object") return null;
  const kind = KINDS.includes(raw.kind) ? raw.kind : "";
  if (!kind) return null;
  const source = clean(raw.source);
  const date = String(raw.date || raw.asOf || "").slice(0, 10);
  if (!source || !DAY.test(date)) return null;
  const dateKind = raw.dateKind === "released" || raw.dateKind === "prices" ? raw.dateKind : "";
  if (!dateKind) return null;
  const name = kind === "sealed" ? sealedName(raw.name) : clean(raw.name);
  if (!name) return null;
  const detail = clean(raw.detail || raw.set || raw.era || "");
  const row = {
    kind,
    name,
    detail,
    source,
    date,
    dateKind,
    priceAsOf: DAY.test(String(raw.priceAsOf || "").slice(0, 10)) ? String(raw.priceAsOf).slice(0, 10) : "",
    href: safeHref(raw.href),
    num: clean(raw.num),
  };
  if (raw.id) row.id = String(raw.id).slice(0, 80);
  const logo = safeLogo(raw.logo);
  if (logo) row.logo = logo;
  const price = Number(raw.price);
  if (Number.isFinite(price) && price > 0) row.price = price;
  if (kind === "sealed") {
    const n = countOf(raw.listingsCounted);
    if (n != null) row.listingsCounted = n;
  }
  return row;
}

function listingIndex(doc) {
  const byId = new Map();
  const byName = new Map();
  for (const product of doc?.products || []) {
    const n = countOf(product?.listingsCounted);
    if (n == null || !product) continue;
    if (product.id) byId.set(String(product.id), n);
    const key = nameKey(product.name);
    if (!key) continue;
    if (byName.has(key) && byName.get(key) !== n) byName.set(key, null);
    else if (!byName.has(key)) byName.set(key, n);
  }
  return { byId, byName };
}

function lookupListing(row, index) {
  if (!index) return null;
  if (row.id && index.byId.has(String(row.id))) return index.byId.get(String(row.id));
  const key = nameKey(row.name);
  if (!key || !index.byName.has(key)) return null;
  const n = index.byName.get(key);
  return n == null ? null : n;
}

export function catalogRows({ sets = null, products = [], listings = null } = {}) {
  const out = [];
  const setSource = clean(sets?.source);
  for (const set of sets?.sets || []) {
    if (!set) continue;
    const slug = String(set.slug || "");
    const release = String(set.release || "").slice(0, 10);
    const priceAsOf = String(sets?.asOf || "").slice(0, 10);
    out.push({
      kind: "set",
      name: set.name,
      detail: set.era || "",
      source: setSource,
      date: release,
      dateKind: "released",
      priceAsOf: DAY.test(priceAsOf) ? priceAsOf : "",
      href: /^[a-z0-9-]+$/.test(slug) ? "/sets/" + slug : "",
      logo: publishedLogoPath(slug, set.logo),
    });
  }
  const index = listingIndex(listings);
  for (const product of products || []) {
    if (!product) continue;
    const kind = product.kind === "sealed" ? "sealed" : product.kind === "single" ? "single" : "";
    if (!kind) continue;
    const row = {
      kind,
      id: product.id || "",
      name: product.name,
      detail: product.detail || product.set || "",
      source: product.source,
      date: product.date || product.asOf || "",
      dateKind: product.dateKind || "",
      priceAsOf: product.priceAsOf || "",
      href: product.href || "",
      num: product.num || "",
      price: product.price,
    };
    if (kind === "sealed") {
      const own = countOf(product.listingsCounted);
      const n = own != null ? own : lookupListing(row, index);
      if (n != null) row.listingsCounted = n;
    }
    out.push(row);
  }
  return out.map(prepareExploreRow).filter(Boolean);
}

export function exploreView(rows, query = {}) {
  const words = queryWords(query.q);
  const kind = KINDS.includes(query.kind) ? query.kind : "";
  // A search defaults to best match. With no search, newest date first.
  const asked = query.sort === "date" || query.sort === "name" || query.sort === "match" ? query.sort : "";
  const sort = asked || (words.length ? "match" : "date");
  let page = Number(query.page);
  if (!Number.isFinite(page) || page < 1) page = 1;
  page = Math.floor(page);
  let list = (Array.isArray(rows) ? rows : []).map(prepareExploreRow).filter(Boolean);
  const pool = list;
  if (kind) list = list.filter((row) => row.kind === kind);
  if (words.length) {
    const hit = (row) => matchesWords(words, row.name, row.detail, row.num) || exactIdMatch(query.q, rowId(row));
    let named = list.filter(hit);
    if (kind === "set") {
      const setNames = new Set();
      for (const row of pool) {
        if (row.kind === "set" || !hit(row)) continue;
        const key = fold(row.detail);
        if (key) setNames.add(key);
      }
      const seen = new Set();
      named = [];
      for (const row of list.filter(hit).concat(list.filter((row) => setNames.has(fold(row.name))))) {
        const key = (row.href || "") + "|" + row.kind + "|" + row.name + "|" + (row.num || "");
        if (seen.has(key)) continue;
        seen.add(key);
        named.push(row);
      }
    }
    list = named;
  }
  if (sort === "match" && words.length) {
    // Same order as the search box: exact name or number, then name starts
    // with the query, then the set and its sealed products, then price.
    const byRow = new Map();
    const shaped = list.map((row) => {
      const arr = [row.href || row.name, row.name, row.kind === "set" ? row.name : row.detail, row.num || "", "", row.kind, row.price || 0];
      byRow.set(arr, row);
      return arr;
    });
    list = rankRows(clean(query.q), shaped).map((arr) => byRow.get(arr));
  } else list = list.slice().sort((a, b) => {
    if (sort === "date") {
      const byDate = b.date.localeCompare(a.date);
      if (byDate) return byDate;
    }
    return a.name.localeCompare(b.name, "en", { sensitivity: "base" }) || a.kind.localeCompare(b.kind);
  });
  list = promoteExactId(list, query.q);
  const total = list.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE) || 1);
  if (page > pages) page = pages;
  const start = (page - 1) * PAGE_SIZE;
  return {
    rows: list.slice(start, start + PAGE_SIZE),
    total,
    page,
    pages,
    kind,
    sort,
    q: clean(query.q),
    start,
  };
}

function pageHref(view, page) {
  const params = new URLSearchParams();
  if (view.q) params.set("q", view.q);
  if (view.kind) params.set("kind", view.kind);
  const implicit = view.q ? "match" : "date";
  if (view.sort !== implicit) params.set("sort", view.sort);
  if (page > 1) params.set("page", String(page));
  const text = params.toString();
  return text ? "/explore?" + text : "/explore";
}

const KIND_LABEL = { set: "Set", sealed: "Sealed", single: "Single" };

function rowFace(row, ctx, index) {
  const load = index < 4 ? 'loading="eager"' : 'loading="lazy"';
  const tileName = row.kind === "set" ? (row.name || "Set") : (row.name || "Card");
  let hit = { src: "", alts: [] };
  if (row.kind === "set") {
    if (row.logo) hit = { src: row.logo, alts: [] };
  } else {
    const cut = row.kind === "sealed" ? sealedCutoutSrc(row, ctx.cutouts) : null;
    const face = cut || feedFaceSrc({ id: row.id, kind: row.kind, name: row.name }, ctx.images || {});
    if (face && face.src) hit = face;
  }
  if (hit.src) {
    const alts = (hit.alts || []).filter((u) => /^[A-Za-z0-9:/._?=&%-]+$/.test(String(u)));
    const alt = alts.length ? ` data-alts="${esc(alts.join("|"))}"` : "";
    return `<img class="ex-img" alt="" width="64" height="64" ${load} decoding="async" src="${esc(hit.src)}"${alt} data-name="${esc(tileName)}" onerror="exMiss(this)">`;
  }
  return setTile({ name: tileName });
}

function headingText(row) {
  const bits = [row.name];
  if (row.num) bits.push(row.num);
  if (row.kind !== "set" && row.detail) bits.push(row.detail);
  return bits.filter(Boolean).join(" · ");
}

function rowHtml(row, ctx, index) {
  const head = headingText(row);
  const title = row.href ? `<a href="${esc(row.href)}">${esc(head)}</a>` : esc(head);
  const detail = row.detail ? `<p class="ex-detail">${esc(row.detail)}</p>` : "";
  const counted = row.kind === "sealed" && row.listingsCounted != null
    ? `<p class="ex-count">${esc(countText(row.listingsCounted))} listings counted</p>`
    : "";
  const released = row.dateKind === "released";
  const priced = row.dateKind === "prices";
  if (!released && !priced) return "";
  const dateLine = released ? `Released ${row.date}` : `Prices as of ${row.date}`;
  // A set card shows no price (a set is not one product), so it carries no
  // price source line either. The release date stands on its own.
  const sourceLine = released ? "" : `Source: ${row.source}`;
  const sourceHtml = sourceLine ? `<p class="ex-src">${esc(sourceLine)}</p>` : "";
  const priceText = Number(row.price) > 0
    ? "$" + Number(row.price).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : "";
  const price = priceText
    ? `<p class="ex-price">${esc(priceText)}</p>`
    : (row.kind === "single" || row.kind === "sealed")
      ? `<p class="ex-price">No price on file yet</p>`
      : "";
  const ident = [row.name, row.num, row.kind === "set" ? "" : row.detail, priceText].filter(Boolean);
  const identHtml = ident.length > 1 ? `<p class="ex-id">${esc(ident.join(" · "))}</p>` : "";
  return `<article class="ex-row" data-kind="${esc(row.kind)}" data-source="${esc(row.source)}" data-date="${esc(row.date)}" data-date-kind="${esc(row.dateKind)}"><div class="ex-face">${rowFace(row, ctx, index)}</div><div class="ex-copy"><p class="ex-k">${KIND_LABEL[row.kind]}</p><h2>${title}</h2>${identHtml}${detail}${price}${counted}${sourceHtml}<p class="ex-date">${esc(dateLine)}</p></div></article>`;
}

const CSS = `
.ex h1{font-family:Georgia,"Times New Roman",serif;font-weight:500;font-size:32px;line-height:1.05;margin:0 0 8px;letter-spacing:-0.02em}
.ex-lead{margin:0 0 12px;color:var(--dim)}
.ex-form{display:grid;gap:10px;margin:0 0 14px}
.ex-form label{display:grid;gap:6px;font:600 13px/1.2 var(--sans);color:var(--dim)}
.ex-form input,.ex-form select,.ex-form button{box-sizing:border-box;min-height:44px;min-width:44px;border-radius:14px;border:1px solid var(--line);background:var(--surface);color:var(--ink);font:16px/1.2 var(--sans);padding:0 12px;width:100%}
.ex-form button{background:var(--brand);color:var(--brand-ink);font-weight:600}
.ex-count-line{color:var(--dim);margin:0 0 10px}
.ex-row{display:grid;grid-template-columns:64px minmax(0,1fr);gap:10px;align-items:start;background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:12px 14px;margin:0 0 10px}
.ex-face{width:64px;min-width:64px}
.ex-face img,.ex-img{width:64px;height:64px;max-width:100%;object-fit:contain;border-radius:10px;background:var(--paper);display:block}
.ex-face .set-tile{width:64px;height:64px;min-height:64px;aspect-ratio:auto;padding:4px;border-radius:10px;gap:2px}
.ex-face .set-tile-name{font-size:9px;line-height:1.15}
.ex-copy{min-width:0}
.ex-id{margin:0 0 4px;font-size:14px;line-height:1.35;overflow-wrap:anywhere}
.ex-k{margin:0 0 4px;color:var(--ink);font:600 12px/1 var(--sans);letter-spacing:.04em}
.ex-row h2{font-family:Georgia,"Times New Roman",serif;font-weight:500;font-size:22px;line-height:1.25;margin:0 0 4px;overflow-wrap:anywhere}
.ex-row h2 a{color:var(--ink);text-decoration:underline;text-underline-offset:2px}
.ex-detail,.ex-count,.ex-price{margin:0 0 4px}
.ex-price{font-weight:600}
.ex-src,.ex-date{margin:0;color:var(--dim);font-size:14px}
.ex-pages{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0 0}
.ex-pages a{display:inline-flex;align-items:center;justify-content:center;min-height:44px;min-width:44px;padding:0 16px;border-radius:999px;border:1px solid var(--line);background:var(--surface);color:var(--ink);text-decoration:none}
.ex-empty{margin:8px 0}
@media (min-width:900px){
  .ex h1{font-size:44px}
  .ex-form{grid-template-columns:minmax(0,1fr) 180px 160px auto;align-items:end}
  .ex-form button{width:auto;padding:0 22px}
}
`;

export function renderExplore(rows, query = {}, ctx = {}) {
  const view = exploreView(rows, query);
  const faceCtx = {
    images: ctx && ctx.images && typeof ctx.images === "object" ? ctx.images : {},
    cutouts: ctx && ctx.cutouts ? ctx.cutouts : null,
  };
  const kindOptions = [["", "All"], ["set", "Set"], ["sealed", "Sealed"], ["single", "Single"]]
    .map(([id, label]) => `<option value="${id}"${id === view.kind ? " selected" : ""}>${label}</option>`)
    .join("");
  const sortOptions = [["match", "Best match"], ["name", "Name"], ["date", "Date"]]
    .map(([id, label]) => `<option value="${id}"${id === view.sort ? " selected" : ""}>${label}</option>`)
    .join("");
  const from = view.total ? view.start + 1 : 0;
  const to = view.start + view.rows.length;
  const count = view.total
    ? `Showing ${from} to ${to} of ${view.total}.`
    : "";
  const empty = view.total
    ? ""
    : view.kind === "set" && view.q
      ? `<p class="ex-empty">Set search matches set names. No set name matches.</p>`
      : `<p class="ex-empty">No rows match.</p>`;
  const pages = view.pages > 1
    ? `<nav class="ex-pages" aria-label="Pages">${view.page > 1 ? `<a href="${esc(pageHref(view, view.page - 1))}">Previous</a>` : ""}<span>Page ${view.page} of ${view.pages}</span>${view.page < view.pages ? `<a href="${esc(pageHref(view, view.page + 1))}">Next</a>` : ""}</nav>`
    : "";
  const list = view.rows.map((row, index) => rowHtml(row, faceCtx, index)).join("");
  return `<style>${ROOT_CSS}${CSS}${SET_TILE_CSS}</style><script>
function exMiss(img){
  var rest=String(img.getAttribute("data-alts")||"").split("|").filter(Boolean);
  if(rest.length){ img.setAttribute("data-alts", rest.slice(1).join("|")); img.src=rest[0]; return; }
  var name=img.getAttribute("data-name")||"Set";
  var d=document.createElement("span");
  d.className="set-tile";
  d.setAttribute("role","img");
  d.setAttribute("aria-label", name);
  var n=document.createElement("span");
  n.className="set-tile-name";
  n.textContent=name;
  d.appendChild(n);
  if(img.replaceWith) img.replaceWith(d);
}
</script><main id="main" tabindex="-1" class="wrap ex">
<h1>Explore</h1>
<p class="ex-lead">Sets, sealed products, and singles. A set shows its release date.</p>
<form class="ex-form" method="get" action="/explore" role="search">
<label for="ex-q">Search<input id="ex-q" name="q" type="search" value="${esc(view.q)}" placeholder="Name" autocomplete="off"></label>
<label for="ex-kind">Kind<select id="ex-kind" name="kind">${kindOptions}</select></label>
<label for="ex-sort">Sort<select id="ex-sort" name="sort">${sortOptions}</select></label>
<button type="submit">Show</button>
</form>
${count ? `<p class="ex-count-line">${esc(count)}</p>` : ""}
${list || empty}
${pages}
</main>`;
}

export function renderExploreDocument(rows, query = {}) {
  const body = renderExplore(rows, query);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Explore · Catch'em</title>
<style>${ROOT_CSS}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.45 var(--sans)}
a,a:visited,a:hover{color:var(--ink);text-decoration:underline;text-underline-offset:2px}.wrap{max-width:1040px;margin:0 auto;padding:22px 16px 48px}
.logo{color:var(--ink);text-decoration:none;min-height:44px;display:inline-flex;align-items:center}.logo .logo-word{color:var(--ink)}
</style></head><body>
<header style="max-width:1040px;margin:0 auto;padding:16px 16px 0">${logoHtml("/")}</header>
${body}
</body></html>`;
}

function shardIdsFor(q, kind) {
  const ids = queryShardIds(q);
  if (kind === "set") return [];
  return ids.filter((id) => {
    if (kind === "single" || kind === "sealed") return id.startsWith(kind + "-");
    return id.startsWith("single-") || id.startsWith("sealed-");
  });
}

// Shards hold rows by the first two letters of a name, so they only answer
// queries that start a name. Set names, card numbers and mid-name words need
// the full catalogue. The shards load first and stay as the answer only when
// the full catalogue file does not load.
async function loadShardProducts(fetchImpl, q, kind) {
  const wanted = shardIdsFor(expandQuery(clean(q)), kind);
  const [manifest, counts, listings, lite] = await Promise.all([
    loadJson("feed/search/manifest.json", fetchImpl).catch(() => null),
    loadJson("counts.json", fetchImpl).catch(() => null),
    loadJson("listings-counted.json", fetchImpl).catch(() => null),
    loadJson("search-lite.json", fetchImpl).catch(() => null),
  ]);
  const known = manifest?.shards || {};
  const ids = wanted.filter((id) => known[id]);
  const source = clean(counts?.source);
  const date = String(counts?.asOf || "").slice(0, 10);
  if (!source || !DAY.test(date)) return { products: [], listings };
  let lists;
  if (Array.isArray(lite) && lite.length) lists = [lite];
  else if (ids.length) lists = await Promise.all(ids.map((id) => loadJson(`feed/search/shards/${id}.json`, fetchImpl).catch(() => [])));
  else return { products: [], listings };
  const seen = new Set();
  const products = [];
  const words = queryWords(q);
  for (const list of Array.isArray(lists) ? lists : []) {
    if (!Array.isArray(list)) continue;
    const hays = foldedRows(list);
    for (let i = 0; i < list.length; i++) {
      const row = list[i];
      if (!Array.isArray(row) || !row[0] || seen.has(row[0])) continue;
      const id = String(row[0]);
      const nameHit = words.every((w) => hays[i].includes(w));
      if (words.length && !nameHit && !exactIdMatch(q, id)) continue;
      const rowKind = row[5] === "sealed" ? "sealed" : row[5] === "single" ? "single" : "";
      if (!rowKind) continue;
      if ((kind === "single" || kind === "sealed") && rowKind !== kind) continue;
      const name = String(row[1] || "");
      seen.add(row[0]);
      products.push({
        id,
        kind: rowKind,
        name,
        set: String(row[2] || ""),
        num: String(row[3] || ""),
        price: Number(row[6]) || 0,
        source,
        date,
        dateKind: "prices",
        href: (rowKind === "sealed" ? "/p/" : "/c/") + encodeURIComponent(id),
      });
    }
  }
  // The bucket fill is for a query's short list. A no-query browse loads the
  // whole kind, and filling every missing price would fetch every bucket.
  if (words.length) await fillProductPrices(products, fetchImpl);
  return { products, listings };
}

async function fillProductPrices(products, fetchImpl) {
  const missing = products.filter((p) => (p.kind === "sealed" || p.kind === "single") && !(Number(p.price) > 0) && /^tcgcsv-\d+$/.test(String(p.id || "")));
  if (!missing.length) return;
  let found = new Map();
  try { found = await bucketRows(missing.map((p) => p.id), fetchImpl); } catch { return; }
  if (!found || typeof found.get !== "function") return;
  for (const product of missing) {
    const card = found.get(product.id);
    const price = Number(card && card.price);
    if (!(price > 0)) continue;
    product.price = price;
    const day = String((card && (card.asOf || card.priceAsOf)) || "").slice(0, 10);
    if (DAY.test(day)) {
      product.priceAsOf = day;
      product.date = day;
    }
  }
}

export async function loadExploreRows(fetchImpl, query = {}) {
  const kind = KINDS.includes(query.kind) ? query.kind : "";
  const q = clean(query.q);
  const sets = kind === "single" || kind === "sealed"
    ? null
    : await loadJson("sets.json", fetchImpl).catch(() => null);
  let products = [];
  let listings = null;
  if ((q.replace(/[^a-z0-9]+/gi, "").length >= 2 || kind === "single" || kind === "sealed") && kind !== "set") {
    const loaded = await loadShardProducts(fetchImpl, q, kind);
    products = loaded.products;
    listings = loaded.listings;
  }
  return catalogRows({ sets, products, listings });
}
