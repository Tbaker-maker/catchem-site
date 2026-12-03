import { ROOT_CSS } from "./design.mjs";
import { poSlot } from "./post-office/owner.mjs";
// Era filter for /reads. Labels, boundaries and rates come from era-buckets.json.
// A missing file or a missing eraBucket field hides the control.
// The list stays in the served order. This module does not sort or drop duplicates.

export const ERA_STORAGE_KEY = "catchem-reads-era";

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => {
    if (ch === "&") return "&" + "amp;";
    if (ch === "<") return "&" + "lt;";
    if (ch === ">") return "&" + "gt;";
    if (ch === '"') return "&" + "quot;";
    return "&#" + "39;";
  });
}

function clean(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

export function eraList(doc) {
  const raw = doc && Array.isArray(doc.eras) ? doc.eras : [];
  const out = [];
  const seen = new Set();
  for (const row of raw) {
    const id = clean(row?.id).toLowerCase();
    const label = clean(row?.label);
    if (!/^[a-z0-9-]{1,40}$/.test(id) || !label || seen.has(id)) continue;
    seen.add(id);
    out.push({ ...row, id });
  }
  return out;
}

export function eraReady(doc, reads) {
  if (!eraList(doc).length) return false;
  const list = Array.isArray(reads) ? reads : [];
  return list.some((row) => row && typeof row === "object" && Object.prototype.hasOwnProperty.call(row, "eraBucket"));
}

export function eraIds(read) {
  if (!read || typeof read !== "object") return [];
  if (Array.isArray(read.eraBuckets) && read.eraBuckets.length) {
    return read.eraBuckets.map((id) => clean(id).toLowerCase()).filter((id) => /^[a-z0-9-]{1,40}$/.test(id));
  }
  if (read.eraBucket == null || read.eraBucket === "") return [];
  const id = clean(read.eraBucket).toLowerCase();
  return /^[a-z0-9-]{1,40}$/.test(id) ? [id] : [];
}

export function filterReadsByEra(reads, era) {
  const list = Array.isArray(reads) ? reads : [];
  const want = clean(era).toLowerCase();
  if (!want) return list.slice();
  return list.filter((row) => eraIds(row).includes(want));
}

export function eraCounts(reads, doc) {
  const list = Array.isArray(reads) ? reads : [];
  const counts = { "": list.length };
  for (const row of eraList(doc)) counts[row.id] = filterReadsByEra(list, row.id).length;
  return counts;
}

export function selectedEra(query, doc) {
  const want = clean(query).toLowerCase();
  if (!want) return "";
  return eraList(doc).some((row) => row.id === want) ? want : "";
}

export function eraHref(era) {
  const id = clean(era).toLowerCase();
  return id ? "/reads?era=" + encodeURIComponent(id) : "/reads";
}

export function adjacentSameFamily(reads) {
  const list = Array.isArray(reads) ? reads : [];
  const hits = [];
  for (let i = 1; i < list.length; i++) {
    const a = clean(list[i - 1]?.family);
    const b = clean(list[i]?.family);
    if (a && a === b) hits.push({ left: list[i - 1]?.id || "", right: list[i]?.id || "", family: a });
  }
  return hits;
}

export function onlyFamilyLeft(reads, family) {
  const fams = new Set((Array.isArray(reads) ? reads : []).map((row) => clean(row?.family)).filter(Boolean));
  return fams.size === 1 && fams.has(clean(family));
}

function windowLines(row, source, asOf) {
  const lines = [];
  for (const win of Array.isArray(row?.windows) ? row.windows : []) {
    if (!win || win.suppressed === true) continue;
    const name = clean(win.name);
    const median = clean(win.medianChange);
    const share = clean(win.shareUp);
    const n = Number(win.n);
    const from = clean(win.from);
    const to = clean(win.to);
    if (!name || !median || !share || !Number.isFinite(n) || !from || !to) continue;
    const bits = [
      name + ": median change " + median + ", share up " + share + ", n " + String(n) + ", " + from + " to " + to + ".",
    ];
    if (source) bits.push(source + ".");
    if (asOf) bits.push("as of " + asOf + ".");
    lines.push(bits.join(" "));
  }
  return lines;
}

export function eraCardText(row, doc) {
  if (!row) return [];
  const lines = [];
  const boundary = clean(row.boundary);
  if (boundary) lines.push(boundary);
  const sets = Number(row.sets);
  const singles = Number(row.singles);
  if (Number.isFinite(sets) && Number.isFinite(singles)) lines.push(String(sets) + " sets. " + String(singles) + " singles.");
  lines.push(...windowLines(row, clean(doc?.source), clean(doc?.asOf)));
  return lines;
}

function glossaryHit(glossary, term) {
  const rows = Array.isArray(glossary?.terms) ? glossary.terms : [];
  const want = term.toLowerCase();
  return rows.find((row) => clean(row?.term).toLowerCase() === want && clean(row?.text)) || null;
}

function tip(glossary, term, used) {
  const key = term.toLowerCase();
  if (used.has(key)) return esc(term);
  const hit = glossaryHit(glossary, term);
  if (!hit) return esc(term);
  used.add(key);
  return `<span class="rd-tip" tabindex="0" role="button" aria-label="${esc(term)}">${esc(term)}<span class="rd-tip-pop" role="tooltip">${esc(hit.text)}</span></span>`;
}

function withTips(text, glossary, used) {
  const terms = (Array.isArray(glossary?.terms) ? glossary.terms : []).map((row) => clean(row?.term)).filter(Boolean);
  if (!terms.length) return esc(text);
  const sorted = terms.slice().sort((a, b) => b.length - a.length);
  let out = "";
  let i = 0;
  const src = String(text);
  while (i < src.length) {
    let found = null;
    for (const term of sorted) {
      if (src.slice(i, i + term.length).toLowerCase() === term.toLowerCase()) {
        found = term;
        break;
      }
    }
    if (!found) {
      out += esc(src[i]);
      i += 1;
      continue;
    }
    out += tip(glossary, found, used);
    i += found.length;
  }
  return out;
}

function readItem(read) {
  const href = String(read?.href || "");
  const hit = href.match(/\/(c|p)\/(tcgcsv-\d+)/);
  if (hit) return { id: hit[2], kind: hit[1] === "p" ? "sealed" : "single" };
  const sku = String(read?.sku || "");
  if (/^tcgcsv-\d+$/.test(sku)) return { id: sku, kind: read?.kind === "sealed" ? "sealed" : "single" };
  return null;
}

export function readHtml(read, glossary, used) {
  const headline = clean(read?.headline || read?.name || "");
  if (!headline) return "";
  const href = String(read?.href || "");
  const title = href.startsWith("/") ? `<a href="${esc(href)}">${withTips(headline, glossary, used)}</a>` : esc(headline);
  const bits = [`<h3>${title}</h3>`];
  if (clean(read?.lessonLine)) bits.push(`<p class="rd-lesson">${withTips(clean(read.lessonLine), glossary, used)}</p>`);
  if (clean(read?.whyItMatters)) bits.push(`<p class="rd-why">${withTips(clean(read.whyItMatters), glossary, used)}</p>`);
  if (clean(read?.safety)) bits.push(`<p class="rd-safety">${esc(clean(read.safety))}</p>`);
  if (read?.stale === true || clean(read?.staleNote)) bits.push(`<p class="rd-stale">${esc(clean(read.staleNote) || "Stale price.")}</p>`);
  if (clean(read?.thinNote)) bits.push(`<p class="rd-thin-note">${esc(clean(read.thinNote))}</p>`);
  if (Number.isFinite(Number(read?.n)) && String(read.n) !== "") {
    const n = Number(read.n);
    bits.push(`<p class="rd-thin">${esc("based on " + n + (n === 1 ? " card" : " cards"))}</p>`);
  }
  const item = readItem(read);
  if (item) bits.push(poSlot(item.id, item.kind));
  return `<article class="rd-read" data-id="${esc(read.id || "")}">${bits.join("")}</article>`;
}

const BOOT = `(function(){
  var group=document.getElementById("rd-era");
  if(!group) return;
  var KEY="catchem-reads-era";
  function nodes(){ return group.querySelectorAll("[role=radio]"); }
  group.addEventListener("click", function(ev){
    var node=ev.target && ev.target.closest ? ev.target.closest("[data-era]") : null;
    if(!node) return;
    try{ localStorage.setItem(KEY, node.getAttribute("data-era") || ""); }catch(e){}
  });
  group.addEventListener("keydown", function(ev){
    var order=["ArrowRight","ArrowDown","ArrowLeft","ArrowUp"];
    var at=order.indexOf(ev.key);
    if(at<0) return;
    var list=[].slice.call(nodes());
    if(!list.length) return;
    var cur=document.activeElement;
    var i=list.indexOf(cur);
    if(i<0) i=0;
    var step=at<2?1:-1;
    var next=list[(i+step+list.length)%list.length];
    ev.preventDefault();
    try{ localStorage.setItem(KEY, next.getAttribute("data-era") || ""); }catch(e){}
    if(next.href) location.href=next.href;
  });
})();`;

export function eraBoardHtml({ eraDoc = null, readsDoc = null, era = "", glossary = null } = {}) {
  const readRows = Array.isArray(readsDoc) ? readsDoc : (Array.isArray(readsDoc?.reads) ? readsDoc.reads : []);
  if (!eraReady(eraDoc, readRows)) return "";
  const eras = eraList(eraDoc);
  const picked = selectedEra(era, eraDoc);
  const counts = eraCounts(readRows, eraDoc);
  const shown = filterReadsByEra(readRows, picked);
  const used = new Set();
  const options = [{ id: "", label: "All" }, ...eras.map((row) => ({ id: row.id, label: clean(row.label) }))];
  const radios = options.map((opt) => {
    const on = opt.id === picked;
    const n = counts[opt.id] ?? 0;
    return `<a role="radio" aria-checked="${on ? "true" : "false"}" tabindex="${on ? "0" : "-1"}" data-era="${esc(opt.id)}" href="${esc(eraHref(opt.id))}">${esc(opt.label)} <span>${n}</span></a>`;
  }).join("");
  const current = eras.find((row) => row.id === picked) || null;
  const cardLines = current ? eraCardText(current, eraDoc) : [];
  const card = cardLines.length
    ? `<section class="rd-era-card" id="rd-era-card"><h2>How this era behaves</h2>${cardLines.map((line) => `<p>${withTips(line, glossary, used)}</p>`).join("")}</section>`
    : "";
  const label = current ? clean(current.label) : "";
  const empty = picked && !shown.length
    ? `<p class="rd-era-empty" id="rd-era-empty">No ${esc(label)} reads today <a href="/reads">All reads</a></p>`
    : "";
  const items = shown.map((row) => readHtml(row, glossary, used)).filter(Boolean).join("");
  return `<section class="rd-era-board" id="rd-era-board">
<style>${ROOT_CSS}
.rd-era{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}
.rd-era a{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;min-width:44px;padding:0 12px;border-radius:999px;background:var(--paper);color:var(--ink);text-decoration:none;font:600 14px/1.2 var(--sans)}
.rd-era a[aria-checked="true"]{background:var(--paper);color:var(--ink)}
.rd-era-card,.rd-read{background:var(--surface);border-radius:18px;padding:12px 14px;margin:0 0 10px}
.rd-era-card h2,.rd-read h3{margin:0 0 6px;font-size:16px}
.rd-era-card p,.rd-read p{margin:0 0 6px}
.rd-era-empty{margin:0 0 10px}
.rd-tip{position:relative;border-bottom:1px dotted var(--dim)}
.rd-tip-pop{display:none;position:absolute;left:0;top:100%;z-index:2;min-width:180px;padding:8px;background:var(--paper);color:var(--ink);border-radius:10px;font-size:13px}
.rd-tip:focus .rd-tip-pop,.rd-tip:hover .rd-tip-pop{display:block}
@media (min-width:1280px){
  .rd-era-board{max-width:1040px}
}
</style>
<div class="rd-era" id="rd-era" role="radiogroup" aria-label="Era">${radios}</div>
${card}
${empty}
<div class="rd-era-list" id="rd-era-list">${items}</div>
<script>${BOOT}</script>
</section>`;
}
