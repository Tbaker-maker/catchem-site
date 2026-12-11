import { ROOT_CSS } from "./design.mjs";
import { poSlot } from "./post-office/owner.mjs";
// Rip value: history-based estimates from data/derived/rip-roi.json.
// Every number on the page is a field from that file, with its date.
import { esc } from "./ui.mjs";
import { beatOddsText } from "./read-sheet.mjs";
import { brandedTile, sealedCutoutSrc, feedFaceSrc, altAttr } from "./catalogue-image.mjs";
import { aliasInstall } from "./search-alias.mjs";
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

const RIP_HUB = `<nav class="rip-hub" aria-label="Rip tools"><a class="rip-hub-card" href="/pack-destruction"><strong>Pack Destruction</strong><span>How many packs are gone, as an estimate.</span></a><a class="rip-hub-card" id="estimated" href="#rip-list"><strong>Estimated rip value</strong><span>History-based estimates, each with a date.</span></a></nav>`;
const RIP_CSS = `.rip-head h1{margin:6px 0 4px}.rip-hub{display:grid;gap:10px;margin:12px 0}.rip-hub-card{display:flex;flex-direction:column;justify-content:center;gap:4px;min-height:44px;padding:14px 16px;border-radius:18px;background:var(--surface);border:1px solid var(--line);color:var(--ink);text-decoration:none}.rip-hub-card strong{font:600 18px/1.3 var(--sans);text-decoration:underline;text-underline-offset:2px}.rip-hub-card span{font:400 15px/1.4 var(--sans)}.rip-tools{display:flex;justify-content:flex-end;margin:0 0 8px}.rip-tools a{min-height:44px;display:inline-flex;align-items:center}.rip-lede{margin:0 0 8px;max-width:68ch}.rip-list{display:grid;gap:12px;margin:8px 0 20px}.rip-row[hidden]{display:none}.rip-row{display:grid;gap:10px;padding:14px;border:1px solid var(--line);border-radius:20px;background:linear-gradient(180deg,var(--veil),var(--veil))}.rip-id{display:grid;grid-template-columns:88px minmax(0,1fr);gap:12px;align-items:center;color:inherit;text-decoration:none;min-height:44px}.rip-id img{width:88px;height:56px;object-fit:contain;background:var(--paper);border-radius:12px}.rip-id .tile{width:88px;max-width:88px}.rip-id b{display:block;font-weight:650;letter-spacing:-.01em}.rip-id .rip-sub{display:block;font-size:13px;opacity:.7;margin-top:2px}.rip-nums{display:flex;flex-direction:column;gap:8px;margin:0}.rip-line{display:grid;gap:8px}.rip-line-lead{grid-template-columns:repeat(2,minmax(0,1fr))}.rip-line-more{grid-template-columns:repeat(3,minmax(0,1fr))}.rip-nums div{padding:8px 10px;border-radius:14px;background:var(--veil)}.rip-nums dt{font:500 12px/1.3 var(--sans);opacity:.65}.rip-nums dd{margin:2px 0 0;letter-spacing:-.01em}.rip-nums .rip-lead dd{font:650 22px/1.15 var(--sans)}.rip-nums .rip-more dd{font:600 13px/1.2 var(--sans)}.rip-when{margin:0;font-size:12px}.rip-sources{margin:8px 0 16px;border:1px solid var(--line);border-radius:16px;padding:10px 14px}.rip-sources summary{cursor:pointer;font-weight:600;min-height:44px;display:flex;align-items:center}.rip-sources li{font-size:13px;margin:4px 0}.filters.rip-filters,#rip-count,.rip-list{scroll-margin-top:72px}.filters.rip-filters{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0;align-items:center}.filters.rip-filters select,.filters.rip-filters .rip-clear{min-height:44px;border-radius:14px}.filters.rip-filters .rip-clear{border-radius:999px;padding:0 18px}@media(max-width:700px){.rip-id{grid-template-columns:72px minmax(0,1fr)}.rip-id img{width:72px}.filters.rip-filters{flex-direction:column;align-items:stretch}.filters.rip-filters select,.filters.rip-filters .rip-clear{width:100%;min-height:44px}.rip-line-more{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(min-width:1280px){.filters.rip-filters{flex-direction:row;flex-wrap:wrap;align-items:center}.filters.rip-filters select,.filters.rip-filters .rip-clear{width:auto;min-height:44px;border-radius:14px}.filters.rip-filters .rip-clear{border-radius:999px}}
.filters.rip-filters.rip-entry{display:grid;gap:8px;margin:8px 0 12px}
.rip-search{display:grid;gap:4px;font:600 13px/1.2 var(--sans);position:relative}
.rip-search input,.rip-toolrow select,.rip-filters-btn,.rip-chip,.rip-pill,.rip-clear{box-sizing:border-box;min-height:44px;border-radius:14px;border:1px solid var(--line);background:var(--paper);color:var(--ink);font:16px/1.2 var(--sans)}
.rip-search input{width:100%;padding:0 12px}
.rip-finder{position:absolute;z-index:5;left:0;right:0;top:72px;background:var(--surface);border:1px solid var(--line);border-radius:16px;max-height:280px;overflow:auto;padding:6px}
.rip-finder[hidden],.rip-panel[hidden],.rip-didyou[hidden]{display:none}
.rip-finder button{display:flex;align-items:center;gap:10px;width:100%;min-height:44px;padding:6px 8px;border:0;background:transparent;color:var(--ink);text-align:left;font:600 15px/1.3 var(--sans)}
.rip-finder img{width:36px;height:36px;object-fit:contain;background:var(--paper);border-radius:8px;flex:none}
.rip-toolrow{display:flex;flex-wrap:wrap;gap:8px;align-items:end}
.rip-toolrow label{display:grid;gap:4px;font:600 13px/1.2 var(--sans);flex:1 1 160px}
.rip-toolrow select,.rip-filters-btn{width:100%}
.rip-filters-btn,.rip-chip,.rip-pill,.rip-clear{border-radius:999px;font-weight:600;padding:0 14px}
.rip-filters-btn[aria-expanded="true"],.rip-chip.is-on{background:var(--brand);color:var(--ink);border-color:var(--ink)}
.rip-panel{display:grid;gap:10px;padding:12px;border:1px solid var(--line);border-radius:16px;background:var(--paper)}
.rip-group{display:flex;flex-wrap:wrap;gap:8px}
.rip-group p{width:100%;margin:0;font:600 13px/1.2 var(--sans)}
.rip-pills{display:flex;flex-wrap:wrap;gap:8px}
.rip-native{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
@media(max-width:390px){.rip-search input,.rip-toolrow,.rip-filters-btn,.rip-clear{width:100%;max-width:none}.rip-toolrow{flex-direction:column;align-items:stretch}}
@media(min-width:1280px){.rip-search input{max-width:420px}.rip-toolrow{flex-wrap:nowrap}.rip-toolrow select,.rip-filters-btn{width:auto;min-width:160px}}`;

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

