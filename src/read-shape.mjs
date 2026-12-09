// One read shape. Numbers come from the read's own fields. A missing figure
// is named and left off. Levels change the words, never the numbers box.
// No streaks, no guilt, no advice.

import { splitReadHeadline } from "./display-name.mjs";

export const LEVELS = ["beginner", "novice", "advanced"];
export const TEACH_LINE = "Want to learn this? Open Learning, one short lesson at a time. Teach me if you want more.";
export const TAKE_LINE = "A take is our read of the numbers, not advice.";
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

export function lessonPath(rows, id) {
  const list = (Array.isArray(rows) ? rows : []).filter((row) => row && row.id && learningType(row));
  if (!list.length) return { items: [], index: -1, total: 0, next: null };
  let at = list.findIndex((row) => String(row.id) === String(id));
  if (at < 0) at = 0;
  const size = list.length >= 5 ? 5 : list.length >= 3 ? list.length : list.length;
  const width = list.length >= 3 ? Math.min(5, size) : list.length;
  const start = Math.max(0, Math.min(at, list.length - width));
  const items = list.slice(start, start + width);
  const index = items.findIndex((row) => String(row.id) === String(id));
  const next = index >= 0 && index < items.length - 1 ? items[index + 1] : null;
  return { items, index, total: items.length, next };
}

