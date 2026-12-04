import { ROOT_CSS } from "./design.mjs";
import { poSlot } from "./post-office/owner.mjs";
// Estimated rip value: history-based figures from data/derived/rip-roi.json.
// Every number on the page is a field from that file, with its date.
import { esc } from "./ui.mjs";
import { beatOddsText } from "./read-sheet.mjs";
import { brandedTile } from "./catalogue-image.mjs";
import { shortDate } from "./ir-cycle.mjs";

const TYPE_LABEL = {
  "booster-pack": "Pack",
  "booster-box": "Booster box",
  "booster-bundle": "Booster bundle",
  etb: "Elite Trainer Box",
  "pc-etb": "Pokémon Center ETB",
};

const BANDS = [
  ["under-25", "Under $25", (n) => n < 25],
  ["25-99", "$25 to $99", (n) => n >= 25 && n < 100],
  ["100-249", "$100 to $249", (n) => n >= 100 && n < 250],
  ["250-up", "$250 and up", (n) => n >= 250],
];

const HEADING = "Estimated rip value";
const WARNING = "Estimated rip value is an average, not what you get. Most openings return less than the price. This is not a recommendation to open.";
const FEE = 0.13;

const RIP_CSS = `.rip-head h1{margin:6px 0 4px}.rip-lede{margin:0 0 8px;max-width:68ch}.rip-warn{margin:0 0 12px;max-width:68ch;font-weight:600}.rip-held{margin:0 0 12px;max-width:68ch}.rip-list{display:grid;gap:12px;margin:8px 0 20px}.rip-row[hidden]{display:none}.rip-row{display:grid;gap:10px;padding:14px;border:1px solid var(--line);border-radius:20px;background:linear-gradient(180deg,var(--veil),var(--veil))}.rip-id{display:grid;grid-template-columns:88px minmax(0,1fr);gap:12px;align-items:center;color:inherit;text-decoration:underline;text-underline-offset:2px;min-height:44px}.rip-id img{width:88px;height:56px;object-fit:contain;background:var(--paper);border-radius:12px}.rip-id .tile{width:88px;max-width:88px}.rip-id b{display:block;font-weight:650;letter-spacing:-.01em}.rip-id .rip-sub{display:block;font-size:13px;opacity:.7;margin-top:2px}.rip-nums{display:flex;flex-direction:column;gap:8px;margin:0}.rip-line{display:grid;gap:8px}.rip-line-lead{grid-template-columns:repeat(2,minmax(0,1fr))}.rip-line-more{grid-template-columns:repeat(3,minmax(0,1fr))}.rip-nums div{padding:8px 10px;border-radius:14px;background:var(--veil)}.rip-nums dt{font:500 12px/1.3 var(--sans);opacity:.65}.rip-nums dd{margin:2px 0 0;letter-spacing:-.01em}.rip-nums .rip-lead dd{font:650 22px/1.15 var(--sans)}.rip-nums .rip-more dd{font:600 13px/1.2 var(--sans)}.rip-when,.rip-rate{margin:0;font-size:12px}.rip-rate a{color:var(--ink)}.rip-stale{font-weight:600}.rip-sources{margin:8px 0 16px;border:1px solid var(--line);border-radius:16px;padding:10px 14px}.rip-sources summary{cursor:pointer;font-weight:600;min-height:44px;display:flex;align-items:center}.rip-sources li{font-size:13px;margin:4px 0}.filters.rip-filters,#rip-count,.rip-list{scroll-margin-top:72px}.filters.rip-filters{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0;align-items:center}.filters.rip-filters select,.filters.rip-filters .rip-clear{min-height:44px;border-radius:14px}.filters.rip-filters .rip-clear{border-radius:999px;padding:0 18px}#pack-destruction{margin:0 0 20px}#pack-destruction table{width:100%;border-collapse:collapse}#pack-destruction th,#pack-destruction td{text-align:left;padding:8px 6px;border-bottom:1px solid var(--line);font-size:14px}#pack-destruction tr[hidden]{display:none}.rip-dest-filters{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.rip-dest-filters button{min-height:44px;padding:0 14px;border-radius:999px;border:1px solid var(--line);background:var(--paper);color:var(--ink);font:600 14px/1 var(--sans)}.rip-dest-filters button[aria-pressed=true]{background:var(--brand);border-color:var(--ink);color:var(--ink)}.rip-how{margin-top:8px}.rip-how summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font-weight:600}@media(max-width:700px){.rip-id{grid-template-columns:72px minmax(0,1fr)}.rip-id img{width:72px}.filters.rip-filters{flex-direction:column;align-items:stretch}.filters.rip-filters select,.filters.rip-filters .rip-clear{width:100%;min-height:44px}.rip-line-more{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(min-width:1280px){.filters.rip-filters{flex-direction:row;flex-wrap:wrap;align-items:center}.filters.rip-filters select,.filters.rip-filters .rip-clear{width:auto;min-height:44px;border-radius:14px}.filters.rip-filters .rip-clear{border-radius:999px}}`;