// The first rows are on screen at load, so they load right away and ahead of the rest.
const EAGER_ROWS = 6;

function face(row, ctx, index = 99) {
  const load = index < EAGER_ROWS ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';
  const sealed = { ...row, kind: "sealed" };
  const cut = sealedCutoutSrc(sealed, ctx && ctx.cutouts);
  const cat = cut && cut.src ? null : feedFaceSrc(sealed, (ctx && ctx.images) || {});
  const hit = cut && cut.src ? cut : (cat && cat.src ? cat : null);
  const src = hit && hit.src ? String(hit.src) : "";
  const logo = /\/logo\.png(?:$|\?)/i.test(src);
  if (src && !logo) return `<img alt="" width="88" height="56" ${load} decoding="async" src="${esc(src)}"${altAttr(hit)}>`;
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

function sourceLabel(row, href) {
  const day = shortDate(row?.published);
  if (day) return day;
  try {
    return new URL(href).host;
  } catch {
    return "";
  }
}

export function productHref(row, products) {
  const id = String(row?.id || "");
  if (/^tcgcsv-\d+$/.test(id)) return "/p/" + id;
  const dest = products && typeof products === "object" ? products[id] : "";
  return typeof dest === "string" && /^\/p\/tcgcsv-\d+$/.test(dest) ? dest : "";
}

export function ripBody(doc, ctx = {}) {
  const eras = ctx.eras && typeof ctx.eras === "object" ? ctx.eras : {};
  const rows = doc && Array.isArray(doc.rows) ? orderedRows(doc) : [];
  if (!rows.length) {
    const why = doc
      ? "No products scored on this build."
      : "The published rip file did not load. Open this page again in a minute.";
    return `<main id="main" tabindex="-1" class="wrap"><h1>Rip value</h1><p class="muted">${esc(why)}</p>${RIP_HUB}<p><a href="/sets">Browse sets</a></p></main>`;
  }
  const asOf = shortDate(doc.asOf);
  const rates = shortDate(doc.pullRatesUpdated);
  const label = String(doc.label || "").trim() || "Rip value";
  const copyRaw = String(doc.method?.copy || "").trim();
  const rewritten = /Public label is Rip value|\bme1-bb\b/i.test(copyRaw)
    ? " Rip value and the percents are estimates from past prices."
    : "";
  // One filter option per era, even when the sets file spells the same era two
  // ways (Scarlet & Violet beside Scarlet and Violet). The first spelling seen
  // is the label, and every row of that era carries it in data-era.
  const eraKey = (name) => String(name || "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
  const eraLabel = new Map();
  for (const row of rows) {
    const rawEra = String(eras[row.setSlug] || "");
    if (rawEra && !eraLabel.has(eraKey(rawEra))) eraLabel.set(eraKey(rawEra), rawEra);
  }
  const painted = rows.map((row, rowIndex) => {
    const era = eraLabel.get(eraKey(String(eras[row.setSlug] || ""))) || "";
    const type = TYPE_LABEL[row.subtype] || "";
    const price = cash(row.price);
    const pull = cash(row.contentsEV);
    const roi = pct(row.roiPct);
    const beat = beatOddsText(row.beatChance, row.sims);
    const typical = cash(row.median);
    const whenBits = [];
    const priceDay = shortDate(row.priceAsOf);
    if (row.priceSource && priceDay) whenBits.push(`${row.priceSource}, ${priceDay}`);
    else if (priceDay) whenBits.push(priceDay);
    else if (row.priceSource) whenBits.push(String(row.priceSource));
    if (asOf && row.priceAsOf && String(row.priceAsOf).slice(0, 10) !== String(doc.asOf || "").slice(0, 10)) whenBits.push(`File ${asOf}`);
    const lead = [
      stat("Price", price, "rip-lead"),
      stat("Average pull value", pull, "rip-lead"),
    ].join("");
    const more = [
      stat("ROI", roi, "rip-more"),
      stat("Chance an opening beats the price", beat, "rip-more"),
      stat("Typical opening", typical, "rip-more"),
    ].join("");
    const nums = `${lead ? `<div class="rip-line rip-line-lead">${lead}</div>` : ""}${more ? `<div class="rip-line rip-line-more">${more}</div>` : ""}`;
    const setName = String(row.set || "").trim();
    const eraName = String(era || "").trim();
    const lowName = String(row.name || "").toLowerCase();
    const subBits = [];
    if (type) subBits.push(type);
    if (setName && !lowName.includes(setName.toLowerCase())) subBits.push(setName);
    if (eraName && eraName.toLowerCase() !== setName.toLowerCase() && !lowName.includes(eraName.toLowerCase())) subBits.push(eraName);
    const sub = subBits.map((bit) => esc(bit)).join(" · ");
    // The row opens its own product page. redirects.json maps the rip id (sv6pt5-bb) to /p/tcgcsv-N.
    // Only a product with no page falls back to its set page.
    const own = productHref(row, ctx.products);
    const href = own || (row.setSlug ? `/sets/${encodeURIComponent(row.setSlug)}` : "");
    const poId = own.startsWith("/p/") ? own.slice(3) : "";
    const inner = `${face(row, ctx, rowIndex)}<span><b>${esc(row.name || "")}</b>${sub ? `<span class="rip-sub">${sub}</span>` : ""}</span>`;
    const id = href ? `<a class="rip-id" href="${esc(href)}">${inner}</a>` : `<div class="rip-id">${inner}</div>`;
    const search = [row.name, setName, type, eraName].filter(Boolean).join(" ").toLowerCase();
    const priceNum = Number(row.price) > 0 ? String(row.price) : "";
    return `<article class="rip-row" data-i="${rowIndex}" data-name="${esc(row.name || "")}" data-price="${esc(priceNum)}" data-search="${esc(search)}" data-era="${esc(era)}" data-type="${esc(type ? row.subtype : "")}" data-band="${esc(bandOf(row.price))}" data-set="${esc(setKey(row))}">${poSlot(poId, "sealed", { overflow: true })}${id}${nums ? `<dl class="rip-nums">${nums}</dl>` : ""}${whenBits.length ? `<p class="rip-when muted">${esc(whenBits.join(". "))}</p>` : ""}</article>`;
  }).join("");
  const eraNames = [...eraLabel.values()];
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
  const chip = (key, value, label) => `<button type="button" class="rip-chip" data-filter="${esc(key)}" data-value="${esc(value)}">${esc(label)}</button>`;
  const groups = [
    eraOpts ? `<div class="rip-group" role="group" aria-labelledby="rip-era-lab"><p id="rip-era-lab">Era</p>${chip("era", "", "All eras")}${eraNames.map((name) => chip("era", name, name)).join("")}</div>` : "",
    typeOpts ? `<div class="rip-group" role="group" aria-labelledby="rip-type-lab"><p id="rip-type-lab">Product type</p>${chip("type", "", "All product types")}${types.map((key) => chip("type", key, TYPE_LABEL[key])).join("")}</div>` : "",
    setOpts ? `<div class="rip-group" role="group" aria-labelledby="rip-set-lab"><p id="rip-set-lab">Set</p>${chip("set", "", "All sets")}${setPairs.map(([value, name]) => chip("set", value, name)).join("")}</div>` : "",
    bandOpts ? `<div class="rip-group" role="group" aria-labelledby="rip-band-lab"><p id="rip-band-lab">Price</p>${chip("band", "", "All prices")}${bands.map((band) => chip("band", band[0], band[1])).join("")}</div>` : "",
  ].filter(Boolean).join("");
  const native = `${eraOpts ? `<select id="rip-era" aria-label="Era"><option value="">All eras</option>${eraOpts}</select>` : ""}${typeOpts ? `<select id="rip-type" aria-label="Product type"><option value="">All product types</option>${typeOpts}</select>` : ""}${setOpts ? `<select id="rip-set" aria-label="Set"><option value="">All sets</option>${setOpts}</select>` : ""}${bandOpts ? `<select id="rip-band" aria-label="Price band"><option value="">All prices</option>${bandOpts}</select>` : ""}`;
  const filters = `<div class="filters rip-filters rip-entry" aria-label="Filter rip value"><label class="rip-search" for="rip-q">Search<input id="rip-q" type="search" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="rip-finder" placeholder="Search a product" autocomplete="off" enterkeyhint="search"></label><div id="rip-finder" class="rip-finder" role="listbox" hidden></div><p id="rip-didyou" class="rip-didyou" hidden>Did you mean</p><div class="rip-toolrow"><label for="rip-sort">Sort<select id="rip-sort" aria-label="Sort"><option value="">Ranking</option><option value="name">Name</option><option value="price">Highest price</option></select></label><button type="button" id="rip-filters" class="rip-filters-btn" aria-expanded="false" aria-controls="rip-filter-panel">Filters</button></div><div id="rip-pills" class="rip-pills"></div><button type="button" id="rip-clear" class="rip-clear" hidden>Clear all</button><div id="rip-filter-panel" class="rip-panel" hidden>${groups}<div class="rip-native">${native}</div></div></div><p class="muted" id="rip-count">${rows.length} products</p><p class="muted" id="rip-empty" hidden>Nothing matches these filters.</p>`;
  const sources = (doc.sources || []).map((row) => {
    const href = safeHref(row?.url);
    if (!href) return "";
    const label = sourceLabel(row, href) || href;
    return `<li><a href="${esc(href)}" rel="noopener">${esc(label)}</a></li>`;
  }).filter(Boolean).join("");
  const sourceBlock = sources ? `<details class="rip-sources"><summary>Pull rate sources</summary><ul>${sources}</ul></details>` : "";
  const explainer = `<p class="rip-lede" id="rip-explainer">Estimated rip value is a history-based estimate from dated pull rates and the product price.${esc(rewritten)}</p>`;
  const meta = [asOf ? `As of ${asOf}` : "", rates ? `Pull rates updated ${rates}` : ""].filter(Boolean).join(". ");
  const script = `<script>
${aliasInstall.toString()}
var aliasApi=aliasInstall();
var aliasExpand=aliasApi.aliasExpand;
var didYouMean=aliasApi.didYouMean;
(function(){
  var era=document.getElementById("rip-era");
  var type=document.getElementById("rip-type");
  var set=document.getElementById("rip-set");
  var band=document.getElementById("rip-band");
  var count=document.getElementById("rip-count");
  var empty=document.getElementById("rip-empty");
  var clearBtn=document.getElementById("rip-clear");
  var qbox=document.getElementById("rip-q");
  var finder=document.getElementById("rip-finder");
  var hint=document.getElementById("rip-didyou");
  var sortEl=document.getElementById("rip-sort");
  var panel=document.getElementById("rip-filter-panel");
  var filtersBtn=document.getElementById("rip-filters");
  function scrollList(){
    var el=document.querySelector(".rip-filters")||document.getElementById("rip-count")||document.querySelector(".rip-list");
    if(el&&el.scrollIntoView) el.scrollIntoView({block:"start"});
  }
  function fold(s){ return String(s||"").toLowerCase().replace(/\\s+/g," ").trim(); }
  function needle(){
    var raw=qbox?qbox.value:"";
    var said=didYouMean(raw);
    if(hint){
      if(said){
        hint.hidden=false;
        hint.innerHTML='Did you mean <button type="button" data-q="'+said+'">'+said+'</button>';
      } else { hint.hidden=true; hint.textContent="Did you mean"; }
    }
    return aliasExpand(fold(raw));
  }
  function rowMatches(row, q){
    if(!q) return true;
    var blob=aliasExpand(fold(row.getAttribute("data-search")||""));
    return q.split(" ").every(function(w){ return w && blob.indexOf(w)!==-1; });
  }
  function reorder(){
    var list=document.getElementById("rip-list");
    if(!list) return;
    var mode=sortEl?sortEl.value:"";
    var rows=Array.prototype.slice.call(list.querySelectorAll(".rip-row"));
    rows.sort(function(a,b){
      if(mode==="name") return String(a.getAttribute("data-name")||"").localeCompare(String(b.getAttribute("data-name")||""));
      if(mode==="price") return Number(b.getAttribute("data-price")||0)-Number(a.getAttribute("data-price")||0);
      return Number(a.getAttribute("data-i")||0)-Number(b.getAttribute("data-i")||0);
    });
    rows.forEach(function(row){ list.appendChild(row); });
  }
  function paint(){
    var box=document.getElementById("rip-pills");
    if(!box) return;
    var bits=[];
    [era,type,set,band].forEach(function(el){
      if(!el||!el.value) return;
      var text=el.options&&el.selectedIndex>=0?el.options[el.selectedIndex].text:el.value;
      bits.push('<button type="button" class="rip-pill" data-clear="'+el.id+'">'+text+' <span>Remove</span></button>');
    });
    box.innerHTML=bits.join("");
    document.querySelectorAll(".rip-chip").forEach(function(btn){
      var key=btn.getAttribute("data-filter");
      var el=document.getElementById("rip-"+key);
      var on=!!(el&&el.value&&el.value===btn.getAttribute("data-value"));
      var all=!btn.getAttribute("data-value")&&el&&!el.value;
      btn.classList.toggle("is-on", on||all);
    });
  }
  function suggest(){
    if(!finder||!qbox) return;
    var q=fold(qbox.value);
    finder.innerHTML="";
    if(q.length<1){ finder.hidden=true; qbox.setAttribute("aria-expanded","false"); return; }
    var hits=[];
    document.querySelectorAll(".rip-row").forEach(function(row){
      if(hits.length>=6) return;
      if(!rowMatches(row, aliasExpand(q))) return;
      var img=row.querySelector("img");
      var name=row.getAttribute("data-name")||"";
      hits.push({ name:name, src:img?img.getAttribute("src"):"" });
    });
    if(!hits.length){ finder.hidden=true; qbox.setAttribute("aria-expanded","false"); return; }
    finder.hidden=false;
    qbox.setAttribute("aria-expanded","true");
    hits.forEach(function(hit){
      var btn=document.createElement("button");
      btn.type="button";
      btn.setAttribute("role","option");
      if(hit.src){
        var img=document.createElement("img");
        img.alt="";
        img.width=36;
        img.height=36;
        img.src=hit.src;
        btn.appendChild(img);
      }
      var span=document.createElement("span");
      span.textContent=hit.name;
      btn.appendChild(span);
      btn.addEventListener("click", function(){ qbox.value=hit.name; finder.hidden=true; apply(); });
      finder.appendChild(btn);
    });
  }
  function apply(){
    reorder();
    scrollList();
    var e=era?era.value:"";
    var t=type?type.value:"";
    var s=set?set.value:"";
    var b=band?band.value:"";
    var q=needle();
    var n=0;
    document.querySelectorAll(".rip-row").forEach(function(row){
      var ok=(!e||row.getAttribute("data-era")===e)&&(!t||row.getAttribute("data-type")===t)&&(!s||row.getAttribute("data-set")===s)&&(!b||row.getAttribute("data-band")===b)&&rowMatches(row,q);
      row.hidden=!ok;
      if(ok) n++;
    });
    if(count) count.textContent=n+" products";
    if(empty) empty.hidden=n!==0;
    var active=!!(e||t||s||b||(qbox&&qbox.value));
    if(clearBtn) clearBtn.hidden=!active;
    paint();
    suggest();
  }
  function resetAll(){
    [era,type,set,band].forEach(function(el){ if(el) el.value=""; });
    if(qbox) qbox.value="";
    if(sortEl) sortEl.value="";
    apply();
  }
  [era,type,set,band,sortEl].forEach(function(el){ if(el) el.addEventListener("change", apply); });
  if(qbox) qbox.addEventListener("input", apply);
  if(clearBtn) clearBtn.addEventListener("click", resetAll);
  if(filtersBtn&&panel) filtersBtn.addEventListener("click", function(){
    var open=panel.hasAttribute("hidden");
    if(open) panel.removeAttribute("hidden"); else panel.setAttribute("hidden","");
    filtersBtn.setAttribute("aria-expanded", open?"true":"false");
  });
  document.addEventListener("click", function(ev){
    var pill=ev.target&&ev.target.closest?ev.target.closest(".rip-pill"):null;
    if(pill){
      var el=document.getElementById(pill.getAttribute("data-clear")||"");
      if(el) el.value="";
      apply();
      return;
    }
    var mean=ev.target&&ev.target.closest?ev.target.closest("[data-q]"):null;
    if(mean&&qbox){ qbox.value=mean.getAttribute("data-q")||""; apply(); return; }
    var chipBtn=ev.target&&ev.target.closest?ev.target.closest(".rip-chip"):null;
    if(!chipBtn) return;
    var key=chipBtn.getAttribute("data-filter");
    var el=document.getElementById("rip-"+key);
    if(el) el.value=chipBtn.getAttribute("data-value")||"";
    apply();
  });
})();
</script>`;
  return `<main id="main" tabindex="-1" class="wrap"><style>${ROOT_CSS}${RIP_CSS}</style><div class="rip-head"><h1>${esc(label)}</h1>${explainer}${meta ? `<p class="muted" id="rip-asof">${esc(meta)}.</p>` : ""}</div>${sourceBlock}<div class="rip-tools">${poSlot("rip", "sealed")}</div>${RIP_HUB}${filters}<div class="rip-list" id="rip-list">${painted}</div>${script}</main>`;
}
