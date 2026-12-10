// Feed views. Rows are shown only when their view field matches.
// This module does not guess a view from a headline or a name.
import { DESIGN_CSS, itemTile, sparkPoints, localImageUrl } from "./design.mjs";
import { allowedImageUrl } from "./brand.mjs";
import { tcgPid, noPublicCardPhoto } from "./catalogue-image.mjs";
import { learningListCard, readSlug, cardChipsHtml } from "./read-shape.mjs";
import { pathwayLabel } from "./read-pathway.mjs";
import { splitReadHeadline } from "./display-name.mjs";

export const SWITCH_VIEWS = [
  ["top", "Top", "/feed?v=top"],
  ["facts", "Facts", "/feed?v=facts"],
  ["movers", "Movers", "/feed?v=movers"],
  ["reads", "Reads", "/feed?v=reads"],
  ["learning", "Learning", "/feed?v=learning"],
  ["patterns", "Quiet patterns", "/feed?v=patterns"],
  ["releases", "Releases", "/feed?v=releases"],
  ["news", "News", "/feed?v=news"],
  ["mine", "Mine", "/feed/mine"],
];

export const CONTENT_VIEWS = ["facts", "movers", "reads", "learning", "patterns", "releases", "news"];

// Old /feed/s/<section> and ?f= values. Closest view, not a new name.
export const SECTION_REDIRECT = {
  today: "/feed?v=top",
  watches: "/feed/mine",
  cooks: "/feed?v=reads",
  movers: "/feed?v=movers",
  tracked: "/feed/mine",
};

export const FILTER_REDIRECT = {
  prices: "/feed?v=movers",
  sealed: "/feed?v=top",
  set: "/feed?v=top",
  signals: "/feed?v=movers",
  news: "/feed?v=news",
  pokemon: "/feed?v=facts",
  wave: "/feed?v=news",
  flagged: "/feed?v=reads",
  dive: "/feed?v=reads",
  conditions: "/feed?v=top",
  setshare: "/feed?v=facts",
  mktmove: "/feed?v=movers",
  still: "/feed?v=patterns",
  volume: "/feed?v=top",
  quiet: "/feed?v=patterns",
  mix: "/feed?v=top",
  soldflat: "/feed?v=top",
  solddown: "/feed?v=top",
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

export function canonicalView(value) {
  const id = String(value || "").trim();
  if (SWITCH_VIEWS.some((row) => row[0] === id)) return id;
  return "top";
}

export function isContentView(value) {
  return CONTENT_VIEWS.includes(String(value || ""));
}

export function feedRedirect(pathname, filter) {
  const path = String(pathname || "");
  if (path.startsWith("/feed/s/")) {
    const section = decodeURIComponent(path.slice("/feed/s/".length)).split("/")[0];
    return SECTION_REDIRECT[section] || "/feed?v=top";
  }
  if (path === "/feed") {
    const f = filter == null ? "" : String(filter);
    if (!f) return "";
    return FILTER_REDIRECT[f] || "/feed?v=top";
  }
  return "";
}

export function visibleViews(viewsDoc) {
  const views = viewsDoc && typeof viewsDoc === "object" ? viewsDoc : {};
  return SWITCH_VIEWS.filter(([id]) => {
    const row = views[id];
    if (row && row.ship === false) return false;
    // A view with a known count of zero gets no pill. Top and Mine
    // always stay: Top is the board itself and Mine is the reader's
    // own shelf, empty or not.
    if (id !== "top" && id !== "mine" && row && Number.isFinite(Number(row.count)) && Number(row.count) === 0) return false;
    return true;
  });
}

// A learning row is a row that is itself a lesson: stamped with the
// learning view, a learning kind, or the lesson flag. A price or
// market read is never a learning row just because it can be shaped
// into one; the Learning view must not present other views' reads
// under its label.
export function isLearningRow(row) {
  if (!row || typeof row !== "object") return false;
  return row.view === "learning" || row.kind === "learning" || row.readKind === "learning" || row.lesson === true;
}

export function rowsForView(rows, viewId) {
  const id = canonicalView(viewId);
  const list = Array.isArray(rows) ? rows.filter((row) => row && typeof row === "object") : [];
  if (id === "top" || id === "mine") return list;
  if (id === "learning") return list.filter((row) => isLearningRow(row));
  return list.filter((row) => row.view === id);
}

function dayOf(value) {
  const m = String(value || "").match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : "";
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function spokenDay(value) {
  const raw = String(value || "").trim();
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!iso) return raw;
  return MONTHS[Number(iso[2]) - 1] + " " + Number(iso[3]);
}

function normLine(value) {
  return String(value || "").replace(/\s+/g, " ").trim().replace(/\.+$/, "").toLowerCase();
}

function sameLine(a, b) {
  const x = normLine(a);
  const y = normLine(b);
  return !!(x && y && x === y);
}

// "Dec 2, Dec 2" is one date said twice. The first copy stays.
function collapseDates(text) {
  return String(text || "").replace(/(\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2}(?:,\s+\d{4})?)(?:,\s+\1\b)+/gi, "$1");
}

