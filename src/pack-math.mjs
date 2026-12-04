// Pack math on a sealed product page. Numbers come from data/derived/pack-math.json.
// A missing row renders nothing. A row with no flag shows the math and no label.
const FLAGS = new Set(["Break down read", "Sealed premium", "Near breakeven"]);
const TAKE = "A take is our read of the numbers, not advice.";

function esc(s) {
  return String(s ?? "")
    .replaceAll("&", "&" + "amp;")
    .replaceAll("<", "&" + "lt;")
    .replaceAll(">", "&" + "gt;")
    .replaceAll('"', "&" + "quot;")
    .replaceAll("'", "&" + "#39;");
}

function cash(n) {
  if (n == null || n === "") return "";
  const x = Number(n);
  if (!Number.isFinite(x)) return "";
  const body = Math.abs(x).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (x < 0 ? "-" : "") + "$" + body;
}

function pct(n) {
  if (n == null || n === "") return "";
  const x = Number(n);
  if (!Number.isFinite(x)) return "";
  return (x < 0 ? "-" : "") + Math.abs(x).toFixed(1) + "%";
}

function day(value) {
  const d = String(value || "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : "";
}

// The sealed page id is tcgcsv-N. Pack math rows use the catalog id.
// redirects.json maps that catalog id to /p/tcgcsv-N.
export function packMathRowFor(doc, pageId, redirects) {
  const id = String(pageId || "");
  const rows = Array.isArray(doc?.rows) ? doc.rows : [];
  if (!id) return null;
  const direct = rows.find((row) => row && row.id === id);
  if (direct) return direct;
  const products = redirects?.products && typeof redirects.products === "object" ? redirects.products : {};
  for (const row of rows) {
    if (!row || !row.id) continue;
    const dest = String(products[row.id] || "");
    if (dest === `/p/${id}` || dest === id) return row;
  }
  return null;
}

export function renderPackMath(row) {
  if (!row || !row.id) return "";
  const packs = Number(row.packs);
  const sealed = Number(row.sealedPrice);
  const per = Number(row.sealedPerPack);
  const loose = Number(row.loosePrice);
  const total = Number(row.looseTotal);
  const sealedDay = day(row.sealedAsOf);
  if (!(packs > 0) || !(sealed > 0) || !(per > 0) || !(loose > 0) || !(total > 0) || !sealedDay) return "";
  const looseDay = day(row.looseAsOf);
  const gap = cash(row.gapUsd);
  const gapPct = pct(row.gapPct);
  const netSealed = cash(row.netSealed);
  const netLoose = cash(row.netLoose);
  const flag = FLAGS.has(row.flag) ? row.flag : "";
  const looseId = String(row.looseId || "");
  const looseHref = looseId ? `/p/${encodeURIComponent(looseId)}` : "";
  const looseBit = looseHref
    ? `<a href="${esc(looseHref)}">Loose pack</a> ${esc(cash(loose))}`
    : `Loose pack ${esc(cash(loose))}`;
  const dateLine = looseDay && looseDay !== sealedDay
    ? `TCGplayer market. Sealed price ${sealedDay}. Loose pack price ${looseDay}.`
    : `TCGplayer market, ${sealedDay}.`;
  const gapLine = gap && gapPct
    ? `The gap is ${gap} (${gapPct}).`
    : (gap ? `The gap is ${gap}.` : "");
  const netLine = netSealed && netLoose && Number(row.netSealed) > 0 && Number(row.netLoose) > 0
    ? `After fees, this product is ${netSealed} and the loose packs are ${netLoose}.`
    : "";
  return `<section class="pack-math" aria-label="Pack math">
<style>
.pack-math{margin:12px 0;padding:14px 16px;border-radius:18px;background:var(--surface);border:1px solid var(--line);color:var(--ink);max-width:100%}
.pack-math h2{margin:0 0 8px;font:600 16px/1.2 var(--sans);color:var(--ink)}
.pack-math p{margin:6px 0;font:500 16px/1.45 var(--sans);overflow-wrap:anywhere}
.pack-math a{color:inherit;text-decoration:underline}
.pack-math .flag{display:inline-block;margin:8px 0 0;padding:4px 10px;border-radius:999px;border:1px solid var(--brand);color:var(--ink);background:var(--veil);font:600 14px/1.3 var(--sans)}
</style>
<h2>Pack math</h2>
<p>This product is ${esc(cash(sealed))} for ${packs} packs, ${esc(cash(per))} per pack, as of ${esc(sealedDay)}.</p>
<p>${looseBit}. The packs inside add up to ${esc(cash(total))}.</p>
${gapLine ? `<p>${esc(gapLine)}</p>` : ""}
${netLine ? `<p>${esc(netLine)}</p>` : ""}
${flag ? `<p class="flag">${esc(flag)}</p><p>${esc(TAKE)}</p>` : ""}
<p class="muted">${esc(dateLine)}</p>
</section>`;
}