function cash(n) {
  const x = Number(n);
  if (!(x > 0)) return "";
  return "$" + x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function pct(n) {
  const x = Number(n);
  if (!Number.isFinite(x)) return "";
  const rounded = Math.round(x * 10) / 10;
  return (Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)) + "%";
}

function bandOf(price) {
  const n = Number(price);
  if (!(n > 0)) return "";
  return (BANDS.find((row) => row[2](n)) || [])[0] || "";
}

function safeHref(url) {
  const raw = String(url || "").trim();
  if (!/^https:\/\//.test(raw)) return "";
  return raw.replace(/\u2014/g, "%E2%80%94").replace(/\u2013/g, "%E2%80%93");
}

function safeLine(line) {
  const s = String(line || "").trim();
  if (!s) return "";
  if (/\bEV\b/.test(s) || /\bROI\b/.test(s)) return "";
  if (/^Rip value\b/.test(s)) return "";
  return s;
}

function pullRateFacts(row) {
  const sample = Number(row?.sampleSize);
  const source = String(row?.rateSource || "").trim();
  const asOf = shortDate(row?.rateAsOf);
  if (!(sample > 0) || !source || !asOf) return null;
  if (row?.rateGuessed === true) return null;
  const href = safeHref(source);
  return { sample, source, href, asOf };
}

const EAGER_ROWS = 6;

function face(row, logo, index = 99) {
  const src = String(logo || "");
  const ok = /^https:\/\//.test(src) || /^\/img\/[a-z0-9]+\/logo\.png$/i.test(src);
  const load = index < EAGER_ROWS ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';
  if (ok) return `<img alt="" width="88" height="56" ${load} decoding="async" src="${esc(src)}">`;
  return brandedTile("sealed", { kind: "sealed", subtype: row.subtype, name: row.name });
}

function stat(label, value, kind) {
  if (!value) return "";
  return `<div class="${kind}"><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`;
}

function rankId(entry) {
  if (typeof entry === "string") return entry;
  if (entry && typeof entry.id === "string" && entry.id) return entry.id;
  return "";
}

function setKey(row) {
  const slug = String(row?.setSlug || "").trim();
  if (slug) return slug;
  return String(row?.set || "").trim();
}

function orderedRows(doc) {
  const byId = new Map();
  for (const row of doc.rows || []) {
    if (row && row.id && !byId.has(row.id)) byId.set(row.id, row);
  }
  const ranking = Array.isArray(doc.ranking) ? doc.ranking : [];
  const seen = new Set();
  const out = [];
  for (const entry of ranking) {
    const id = rankId(entry);
    if (!id || seen.has(id)) continue;
    const row = byId.get(id);
    if (!row) continue;
    seen.add(id);
    out.push(row);
  }
  for (const row of byId.values()) {
    if (!seen.has(row.id)) out.push(row);
  }
  return out;
}

function freshThenStale(rows) {
  const days = rows
    .map((row) => String(row?.priceAsOf || "").slice(0, 10))
    .filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day));
  const newest = days.reduce((a, b) => (a > b ? a : b), "");
  const fresh = [];
  const stale = [];
  for (const row of rows) {
    const day = String(row?.priceAsOf || "").slice(0, 10);
    const old = Boolean(newest && /^\d{4}-\d{2}-\d{2}$/.test(day) && day < newest);
    (old ? stale : fresh).push({ row, stale: old });
  }
  return fresh.concat(stale);
}

function sourceLabel(row, href) {
  const day = shortDate(row?.published);
  if (day) return day;
  try {
    return new URL(href).host;
  } catch {
    return "";
  }
}

function placeWord(rank) {
  const n = Number(rank);
  if (!Number.isInteger(n) || n < 1) return "";
  const tail = n % 100;
  if (tail >= 11 && tail <= 13) return n + "th";
  if (n % 10 === 1) return n + "st";
  if (n % 10 === 2) return n + "nd";
  if (n % 10 === 3) return n + "rd";
  return n + "th";
}