function joinMeta(parts) {
  const out = [];
  for (const part of parts) {
    const bit = collapseDates(String(part || "").trim());
    if (!bit) continue;
    const prev = out[out.length - 1] || "";
    if (prev && (sameLine(prev, bit) || prev.endsWith(bit) || prev.includes(bit))) continue;
    out.push(bit);
  }
  return collapseDates(out.join(", "));
}

function oneLine(row, title) {
  const candidates = [row && row.summary, row && row.sentence, row && row.path];
  for (const raw of candidates) {
    const line = collapseDates(String(raw || "").trim());
    if (!line || sameLine(line, title)) continue;
    return line;
  }
  return "";
}

// A fact or read picture never asks a host for a file it may not have.
// images.pokemontcg.io has no files for me2pt5 and later sets, and a catalogue
// path such as seed/svp-27 is not a pokemontcg set, so a raw URL from the row
// can 404 in the browser. A single card with a TCGplayer product id uses the
// card picture for that id (the same proxy as movers and the home wall). Any
// other pokemontcg file goes through the site image proxy, which tries the
// plain and low-res files and then the TCGplayer photo of the same id.
// TCGplayer product photos, this site's own files and site paths stay as they are.
export function thumbSrc(row) {
  const src = String((row && row.image) || "").trim();
  if (!src) return "";
  const local = localImageUrl(src);
  if (local) return local;
  if (src.startsWith("/") && !src.startsWith("//")) return src;
  let url;
  try {
    url = new URL(src);
  } catch {
    return "";
  }
  if (url.protocol !== "https:") return "";
  if (url.hostname === "catchemtcg.com") return url.href;
  const allowed = allowedImageUrl(src);
  if (!allowed) return "";
  if (url.hostname !== "images.pokemontcg.io") return allowed;
  const sealed = /^\/p\//.test(String(row.href || "")) || row.kind === "sealed";
  const pid = tcgPid(row);
  if (!sealed && pid > 0 && !noPublicCardPhoto(pid)) return "/api/card-img?pid=" + pid;
  const file = url.pathname.match(/^\/([a-z0-9]+)\/([A-Za-z0-9._-]+)$/);
  return file ? "/data/editor/tcg/" + file[1] + "/" + file[2] : "";
}

function thumb(row) {
  const ok = thumbSrc(row);
  if (!ok || /\/og\.png(?:$|\?)/.test(ok)) return "";
  return `<img class="fv-thumb" alt="" width="84" height="116" src="${esc(ok)}">`;
}

function safeHttp(value) {
  const href = String(value || "").trim();
  if (href.startsWith("/") && !href.startsWith("//")) return href;
  try {
    const url = new URL(href);
    if (url.protocol === "https:") return url.href;
  } catch {
    return "";
  }
  return "";
}