export function shapeRead(row, level = "beginner", ctx = {}) {
  const use = LEVELS.includes(level) ? level : "beginner";
  const nums = lines(numbersFor(row || {}));
  const path = lessonPath(ctx.rows || [], row && row.id);
  const siteMark = isSiteMark(row && row.image);
  const image = siteMark ? "" : isCutout(row && row.image);
  return {
    level: use,
    type: learningType(row) || "read",
    image,
    siteMark,
    tileName: image || siteMark ? "" : nameOf(row),
    plain: plainFor(row),
    numbers: nums,
    meaning: lines(meaningFor(row || {}, use, nums)),
    example: lines(exampleFor(row || {}, use)),
    teach: TEACH_LINE,
    recall: recallFor(row || {}, use, nums),
    take: TAKE_LINE,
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

function block(title, body) {
  const items = lines(body).map((line) => `<li>${esc(line)}</li>`).join("");
  return `<section class="rs-block"><h2>${esc(title)}</h2><ol class="rs-lines">${items}</ol></section>`;
}

function face(shape) {
  if (shape.siteMark) {
    return `<figure class="em-guide"><img src="/img/em/em-cutout-face.png" alt="" width="117" height="142"></figure>`;
  }
  if (shape.image) {
    return `<img class="rs-face" alt="" src="${esc(shape.image)}" onerror="this.hidden=true;var t=this.nextElementSibling;if(t)t.hidden=false"><div class="rs-tile" hidden>${esc(shape.name)}</div>`;
  }
  return `<div class="rs-tile">${esc(shape.tileName || shape.name)}</div>`;
}

const SHAPE_CSS = `
.rs-shape{box-sizing:border-box;max-width:100%;overflow-x:hidden;display:flex;flex-direction:column;gap:12px;color:#161616}
.rs-levels{display:flex;flex-wrap:wrap;gap:8px}
.rs-levels button{min-height:44px;padding:0 14px;border-radius:999px;border:1px solid #161616;background:#F7F5F0;color:#161616;font:600 14px/1 var(--sans,Inter,sans-serif);cursor:pointer}
.rs-levels button[aria-pressed="true"]{background:#FFD23F;border-color:transparent}
.rs-face{display:block;width:min(220px,70%);height:auto;background:transparent;object-fit:contain}
.em-guide{margin:0;width:117px;height:142px;display:flex;align-items:flex-end;justify-content:center;overflow:hidden;border-radius:18px;background:#F7F5F0}
.em-guide img{width:117px;height:142px;object-fit:contain;background:transparent;display:block}
.rs-tile{box-sizing:border-box;width:min(220px,100%);min-height:120px;display:flex;align-items:center;justify-content:center;text-align:center;padding:16px;border-radius:16px;background:#FFD23F;color:#161616;font:700 18px/1.2 var(--sans,Inter,sans-serif)}
.rs-plain,.rs-teach,.rs-recall,.rs-take,.rs-pos{margin:0;overflow-wrap:anywhere;max-width:100%}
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
.rs-path{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.rs-next,.rs-save button{min-height:44px;padding:0 16px;border-radius:999px;border:0;background:#FFD23F;color:#161616;font:600 15px/1 var(--sans,Inter,sans-serif);text-decoration:none;display:inline-flex;align-items:center;cursor:pointer}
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
  const teach = `<p class="rs-teach"><a href="/feed?v=learning">Want to learn this? Open Learning, one short lesson at a time.</a> <a href="${path.next && path.next.id ? "/feed/r/" + encodeURIComponent(readSlug(path.next)) : "/feed?v=learning"}">Teach me</a> if you want more.</p>`;
  // The visible sentence, links included, must still read as TEACH_LINE.
  const depths = LEVELS.map((level) => {
    const shape = byLevel[level];
    return `<div class="rs-depth" data-for="${level}"${level === "beginner" ? "" : " hidden"}>${block("2 What this means", shape.meaning)}${block("3 The example", shape.example)}</div>`;
  }).join("");
  const recalls = LEVELS.map((level) => {
    const shape = byLevel[level];
    return `<p class="rs-recall" data-for="${level}"${level === "beginner" ? "" : " hidden"}>${esc(shape.recall)}</p>`;
  }).join("");
  const switches = LEVELS.map((level) => {
    const label = level === "beginner" ? "Beginner" : level === "novice" ? "Novice" : "Advanced";
    return `<button type="button" data-level="${level}" aria-pressed="${level === "beginner" ? "true" : "false"}">${label}</button>`;
  }).join("");
  return `<article id="read-shape" class="rs-shape" data-read-shape="1" data-level="beginner" data-id="${esc(base.id)}" data-sku="${esc(base.sku)}" data-name="${esc(base.name)}"><style>${SHAPE_CSS}</style><div class="rs-levels" role="group" aria-label="Level">${switches}</div>${face(base)}<p class="rs-plain"><span class="rs-k">In plain words:</span> ${esc(base.plain)}</p>${block("1 The numbers", base.numbers)}${readChartHtml(row && row.chart, row)}<div class="rs-numbers" hidden>${esc(numbersKey)}</div>${depths}<div class="rs-path">${pos ? `<p class="rs-pos">${esc(pos)}</p>` : ""}${next}</div><div class="rs-save"><p>Save to your collection. A calm return in 1, 3, or 7 days.</p><button type="button" data-return="1">1 day</button><button type="button" data-return="3">3 days</button><button type="button" data-return="7">7 days</button><p data-save-note></p></div>${teach}${recalls}<p class="rs-take">${esc(TAKE_LINE)}</p><script>${SHAPE_JS}</script></article>`;
}

export function learningListCard(row) {
  const type = learningType(row);
  if (!type) return "";
  const raw = one(row.headline || row.name) || "Read";
  const parts = splitReadHeadline(raw, row);
  const title = parts ? parts.name : raw;
  const href = row.id ? `/feed/r/${encodeURIComponent(readSlug(row))}` : "";
  const image = isCutout(row.image);
  const pic = image
    ? `<img class="fv-thumb" alt="" width="84" height="116" src="${esc(image)}">`
    : `<div class="rs-tile" style="width:84px;min-height:116px;flex:none">${esc(nameOf(row))}</div>`;
  const head = href ? `<h2><a href="${esc(href)}">${esc(title)}</a></h2>` : `<h2>${esc(title)}</h2>`;
  const setLine = parts ? `<p class="fv-set">${esc(parts.setLine)}</p>` : "";
  const blurb = parts ? parts.sentence : plainFor(row);
  return `<article class="fv-card" data-row-view="learning" data-learning="${esc(type)}">${pic}<div class="fv-copy">${head}${setLine}<p>${esc(blurb)}</p></div></article>`;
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
  if (!html.includes('class="rs-face"') && !html.includes('class="rs-tile"') && !html.includes('class="em-guide"')) miss.push("image");
  if (!html.includes("In plain words:")) miss.push("plain");
  if (!html.includes("1 The numbers") || !html.includes("2 What this means") || !html.includes("3 The example")) miss.push("blocks");
  if (shapes.some((s) => s.numbers.length > 3 || s.meaning.length > 3 || s.example.length > 3 || s.numbers.length < 1)) miss.push("lines");
  if (!html.includes(">Beginner<") || !html.includes(">Novice<") || !html.includes(">Advanced<") || !html.includes('data-level="beginner" aria-pressed="true"')) miss.push("levels");
  if (!textOf(html).includes(TEACH_LINE)) miss.push("teach");
  if (!shapes.every((s) => /\?$/.test(s.recall)) || new Set(shapes.map((s) => s.recall)).size !== 3) miss.push("recall");
  if (!html.includes(TAKE_LINE)) miss.push("take");
  const points = ["image", "plain", "blocks", "lines", "levels", "numbers", "teach", "recall", "take"];
  const score = points.filter((p) => !miss.includes(p)).length;
  return { score, miss, html };
}
