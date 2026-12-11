// One read shape. Numbers come from the read's own fields. A missing figure
// is named and left off. Levels change the words, never the numbers box.
// No streaks, no guilt, no advice.

import { splitReadHeadline } from "./display-name.mjs";
import { pathwayLabel, pathwayLead, kindLabel } from "./read-pathway.mjs";

export const LEVELS = ["beginner", "novice", "advanced"];
export const TEACH_LINE = "Want to learn this? Open Learning, one short lesson at a time, Teach me if you want more.";
export const TYPES = ["move", "grading", "market", "destruction", "lesson"];

const RANGE_RE = /(\d+) cards, from (\$[0-9,]+\.\d{2}) to (\$[0-9,]+\.\d{2})/;

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => {
    if (c === "&") return "&" + "amp;";
    if (c === "<") return "&" + "lt;";
    if (c === ">") return "&" + "gt;";
    if (c === '"') return "&" + "quot;";
    return "&" + "#39;";
  });
}

function one(s) {
  return String(s || "").replace(/\s+/g, " ").trim();
}

function lines(list) {
  return (Array.isArray(list) ? list : []).map(one).filter(Boolean).slice(0, 3);
}

function money(n) {
  const x = Number(n);
  if (!Number.isFinite(x) || !(x > 0)) return "";
  return "$" + x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function intOf(n) {
  const x = Number(n);
  return Number.isInteger(x) && x >= 0 ? x : null;
}

function dayOf(v) {
  const m = String(v || "").match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : "";
}

function spoken(iso) {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return months[Number(m[2]) - 1] + " " + Number(m[3]) + ", " + m[1];
}

function nameOf(row) {
  return one(row && (row.name || row.headline)) || "This read";
}

function isSiteMark(src) {
  const s = String(src || "");
  return /\/og\.png(?:$|\?)/i.test(s) || /em-cutout-face/i.test(s);
}

function isCutout(src) {
  const s = String(src || "").trim();
  if (!s || /\/og\.png(?:$|\?)/.test(s) || /em-cutout-face/i.test(s)) return "";
  if (s.startsWith("/") && !s.startsWith("//")) return s;
  try {
    const url = new URL(s);
    if (url.protocol === "https:") return url.href;
  } catch {
    return "";
  }
  return "";
}

function rangeOf(row) {
  const m = String(row && row.headline || "").match(RANGE_RE);
  if (!m) return null;
  return { n: m[1], low: m[2], high: m[3] };
}

function printingSpread(row) {
  return !!(row && (row.deep === "printings" || rangeOf(row)));
}

// A percent is shown only when the read's own headline states that same percent.
// A printing spread's changePct is the high divided by the low, not a move.
function statedPct(row) {
  if (!row || printingSpread(row)) return null;
  const text = String(row.headline || row.path || "");
  const m = text.match(/\b(Up|Down)\s+(\d+(?:\.\d+)?)%/i);
  if (!m) return null;
  const n = Number(m[2]);
  const field = Number(row.changePct);
  if (!Number.isFinite(n) || !Number.isFinite(field)) return null;
  if (Math.abs(Math.abs(field) - n) > 0.2) return null;
  const dir = m[1].toLowerCase() === "down" ? "Down" : "Up";
  return { dir, n };
}

function gradingOf(row) {
  const g = row && row.grading;
  if (!g || typeof g !== "object") return null;
  const raw = money(g.raw);
  const psa9 = money(g.psa9);
  const psa10 = money(g.psa10);
  if (!raw || !psa9 || !psa10) return null;
  return {
    raw,
    psa9,
    psa10,
    gem: Number.isFinite(Number(g.gemRate)) ? Number(g.gemRate) : null,
    pop: intOf(g.pop),
    fee: money(g.fee),
    breakEven: money(g.breakEven),
    source: one(g.source),
  };
}

function destructionOf(row) {
  const d = row && row.destruction;
  if (!d || typeof d !== "object") return null;
  const graded = intOf(d.graded);
  const pulled = intOf(d.pulled);
  const packs = Number(d.packsPerPull);
  const floor = money(d.floor);
  const average = money(d.average);
  const ceiling = money(d.ceiling);
  if (graded == null || pulled == null || !(packs > 0) || !floor || !average || !ceiling) return null;
  const rate = Number(d.gradingRate);
  return {
    graded,
    pulled,
    packs,
    floor,
    average,
    ceiling,
    rate: Number.isFinite(rate) ? rate : null,
  };
}

function marketOf(row) {
  const r = row && row.receipt;
  if (!r) return null;
  const priced = intOf(r.priced);
  const up = intOf(r.up);
  const down = intOf(r.down);
  const flat = intOf(r.flat);
  if (priced == null || up == null || down == null || flat == null) return null;
  const mid = r.mid == null ? null : intOf(r.mid);
  const unread = r.unread == null ? null : intOf(r.unread);
  if ((r.mid != null && mid == null) || (r.unread != null && unread == null)) return null;
  let named = up + down + flat + (mid || 0) + (unread || 0);
  const rest = priced - named;
  if (rest < 0) return { broken: true, priced, named };
  return { priced, up, down, flat, mid, unread, rest, start: dayOf(r.start), end: dayOf(r.end) };
}

// The split of a receipt as shares, for the distribution face on
// aggregate reads (a group of cards, no single product picture). Two
// shapes: the full market receipt (up / down / barely moved, plus the
// middle band when it is on the receipt), drawn as shares of the
// counted total; or an up/down-only receipt, drawn as a split of the
// counted moves and captioned that way. A percent is always shown.
function distOf(row) {
  const seg = (n, total, label, color) => ({ n, label, color, pct: Math.round((n / total) * 1000) / 10 });
  const m = marketOf(row);
  if (m && !m.broken && m.priced > 0) {
    const segs = [
      seg(m.up, m.priced, "Up", "#0B7A43"),
      seg(m.down, m.priced, "Down", "#C2261D"),
      seg(m.flat, m.priced, "Barely moved", "#FFD23F"),
    ];
    if (m.mid) segs.push(seg(m.mid, m.priced, "In the middle", "#161616"));
    return { segs: segs.filter((s) => s.n > 0), total: m.priced, movesOnly: false };
  }
  const r = row && row.receipt;
  if (r) {
    const up = intOf(r.up);
    const down = intOf(r.down);
    if (up != null && down != null && up + down > 0) {
      const total = up + down;
      const segs = [seg(up, total, "Up", "#0B7A43"), seg(down, total, "Down", "#C2261D")].filter((s) => s.n > 0);
      return { segs, total, movesOnly: true };
    }
  }
  return null;
}

// The top movers a breadth read carries (added by the generator):
// each with its own picture and percent move. At most three show.
function moversOf(row) {
  const list = row && Array.isArray(row.movers) ? row.movers : [];
  const out = [];
  for (const m of list) {
    if (!m || typeof m !== "object") continue;
    const image = isCutout(m.image);
    const pct = Number(m.pctChange);
    if (!image || !Number.isFinite(pct)) continue;
    out.push({ name: one(m.name) || "Mover", image, pct });
    if (out.length === 3) break;
  }
  return out;
}

function distHtml(dist, cls) {
  const bars = dist.segs.map((s) => `<i style="width:${s.pct}%;background:${s.color}"></i>`).join("");
  const legend = dist.segs.map((s) => `<li><span class="rs-dist-dot" style="background:${s.color}"></span>${esc(s.label)} ${esc(String(s.pct))}%</li>`).join("");
  const cap = dist.movesOnly ? `<figcaption>of the counted moves</figcaption>` : "";
  return `<figure class="${cls}"><div class="rs-dist-bar">${bars}</div><ul class="rs-dist-legend">${legend}</ul>${cap}</figure>`;
}

function moversHtml(movers) {
  const items = movers.map((m) => {
    const mag = Math.abs(Math.round(Number(m.pct) * 10) / 10);
    const shown = Number.isInteger(mag) ? String(mag) : mag.toFixed(1);
    const dir = m.pct > 0 ? "Up" : m.pct < 0 ? "Down" : "Flat";
    return `<figure><img alt="" src="${esc(m.image)}"><figcaption>${esc(dir + " " + shown + "%")}</figcaption></figure>`;
  }).join("");
  return `<div class="rs-movers">${items}</div>`;
}

// Supply on the read itself: a listings receipt (listings reads), a
// listings object (product style rows), or the tail of the listings
// tile series. When the read carries none of these, the item's own
// listings count fills the cell: the same item-read row the item page
// uses (ctx.item.listings, { n, day } from loadProductListings).
function listingsOf(row, item) {
  const r = row && row.receipt;
  if (r && intOf(r.n) != null && dayOf(r.date)) {
    return { n: intOf(r.n), date: dayOf(r.date) };
  }
  const l = row && row.listings;
  if (l && typeof l === "object" && intOf(l.n) != null && dayOf(l.date)) {
    return { n: intOf(l.n), date: dayOf(l.date) };
  }
  const t = row && row.tiles && row.tiles.listings;
  if (t && Array.isArray(t.spark) && t.spark.length) {
    const n = intOf(t.spark[t.spark.length - 1]);
    const date = dayOf(t.to);
    if (n != null && date) return { n, date };
  }
  const it = item && item.listings;
  if (it && typeof it === "object") {
    const n = intOf(it.n != null ? it.n : it.count);
    const date = dayOf(it.date || it.day);
    if (n != null && date) return { n, date };
  }
  return null;
}

// Real eBay sold stats, only when the read itself carries them, in the
// market depth shape (n comps, a median, a last date). Nothing is
// filled in from listings: the two counts are never merged. When the
// read carries none, the item's own sold stats fill the cell, gated
// the way the item page gates them (market-depth soldStatsReady:
// at least 5 comps, a median, and comp dates), dated by the last comp.
function soldOf(row, item) {
  const s = row && row.sold;
  if (s && typeof s === "object") {
    const n = intOf(s.n != null ? s.n : s.count);
    const date = dayOf(s.date || s.last || s.asOf);
    if (n != null && date) return { n, date, median: money(s.median) };
  }
  const it = item && item.sold;
  if (!it || typeof it !== "object") return null;
  const n = intOf(it.n != null ? it.n : it.count);
  const date = dayOf(it.last || it.date || it.asOf);
  if (n == null || n < 5 || !date || !(Number(it.median) > 0)) return null;
  return { n, date, median: money(it.median) };
}

// Dated series the read carries in its tiles, plus a sold series when
// one is on the read. Each series is drawn scaled to its own range.
function seriesOf(row) {
  const t = (row && row.tiles) || {};
  const clean = (arr) => (Array.isArray(arr) ? arr.map(Number).filter(Number.isFinite) : []);
  const price = clean(t.price && t.price.spark);
  const listings = clean(t.listings && t.listings.spark);
  let sold = clean(t.sold && t.sold.spark);
  if (!sold.length) {
    const daily = row && row.sold && Array.isArray(row.sold.daily) ? row.sold.daily : [];
    sold = daily.map((p) => Number(Array.isArray(p) ? p[1] : NaN)).filter(Number.isFinite);
  }
  return { price, listings, sold };
}

export function learningType(row) {
  if (!row || typeof row !== "object") return "";
  if (gradingOf(row)) return "grading";
  if (destructionOf(row)) return "destruction";
  if (marketOf(row)) return "market";
  if (row.kind === "learning" || row.readKind === "learning" || row.lesson === true) return "lesson";
  if (printingSpread(row) || (Number(row.fromPrice) > 0 && Number(row.toPrice) > 0)) return "move";
  return "";
}

function numbersFor(row) {
  const type = learningType(row);
  if (type === "grading") {
    const g = gradingOf(row);
    return [`Raw ${g.raw}`, `PSA 9 ${g.psa9}`, `PSA 10 ${g.psa10}`];
  }
  if (type === "destruction") {
    const d = destructionOf(row);
    return [`Floor ${d.floor}`, `Average ${d.average}`, `Ceiling ${d.ceiling}`];
  }
  if (type === "market") {
    const m = marketOf(row);
    if (m.broken) {
      return [`The buckets add to ${m.named}, past ${m.priced} counted, so the total is withheld.`];
    }
    const out = [
      `${m.priced} counted`,
      `${m.up} up, ${m.down} down, ${m.flat} barely moved`,
    ];
    const bits = [];
    if (m.mid != null) bits.push(`${m.mid} in the middle band`);
    if (m.unread != null) bits.push(`${m.unread} had no reading`);
    if (m.rest > 0) bits.push(`${m.rest} not in those counts`);
    if (!bits.length) bits.push("Those counts add up to the total.");
    out.push(bits.join(", "));
    return lines(out);
  }
  if (type === "move") {
    const range = rangeOf(row);
    if (range) {
      const out = [`${range.n} cards`, `${range.low} to ${range.high}`];
      const when = spoken(row.asOf);
      if (when) out.push(`TCGplayer market, ${when}`);
      else out.push("A percent is not shown on a price range across cards.");
      return out;
    }
    const from = money(row.fromPrice);
    const to = money(row.toPrice);
    const out = [];
    if (from && to) out.push(`${from} to ${to}`);
    const pct = statedPct(row);
    if (pct) {
      const days = intOf(row.windowDays);
      out.push(days ? `${pct.dir} ${pct.n}% over ${days} days` : `${pct.dir} ${pct.n}%`);
    } else if (row.changePct != null && row.changePct !== "") {
      out.push("The percent on file does not match the headline, so it is left off.");
    }
    const a = spoken(row.startDate);
    const b = spoken(row.endDate || row.asOf);
    if (a && b) out.push(`${a} to ${b}`);
    if (!out.length) out.push("A start price and an end price are not both on this read.");
    return lines(out);
  }
  if (type === "lesson") {
    const price = money(row.price);
    const source = one(row.source) || "the source line is not on this read";
    if (price) return [`${price}`, source, spoken(row.asOf) || "The price date is not on this read."];
    return [`No price is on this lesson.`, source];
  }
  const price = money(row.price);
  if (price) {
    const when = spoken(row.priceAsOf || row.asOf);
    return [when ? `${price} on ${when}` : price, one(row.source) || "The source is not on this read."];
  }
  return ["A price figure is not on this read."];
}

function plainFor(row) {
  let text = one(row && (row.headline || row.path || row.summary));
  if (!text) return "This read has no summary line on it.";
  if (printingSpread(row)) text = text.replace(/\b(?:Up|Down)\s+\d+(?:\.\d+)?%/gi, "").replace(/\s+/g, " ").trim();
  return text.replace(/\.+$/, "") + ".";
}

// The read's own sentence, the same line the article prints as
// "In plain words". The read page uses it as its headline.
export function readPlainSentence(row) {
  return plainFor(row || {});
}

function firstExample(row) {
  const cards = Array.isArray(row && row.lineCards) ? row.lineCards : [];
  for (const card of cards) {
    const text = one(card && card.text);
    if (text) return text;
  }
  const raw = Array.isArray(row && row.lines) ? row.lines : [];
  for (const line of raw) {
    const text = one(line);
    if (text) return text;
  }
  return "";
}

function meaningFor(row, level, nums) {
  const name = nameOf(row);
  const type = learningType(row);
  const lead = nums[0] || "the figure above";
  if (type === "market") {
    if (level === "beginner") return [`${name}: ${lead}.`];
    if (level === "novice") return [`${name}: ${lead}.`, nums[1] || "The up, down, and barely moved counts are the second line."];
    return [`${name}: ${lead}.`, nums[2] || "Anything left out of those counts is named on the third line.", one(row.source) || "The source is on the read."];
  }
  if (type === "grading") {
    const g = gradingOf(row);
    const extra = [];
    if (g.gem != null) extra.push(`Gem rate ${g.gem}.`);
    if (g.pop != null) extra.push(`Pop ${g.pop}.`);
    if (g.fee) extra.push(`Fee ${g.fee}.`);
    if (g.breakEven) extra.push(`Break-even ${g.breakEven} before shipping and selling fees.`);
    if (level === "beginner") return [`${name}: raw, PSA 9, and PSA 10 are the three prices.`];
    if (level === "novice") return [extra[0] || "Gem rate, pop, and fee are not on this read, so they are left off.", g.source || "Graded and pop are shown only when a grade file is on the read."];
    return lines([extra.join(" ") || "Gem rate, pop, and fee are not on this read.", g.source || "No grade source is on this read."]);
  }
  if (type === "destruction") {
    const d = destructionOf(row);
    const rate = d.rate == null ? "A grading rate was not captured, so none is shown." : `Grading rate ${d.rate} is a Catch'em estimate.`;
    if (level === "beginner") return [`${name}: floor, average, and ceiling are the three prices.`];
    if (level === "novice") return [`${d.graded} graded, ${d.pulled} pulled, ${d.packs} packs per pull.`, rate];
    return [`${d.graded} graded, ${d.pulled} pulled, ${d.packs} packs per pull.`, rate, "Shown only because those inputs are on the read."];
  }
  if (type === "lesson") {
    const source = one(row.source) || "A source is not on this read.";
    if (level === "beginner") return ["Prices come from the open market."];
    if (level === "novice") return [`Prices on this read come from ${source}.`];
    return [`Prices on this read come from ${source}.`, "Nothing on this lesson was filled in to make the box look full."];
  }
  if (type === "move" && printingSpread(row)) {
    const rule = row.countRule && typeof row.countRule === "object" ? countRuleLine(row.countRule) : "Cards under $2, or with no rarity label, are not in this count.";
    if (level === "beginner") return [`${name}: ${lead} is a price range, not a percent move.`];
    if (level === "novice") return [`${name}: ${nums[1] || lead}.`, "A percent across different cards is not a move, so it is left off."];
    return [`${name}: ${nums[1] || lead}.`, "A percent across different cards is not a move, so it is left off.", rule];
  }
  if (level === "beginner") return [`${name}: ${lead}.`];
  if (level === "novice") return [`${name}: ${nums.join(" ")}`.trim() || `${name}.`];
  return [`${name}: ${nums.join(" ")}`.trim(), one(row.source) || "The source is not on this read."];
}

function countRuleLine(rule) {
  const left = rule.leftOut && typeof rule.leftOut === "object" ? rule.leftOut : {};
  const bits = Object.keys(left).filter((k) => intOf(left[k]) > 0).map((k) => `${left[k]} ${k}`);
  if (!bits.length) return "Nothing priced tonight was left out of this count.";
  return "Left out: " + bits.join(", ") + ".";
}

// The example is built from the read's own numbers when the read carries no
// example line of its own. A production note about the read is never copy.
function ownExample(row) {
  const nums = lines(numbersFor(row || {})).map((line) => line.replace(/\.+$/, ""));
  if (nums.length) return `Example: ${nums.join(". ")}.`;
  const plain = plainFor(row || {}).replace(/\.+$/, "");
  return plain ? `Example: ${plain}.` : "";
}

function exampleFor(row, level) {
  const sample = firstExample(row);
  const example = sample || ownExample(row);
  if (level === "beginner") {
    return [example];
  }
  if (level === "novice") {
    return [example, one(row.source) || "The source is not on this read."];
  }
  const rule = row && row.countRule ? countRuleLine(row.countRule) : "";
  return lines([example, one(row.source) || "The source is not on this read.", rule]);
}

// The public slug for /feed/r/<slug>: the slug the nightly stamps on the
// read, or the read id with the catalogue code taken out. The internal id
// itself never reaches a public URL.
export function readSlug(row) {
  const stamped = String((row && row.slug) || "").trim();
  if (stamped && !/tcgcsv/i.test(stamped)) return stamped;
  const id = String((row && row.id) || "").trim();
  if (!id) return "";
  return id.replace(/tcgcsv-\d+/gi, "card").replace(/[^a-zA-Z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
}

function recallFor(row, level, nums) {
  const lead = nums[0] || "the first line";
  const name = nameOf(row);
  if (level === "beginner") return `What does "${lead}" count for ${name}?`;
  if (level === "novice") {
    const second = nums[1] || "the next line";
    return `For ${name}, what is different between "${lead}" and "${second}"?`;
  }
  if (printingSpread(row)) return `Why is there no percent next to "${lead}" for ${name}?`;
  if (learningType(row) === "market") return `Which part of the ${name} count is outside the up, down, and barely moved lines, and why is it named?`;
  if (learningType(row) === "destruction") return `Which ${name} figure is a Catch'em estimate, and which prices are the captured floor, average, and ceiling?`;
  if (learningType(row) === "grading") return `Which ${name} prices are on the read, and which grade figures were left off because they were not on file?`;
  return `What would you need on file before adding another number to ${name}?`;
}

// A short plain subject for one numbers line, or "" when the line has
// no plain subject. The recall choices are built from these subjects,
// so a choice never carries a number the read does not.
function subjectFor(line) {
  const s = String(line || "");
  if (/^\$[\d,.]+ to \$[\d,.]+$/.test(s)) return "the price at the start and the price at the end";
  if (/^(Up|Down) [\d.]+%/.test(s)) return "how far the price moved over its window";
  if (/^Raw /.test(s)) return "the raw copy price, before grading";
  if (/^PSA 9 /.test(s)) return "the PSA 9 price";
  if (/^PSA 10 /.test(s)) return "the PSA 10 price";
  if (/^Floor /.test(s)) return "the floor, the lowest the math allows";
  if (/^Average /.test(s)) return "the average, the most likely outcome";
  if (/^Ceiling /.test(s)) return "the ceiling, the highest the math allows";
  if (/^\d[\d,]* counted$/.test(s)) return "the whole count of items priced";
  if (/up, .* down, .* barely moved/.test(s)) return "the split of the count by which way prices moved";
  if (/^\d[\d,]* cards$/.test(s)) return "how many cards are in the range";
  if (/^\$[\d,.]+( on .+)?$/.test(s)) return "the price, with its date";
  return "";
}

const RECALL_DISTRACTORS = [
  "How many listings were counted on eBay",
  "How many copies were sent for grading",
  "How many packs were opened to pull it",
  "The price this time last year",
  "What the item cost when it was new",
];

function rotateBy(text, list) {
  let h = 0;
  const s = String(text || "");
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  const k = list.length ? h % list.length : 0;
  return list.slice(k).concat(list.slice(0, k));
}

// Three tappable answers for the recall question, one of them right.
// The right answer is built from the read's own numbers lines; the
// other two are plain ideas, never numbers the read does not carry.
// No score is kept anywhere. A level whose answer cannot be built
// this way keeps the plain question on its own.
export function recallChoicesFor(row, level, nums) {
  const list = Array.isArray(nums) ? nums : [];
  const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  let right = "";
  if (level === "beginner") {
    const sub = subjectFor(list[0]);
    if (sub) right = cap(sub) + ".";
  } else if (level === "novice") {
    const a = subjectFor(list[0]);
    const b = subjectFor(list[1]);
    if (a && b) right = `One is ${a}, the other is ${b}.`;
  } else {
    const type = learningType(row);
    const q = recallFor(row, level, list);
    if (/no percent/.test(q)) right = "A percent across different cards is not one move, so none is printed.";
    else if (type === "market") right = "The part outside the split lines is named, so the counts still add up to the whole count.";
    else if (type === "destruction") right = "The grading rate is the estimate. The floor, average, and ceiling are the captured figures.";
    else if (type === "grading") right = "The raw, PSA 9, and PSA 10 prices are on the read. Figures that were not on file were left off.";
    else right = "Another dated figure from the same source, on file first.";
  }
  if (!right) return [];
  const pool = RECALL_DISTRACTORS.filter((d) => d + "." !== right);
  const wrong = rotateBy(String((row && row.id) || "") + level, pool).slice(0, 2).map((d) => ({ text: d + ".", ok: false }));
  const choices = [...wrong, { text: right, ok: true }];
  return rotateBy(String((row && row.id) || "") + level + "choices", choices);
}

export function lessonPath(rows, id) {
  const list = (Array.isArray(rows) ? rows : []).filter((row) => row && row.id && learningType(row));
  if (!list.length) return { items: [], index: -1, total: 0, next: null, prev: null };
  let at = list.findIndex((row) => String(row.id) === String(id));
  if (at < 0) at = 0;
  const size = list.length >= 5 ? 5 : list.length >= 3 ? list.length : list.length;
  const width = list.length >= 3 ? Math.min(5, size) : list.length;
  const start = Math.max(0, Math.min(at, list.length - width));
  const items = list.slice(start, start + width);
  const index = items.findIndex((row) => String(row.id) === String(id));
  const next = index >= 0 && index < items.length - 1 ? items[index + 1] : null;
  const prev = index > 0 ? items[index - 1] : null;
  return { items, index, total: items.length, next, prev };
}

const STORY_SHAPES = ["Climb", "Collapse", "Long Flat", "Comeback", "Crowd", "Quiet", "Split", "Anchor", "Season"];

function substanceOf(row) {
  if (!row || typeof row !== "object") return null;
  const plain = one(row.plain);
  const meaning = one(row.meaning);
  const teach = one(row.teach);
  const recallRaw = one(row.recall);
  const recall = recallRaw.endsWith("?") ? recallRaw : "";
  const watch = one(row.watch);
  const story = STORY_SHAPES.includes(row.shape) ? row.shape : "";
  if (!plain && !meaning && !teach && !recall && !watch && !story) return null;
  return { plain, meaning, teach, recall, watch, story };
}

export function shapeRead(row, level = "beginner", ctx = {}) {
  const use = LEVELS.includes(level) ? level : "beginner";
  const nums = lines(numbersFor(row || {}));
  const path = lessonPath(ctx.rows || [], row && row.id);
  const siteMark = isSiteMark(row && row.image);
  const image = siteMark ? "" : isCutout(row && row.image);
  const sub = substanceOf(row);
  return {
    level: use,
    type: learningType(row) || "read",
    image,
    dist: distOf(row || {}),
    movers: moversOf(row || {}),
    siteMark,
    tileName: image || siteMark ? "" : nameOf(row),
    plain: sub && sub.plain ? sub.plain : plainFor(row),
    numbers: nums,
    meaning: sub && sub.meaning ? [sub.meaning] : lines(meaningFor(row || {}, use, nums)),
    example: lines(exampleFor(row || {}, use)),
    teach: sub && sub.teach ? sub.teach : TEACH_LINE,
    recall: sub && sub.recall ? sub.recall : recallFor(row || {}, use, nums),
    recallChoices: sub && sub.recall ? [] : recallChoicesFor(row || {}, use, nums),
    watch: sub && sub.watch ? sub.watch : "",
    story: sub && sub.story ? sub.story : "",
    path,
    id: row && row.id ? String(row.id) : "",
    sku: row && /^tcgcsv-\d+$/.test(String(row.sku || "")) ? String(row.sku) : "",
    name: nameOf(row),
  };
}

function widenName(label, row) {
  const name = String(label || "").trim();
  if (name.length !== 16) return name;
  const bits = [];
  if (row) {
    bits.push(row.headline, row.path, row.name);
    if (Array.isArray(row.lines)) bits.push(...row.lines);
    if (Array.isArray(row.lineCards)) {
      for (const card of row.lineCards) bits.push(card && (card.text || card.title));
    }
  }
  const blob = bits.filter(Boolean).join("\n");
  const re = new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[A-Za-z]{1,12}", "g");
  const hits = blob.match(re) || [];
  if (!hits.length) return name;
  hits.sort((a, b) => a.length - b.length);
  return hits[0];
}

export function readChartHtml(chart, row) {
  const bars = chart && Array.isArray(chart.bars) ? chart.bars : [];
  if (!bars.length) return "";
  const max = Math.max(...bars.map((bar) => Math.abs(Number(bar[1])) || 0), 1);
  const rows = bars.map((bar) => {
    const name = widenName(bar && bar[0], row);
    const v = Number(bar && bar[1]);
    const w = Math.max(2, Math.round((Math.abs(v) / max) * 100));
    const value = Number.isFinite(v) ? String(v) : "";
    return `<div class="rs-bar"><span class="rs-bar-l" title="${esc(name)}">${esc(name)}</span><span class="rs-bar-t"><i style="width:${w}%"></i></span><span class="rs-bar-v">${esc(value)}</span></div>`;
  }).join("");
  const cap = chart.label ? `<figcaption>${esc(String(chart.label))}</figcaption>` : "";
  return `<figure class="rs-chart">${rows}${cap}</figure>`;
}

// Block 1 as a panel that cannot detach: a lead cell with the price
// large and the percent as a real pill carrying its period, then the
// remaining canonical numbers lines, then a two-column grid of
// label-over-value cells (listings counted, eBay sold, source, as of).
// Label over value, never space-between, so phone and desktop read
// identically. Listings counted and eBay sold stay two separate
// cells, always. A cell with no figure on the read or the item says
// "Not on file", the member pages' phrasing; the sold cell follows
// the item pages and is left off when no sold stats exist anywhere.
function numbersPanel(shape, row, item) {
  const source = one(row && row.source);
  const asOf = spoken(row && (row.asOf || row.priceAsOf || row.endDate));
  let leadPrice = "";
  let leadFrom = "";
  let pctHtml = "";
  const rest = [];
  for (const line of shape.numbers) {
    const text = String(line);
    const pct = text.match(/^(Up|Down) ([\d.]+)%( over \d+ days)?$/);
    if (pct && !pctHtml) {
      pctHtml = `<span class="rs-pct ${pct[1] === "Down" ? "down" : "up"}">${esc(text)}</span>`;
      continue;
    }
    if (!leadPrice) {
      const single = text.match(/^(\$[\d,.]+)(?: on .+)?$/);
      const range = text.match(/^(\$[\d,.]+) to (\$[\d,.]+)$/);
      if (single && !rangeOf(row)) {
        leadPrice = single[1];
        continue;
      }
      if (range && learningType(row) === "move" && !rangeOf(row)) {
        leadPrice = range[2];
        leadFrom = range[1];
        continue;
      }
    }
    if (text === source || text === asOf) continue;
    rest.push(text);
  }
  const lead = leadPrice || pctHtml
    ? `<div class="rs-lead">${leadPrice ? `<span class="rs-price">${esc(leadPrice)}</span>` : ""}${leadFrom ? `<span class="rs-lead-from">from ${esc(leadFrom)}</span>` : ""}${pctHtml}</div>`
    : "";
  const list = rest.length ? `<ol class="rs-lines">${rest.map((line) => `<li>${esc(line)}</li>`).join("")}</ol>` : "";
  const cells = [];
  const cell = (k, v) => `<div class="rs-cell"><span class="rs-cell-k">${esc(k)}</span><span class="rs-cell-v">${esc(v)}</span></div>`;
  const l = listingsOf(row, item);
  cells.push(cell("Listings available", l ? `${l.n} on ${spoken(l.date)}` : "Not on file"));
  const s = soldOf(row, item);
  if (s) cells.push(cell("eBay sold", `${s.n} comps counted${s.median ? `, median ${s.median}` : ""}, ${spoken(s.date)}`));
  cells.push(cell("Source", source || "Not on file"));
  cells.push(cell("As of", asOf || "Not on file"));
  return `<section class="rs-block rs-panel"><h2>1 The numbers</h2>${lead}${list}<div class="rs-grid">${cells.join("")}</div></section>`;
}

function sparkPointsAttr(values, w, h, pad) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  const x = (i) => (pad + (i * (w - pad * 2)) / Math.max(1, values.length - 1)).toFixed(1);
  const y = (v) => (span > 0 ? h - pad - ((v - min) / span) * (h - pad * 2) : h / 2).toFixed(1);
  return values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
}

// One chart, three layers: price, listings counted, and eBay sold,
// each toggled by its own button and each scaled to its own range, so
// the shapes can be compared without pretending the units match.
// Price shows first; a layer with no series on the read gets no
// button and no line. The strip only renders when a second layer
// exists beside the price.
export function readStripHtml(row) {
  const s = seriesOf(row);
  if (s.price.length < 2) return "";
  const layers = [{ key: "price", label: "Price", color: "#161616", dash: "", values: s.price, last: money(s.price[s.price.length - 1]) }];
  if (s.listings.length >= 2) layers.push({ key: "listings", label: "Listings available", color: "#FFD23F", dash: "6 4", values: s.listings, last: String(s.listings[s.listings.length - 1]) });
  if (s.sold.length >= 2) layers.push({ key: "sold", label: "eBay sold", color: "#0B7A43", dash: "", values: s.sold, last: String(s.sold[s.sold.length - 1]) });
  if (layers.length < 2) return "";
  const W = 320;
  const H = 96;
  const PAD = 6;
  const lines = layers.map((layer) => {
    const on = layer.key === "price";
    return `<g data-layer-g="${layer.key}"${on ? "" : " hidden"}><polyline points="${sparkPointsAttr(layer.values, W, H, PAD)}" fill="none" stroke="${layer.color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"${layer.dash ? ` stroke-dasharray="${layer.dash}"` : ""} vector-effect="non-scaling-stroke"/></g>`;
  }).join("");
  const buttons = layers.map((layer) => {
    const on = layer.key === "price";
    return `<button type="button" class="rs-layer-btn" data-layer="${layer.key}" aria-pressed="${on ? "true" : "false"}"><span class="rs-swatch" style="background:${layer.color}"></span>${esc(layer.label)}${layer.last ? ` <span class="rs-layer-v">${esc(layer.last)}</span>` : ""}</button>`;
  }).join("");
  const names = layers.map((layer) => layer.label).join(", ");
  return `<figure class="rs-strip"><div class="rs-layer-btns" role="group" aria-label="Chart layers">${buttons}</div><svg class="rs-strip-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${lines}</svg><figcaption>${esc(names)} on one chart. Each line is scaled to its own range, so compare the shapes, not the heights.</figcaption></figure>`;
}

function block(title, body) {
  const items = lines(body).map((line) => `<li>${esc(line)}</li>`).join("");
  return `<section class="rs-block"><h2>${esc(title)}</h2><ol class="rs-lines">${items}</ol></section>`;
}

function face(shape) {
  if (shape.image) {
    return `<img class="rs-face" alt="" src="${esc(shape.image)}" onerror="this.hidden=true;var t=this.nextElementSibling;if(t)t.hidden=false"><div class="rs-tile" hidden>${esc(shape.name)}</div>`;
  }
  if (shape.movers && shape.movers.length) {
    return moversHtml(shape.movers);
  }
  if (shape.dist) {
    return distHtml(shape.dist, "rs-dist");
  }
  if (shape.siteMark) {
    return `<figure class="em-guide"><img src="/img/em/em-cutout-face.png" alt="" width="117" height="142"></figure>`;
  }
  return `<div class="rs-tile">${esc(shape.tileName || shape.name)}</div>`;
}

const SHAPE_CSS = `
.rs-shape{box-sizing:border-box;max-width:100%;overflow-x:hidden;display:flex;flex-direction:column;gap:12px;color:#161616}
.rs-levels{display:flex;gap:0;align-self:stretch;border:1.5px solid #161616;border-radius:999px;overflow:hidden;background:#F7F5F0}
.rs-levels button{flex:1 1 0;min-width:0;min-height:44px;padding:0 8px;border:0;border-radius:0;background:transparent;color:#161616;font:600 14px/1 var(--sans,Inter,sans-serif);cursor:pointer}
.rs-side{display:flex;flex-direction:column;gap:12px;min-width:0}
.rs-main{display:flex;flex-direction:column;gap:12px;min-width:0}
.rs-signals{min-width:0}
@media (min-width:1024px){
.rs-shape{display:grid;grid-template-columns:340px minmax(0,1fr);column-gap:28px;align-items:start}
.rs-levels{grid-column:1/-1}
.rs-pathway{grid-column:1/-1}
.rs-side{grid-column:1;position:sticky;top:72px}
.rs-main{grid-column:2;min-width:0}
.rs-side .rs-face{width:min(320px,100%)}
}
@media (max-width:767px){
.rs-levels{position:sticky;top:56px;z-index:6}
}
.rs-levels button + button{border-left:1.5px solid #161616}
.rs-levels button[aria-pressed="true"]{background:#FFD23F}
.rs-pathway{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0}
.rs-chip{display:inline-block;background:#FFD23F;color:#161616;border-radius:999px;padding:5px 12px;font:700 13px/1.3 var(--sans,Inter,sans-serif)}
.rs-lead{font:600 15px/1.35 var(--sans,Inter,sans-serif)}
.rs-face{display:block;width:min(320px,92%);height:auto;background:transparent;object-fit:contain}
.em-guide{margin:0;width:117px;height:142px;display:flex;align-items:flex-end;justify-content:center;overflow:hidden;border-radius:18px;background:#F7F5F0}
.em-guide img{width:117px;height:142px;object-fit:contain;background:transparent;display:block}
.rs-tile{box-sizing:border-box;width:min(220px,100%);min-height:120px;display:flex;align-items:center;justify-content:center;text-align:center;padding:16px;border-radius:16px;background:#FFD23F;color:#161616;font:700 18px/1.2 var(--sans,Inter,sans-serif)}
.rs-dist{margin:0;width:min(320px,100%)}
.rs-dist-bar{display:flex;height:18px;border-radius:999px;overflow:hidden;background:#F7F5F0}
.rs-dist-bar i{display:block;height:100%}
.rs-dist-legend{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:2px;font:600 13px/1.35 var(--sans,Inter,sans-serif)}
.rs-dist-dot{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px}
.rs-dist figcaption{margin:6px 0 0;font:500 13px/1.35 var(--sans,Inter,sans-serif)}
.rs-movers{display:flex;gap:8px;width:min(320px,100%)}
.rs-movers figure{margin:0;flex:1 1 0;min-width:0}
.rs-movers img{width:100%;height:auto;display:block;border-radius:10px;background:transparent}
.rs-movers figcaption{text-align:center;font:700 13px/1.3 var(--sans,Inter,sans-serif);font-variant-numeric:tabular-nums;margin-top:4px}
.rs-plain,.rs-teach,.rs-recall,.rs-pos{margin:0;overflow-wrap:anywhere;max-width:100%}
.rs-k{font-weight:700}
.rs-block{background:#F7F5F0;border-radius:14px;padding:12px 14px;min-width:0}
.rs-block h2{margin:0 0 6px;font:700 16px/1.3 var(--sans,Inter,sans-serif)}
.rs-lines{margin:0;padding-left:1.2em;overflow-wrap:anywhere;max-width:100%}
.rs-lines li{margin:0 0 4px;white-space:normal}
.rs-chart{margin:0;min-width:0}
.rs-bar{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(48px,1fr) auto;gap:8px;align-items:start;margin:0 0 6px}
.rs-bar-l{min-width:0;white-space:normal;overflow-wrap:anywhere}
.rs-bar-t{height:10px;margin-top:6px;border-radius:999px;background:#F7F5F0;overflow:hidden}
.rs-bar-t i{display:block;height:100%;background:#FFD23F}
.rs-bar-v{font-variant-numeric:tabular-nums}
.rs-depth[hidden]{display:none}
.rs-panel{background:#FFFFFF;border:1.5px solid #161616;border-radius:16px;padding:14px 16px}
.rs-lead{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin:0 0 8px}
.rs-price{font:700 30px/1.1 var(--sans,Inter,sans-serif);font-variant-numeric:tabular-nums}
.rs-lead-from{font:500 14px/1.3 var(--sans,Inter,sans-serif)}
.rs-pct{display:inline-block;padding:4px 12px;border-radius:999px;font:700 14px/1.3 var(--sans,Inter,sans-serif)}
.rs-pct.up{color:#0B7A43;background:#E2F5EA}
.rs-pct.down{color:#C2261D;background:#FDE7E4}
.rs-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 16px;border-top:1px solid #E4E0D6;margin-top:10px;padding-top:10px}
.rs-cell{display:flex;flex-direction:column;gap:2px;min-width:0}
.rs-cell-k{font:700 12px/1.3 var(--sans,Inter,sans-serif);letter-spacing:.06em;text-transform:uppercase}
.rs-cell-v{font:600 15px/1.4 var(--sans,Inter,sans-serif);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.rs-strip{margin:0;min-width:0;background:#FFFFFF;border:1px solid #E4E0D6;border-radius:16px;padding:12px 14px}
.rs-layer-btns{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 8px}
.rs-layer-btn{min-height:44px;display:inline-flex;align-items:center;gap:8px;padding:0 14px;border-radius:999px;border:1px solid #161616;background:#F7F5F0;color:#161616;font:600 14px/1 var(--sans,Inter,sans-serif);cursor:pointer}
.rs-layer-btn[aria-pressed="true"]{background:#FFD23F;border-color:transparent}
.rs-swatch{width:14px;height:14px;border-radius:4px;flex:none}
.rs-layer-v{font-variant-numeric:tabular-nums;font-weight:700}
.rs-strip-svg{display:block;width:100%;height:96px}
.rs-strip figcaption{margin:8px 0 0;color:#161616;font:500 13px/1.4 var(--sans,Inter,sans-serif)}
.rs-teachstrip{background:#FFD23F;border-radius:14px;padding:12px 14px}
.rs-teachstrip .rs-teach{font:600 15px/1.45 var(--sans,Inter,sans-serif)}
.rs-teachstrip a{color:#161616;text-decoration:underline;text-underline-offset:2px}
.rs-recallbox{display:flex;flex-direction:column;gap:8px}
.rs-choices{display:flex;flex-wrap:wrap;gap:8px}
.rs-choice{min-height:44px;padding:8px 14px;border-radius:14px;border:1.5px solid #161616;background:#F7F5F0;color:#161616;font:600 14px/1.35 var(--sans,Inter,sans-serif);cursor:pointer;text-align:left}
.rs-choice.rs-right{background:#FFD23F;border-color:#161616}
.rs-choice.rs-missed{opacity:.55}
.rs-answer{margin:0;font:600 14px/1.4 var(--sans,Inter,sans-serif)}
.rs-answer[hidden]{display:none}
.rs-path{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.rs-pos{font-weight:700}
.rs-prev,.rs-next,.rs-save button{min-height:44px;padding:0 16px;border-radius:999px;border:0;background:#FFD23F;color:#161616;font:600 15px/1 var(--sans,Inter,sans-serif);text-decoration:none;display:inline-flex;align-items:center;cursor:pointer}
.rs-save{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.rs-save p{margin:0;flex:1 1 100%;overflow-wrap:anywhere}
`.trim();

const SHAPE_JS = `(function(){
  var root=document.getElementById("read-shape");
  if(!root||root.dataset.wired) return;
  root.dataset.wired="1";
  function setLevel(level){
    root.querySelectorAll("[data-level]").forEach(function(b){
      b.setAttribute("aria-pressed", b.getAttribute("data-level")===level ? "true" : "false");
    });
    root.querySelectorAll("[data-for]").forEach(function(el){
      el.hidden = el.getAttribute("data-for")!==level;
    });
  }
  root.addEventListener("click", function(ev){
    var levelBtn=ev.target.closest("[data-level]");
    if(levelBtn && root.contains(levelBtn)){
      setLevel(levelBtn.getAttribute("data-level"));
      return;
    }
    var layerBtn=ev.target.closest("[data-layer]");
    if(layerBtn && root.contains(layerBtn)){
      var strip=layerBtn.closest(".rs-strip");
      if(strip){
        var key=layerBtn.getAttribute("data-layer");
        var g=strip.querySelector('[data-layer-g="'+key+'"]');
        var on=layerBtn.getAttribute("aria-pressed")==="true";
        layerBtn.setAttribute("aria-pressed", on ? "false" : "true");
        if(g) g.hidden=on;
      }
      return;
    }
    var choiceBtn=ev.target.closest("[data-choice]");
    if(choiceBtn && root.contains(choiceBtn)){
      var box=choiceBtn.closest(".rs-recallbox");
      if(box && !box.getAttribute("data-done")){
        box.setAttribute("data-done","1");
        var ok=choiceBtn.getAttribute("data-ok")==="1";
        box.querySelectorAll("[data-choice]").forEach(function(b){
          if(b.getAttribute("data-ok")==="1") b.classList.add("rs-right");
          else if(b===choiceBtn) b.classList.add("rs-missed");
          b.disabled=true;
        });
        var ans=box.querySelector("[data-answer]");
        if(ans){
          ans.hidden=false;
          ans.textContent= ok ? "That is the one." : "Not that one. The yellow one is the one to remember.";
        }
      }
      return;
    }
    var saveBtn=ev.target.closest("[data-return]");
    if(!saveBtn || !root.contains(saveBtn)) return;
    var days=Number(saveBtn.getAttribute("data-return"));
    if(days!==1 && days!==3 && days!==7) return;
    var id=root.getAttribute("data-id")||"";
    var sku=root.getAttribute("data-sku")||"";
    var name=root.getAttribute("data-name")||"";
    var row={id:id, sku:sku, name:name, returnDays:days, savedOn:new Date().toISOString().slice(0,10), href:location.pathname};
    try{
      var cur=JSON.parse(localStorage.getItem("catchem-read-return")||"[]");
      if(!Array.isArray(cur)) cur=[];
      cur=cur.filter(function(r){return r&&r.id!==id;});
      cur.unshift(row);
      localStorage.setItem("catchem-read-return", JSON.stringify(cur.slice(0,50)));
    }catch(e){}
    if(/^tcgcsv-\\d+$/.test(sku)){
      try{
        var hold={id:sku, sku:sku, name:name, kind:"single", qty:1};
        var col=JSON.parse(localStorage.getItem("catchem-collection")||"[]");
        if(!Array.isArray(col)) col=[];
        col=col.filter(function(r){return r&&r.id!==sku;});
        col.unshift(hold);
        localStorage.setItem("catchem-collection", JSON.stringify(col.slice(0,200)));
      }catch(e){}
      fetch("/api/me",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"holding", id:sku, sku:sku, name:name, kind:"single", qty:1})}).catch(function(){});
    }
    var note=root.querySelector("[data-save-note]");
    if(note) note.textContent="Saved. Come back in "+days+" day"+(days===1?"":"s")+".";
  });
})();`;

export function renderReadShape(row, ctx = {}) {
  const byLevel = {};
  for (const level of LEVELS) byLevel[level] = shapeRead(row, level, ctx);
  const base = byLevel.beginner;
  const numbersKey = base.numbers.join("\n");
  for (const level of LEVELS) {
    if (byLevel[level].numbers.join("\n") !== numbersKey) {
      throw new Error("numbers box changed across levels");
    }
  }
  const path = base.path;
  const pos = path.total > 0 && path.index >= 0 ? `Read ${path.index + 1} of ${path.total}` : "";
  const next = path.next && path.next.id
    ? `<a class="rs-next" href="/feed/r/${encodeURIComponent(readSlug(path.next))}">Next read</a>`
    : `<a class="rs-next" href="/feed?v=learning">Next read</a>`;
  const prev = path.prev && path.prev.id
    ? `<a class="rs-prev" href="/feed/r/${encodeURIComponent(readSlug(path.prev))}">Previous read</a>`
    : `<a class="rs-prev" href="/feed">Previous read</a>`;
  const teach = `<div class="rs-teachstrip"><p class="rs-teach"><a href="/feed?v=learning">Want to learn this? Open Learning, one short lesson at a time,</a> <a href="${path.next && path.next.id ? "/feed/r/" + encodeURIComponent(readSlug(path.next)) : "/feed?v=learning"}">Teach me</a> if you want more.</p></div>`;
  const lesson = base.teach && base.teach !== TEACH_LINE
    ? `<section class="rs-block"><h2>The lesson</h2><p class="rs-lesson">${esc(base.teach)}</p></section>`
    : "";
  const watch = base.watch
    ? `<section class="rs-block"><h2>What to watch</h2><p class="rs-watch">${esc(base.watch)}</p></section>`
    : "";
  const story = base.story
    ? `<p class="rs-story"><span class="rs-chip">${esc(base.story)}</span></p>`
    : "";
  // The visible sentence, links included, must still read as TEACH_LINE.
  const depths = LEVELS.map((level) => {
    const shape = byLevel[level];
    return `<div class="rs-depth" data-for="${level}"${level === "beginner" ? "" : " hidden"}>${block("2 What this means", shape.meaning)}${block("3 The example", shape.example)}</div>`;
  }).join("");
  const recalls = LEVELS.map((level) => {
    const shape = byLevel[level];
    const choices = (shape.recallChoices || []).length
      ? `<div class="rs-choices" role="group" aria-label="Recall choices">${shape.recallChoices.map((c) => `<button type="button" class="rs-choice" data-choice data-ok="${c.ok ? "1" : "0"}">${esc(c.text)}</button>`).join("")}</div><p class="rs-answer" data-answer hidden></p>`
      : "";
    return `<div class="rs-recallbox" data-for="${level}"${level === "beginner" ? "" : " hidden"}><p class="rs-recall">${esc(shape.recall)}</p>${choices}</div>`;
  }).join("");
  const pwLabel = pathwayLabel(row);
  const pwHtml = pwLabel ? `<p class="rs-pathway"><span class="rs-chip">${esc(pwLabel)}</span><span class="rs-lead">${esc(pathwayLead(row))}</span></p>` : "";
  const switches = LEVELS.map((level) => {
    const label = level === "beginner" ? "Beginner" : level === "novice" ? "Novice" : "Advanced";
    return `<button type="button" data-level="${level}" aria-pressed="${level === "beginner" ? "true" : "false"}">${label}</button>`;
  }).join("");
  const signals = ctx.signalHtml ? `<div class="rs-signals">${ctx.signalHtml}</div>` : "";
  return `<article id="read-shape" class="rs-shape" data-read-shape="1" data-level="beginner" data-id="${esc(base.id)}" data-sku="${esc(base.sku)}" data-name="${esc(base.name)}"><style>${SHAPE_CSS}</style><div class="rs-levels" role="group" aria-label="Level">${switches}</div>${story}${pwHtml}<div class="rs-side">${face(base)}${numbersPanel(base, row, ctx.item)}${signals}</div><div class="rs-main"><p class="rs-plain"><span class="rs-k">In plain words:</span> ${esc(base.plain)}</p>${readChartHtml(row && row.chart, row)}${readStripHtml(row)}${depths}${watch}<div class="rs-path">${prev}${pos ? `<p class="rs-pos">${esc(pos)}</p>` : ""}${next}</div><div class="rs-save"><p>Save to your collection. A calm return in 1, 3, or 7 days.</p><button type="button" data-return="1">1 day</button><button type="button" data-return="3">3 days</button><button type="button" data-return="7">7 days</button><p data-save-note></p></div>${lesson}${teach}${recalls}</div><script>${SHAPE_JS}</script></article>`;
}

// The chip row on a feed card face: the pathway when the read carries
// one, else its kind. One chip, never both, so two reads side by side
// do not wear the same face.
export function cardChipsHtml(row) {
  const pw = pathwayLabel(row);
  if (pw) return `<p class="fv-chips"><span class="fv-chip fv-chip-pw">${esc(pw)}</span></p>`;
  const kind = kindLabel(row);
  if (kind) return `<p class="fv-chips"><span class="fv-chip">${esc(kind)}</span></p>`;
  return "";
}

export function learningListCard(row) {
  const type = learningType(row);
  if (!type) return "";
  const raw = one(row.headline || row.name) || "Read";
  const parts = splitReadHeadline(raw, row);
  const title = parts ? parts.name : raw;
  const href = row.id ? `/feed/r/${encodeURIComponent(readSlug(row))}` : "";
  const image = isCutout(row.image);
  const dist = image ? null : distOf(row);
  const distPic = dist
    ? `<div style="width:84px;flex:none;align-self:center" role="img" aria-label="How the counted cards split"><div style="display:flex;height:16px;border-radius:999px;overflow:hidden;background:#F7F5F0">${dist.segs.map((s) => `<i style="display:block;height:100%;width:${s.pct}%;background:${s.color}"></i>`).join("")}</div></div>`
    : "";
  const pic = image
    ? `<img class="fv-thumb" alt="" width="84" height="116" src="${esc(image)}">`
    : distPic || `<div class="rs-tile" style="width:84px;min-height:116px;flex:none">${esc(nameOf(row))}</div>`;
  const head = href ? `<h2><a href="${esc(href)}">${esc(title)}</a></h2>` : `<h2>${esc(title)}</h2>`;
  const setLine = parts ? `<p class="fv-set">${esc(parts.setLine)}</p>` : "";
  const blurb = parts ? parts.sentence : plainFor(row);
  const pwAttr = pathwayLabel(row) ? ` data-pathway="1"` : "";
  return `<article class="fv-card" data-row-view="learning" data-learning="${esc(type)}"${pwAttr}>${pic}<div class="fv-copy">${cardChipsHtml(row)}${head}${setLine}<p>${esc(blurb)}</p></div></article>`;
}

export function textOf(html) {
  const amp = "&" + "amp;";
  const lt = "&" + "lt;";
  const gt = "&" + "gt;";
  const quot = "&" + "quot;";
  const apos = "&" + "#39;";
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replaceAll(quot, '"')
    .replaceAll(apos, "'")
    .replaceAll(lt, "<")
    .replaceAll(gt, ">")
    .replaceAll(amp, "&")
    .replace(/\s+/g, " ")
    .trim();
}

export function scoreRead(row, ctx = {}) {
  const miss = [];
  let html = "";
  try {
    html = renderReadShape(row, ctx);
  } catch (err) {
    return { score: 0, miss: [String(err && err.message || err)], html: "" };
  }
  const shapes = LEVELS.map((level) => shapeRead(row, level, ctx));
  const numbers = shapes[0].numbers.join("\n");
  if (!shapes.every((s) => s.numbers.join("\n") === numbers)) miss.push("numbers");
  if (!html.includes('class="rs-face"') && !html.includes('class="rs-tile"') && !html.includes('class="em-guide"') && !html.includes('class="rs-dist"') && !html.includes('class="rs-movers"')) miss.push("image");
  if (!html.includes("In plain words:")) miss.push("plain");
  if (!html.includes("1 The numbers") || !html.includes("2 What this means") || !html.includes("3 The example")) miss.push("blocks");
  if (shapes.some((s) => s.numbers.length > 3 || s.meaning.length > 3 || s.example.length > 3 || s.numbers.length < 1)) miss.push("lines");
  if (!html.includes(">Beginner<") || !html.includes(">Novice<") || !html.includes(">Advanced<") || !html.includes('data-level="beginner" aria-pressed="true"')) miss.push("levels");
  if (!textOf(html).includes(TEACH_LINE)) miss.push("teach");
  if (!shapes.every((s) => /\?$/.test(s.recall)) || new Set(shapes.map((s) => s.recall)).size !== 3) miss.push("recall");
  const points = ["image", "plain", "blocks", "lines", "levels", "numbers", "teach", "recall"];
  const score = points.filter((p) => !miss.includes(p)).length;
  return { score, miss, html };
}