function readHref(row) {
  const view = String(row && row.view || "");
  if ((view === "reads" || view === "facts" || view === "patterns") && row && row.id) {
    return "/feed/r/" + encodeURIComponent(readSlug(row));
  }
  const href = safeHttp(row && row.href);
  if (href.startsWith("/")) return href;
  return row && row.id ? "/feed/r/" + encodeURIComponent(readSlug(row)) : "";
}

// A /feed/r/ key can be the read's public slug or its legacy internal id.
// Both resolve to the same row; new links only ever print the slug.
export function findReadRow(rows, key) {
  const want = String(key || "");
  if (!want) return null;
  for (const row of rows || []) {
    if (!row) continue;
    if (String(row.id) === want || String(row.slug || "") === want || readSlug(row) === want) return row;
  }
  return null;
}

export function sparkForTile(points) {
  const list = Array.isArray(points) ? points.slice() : [];
  if (list.length < 2) return [];
  // The file stores key 0 as the newest day. The tile draws oldest to newest.
  return sparkPoints(list.slice().reverse());
}

export function factCard(row) {
  if (!row || row.view !== "facts") return "";
  const title = collapseDates(String(row.headline || row.name || "Fact").trim());
  const href = readHref(row);
  const head = href ? `<h2><a href="${esc(href)}">${esc(title)}</a></h2>` : `<h2>${esc(title)}</h2>`;
  const line = oneLine(row, title);
  const body = line ? `<p>${esc(line)}</p>` : "";
  const src = joinMeta([row.source, spokenDay(row.priceAsOf || row.asOf)]);
  const pic = thumb(row);
  return `<article class="fv-card fact-card" data-row-view="facts">${pic}<div class="fv-copy">${head}${body}${src ? `<p class="fv-src">${esc(src)}</p>` : ""}</div></article>`;
}

// A mover shows the picture on its row when the site can serve it. A single card with no picture on its row
// uses the card picture for its TCGplayer product id, the same one the home wall uses. A sealed product with no
// passed cutout keeps the labelled text box: no studio photo stands in for it.
export function moverImage(row) {
  const own = localImageUrl(row && row.image) || allowedImageUrl(row && row.image);
  if (own) return own;
  const sealed = /^\/p\//.test(String(row && row.href || "")) || (row && row.kind === "sealed");
  const pid = tcgPid(row);
  return !sealed && pid > 0 && !noPublicCardPhoto(pid) ? "/api/card-img?pid=" + pid : "";
}

export function moverCard(row) {
  if (!row || row.view !== "movers") return "";
  const held = row.held === true || row.priceStatus === "checking";
  const pct = Number(row.changePct);
  const days = Number(row.windowDays);
  const chip = !held && Number.isFinite(pct) && Number.isFinite(days) && days > 0;
  const tile = itemTile({
    name: String(row.name || row.headline || "Mover").trim(),
    set: row.set || "",
    number: row.number || "",
    image: moverImage(row),
    href: readHref(row),
    price: held ? null : row.price,
    priceDate: row.priceAsOf || row.asOf || "",
    source: row.source || "TCGplayer market",
    changePct: chip ? pct : null,
    changeWindow: chip ? days + " days" : "",
    spark: held ? [] : sparkForTile(row.spark),
  });
  const note = held ? `<p class="fv-held">Price being checked</p>` : "";
  return `<div class="fv-mover" data-row-view="movers">${note}${tile}</div>`;
}

export function readCard(row) {
  if (!row || row.view !== "reads") return "";
  const raw = collapseDates(String(row.headline || row.name || "Read").trim());
  const parts = splitReadHeadline(raw, row);
  const title = parts ? parts.name : raw;
  const href = readHref(row);
  const head = href ? `<h2><a href="${esc(href)}">${esc(title)}</a></h2>` : `<h2>${esc(title)}</h2>`;
  const setLine = parts ? `<p class="fv-set">${esc(parts.setLine)}</p>` : "";
  const line = parts ? parts.sentence : oneLine(row, title);
  const body = line ? `<p>${esc(line)}</p>` : "";
  const pic = thumb(row);
  const pwAttr = pathwayLabel(row) ? ` data-pathway="1"` : "";
  return `<article class="fv-card" data-row-view="reads"${pwAttr}>${pic}<div class="fv-copy">${cardChipsHtml(row)}${head}${setLine}${body}</div></article>`;
}