export function destructionBlock(block) {
  const rows = Array.isArray(block?.rows) ? block.rows.filter((row) => row && row.set && row.low && row.high) : [];
  if (!rows.length) return "";
  const windows = [
    ["ever", "Most ever ripped"],
    ["1d", "1 day"],
    ["7d", "7 days"],
    ["1m", "1 month"],
  ];
  const tagged = rows.some((row) => row.window);
  const present = windows.filter(([key]) => rows.some((row) => (row.window || "ever") === key));
  const filters = tagged
    ? `<div class="rip-dest-filters">${present.map(([key, label], i) => `<button type="button" data-window="${esc(key)}" aria-pressed="${i === 0 ? "true" : "false"}">${esc(label)}</button>`).join("")}</div>`
    : "";
  const body = rows.map((row) => {
    const day = shortDate(row.asOf) || shortDate(block.asOf);
    const source = String(row.source || block.source || "").trim();
    const range = `${row.low} to ${row.high}${row.unit ? " " + row.unit : ""}`;
    return `<tr data-window="${esc(row.window || "ever")}"><td>${esc(placeWord(row.rank))}</td><td>${esc(row.set)}</td><td>${esc(range)}</td><td>Estimate</td><td>${esc([day, source].filter(Boolean).join(", "))}</td></tr>`;
  }).join("");
  const method = `<details class="rip-how"><summary>How we estimate this</summary><p>Graded copies across all graders, divided by an estimated grading rate (central 30%, band 25 to 35%), times packs per pull, using the observed PSA share per card, not an assumed one.</p><p>No source measures the true grading rate. Pop counts grading events and not unique cards. Grading lag means recent pops reflect pulls from months earlier.</p></details>`;
  const first = present[0]?.[0] || "ever";
  const script = tagged
    ? `<script>(function(){var buttons=document.querySelectorAll(".rip-dest-filters button");function apply(key){document.querySelectorAll("#pack-destruction tbody tr").forEach(function(tr){tr.hidden=tr.getAttribute("data-window")!==key;});buttons.forEach(function(b){b.setAttribute("aria-pressed",b.getAttribute("data-window")===key?"true":"false");});}buttons.forEach(function(b){b.addEventListener("click",function(){apply(b.getAttribute("data-window"));});});apply(${JSON.stringify(first)});})();</script>`
    : "";
  return `<section id="pack-destruction"><h2>Pack destruction</h2>${filters}<table><thead><tr><th>Rank</th><th>Set</th><th>Best prediction</th><th>Label</th><th>As of</th></tr></thead><tbody>${body}</tbody></table>${method}${script}</section>`;
}

export function productHref(row, products) {
  const id = String(row?.id || "");
  if (/^tcgcsv-\d+$/.test(id)) return "/p/" + id;
  const dest = products && typeof products === "object" ? products[id] : "";
  return typeof dest === "string" && /^\/p\/tcgcsv-\d+$/.test(dest) ? dest : "";
}

function rateLine(facts) {
  const n = Number(facts.sample).toLocaleString("en-US");
  const source = facts.href
    ? `<a href="${esc(facts.href)}" rel="noopener">${esc(facts.href.replace(/^https:\/\//, ""))}</a>`
    : esc(facts.source);
  return `<p class="rip-rate">Pull rate source ${source}, ${esc(n)} packs, ${esc(facts.asOf)}.</p>`;
}

