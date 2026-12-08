import { ROOT_CSS } from "./design.mjs";
// Read-page deep sheet. Every figure comes from the read or a field passed in.
// A missing figure is left out. No invented prices.

import { patternCopy } from "./pattern-track.mjs";
import { sparkSvg, sparkScale } from "./set-spark.mjs";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "\u0026amp;", "<": "\u0026lt;", ">": "\u0026gt;", '"': "\u0026quot;", "'": "\u0026#39;" }[c]));

function money(n) {
  const x = Number(n);
  if (!Number.isFinite(x) || x <= 0) return "";
  return "$" + x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function dayLabel(iso) {
  const s = String(iso || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return "";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${months[Number(s.slice(5, 7)) - 1]} ${Number(s.slice(8, 10))}, ${s.slice(0, 4)}`;
}

export function beatOddsText(beat, sims) {
  const x = Number(beat);
  if (!Number.isFinite(x)) return "";
  const n = Number(sims);
  const runs = Number.isInteger(n) && n > 0 ? n.toLocaleString("en-US") : "";
  if (x <= 0 || x >= 100) {
    if (!runs) return "";
    return x >= 100 ? `${runs} of ${runs} simulated openings` : `0 of ${runs} simulated openings`;
  }
  const rounded = Math.round(x * 10) / 10;
  const pct = (Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)) + "%";
  return runs ? `${pct} of ${runs} simulated openings` : pct;
}

function asPct(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return null;
  const shown = Math.abs(v) <= 1 && v !== 0 ? v * 100 : v;
  return Math.round(shown * 10) / 10;
}

function signedPct(n) {
  const v = asPct(n);
  if (v == null) return "";
  return (v > 0 ? "+" : "") + v + "%";
}

function safeSrc(src) {
  const s = String(src || "").trim();
  if (!s || /["'<>\s]/.test(s)) return "";
  if (s.startsWith("/") && !s.startsWith("//")) return s;
  if (/^https:\/\/(catchemtcg\.com|images\.pokemontcg\.io|tcgplayer-cdn\.tcgplayer\.com)\//.test(s)) return s;
  return "";
}

// "Misty's Psyduck - 193/182" -> "Misty's Psyduck". Display only.
export function cleanTitle(name) {
  return String(name || "").replace(/\s+-\s+[A-Za-z]{0,4}\d+[A-Za-z]?(?:\/[A-Za-z]{0,4}\d+)?\s*$/, "").trim() || String(name || "");
}

function sameName(a, b) {
  const bare = (v) => String(v || "").trim().toLowerCase().replace(/^[^:]{1,12}:\s*/, "");
  const x = String(a || "").trim().toLowerCase();
  const y = String(b || "").trim().toLowerCase();
  return !!x && !!y && (x === y || bare(x) === bare(y));
}

export function patternSentence(read) {
  const rec = read?.receipt && typeof read.receipt === "object" ? read.receipt : null;
  if (!rec) return null;
  const gate = rec.gate && typeof rec.gate === "object" ? rec.gate : rec;
  const name = String(rec.pattern || "").toLowerCase();
  const stage = String(rec.stage || "").toLowerCase();
  if (/stair|slow-climb|slowclimb|sealed-slow/.test(name) && stage !== "confirmed" && stage !== "passed") return null;
  const copy = patternCopy({ rate: asPct(gate.rate), base: asPct(gate.baseRate ?? gate.base), n: gate.n, horizon: gate.horizon, dir: gate.dir, pass: gate.pass });
  if (!copy) return null;
  return {
    text: copy.lead,
    small: copy.small,
    rate: copy.rate,
    base: copy.base,
    era: rec.eraHeld === true || rec.erasHeld === true,
    asOf: String(read.asOf || read.endDate || "").slice(0, 10),
    source: String(read.source || "").trim(),
  };
}

export function priceBits(read) {
  const rows = Array.isArray(read?.prices) ? read.prices : [];
  const tcg = rows.find((row) => row && String(row.source || "").toLowerCase() === "tcgplayer" && Number(row.amount) > 0);
  const ebay = rows.find((row) => row && String(row.source || "").toLowerCase() === "ebay" && Number(row.amount) > 0);
  const sealed = read?.kind === "sealed" || read?.item?.kind === "sealed";
  const out = [];
  if (tcg) {
    const nm = !sealed && /near mint|^nm$/i.test(String(tcg.label || tcg.condition || ""));
    const when = dayLabel(tcg.date);
    out.push(`${nm ? "NM " : ""}${money(tcg.amount)} TCGplayer${when ? `, ${when}` : ""}`);
  }
  if (ebay) {
    const cond = sealed ? "" : String(ebay.label || ebay.condition || "").trim();
    const when = dayLabel(ebay.date);
    const label = sealed ? "Median ask" : "eBay ask";
    out.push(`${label} ${money(ebay.amount)}${cond ? ` (${cond})` : ""}${when ? `, ${when}` : ""}`);
  }
  let gap = "";
  if (tcg && ebay && tcg.date && ebay.date) {
    const diff = Math.round((Number(ebay.amount) - Number(tcg.amount)) * 100) / 100;
    if (diff !== 0) gap = `${sealed ? "Median ask" : "eBay ask"} is ${money(Math.abs(diff))} ${diff > 0 ? "above" : "under"} ${sealed ? "the TCGplayer market" : "the TCGplayer price"}`;
  }
  const ask = out.length > 1 ? out[1] : "";
  return { line: out.join(". "), gap, ask };
}

function chip(text) {
  const s = String(text || "").trim();
  return s ? `<li class="rd-chip">${esc(s)}</li>` : "";
}

function changeChip(label, pct, from, to) {
  const shown = signedPct(pct);
  const a = dayLabel(from);
  const b = dayLabel(to);
  if (!shown || !a || !b) return "";
  return chip(`${label} ${shown}, ${a} to ${b}`);
}

// "1 listing counted", "6 listings counted". Never "1 listings".
export const countedWords = (n) => `${Number(n).toLocaleString("en-US")} ${Number(n) === 1 ? "listing" : "listings"} counted`;
const countTail = (span, pctText, prev, prevDay) => (pctText && prev != null && prevDay ? `, ${span >= 7 ? "7-day" : `${span}-day`} count change ${pctText} (${Number(prev).toLocaleString("en-US")} on ${prevDay})` : "");

function listingsChip(read) {
  const kind = String(read?.readKind || read?.kind || "");
  const rec = read?.receipt && typeof read.receipt === "object" ? read.receipt : {};
  const fromListings = kind === "listings";
  const n = fromListings && Number.isInteger(Number(rec.n))
    ? Number(rec.n)
    : (Number.isInteger(Number(read?.listings)) ? Number(read.listings) : null);
  const day = dayLabel(fromListings ? (rec.date || read?.listingsAsOf) : read?.listingsAsOf);
  if (n == null || !(n > 0) || !day) return "";
  const prev = fromListings ? Number(rec.prev) : NaN;
  const prevDay = fromListings ? dayLabel(rec.prevDate) : "";
  let change = "";
  if (prev > 0 && prevDay) {
    const pct = Math.round(((n - prev) / prev) * 1000) / 10;
    const span = Math.round((Date.parse(rec.date) - Date.parse(rec.prevDate)) / 86400000);
    change = span >= 1 ? countTail(span, `${pct > 0 ? "+" : ""}${pct}%`, prev, prevDay) : "";
  }
  return chip(`${countedWords(n)} on ${day}${change}`);
}

function chipsFor(read, ctx) {
  const bits = [];
  const listed = listingsChip(read);
  if (listed) bits.push(listed);
  const days = Number(read?.windowDays);
  const pct = read?.changePct;
  const from = read?.startDate;
  const to = read?.endDate || read?.asOf;
  if (days === 7) bits.push(changeChip("7-day price", pct, from, to));
  if (days === 30 || Number(read?.change30)) {
    const p = days === 30 ? pct : read.change30;
    bits.push(changeChip("30-day price", p, days === 30 ? from : "", days === 30 ? to : read.asOf));
  }
  if (days >= 360) bits.push(changeChip("1-year price", pct, from, to));
  else if (Number.isFinite(Number(read?.change365))) bits.push(changeChip("1-year price", read.change365, "", read.asOf));
  const rot = ctx.rotation;
  if (rot && (rot.mark || rot.status)) {
    const when = dayLabel(rot.asOf);
    const mark = rot.mark ? `Mark ${rot.mark}` : "";
    const status = rot.status ? String(rot.status) : "";
    const countdown = dayLabel(rot.until) && rot.daysLeft >= 0 ? `, ${rot.daysLeft} days until ${dayLabel(rot.until)}` : "";
    if (when) bits.push(chip([mark, status].filter(Boolean).join(" · ") + `, as of ${when}` + countdown));
  }
  const tags = Array.isArray(read?.tags) ? read.tags.map((tag) => String(tag || "").trim()).filter(Boolean) : [];
  if (tags.length) bits.push(chip(tags.join(" · ")));
  const prices = priceBits(read);
  if (prices.gap) bits.push(chip(prices.gap));
  if (read?.stale === true && dayLabel(read.asOf)) bits.push(chip(`Stale as of ${dayLabel(read.asOf)}`));
  return bits.filter(Boolean).join("");
}

// Rotation, tag and stale chips shared by both paths.
function rotTagChips(read, ctx) {
  const out = [];
  const rot = ctx.rotation;
  if (rot && (rot.mark || rot.status) && dayLabel(rot.asOf)) out.push(chip([rot.mark ? `Mark ${rot.mark}` : "", rot.status || ""].filter(Boolean).join(" · ") + `, as of ${dayLabel(rot.asOf)}`));
  const tags = Array.isArray(read?.tags) ? read.tags.map((tag) => String(tag || "").trim()).filter(Boolean) : [];
  if (tags.length) out.push(chip(tags.join(" · ")));
  if (read?.stale === true && dayLabel(read.asOf)) out.push(chip(`Stale as of ${dayLabel(read.asOf)}`));
  return out;
}

function contextCard(title, row) {
  const text = String(row?.headline || row?.path || "").trim();
  if (!text || /[\u2014\u2013]/.test(text)) return "";
  const when = dayLabel(row.asOf || row.endDate);
  const src = String(row.source || "").trim();
  const note = [src, when].filter(Boolean).join(" · ");
  return `<article class="rd-card"><h3>${esc(title)}</h3><p>${esc(text)}</p>${note ? `<p class="muted">${esc(note)}</p>` : ""}</article>`;
}

// A card photo that does not load becomes a plain tile the same size, never a broken-image icon.
const SIM_IMG_FALLBACK = "this.replaceWith(Object.assign(document.createElement('span'),{className:'rd-ph'}))";
// Facts files carry a card scan as /img/<set>/<number>. That path has no file; the site serves the picture from /data/editor/tcg.
export function scanSrc(src) {
  const m = /^\/img\/([a-z0-9]+)\/([A-Za-z0-9._-]+)$/.exec(String(src || ""));
  return m ? `/data/editor/tcg/${m[1]}/${m[2]}_hires.png` : String(src || "");
}

export function simThumb(src) {
  return `<img alt="" loading="lazy" decoding="async" src="${esc(src)}" width="44" height="62" onerror="${SIM_IMG_FALLBACK}">`;
}

function similarCards(read, reads) {
  const set = read?.set;
  const sealed = read?.kind === "sealed" || read?.item?.kind === "sealed";
  // A sealed read only compares with other sealed products that have a price and a picture. A card never stands in for one.
  const rows = (reads || []).filter((row) => row && row !== read && row.id !== read.id && sameName(row.set, set) && safeSrc(scanSrc(row.image)) && String(row.href || "").startsWith("/")
    && (sealed ? String(row.href).startsWith("/p/") && money(row.price) : String(row.number || "").trim() && !String(row.href).startsWith("/p/")));
  return rows.slice(0, 4).map((row) => {
    const href = String(row.href);
    return `<a class="rd-sim" href="${esc(href)}">${simThumb(safeSrc(scanSrc(row.image)))}<span><b>${esc(cleanTitle(row.name) || (sealed ? "Product" : "Card"))}</b><small>${esc([sealed ? "" : row.number, money(row.price)].filter(Boolean).join(" · "))}</small></span></a>`;
  }).join("");
}

// Facts values are already percents (0.6 means 0.6%).
const pp = (n) => (Number.isFinite(Number(n)) ? (Number(n) > 0 ? "+" : "") + Math.round(Number(n) * 10) / 10 + "%" : "");
const shortDay = (iso) => dayLabel(iso).replace(/, \d{4}$/, "");
const KEY_WORDS = {
  "set_age=under_90d": "set under 90 days old", "set_age=under_1y": "set under 1 year old", "set_age=1_to_3y": "set 1 to 3 years old", "set_age=over_3y": "set over 3 years old",
  "rotation_stage=current": "current era", "rotation_stage=previous": "previous era, still in Standard", "rotation_stage=rotated": "rotated out of Standard", "rotation_stage=older": "older era",
};

function siteBars(copy) {
  if (!copy || !(copy.rate > 0) || !(copy.base > 0)) return "";
  const top = Math.max(copy.rate, copy.base);
  const row = (label, rate, cls) => `<div class="rd-bar ${cls}"><span>${esc(label)}</span><i style="width:${Math.max(4, Math.round((rate / top) * 100))}%"></i></div>`;
  return `<div class="rd-bars" aria-hidden="true">${row("This pattern", copy.rate, "is-pat")}${row("Usual", copy.base, "is-base")}</div>`;
}

function card(title, text, note) {
  const t = String(text || "").trim();
  if (!t || /[\u2014\u2013]/.test(t)) return "";
  return `<article class="rd-card"><h3>${esc(title)}</h3><p>${esc(t)}</p>${note ? `<p class="muted">${esc(note)}</p>` : ""}</article>`;
}

// Facts file (Catchem-data feed/facts/<id>.json). Every line keeps its date.
export function factChips(f, { table = false } = {}) {
  if (!f || typeof f !== "object") return [];
  const out = [];
  const l = f.listings;
  // With the numbers table on the page, listings counted and the price windows live in the table, not in chips.
  if (!table && l && Number.isInteger(l.n) && l.n > 0 && dayLabel(l.date)) {
    let tail = "";
    if (Number.isFinite(l.pct) && dayLabel(l.prevDate) && l.prev != null) tail = countTail(l.span, pp(l.pct), l.prev, shortDay(l.prevDate));
    out.push(chip(`${countedWords(l.n)} on ${shortDay(l.date)}${tail}`));
  }
  const c = f.change || {};
  for (const [label, w] of table ? [] : [["7-day price", c.d7], ["30-day price", c.d30], ["90-day price", c.d90], ["1-year price", c.y1]]) {
    if (w && Number.isFinite(Number(w.pct)) && dayLabel(w.from) && dayLabel(w.to)) out.push(chip(`${label} ${pp(w.pct)}, ${dayLabel(w.from)} to ${dayLabel(w.to)}`));
  }
  const g = f.gap;
  const sealed = f.kind === "sealed" || f.item?.kind === "sealed";
  if (g && g.ebay > 0 && g.tcg > 0 && g.diff && dayLabel(g.ebayDate)) {
    if (sealed) {
      const n = Number(g.ebayCount);
      const mid = Number.isInteger(n) && n >= 1 ? ` Middle price of ${n} eBay listings counted.` : "";
      out.push(chip(`Median ask ${money(g.ebay)}.${mid} TCGplayer market ${money(g.tcg)} (${pp(g.pct)}), ${shortDay(g.ebayDate)}`));
    } else out.push(chip(`eBay ask ${money(g.ebay)} vs TCGplayer ${money(g.tcg)} (${pp(g.pct)}), ${shortDay(g.ebayDate)}`));
  }
  return out.filter(Boolean);
}

function momentumCard(m) {
  const text = `${m.set} ${m.kind} index ${pp(m.pct)}, ${dayLabel(m.from)} to ${dayLabel(m.to)}.`;
  if (!String(text).trim() || /[\u2014\u2013]/.test(text)) return "";
  const svg = sparkSvg(m.series, { from: m.from, to: m.to, pct: m.pct });
  const sc = svg ? sparkScale(m.series, m.from, m.to) : null;
  const lvl = (v) => (Math.round(Number(v) * 10) / 10).toLocaleString("en-US", { maximumFractionDigits: 1 });
  const chart = svg && sc
    ? `<div class="rd-spark-wrap">${svg}<span class="rd-yl rd-yl-t">${esc(lvl(sc.max))}</span> <span class="rd-yl rd-yl-b">${esc(lvl(sc.min))}</span></div><div class="rd-spark-x"><span>${esc(dayLabel(sc.from))}</span> to <span>${esc(dayLabel(sc.to))}</span></div><p class="muted">${esc(`Index level, ${lvl(sc.start)} on ${shortDay(sc.from)} to ${lvl(sc.end)} on ${shortDay(sc.to)}. The labels at the left are the highest and lowest level in the window.`)}</p>`
    : svg;
  const slug = /^[a-z0-9-]+$/.test(String(m.slug || "")) ? m.slug : "";
  const hash = m.kind === "sealed" ? "sealed-chart" : "single-chart";
  const inner = `<h3>Set momentum</h3><p>${esc(text)}</p>${chart}<p class="muted">${esc("Chain-linked TCGplayer market index")}</p>`;
  if (slug) return `<a class="rd-card rd-mom" data-bd="momentum" href="/sets/${slug}#${hash}">${inner}</a>`;
  return `<article class="rd-card" data-bd="momentum">${inner}</article>`;
}

// The move the read is about, as a percent: its own window change, else the 30-day change, else the drop from the high.
export function readMove(read, f) {
  const own = Number(read?.changePct);
  if (read?.changePct != null && read?.changePct !== "" && Number.isFinite(own)) return own;
  const d30 = Number(f?.change?.d30?.pct);
  if (Number.isFinite(d30) && f?.change?.d30) return d30;
  const fh = Number(f?.range?.fromHighPct);
  return Number.isFinite(fh) && f?.range ? fh : null;
}

// A pattern is a group statement about past cases. When its direction is the opposite of what this read says happened, it only confuses, so it stays off the page.
export function patternContradicts(dir, move) {
  if (!Number.isFinite(move) || move === 0) return false;
  const d = String(dir || "up").toLowerCase();
  return (d === "up" && move < 0) || (d === "down" && move > 0);
}

export function factCards(f, read) {
  const none = { range: "", pattern: "", cards: [], similar: "", ordered: "" };
  if (!f || typeof f !== "object") return none;
  const sealed = f.kind === "sealed" || f.item?.kind === "sealed";
  const r = f.range;
  let range = "";
  if (r && r.high && r.low && dayLabel(r.high.date) && dayLabel(r.low.date) && r.high.date !== r.low.date) {
    const seriesHi = seriesHighPoint(read?.chart?.points);
    let high = r.high;
    let daysSinceHigh = r.daysSinceHigh;
    if (seriesHi && Math.abs(seriesHi[1] - Number(r.high.price)) <= 0.02) {
      high = { price: Number(r.high.price), date: seriesHi[0] };
      const nowDay = String(r.now?.date || f.asOf || "").slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(nowDay)) daysSinceHigh = daysBetween(seriesHi[0], nowDay);
    }
    const lines = [
      `High ${money(high.price)} on ${dayLabel(high.date)}. Low ${money(r.low.price)} on ${dayLabel(r.low.date)}.`,
      daysSinceHigh > 0 && Number.isFinite(r.fromHighPct) ? `${daysSinceHigh} ${daysSinceHigh === 1 ? "day" : "days"} since the last high, now ${Math.abs(r.fromHighPct)}% under it.` : (daysSinceHigh === 0 ? "At its high on file tonight." : ""),
      f.rank && f.rank.rank > 0 ? `No. ${f.rank.rank} of ${f.rank.of} by price in ${f.rank.set}.` : "",
    ].filter(Boolean);
    range = `<article class="rd-card" data-bd="range"><h3>${esc(dayLabel(r.from) ? `High and low, ${dayLabel(r.from)} to ${dayLabel(r.now?.date || f.asOf)}` : "High and low")}</h3>${lines.map((x) => `<p>${esc(x)}</p>`).join("")}<p class="muted">${esc(`TCGplayer market, ${dayLabel(r.from)} to ${dayLabel(r.now?.date || f.asOf)}`)}</p></article>`;
  }
  let pattern = "";
  const p = f.pattern;
  const copy = patternContradicts(p?.dir, readMove(read, f)) ? null : patternCopy(p);
  if (copy) {
    const when = (p.keys || []).map((k) => KEY_WORDS[k]).filter(Boolean).join(", ");
    const bits = [copy.small, "A past case counts when the price rose 3% or more and by more than the usual move that day (the middle change of all products). This describes a group, not this product."];
    if (when) bits.push(`Why it matches: ${when}.`);
    if (shortDay(p.asOf)) bits.push(`Our nightly files, ${shortDay(p.asOf)}.`);
    pattern = `<section class="rd-pattern" data-bd="pattern"><h3>Pattern track record</h3><p class="rd-lead">${esc(copy.lead)}</p>${siteBars(copy)}<p class="rd-small">${esc(bits.join(" "))}</p></section>`;
  }
  const byId = {};
  if (range) byId.range = range;
  const m = f.setMomentum;
  if (m && Number.isFinite(m.pct) && dayLabel(m.from)) byId.momentum = momentumCard(m);
  const rb = f.rarityBand;
  if (rb && rb.n > 0) byId.rarity = card("Rarity band", `${rb.n} ${rb.rarity} cards in ${rb.set}: median ${pp(rb.median)} over 30 days, ${rb.up} up, ${rb.down} down.`, `TCGplayer market, ${shortDay(rb.from)} to ${shortDay(rb.to)}`).replace("<article class=\"rd-card\">", "<article class=\"rd-card\" data-bd=\"rarity\">");
  // Artist names stay off the public breakdown lead; the band card remains only when the facts file already carries it.
  const ab = f.artistBand;
  if (ab && ab.n > 0) byId.artist = card("Artist band", `${ab.n} priced cards in this artist band: median ${pp(ab.median)} over 30 days, ${ab.up} up, ${ab.down} down.`, `TCGplayer market, ${shortDay(ab.from)} to ${shortDay(ab.to)}`).replace("<article class=\"rd-card\">", "<article class=\"rd-card\" data-bd=\"artist\">");
  const v = f.variants;
  if (Array.isArray(v) && v.length >= 2) byId.variants = card("Variants", v.map((x) => `${x.name} ${money(x.price)}`).join(" · "), `TCGplayer market, ${dayLabel(v[0].asOf)}`).replace("<article class=\"rd-card\">", "<article class=\"rd-card\" data-bd=\"variants\">");
  const rip = f.rip;
  if (rip && rip.contentsEV > 0 && rip.price > 0) {
    const odds = beatOddsText(rip.beatChance, rip.sims);
    const oddsBit = odds ? ` ${odds} beat the price.` : "";
    byId.rip = card("Rip value", `Expected contents ${money(rip.contentsEV)} vs ${money(rip.price)} sealed (${pp(rip.roiPct)}).${oddsBit}`, `History-based estimate from dated pull rates, ${dayLabel(rip.asOf)}. Not advice`).replace("<article class=\"rd-card\">", "<article class=\"rd-card\" data-bd=\"rip\">");
  }
  const sims = (Array.isArray(f.similar) ? f.similar : []).filter((x) => safeSrc(scanSrc(x.image)) && String(x.href || "").startsWith("/") && (!sealed || (money(x.price) && String(x.href).startsWith("/p/")))).slice(0, 4).map((x) =>
    `<a class="rd-sim" href="${esc(x.href)}">${simThumb(safeSrc(scanSrc(x.image)))}<span><b>${esc(cleanTitle(x.name))}</b><small>${esc([sealed ? "" : x.number, money(x.price)].filter(Boolean).join(" · "))}</small></span></a>`).join("");
  const similar = sims ? `<article class="rd-card" data-bd="similar"><h3>${sealed ? "Similar products" : "Similar cards"} by price in this set</h3><div class="rd-sims">${sims}</div><p class="muted">${esc(`TCGplayer market, ${dayLabel(f.asOf)}`)}</p></article>` : "";
  if (similar) byId.similar = similar;

  // Prefer the breakdown order from Catchem-data when present so each read's panel leads with what matters for that item.
  const preferred = Array.isArray(f.breakdown?.order) ? f.breakdown.order : ["range", "momentum", "rarity", "artist", "variants", "rip", "similar"];
  const seen = new Set();
  const orderedParts = [];
  for (const id of preferred) {
    if (!byId[id] || seen.has(id)) continue;
    seen.add(id);
    orderedParts.push(byId[id]);
  }
  for (const id of Object.keys(byId)) {
    if (seen.has(id)) continue;
    orderedParts.push(byId[id]);
  }
  const cards = orderedParts.filter((html) => html && html !== range && html !== similar);
  return { range, pattern, cards, similar, ordered: orderedParts.join("") };
}

const SHEET_CSS = `<style>${ROOT_CSS}
.read-sheet{display:grid;gap:12px;margin:8px 0 16px}
.rd-line{margin:0 0 4px;font-size:16px;line-height:1.45}.rd-hero{display:flex;gap:16px;align-items:flex-start}
.rd-hero img.rd-face{width:min(240px,70vw);height:auto;min-height:120px;aspect-ratio:63/88;border-radius:18px;background:var(--paper);object-fit:contain;box-shadow:var(--shadow)}
.em-guide{margin:0;flex:none;width:117px;height:142px;display:flex;align-items:flex-end;justify-content:center;overflow:hidden;border-radius:18px;background:var(--paper)}
.em-guide img{width:117px;height:142px;object-fit:contain;background:transparent;display:block}
.rd-logo{height:36px;width:auto;border-radius:8px;background:var(--surface)}
.rd-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin:8px 0}
.rd-fields p{margin:0;display:flex;flex-direction:column;gap:2px;min-height:44px;justify-content:center}
.rd-fields span{font:600 12px/1.2 var(--sans);letter-spacing:.04em;text-transform:uppercase;color:var(--dim)}
.rd-fields b{font:600 15px/1.3 var(--sans);color:var(--ink)}
.rd-meta{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:4px 0}
.rd-chips{display:flex;flex-wrap:wrap;gap:8px;list-style:none;margin:0;padding:0 0 4px}
.rd-chip{flex:0 1 auto;max-width:100%;min-height:44px;box-sizing:border-box;display:inline-flex;align-items:center;padding:8px 14px;border-radius:22px;background:var(--veil);font:600 14px/1.3 var(--sans);overflow-wrap:anywhere}
.rd-pattern h3,.rd-card h3{margin:0 0 6px;font-size:15px}.rd-pattern p,.rd-card p{margin:0 0 6px}
.rd-pattern,.rd-card{padding:14px 16px;border-radius:18px;background:var(--surface);border:1px solid var(--line);box-shadow:var(--shadow)}
.rd-lead{font-weight:650;font-size:16px;line-height:1.35}
.rd-small{font-size:13px;color:var(--dim)}
.rd-bars{display:grid;gap:6px;margin:8px 0 4px;min-height:44px}
.rd-bar{display:grid;grid-template-columns:92px minmax(0,1fr);gap:8px;align-items:center;min-height:18px}
.rd-bar span{font-size:12px;color:var(--dim)}
.rd-bar i{display:block;height:8px;border-radius:999px;background:var(--line)}
.rd-bar.is-pat i{background:var(--up-bg)}
.rd-era{display:inline-flex;align-items:center;min-height:32px;margin-top:8px;padding:0 10px;border-radius:999px;color:var(--accent);background:rgba(217,183,121,.12)}
.rd-cards{display:grid;gap:10px}
.rd-sims{display:flex;flex-direction:column;gap:8px}
.rd-sim{display:flex;gap:8px;align-items:center;min-height:44px;color:inherit;text-decoration:none}
.rd-sim img,.rd-ph{width:44px;height:62px;object-fit:contain;border-radius:8px;background:var(--paper);flex:none}.rd-ph{display:inline-block;border:1px solid var(--line)}
.rd-sim small{display:block;color:var(--dim);font-weight:500;font-size:14px}
a.rd-mom{display:block;color:inherit;text-decoration:none;min-height:44px}
.rd-spark-wrap{position:relative}.rd-spark-wrap .rd-spark{margin-bottom:0}.rd-yl{position:absolute;left:4px;font-size:11px;line-height:1.2;padding:1px 5px;border-radius:6px;background:var(--surface);color:var(--dim);border:1px solid var(--veil)}.rd-yl-t{top:2px}.rd-yl-b{bottom:2px}.rd-spark-x{display:flex;justify-content:space-between;font-size:12px;color:var(--dim);margin:2px 0 6px}
a.rd-mom:focus-visible{outline:2px solid var(--brand);outline-offset:3px}
.rd-spark{display:block;width:100%;height:72px;min-height:72px;max-width:100%;margin:2px 0 8px}
@media(min-width:800px){.rd-cards{grid-template-columns:1fr 1fr}.rd-cards .rd-card[data-bd="similar"]{grid-column:1 / -1}.rd-sims{flex-direction:row;flex-wrap:wrap}}
</style>`;

// Said once on every read: the one-line price lag, the take note and the link to the definitions page.
export const READ_FOOT = `<p class="rd-foot muted" style="margin:12px 0;font-size:13px;line-height:1.45">${esc("TCGplayer market prices are published the day before the date shown. A take is our read of the numbers, not advice.")} <a href="/definitions">What these terms mean</a></p>`;

// ---- The numbers table. One order on every read. A row with no figure is left out, never a hyphen.
export const FEE_RATE = 0.13;
export const NO_VALUE = "-";

function r1(x) { return Math.round(Number(x) * 10) / 10; }
function signedOne(x) { const v = r1(x); return `${v > 0 ? "+" : ""}${v.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`; }

export function feeNoteText(start, end) {
  const a = Number(start);
  const b = Number(end);
  if (!(a > 0) || !(b > 0)) return "";
  const gross = ((b - a) / a) * 100;
  const net = ((b * (1 - FEE_RATE) - a) / a) * 100;
  return `At a ${Math.round(FEE_RATE * 100)}% selling fee the move is ${signedOne(gross)} gross and ${signedOne(net)} net. Fees vary by marketplace.`;
}

// The Nx on a sealed-vs-top headline has to be the two dollar lines. A past ratio stays only when both past prices are on those lines.
export function honestGapHeadline(headline, lines) {
  const times = (num, den) => {
    const n = Number(num) / Number(den);
    if (!(n > 0) || !Number.isFinite(n)) return null;
    return n < 1 ? Math.round(n * 100) / 100 : Math.round(n * 10) / 10;
  };
  const dollars = (line) => [...String(line || "").matchAll(/\$(\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?)/g)].map((m) => Number(String(m[1]).replace(/,/g, "")));
  const h = String(headline || "");
  if (!/costs\s+[\d.]+x/i.test(h)) return h;
  const rows = (Array.isArray(lines) ? lines : []).map(dollars).filter((xs) => xs.length);
  if (rows.length < 2) return h;
  const sealed = rows[0];
  const card = rows[1];
  const sealedNow = sealed.length >= 2 ? sealed[1] : sealed[0];
  const cardNow = card.length >= 2 ? card[1] : card[0];
  const sealedPast = sealed.length >= 2 ? sealed[0] : null;
  const cardPast = card.length >= 2 ? card[0] : null;
  const nowX = times(cardNow, sealedNow);
  if (!(nowX > 0)) return h;
  let out = h.replace(/costs\s+[\d.]+x/i, "costs " + nowX + "x");
  const thenX = sealedPast > 0 && cardPast > 0 ? times(cardPast, sealedPast) : null;
  if (!(thenX > 0)) out = out.replace(/,\s*from\s+[\d.]+x\s+on\s+[^.]*/i, "");
  else out = out.replace(/from\s+[\d.]+x/i, "from " + thenX + "x");
  return out.replace(/\s+\./g, ".").replace(/\.\.+/g, ".");
}

// A "from Mon D to Mon D" line stays only when those dates are this read's window.
export function readWindowLine(line, read) {
  const text = String(line || "");
  const m = text.match(/\b(?:Up|Down)\s+[0-9.,]+%\s+from\s+([A-Z][a-z]{2}\s+\d{1,2})(?:\s+to\s+([A-Z][a-z]{2}\s+\d{1,2}))?/);
  if (!m) return text;
  const label = (iso) => {
    const s = String(iso || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return "";
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return months[Number(s.slice(5, 7)) - 1] + " " + Number(s.slice(8, 10));
  };
  const start = label(read && read.startDate);
  const end = label(read && read.endDate);
  if (!start || !end) return text;
  if (m[1] !== start) return "";
  if (m[2] && m[2] !== end) return "";
  return text;
}

// A facts sentence that names a different high date than this read's series is left out.
export function seriesHighLine(text, read) {
  const line = String(text || "");
  const hi = seriesHighPoint(read?.chart?.points);
  if (!hi || !line) return line;
  const m = line.match(/high(?:[^.]{0,80}?)\b((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2})(?:,\s*\d{4})?/i);
  if (!m) return line;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const short = months[Number(hi[0].slice(5, 7)) - 1] + " " + Number(hi[0].slice(8, 10));
  return m[1] === short ? line : "";
}

function daysBetween(a, b) {
  const x = Date.parse(String(a || "").slice(0, 10));
  const y = Date.parse(String(b || "").slice(0, 10));
  return Number.isFinite(x) && Number.isFinite(y) && y > x ? Math.round((y - x) / 86400000) : 0;
}

// First day of the highest price. A later day at the same price is not a new high.
export function seriesHighPoint(points) {
  let hi = null;
  const pts = [];
  for (const p of points || []) {
    if (!Array.isArray(p)) continue;
    const day = String(p[0] || "").slice(0, 10);
    const val = Number(p[1]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !(val > 0)) continue;
    pts.push([day, val]);
  }
  pts.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  for (const p of pts) if (!hi || p[1] > hi[1]) hi = p;
  return hi;
}

// Dollar points only. A ratio chart (7, 10.3) is not a price, so the end point has to match the read's price.
function dollarSeries(read) {
  const pts = [];
  for (const p of read?.chart?.points || []) {
    if (!Array.isArray(p)) continue;
    const day = String(p[0] || "").slice(0, 10);
    const val = Number(p[1]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !(val > 0)) continue;
    pts.push([day, val]);
  }
  if (pts.length < 2) return null;
  pts.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const end = pts[pts.length - 1];
  const price = Number(read?.toPrice > 0 ? read.toPrice : read?.price);
  const endDate = String(read?.endDate || "").slice(0, 10);
  if (!(price > 0) || Math.abs(end[1] - price) > 0.02) return null;
  if (endDate && end[0] !== endDate) return null;
  return pts;
}

// The read's own dates, when that window has a price. Otherwise the priced window on the facts file.
// A dated window with no start price and no own change is left out. It must not borrow another window.
function pickWindow(read, f) {
  const own = {
    from: String(read?.startDate || "").slice(0, 10),
    to: String(read?.endDate || "").slice(0, 10),
  };
  if (dayLabel(own.from) && dayLabel(own.to) && own.to > own.from) {
    const series = dollarSeries(read);
    let p0 = Number(read?.fromPrice);
    if (!(p0 > 0) && series) {
      const hit = series.find((p) => p[0] === own.from);
      if (hit) p0 = hit[1];
    }
    const tile = read?.tiles?.price;
    if (!(p0 > 0) && tile && String(tile.fromDate || "").slice(0, 10) === own.from && Number(tile.from) > 0) p0 = Number(tile.from);
    let p1 = Number(read?.toPrice);
    if (!(p1 > 0) && series) {
      const end = series[series.length - 1];
      if (end[0] === own.to) p1 = end[1];
    }
    if (!(p1 > 0)) p1 = Number(read?.price);
    const fromPrice = p0 > 0 ? p0 : 0;
    const toPrice = p1 > 0 ? p1 : 0;
    const given = read?.changePct != null && read?.changePct !== "" ? Number(read.changePct) : NaN;
    let pct = null;
    if (fromPrice > 0 && toPrice > 0) pct = ((toPrice - fromPrice) / fromPrice) * 100;
    else if (Number.isFinite(given)) pct = given;
    if ((fromPrice > 0 && toPrice > 0) || Number.isFinite(pct)) {
      const span = daysBetween(own.from, own.to);
      const stored = Number(read?.windowDays) > 0 ? Number(read.windowDays) : 0;
      const days = fromPrice > 0 && toPrice > 0 ? span : (stored || span);
      return { from: own.from, to: own.to, days, p0: fromPrice, p1: toPrice, pct };
    }
    return null;
  }
  const c = f?.change || {};
  for (const key of ["d30", "d90", "d7", "y1"]) {
    const w = c[key];
    if (w && Number.isFinite(Number(w.pct)) && dayLabel(w.from) && dayLabel(w.to)) {
      return { from: String(w.from).slice(0, 10), to: String(w.to).slice(0, 10), days: daysBetween(w.from, w.to), p0: Number(w.p0) > 0 ? Number(w.p0) : 0, p1: Number(w.p1) > 0 ? Number(w.p1) : 0, pct: Number(w.pct) };
    }
  }
  return null;
}

// True when the facts file already has a window with both prices. The card page keeps that window.
export function pricedChange(f) {
  const c = f?.change || {};
  for (const key of ["d30", "d90", "d7", "y1"]) {
    const w = c[key];
    if (w && Number(w.p0) > 0 && Number(w.p1) > 0 && Number.isFinite(Number(w.pct)) && dayLabel(w.from) && dayLabel(w.to)) return true;
  }
  return false;
}

// The lead window stored beside the read (feed/read-synth.json). Copied only when its dates are this read's dates.
export function applyLeadWindow(read, receipt) {
  if (!read || !receipt || typeof receipt !== "object") return read;
  const facts = Array.isArray(receipt.facts) ? receipt.facts : [];
  const trend = facts.find((f) => Array.isArray(f?.nums?.lead?.from) && Array.isArray(f?.nums?.lead?.to));
  const lead = trend?.nums?.lead;
  if (!lead) return read;
  const start = String(lead.from[0] || "").slice(0, 10);
  const end = String(lead.to[0] || "").slice(0, 10);
  const p0 = Number(lead.from[1]);
  const p1 = Number(lead.to[1]);
  if (!(p0 > 0) || !(p1 > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) return read;
  const rs = String(read.startDate || "").slice(0, 10);
  const re = String(read.endDate || "").slice(0, 10);
  if (rs && rs !== start) return read;
  if (re && re !== end) return read;
  const fromPrice = Number(read.fromPrice) > 0 ? Number(read.fromPrice) : p0;
  const toPrice = Number(read.toPrice) > 0 ? Number(read.toPrice) : p1;
  const shown = Math.round(((toPrice - fromPrice) / fromPrice) * 1000) / 10;
  return {
    ...read,
    startDate: rs || start,
    endDate: re || end,
    fromPrice,
    toPrice,
    changePct: shown,
    windowDays: Number(read.windowDays) > 0 ? Number(read.windowDays) : (Number(lead.days) > 0 ? Number(lead.days) : undefined),
  };
}

export function numbersRows(read, f) {
  const it = f?.item || {};
  const sealed = read?.kind === "sealed" || it.kind === "sealed" || f?.kind === "sealed";
  const price = Number(it.price) > 0 ? Number(it.price) : Number(read?.price);
  const priceDay = dayLabel(it.priceAsOf) || dayLabel(read?.endDate) || dayLabel(read?.asOf) || dayLabel(f?.asOf);
  const w = pickWindow(read, f);
  const l = f?.listings;
  let listings = "";
  if (l && Number.isInteger(l.n) && l.n >= 0 && dayLabel(l.date)) {
    listings = `${l.n.toLocaleString("en-US")} on ${dayLabel(l.date)}`;
    if (Number.isFinite(l.pct) && l.prev != null && dayLabel(l.prevDate) && l.span > 0) listings += `. ${l.span}-day count change ${signedOne(l.pct)} (${Number(l.prev).toLocaleString("en-US")} on ${dayLabel(l.prevDate)})`;
  } else if (Number.isInteger(Number(read?.listings)) && Number(read.listings) >= 0 && read?.listings !== "" && read?.listings != null && dayLabel(read?.listingsAsOf)) {
    listings = `${Number(read.listings).toLocaleString("en-US")} on ${dayLabel(read.listingsAsOf)}`;
  }
  const g = f?.gap;
  let median = "";
  if (sealed && g && g.ebay > 0 && dayLabel(g.ebayDate)) {
    const n = Number(g.ebayCount);
    median = `${money(g.ebay)} median eBay ask on ${dayLabel(g.ebayDate)}${Number.isInteger(n) && n >= 1 ? `, middle price of ${n} listings counted` : ""}`;
  }
  const range = f?.range;
  const chart = dayLabel(range?.from) && dayLabel(range?.now?.date) ? `Price history, TCGplayer market, ${dayLabel(range.from)} to ${dayLabel(range.now.date)}` : "";
  const fee = w && w.p0 > 0 && w.p1 > 0 ? feeNoteText(w.p0, w.p1) : "";
  const rows = [
    ["Price", money(price) ? `${money(price)}, TCGplayer market${priceDay ? `, ${priceDay}` : ""}` : ""],
    ["Change", w && Number.isFinite(w.pct) ? signedOne(w.pct) : ""],
    ["Period", w && w.days > 0 ? `${w.days} ${w.days === 1 ? "day" : "days"}` : ""],
    ["Start price", w && w.p0 > 0 ? money(w.p0) : ""],
    ["Start date", w ? dayLabel(w.from) : ""],
    ["Listings counted", listings],
    ["Median", median],
    ["Fee note", fee],
    ["Chart", chart],
  ];
  return rows.filter(([, val]) => val && val !== NO_VALUE);
}

export function numbersTable(read, f, { always = false } = {}) {
  const rows = numbersRows(read, f);
  if (!rows.length) return "";
  if (!always && rows.every(([, val]) => val === NO_VALUE)) return "";
  return `<table class="rd-table" aria-label="The numbers"><tbody>${rows.map(([k, val]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(val)}</td></tr>`).join("")}</tbody></table>`;
}

// The take is one plain sentence.
export function oneSentence(text) {
  const t = String(text || "").trim();
  const m = /^(.+?[.!?])(?=\s+[A-Z]|\s*$)/.exec(t);
  return (m ? m[1] : t).trim();
}

export const TABLE_CSS = `.rd-table{width:100%;border-collapse:collapse;margin:8px 0 12px}.rd-table th{text-align:left;font-weight:600;color:var(--dim);width:9em;padding:8px 12px 8px 0;vertical-align:top;border-top:1px solid var(--line)}.rd-table td{padding:8px 0;vertical-align:top;border-top:1px solid var(--line);overflow-wrap:anywhere}`;

export function readSheet(read, ctx = {}) {
  if (!read || typeof read !== "object") return "";
  const meta = ctx.meta && typeof ctx.meta === "object" ? ctx.meta : {};
  const logo = safeSrc(ctx.logo);
  const facts = ctx.facts && typeof ctx.facts === "object" && ctx.facts.id === read.id ? ctx.facts : null;
  const it = facts?.item || {};
  const number = String(read.number || meta.num || it.number || "").trim();
  const rarity = String(meta.rarity || it.rarity || "").trim();
  const artist = String(meta.artist || it.artist || "").trim();
  // The photo stays on the sheet so it is in the first HTML. The name, price and date show once, in the table (and the page title). Labelled fields sit beside the larger face.
  const faceSrc = safeSrc(read.image);
  const siteMark = !!(faceSrc && (/\/og\.png(?:$|\?)/i.test(faceSrc) || /em-cutout-face/i.test(faceSrc)));
  const face = faceSrc && !siteMark ? faceSrc : "";
  const guide = siteMark ? `<figure class="em-guide"><img src="/img/em/em-cutout-face.png" alt="" width="117" height="142"></figure>` : "";
  const field = (label, value) => (value ? `<p><span>${esc(label)}</span><b>${esc(value)}</b></p>` : "");
  const fields = `${logo ? `<p><span>Set</span><img class="rd-logo" alt="" src="${esc(logo)}" height="36"></p>` : ""}${field("Number", number)}${field("Rarity", rarity)}${field("Artist", artist ? `Illustrated by ${artist}` : "")}`;
  const hero = (face || guide || logo || number || rarity || artist)
    ? `<div class="rd-hero">${face ? `<img class="rd-face" alt="" src="${esc(face)}" width="240" height="336" decoding="async" onerror="this.remove()">` : ""}${guide}<div>${fields ? `<div class="rd-fields">${fields}</div>` : ""}</div></div>`
    : "";
  const fc = factCards(facts || {}, read);
  const bdLine = oneSentence(seriesHighLine(String(facts?.line || facts?.breakdown?.sections?.[0]?.text || "").trim(), read));
  const bdHtml = bdLine && !/[\u2014\u2013]/.test(bdLine) ? `<p class="rd-line">${esc(bdLine)}</p>` : "";
  const bitsAsk = priceBits(read);
  const chipRow = [...(facts ? factChips(facts, { table: true }) : []), bitsAsk.ask ? chip(bitsAsk.ask) : "", bitsAsk.gap ? chip(bitsAsk.gap) : "", ...rotTagChips(read, ctx)].filter(Boolean).join("");
  const chips = chipRow ? `<ul class="rd-chips">${chipRow}</ul>` : "";
  const pattern = patternContradicts(read?.receipt?.gate?.dir ?? read?.receipt?.dir, readMove(read, facts)) ? null : patternSentence(read);
  const patternHtml = (!pattern && fc.pattern) ? fc.pattern : pattern
    ? `<section class="rd-pattern"><h3>Pattern track record</h3><p class="rd-lead">${esc(pattern.text)}</p>${siteBars(pattern)}${pattern.small ? `<p class="rd-small">${esc(pattern.small)}</p>` : ""}${pattern.era ? `<p class="rd-era">Held in every era on file</p>` : ""}${pattern.source || dayLabel(pattern.asOf) ? `<p class="muted">${esc([pattern.source, dayLabel(pattern.asOf)].filter(Boolean).join(" · "))}</p>` : ""}</section>`
    : "";
  const peers = Array.isArray(ctx.reads) ? ctx.reads : [];
  const setName = read.set || meta.set || "";
  const artistName = artist;
  const cards = [
    contextCard("Set momentum", peers.find((row) => (row.readKind === "set" || row.readKind === "breadth") && (sameName(row.set, setName) || sameName(row.name, setName)))),
    contextCard("Rarity band", peers.find((row) => row.readKind === "rarity-band" && (sameName(row.receipt?.set, setName) || sameName(row.name, setName)))),
    contextCard("Artist band", peers.find((row) => row.readKind === "artist-band" && (sameName(row.receipt?.artist, artistName) || sameName(row.name, artistName)))),
    contextCard("Release cycle", peers.find((row) => row.readKind === "release-cycle" && (sameName(row.name, setName) || sameName(row.set, setName)))),
    contextCard("Rip value", peers.find((row) => row.readKind === "rip" && (sameName(row.sku, read.sku) || sameName(row.name, read.name)))),
  ].filter(Boolean).join("");
  const isSealedRead = read?.kind === "sealed" || it.kind === "sealed" || facts?.kind === "sealed";
  const sims = fc.similar ? "" : similarCards(isSealedRead && read?.kind !== "sealed" ? { ...read, kind: "sealed" } : read, peers);
  const have = new Set((fc.cards.join("").match(/<h3>[^<]+<\/h3>/g) || []));
  const peerCards = (cards.match(/<article class="rd-card">[\s\S]*?<\/article>/g) || []).filter((a) => !have.has((a.match(/<h3>[^<]+<\/h3>/) || [""])[0])).join("");
  const bodyCards = fc.ordered || (fc.range + fc.cards.join("") + (fc.similar || ""));
  const all = bodyCards + peerCards + (!fc.similar && sims ? `<article class="rd-card"><h3>${isSealedRead ? "Similar products" : "Similar cards"}</h3><div class="rd-sims">${sims}</div></article>` : "");
  const context = all ? `<div class="rd-cards">${all}</div>` : "";
  if (!hero && !bdHtml && !chips && !patternHtml && !context) return "";
  return `<section class="read-sheet" id="read-sheet" aria-label="Read details">${SHEET_CSS}<style>${TABLE_CSS}</style>${hero}${bdHtml}${numbersTable(read, facts, { always: true })}${chips}${patternHtml}${context}${READ_FOOT}</section>`;
}