export function patternExplainer(row) {
  const pathway = row && row.pathway && typeof row.pathway === "object" ? row.pathway : null;
  const name = String((row && (row.name || row.headline)) || "").trim();
  if (!pathway || !name) return "This row does not name a pattern.";
  return name + " is the pattern on this row.";
}

export function patternCard(row) {
  if (!row || row.view !== "patterns") return "";
  const title = String(row.name || row.headline || "Pattern").trim();
  const href = readHref(row);
  const head = href ? `<h2><a href="${esc(href)}">${esc(title)}</a></h2>` : `<h2>${esc(title)}</h2>`;
  return `<article class="fv-card" data-row-view="patterns">${head}<details class="pat-sheet"><summary>What this pattern is</summary><p>${esc(patternExplainer(row))}</p></details></article>`;
}

export function releaseCard(row) {
  if (!row || row.view !== "releases") return "";
  const title = String(row.name || row.headline || "Release").trim();
  const when = dayOf(row.date || row.release || row.asOf);
  const priced = Number(row.price) > 0;
  const market = priced ? "" : `<p class="fv-src">Market shows once a daily price file has one</p>`;
  const price = priced ? `<p class="fv-src">${esc("$" + Number(row.price).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }))}</p>` : market;
  return `<article class="fv-card" data-row-view="releases"><h2>${esc(title)}</h2>${when ? `<p>${esc(when)}</p>` : ""}${price}</article>`;
}

export function newsCard(row) {
  if (!row || row.view !== "news") return "";
  const title = collapseDates(String(row.headline || row.name || row.title || "News").trim());
  const href = safeHttp(row.href);
  const line = oneLine(row, title);
  const when = spokenDay(row.dayLabel || row.date || row.asOf);
  const source = collapseDates(String(row.source || "").trim());
  const byText = joinMeta([source, when]);
  const by = byText ? `<p class="news-by">${esc(byText)}</p>` : "";
  const blurb = line ? `<p class="news-sum">${esc(line)}</p>` : "";
  const link = href ? `<div class="news-acts"><a class="news-go" href="${esc(href)}">Read at ${esc(source || "the source")}</a></div>` : "";
  const pic = thumb(row);
  return `<article class="fv-card news-card" data-row-view="news">${pic}<div class="fv-copy"><p class="news-kicker"><span class="k">NEWS</span></p><h2>${esc(title)}</h2>${by}${blurb}${link}</div></article>`;
}

const DRAW = {
  facts: factCard,
  movers: moverCard,
  reads: readCard,
  learning: learningListCard,
  patterns: patternCard,
  releases: releaseCard,
  news: newsCard,
};

// What an empty view says. Plain words about what belongs there,
// never a bare nothing. Learning has its own line because its first
// reads are still on the way.
const EMPTY_LINES = {
  learning: "Learning reads teach the numbers behind the prices. The first ones are on the way.",
};

export function viewListHtml(rows, viewId) {
  const draw = DRAW[viewId];
  if (!draw) return "";
  const cards = rowsForView(rows, viewId).map(draw).filter(Boolean);
  const body = cards.length ? cards.join("") : `<p class="fv-empty">${esc(EMPTY_LINES[viewId] || "Nothing in this view tonight.")}</p>`;
  return `<div class="fv-list" data-view="${esc(viewId)}">${body}</div>`;
}

function viewLink(id, label, href, count, current) {
  const on = id === current ? ' aria-current="page"' : "";
  const n = Number.isFinite(count) ? `<span class="fv-n">${esc(String(count))}</span>` : "";
  return `<a class="fv-link" data-feed-view="${esc(id)}" href="${esc(href)}"${on}><span>${esc(label)}</span>${n}</a>`;
}