export function ripBody(doc, ctx = {}) {
  const eras = ctx.eras && typeof ctx.eras === "object" ? ctx.eras : {};
  const logos = ctx.logos && typeof ctx.logos === "object" ? ctx.logos : {};
  const rawRows = doc && Array.isArray(doc.rows) ? doc.rows : null;
  const destroy = destructionBlock(doc && doc.destruction);
  if (!rawRows) {
    const why = "The published rip file did not load. Open this page again in a minute.";
    return `<main id="main" tabindex="-1" class="wrap">${destroy}<h1>${HEADING}</h1><p class="rip-warn">${WARNING}</p><p class="muted">${esc(why)}</p><p><a href="/sets">Browse sets</a></p></main>`;
  }
  const ranked = orderedRows(doc);
  const kept = [];
  let held = 0;
  for (const row of ranked) {
    if (pullRateFacts(row)) kept.push(row);
    else held += 1;
  }
  const shown = freshThenStale(kept);
  if (!ranked.length) {
    const why = "No products scored on this build.";
    return `<main id="main" tabindex="-1" class="wrap"><style>${ROOT_CSS}${RIP_CSS}</style>${destroy}<div class="rip-head"><h1>${HEADING}</h1><p class="rip-warn">${WARNING}</p><p class="muted">${esc(why)}</p></div><p><a href="/sets">Browse sets</a></p></main>`;
  }
  const asOf = shortDate(doc.asOf);
  const rates = shortDate(doc.pullRatesUpdated);
  const note = safeLine(doc.note);
  const painted = shown.map(({ row, stale }, rowIndex) => {
    const facts = pullRateFacts(row);
    const era = String(eras[row.setSlug] || "");
    const type = TYPE_LABEL[row.subtype] || "";
    const price = cash(row.price);
    const pull = cash(row.contentsEV);
    const priceN = Number(row.price);
    const pullN = Number(row.contentsEV);
    const grossN = priceN > 0 && Number.isFinite(pullN) ? ((pullN - priceN) / priceN) * 100 : (Number.isFinite(Number(row.roiPct)) ? Number(row.roiPct) : null);
    const gross = grossN == null ? "" : pct(grossN);
    const net = grossN == null ? "" : pct(grossN * (1 - FEE) - FEE * 100);
    const beat = beatOddsText(row.beatChance, row.sims);
    const beatSrc = [String(row.priceSource || "").trim(), shortDate(row.priceAsOf)].filter(Boolean).join(", ");
    const beatLine = beat && (Number(row.beatChance) <= 0 || Number(row.beatChance) >= 100) && beatSrc ? `${beat}. ${beatSrc}` : beat;
    const typical = cash(row.median);
    const whenBits = [];
    const priceDay = shortDate(row.priceAsOf);
    if (row.priceSource && priceDay) whenBits.push(`${row.priceSource}, ${priceDay}`);
    else if (priceDay) whenBits.push(priceDay);
    else if (row.priceSource) whenBits.push(String(row.priceSource));
    if (asOf && row.priceAsOf && String(row.priceAsOf).slice(0, 10) !== String(doc.asOf || "").slice(0, 10)) whenBits.push(`File ${asOf}`);
    if (stale) whenBits.push("Stale price");
    const lead = [
      stat("Price", price, "rip-lead"),
      stat("Average pull value", pull, "rip-lead"),
    ].join("");
    const more = [
      stat("Gross", gross, "rip-more"),
      stat("After 13% fees", net, "rip-more"),
      stat("Chance an opening beats the price", beatLine, "rip-more"),
      stat("Typical opening", typical, "rip-more"),
    ].join("");
    const nums = `${lead ? `<div class="rip-line rip-line-lead">${lead}</div>` : ""}${more ? `<div class="rip-line rip-line-more">${more}</div>` : ""}`;
    const sub = [type, row.set, era].filter(Boolean).map((bit) => esc(bit)).join(" · ");
    const own = productHref(row, ctx.products);
    const href = own || (row.setSlug ? `/sets/${encodeURIComponent(row.setSlug)}` : "");
    const poId = own.startsWith("/p/") ? own.slice(3) : "";
    const inner = `${face(row, logos[row.setSlug], rowIndex)}<span><b>${esc(row.name || "")}</b>${sub ? `<span class="rip-sub">${sub}</span>` : ""}</span>`;
    const id = href ? `<a class="rip-id" href="${esc(href)}">${inner}</a>` : `<div class="rip-id">${inner}</div>`;
    const when = whenBits.length ? `<p class="rip-when muted${stale ? " rip-stale" : ""}">${esc(whenBits.join(". "))}</p>` : "";
    return `<article class="rip-row" data-era="${esc(era)}" data-type="${esc(type ? row.subtype : "")}" data-band="${esc(bandOf(row.price))}" data-set="${esc(setKey(row))}"${stale ? ' data-stale="1"' : ""}>${poSlot(poId, "sealed")}${id}${nums ? `<dl class="rip-nums">${nums}</dl>` : ""}${facts ? rateLine(facts) : ""}${when}</article>`;
  }).join("");
  const rows = shown.map((item) => item.row);
  const eraNames = [...new Set(rows.map((row) => eras[row.setSlug]).filter(Boolean))];
  const types = [...new Set(rows.map((row) => row.subtype).filter((key) => TYPE_LABEL[key]))];
  const bands = BANDS.filter((band) => rows.some((row) => bandOf(row.price) === band[0]));
  const setSeen = new Map();
  for (const row of rows) {
    const value = setKey(row);
    const name = String(row.set || "").trim() || value;
    if (!value || !name || setSeen.has(value)) continue;
    setSeen.set(value, name);
  }
  const setPairs = [...setSeen.entries()].sort((a, b) => a[1].localeCompare(b[1], "en") || a[0].localeCompare(b[0], "en"));
  const eraOpts = eraNames.map((name) => `<option value="${esc(name)}">${esc(name)}</option>`).join("");
  const typeOpts = types.map((key) => `<option value="${esc(key)}">${esc(TYPE_LABEL[key])}</option>`).join("");
  const bandOpts = bands.map((band) => `<option value="${esc(band[0])}">${esc(band[1])}</option>`).join("");
  const setOpts = setPairs.map(([value, name]) => `<option value="${esc(value)}">${esc(name)}</option>`).join("");
  const filters = (eraOpts || typeOpts || setOpts || bandOpts)
    ? `<div class="filters rip-filters" aria-label="Filter products">${eraOpts ? `<select id="rip-era" aria-label="Era"><option value="">All eras</option>${eraOpts}</select>` : ""}${typeOpts ? `<select id="rip-type" aria-label="Product type"><option value="">All product types</option>${typeOpts}</select>` : ""}${setOpts ? `<select id="rip-set" aria-label="Set"><option value="">All sets</option>${setOpts}</select>` : ""}${bandOpts ? `<select id="rip-band" aria-label="Price band"><option value="">All prices</option>${bandOpts}</select>` : ""}<button type="button" id="rip-clear" class="rip-clear" hidden>Clear</button></div><p class="muted" id="rip-count">${rows.length} products</p><p class="muted" id="rip-empty" hidden>Nothing matches these filters.</p>`
    : "";
  const sources = (doc.sources || []).map((row) => {
    const href = safeHref(row?.url);
    if (!href) return "";
    const label = sourceLabel(row, href) || href;
    return `<li><a href="${esc(href)}" rel="noopener">${esc(label)}</a></li>`;
  }).filter(Boolean).join("");
  const sourceBlock = sources ? `<details class="rip-sources"><summary>Pull rate sources</summary><ul>${sources}</ul></details>` : "";
  const lede = note ? `<p class="rip-lede">${esc(note)}</p>` : "";
  const meta = [asOf ? `As of ${asOf}` : "", rates ? `Pull rates updated ${rates}` : ""].filter(Boolean).join(". ");
  const heldLine = held
    ? `<p class="rip-held">${held} ${held === 1 ? "product stays" : "products stay"} off this list. Each one needs a pull rate source, a pack sample size, and a pull rate date, and at least one of those is missing.</p>`
    : "";
  const script = `<script>
(function(){
  var era=document.getElementById("rip-era");
  var type=document.getElementById("rip-type");
  var set=document.getElementById("rip-set");
  var band=document.getElementById("rip-band");
  var count=document.getElementById("rip-count");
  var empty=document.getElementById("rip-empty");
  var clearBtn=document.getElementById("rip-clear");
  function scrollList(){
    var el=document.querySelector(".rip-filters")||document.getElementById("rip-count")||document.querySelector(".rip-list");
    if(el&&el.scrollIntoView) el.scrollIntoView({block:"start"});
  }
  function apply(){
    scrollList();
    var e=era?era.value:"";
    var t=type?type.value:"";
    var s=set?set.value:"";
    var b=band?band.value:"";
    var n=0;
    document.querySelectorAll(".rip-row").forEach(function(row){
      var ok=(!e||row.getAttribute("data-era")===e)&&(!t||row.getAttribute("data-type")===t)&&(!s||row.getAttribute("data-set")===s)&&(!b||row.getAttribute("data-band")===b);
      row.hidden=!ok;
      if(ok) n++;
    });
    if(count) count.textContent=n+" products";
    if(empty) empty.hidden=n!==0;
    var active=!!(e||t||s||b);
    if(clearBtn) clearBtn.hidden=!active;
  }
  function resetAll(){
    [era,type,set,band].forEach(function(el){ if(el) el.value=""; });
    apply();
  }
  [era,type,set,band].forEach(function(el){ if(el) el.addEventListener("change", apply); });
  if(clearBtn) clearBtn.addEventListener("click", resetAll);
})();
</script>`;
  return `<main id="main" tabindex="-1" class="wrap"><style>${ROOT_CSS}${RIP_CSS}</style>${destroy}<div class="rip-head"><h1>${HEADING}</h1><p class="rip-warn">${WARNING}</p>${lede}${meta ? `<p class="muted">${esc(meta)}.</p>` : ""}${heldLine}</div>${sourceBlock}${filters}<div class="rip-list">${painted}</div>${filters ? script : ""}</main>`;
}