export function switcherHtml(viewsDoc, active) {
  const current = canonicalView(active);
  const views = viewsDoc && typeof viewsDoc === "object" ? viewsDoc : {};
  const links = visibleViews(views).map(([id, label, href]) => {
    const row = views[id];
    const count = row && Number.isFinite(Number(row.count)) ? Number(row.count) : null;
    return viewLink(id, label, href, count, current);
  }).join("");
  return `<nav class="feed-switch" data-feed-switch="1" aria-label="Feed views"><div class="fv-pills"><div class="fv-scroll">${links}</div></div><div class="fv-rail" aria-label="Feed views">${links}</div></nav>`;
}

export const FEED_VIEW_CSS = `
.feed-switch{margin:8px 0 12px;min-width:0}
.fv-pills{display:flex;gap:8px;align-items:center;position:static;background:transparent;padding:0;max-width:100%}
.fv-scroll{display:flex;flex-wrap:wrap;gap:8px;overflow:visible;min-width:0;flex:1 1 auto}
.fv-link,.fv-custom{min-height:44px;min-width:44px;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 14px;border-radius:999px;border:1px solid var(--line);background:var(--surface);color:var(--ink);text-decoration:none;font:600 14px/1.2 var(--sans);flex:0 0 auto;cursor:pointer}
.fv-link[aria-current="page"]{background:var(--brand);color:var(--brand-ink);border-color:transparent}
.fv-n{color:var(--dim);font:600 13px/1 var(--sans)}
.fv-link[aria-current="page"] .fv-n{color:var(--brand-ink)}
.fv-rail{display:none}
.fv-list{display:grid;gap:12px}
.fv-mover{display:flex;flex-direction:column;gap:8px;min-width:0}
.fv-card{display:flex;gap:12px;align-items:flex-start;background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:14px}
.fv-card[data-pathway]{border-left:6px solid var(--brand)}
.fv-chips{margin:0 0 8px}
.fv-chip{display:inline-block;padding:4px 11px;border-radius:999px;border:1.5px solid var(--ink);background:var(--surface);color:var(--ink);font:700 12.5px/1.3 var(--sans)}
.fv-chip-pw{background:var(--brand);border-color:transparent}
.fv-thumb{width:84px;height:116px;object-fit:contain;border-radius:12px;background:var(--paper);flex:none;box-shadow:0 8px 18px rgba(22,22,22,.12)}
.fv-copy{min-width:0;flex:1 1 auto}
.fv-card h2{margin:0 0 8px;font:600 22px/1.2 var(--display)}
.fv-card h2 a{color:var(--ink);text-decoration:none;min-height:44px;display:inline-flex;align-items:center}
.fv-card p{margin:0 0 8px}
.fv-src,.fv-kicker{color:var(--dim);font:500 14px/1.4 var(--sans)}
.fv-kicker{margin:0 0 6px;font-weight:600}
.fv-held{margin:0 0 8px;color:var(--dim);font:600 15px/1.3 var(--sans)}
.fv-empty{margin:12px 0;color:var(--dim);font:500 16px/1.45 var(--sans)}
.pat-sheet summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font:600 15px/1.3 var(--sans);color:var(--accent)}
@media (min-width:1024px){
  .feed-page{display:grid;grid-template-columns:220px minmax(0,1fr);column-gap:24px;align-items:start}
  .feed-page > *{grid-column:2;min-width:0}
  .feed-page > .feed-switch{grid-column:1;grid-row:1 / span 40}
  .feed-page > link{position:absolute;width:0;height:0;overflow:hidden}
  .fv-pills{display:none}
  .fv-rail{display:flex;flex-direction:column;gap:8px;position:sticky;top:72px}
  .fv-list{grid-template-columns:1fr 1fr}
}
`.trim();

export const FEED_VIEW_STYLE = `<style id="feed-view-css">${DESIGN_CSS}${FEED_VIEW_CSS}</style>`;
