// Price ledger for one item. No remote reads. Source verdicts from the
// 2026-12-04 check live in catchem-data-private/docs/source-checks.md.
// Collectr automated read: blocked. Shiny automated read: blocked.
// eBay sold pages: blocked. A licensed eBay sold feed needs a key.
//
// gap $ = other price minus Catch'em price
// gap % = gap $ / Catch'em price
// proceeds after 13% fees = price * 0.87

export const SOURCE_ORDER = ["catchem", "collectr", "shiny", "ebaySold", "ebayListings"];

export const SOURCE_VERDICTS = {
  collectr: "blocked",
  shiny: "blocked",
  ebaySold: "needs-a-key",
};

// Empty on purpose. A blocked or needs-a-key source is not read from the network.
export const FETCH_ALLOWLIST = [];

export const TAKE_LINE = "A take is our read of the numbers, not advice.";
export const DISCLAIMER = "Not financial advice. We are not a fiduciary. Past prices are not a forecast.";

// Warning boundaries stated in the job. Confidence weights stay in the private rules file.
export const WARN_STALE_DAYS = 2;
export const WARN_THIN_LISTINGS = 10;
export const WARN_SOLD_DAYS = 30;
export const FEE_KEEP = 0.87;

const MISSING = {
  catchem: "Catch'em price not on file",
  collectr: "Collectr price not on file",
  shiny: "Shiny price not on file",
  ebaySold: "eBay sold not on file",
  ebayListings: "eBay listings counted not on file",
};

const NAMES = {
  catchem: "Catch'em",
  collectr: "Collectr",
  shiny: "Shiny",
  ebaySold: "eBay sold",
  ebayListings: "eBay listings counted",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function money(value) {
  const n = Math.round(Number(value) * 100) / 100;
  if (!Number.isFinite(n)) return "";
  const sign = n < 0 ? "-" : "";
  const abs = Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${sign}$${abs}`;
}

export function pctText(ratio) {
  const n = Math.abs(Number(ratio)) * 100;
  if (!Number.isFinite(n)) return "";
  const rounded = Math.round(n * 10) / 10;
  return `${Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)}%`;
}

export function shortDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  if (!m) return "";
  return `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}`;
}

export function daysBetween(from, to) {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.round((b - a) / 86400000);
}

// Hand-worked: Catch'em 100, other 118.
// gap $ = 18. gap % = 0.18. proceeds at 118 = 102.66. proceeds at 100 = 87. gap after fees = 15.66.
export function gapMath(catchPrice, otherPrice) {
  const gapDollar = round2(otherPrice - catchPrice);
  const gapPct = catchPrice === 0 ? null : (otherPrice - catchPrice) / catchPrice;
  const proceedsOther = round2(otherPrice * FEE_KEEP);
  const proceedsCatch = round2(catchPrice * FEE_KEEP);
  const gapAfterFees = round2(proceedsOther - proceedsCatch);
  return { gapDollar, gapPct, proceedsOther, proceedsCatch, gapAfterFees };
}

function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

function dayOk(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ""));
}

function priceOk(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? round2(n) : null;
}

export function itemFromProduct(card, opts = {}) {
  if (!card) return null;
  const sealed = card.kind === "sealed" || opts.sealed === true;
  const date = String(opts.endDay || card.asOf || card.priceDate || "").slice(0, 10);
  const price = opts.price === null ? null : priceOk(opts.price != null ? opts.price : card.price);
  const listingsN = Number(opts.listingsN);
  const listingsDate = String(opts.listingsDate || "").slice(0, 10);
  const listingsMedian = priceOk(opts.listingsMedian);
  const playedKey = String(opts.conditionKey || "").toUpperCase();
  return {
    id: String(card.id || ""),
    name: String(card.name || ""),
    sealed,
    vintage: opts.vintage === true,
    japanese: opts.japanese === true,
    played: !sealed && ["LP", "MP", "HP", "DMG"].includes(playedKey),
    collectrImported: opts.collectrImported === true,
    catchem: price != null && dayOk(date) ? { price, date, n: null, label: "TCGplayer market" } : null,
    collectr: normalizeSource(opts.collectr),
    shiny: normalizeSource(opts.shiny),
    ebaySold: opts.ebaySold && opts.ebaySold.licensed === true ? normalizeSold(opts.ebaySold) : null,
    ebayListings: Number.isFinite(listingsN) && listingsN >= 0 && dayOk(listingsDate)
      ? { price: listingsMedian, date: listingsDate, n: listingsN }
      : null,
  };
}

function normalizeSource(row) {
  if (!row || !dayOk(row.date)) return null;
  const price = priceOk(row.price);
  if (price == null) return null;
  const n = Number(row.n);
  return { price, date: String(row.date).slice(0, 10), n: Number.isFinite(n) ? n : null };
}

function normalizeSold(row) {
  const base = normalizeSource(row);
  if (!base) return null;
  return {
    ...base,
    licensed: true,
    low: priceOk(row.low),
    high: priceOk(row.high),
    from: dayOk(row.from) ? String(row.from).slice(0, 10) : base.date,
    to: dayOk(row.to) ? String(row.to).slice(0, 10) : base.date,
  };
}

export function priceLedger(item, rules, asOf) {
  const today = dayOk(asOf) ? asOf : newestDate(item);
  const rows = SOURCE_ORDER.map((key) => rowFor(key, item, rules, today));
  const catchRow = rows[0];
  const confidence = scoreConfidence(rows, item, rules, today);
  const gaps = rows.filter((row) => row.key !== "catchem" && row.price != null && catchRow.price != null).map((row) => {
    const math = gapMath(catchRow.price, row.price);
    return {
      key: row.key,
      name: row.name,
      date: row.date,
      ...math,
      line: gapLine(row.name, math.gapPct, row.date),
    };
  });
  const sold = soldPanel(item?.ebaySold, rules);
  const itemNotes = itemNotesFor(item);
  const collectrPct = rows.find((row) => row.key === "collectr");
  const ofCollectr = collectrPct && collectrPct.price != null
    ? { price: round2(collectrPct.price * 0.8), date: collectrPct.date, line: `80% of Collectr is ${money(collectrPct.price * 0.8)}, dated ${shortDate(collectrPct.date)}.` }
    : null;
  return { asOf: today, rows, confidence, gaps, sold, ofCollectr, itemNotes, warnings: rows.flatMap((row) => row.warnings).concat(itemNotes) };
}

function newestDate(item) {
  const dates = SOURCE_ORDER.map((key) => item?.[key]?.date).filter(dayOk).sort();
  return dates.at(-1) || "";
}

function rowFor(key, item, rules, today) {
  const raw = item?.[key] || null;
  const name = NAMES[key];
  if (!raw || raw.price == null && key !== "ebayListings") {
    if (key === "ebayListings" && raw && raw.n != null && dayOk(raw.date)) {
      return listingsRow(raw, today);
    }
    return { key, name, missing: MISSING[key], price: null, date: "", n: null, stale: false, thin: false, warnings: [] };
  }
  if (key === "ebayListings") return listingsRow(raw, today);
  if (key === "ebaySold") {
    if (raw.licensed !== true) {
      return { key, name, missing: MISSING.ebaySold, price: null, date: "", n: null, stale: false, thin: false, warnings: [] };
    }
    return soldRow(raw, rules, today);
  }
  const age = today ? daysBetween(raw.date, today) : null;
  const stale = age != null && age > WARN_STALE_DAYS;
  const thin = raw.n != null && raw.n < WARN_THIN_LISTINGS;
  const warnings = [];
  if (stale) warnings.push(`Price is ${age} days old.`);
  if (thin) warnings.push(`${raw.n} listings counted.`);
  return {
    key,
    name,
    missing: "",
    price: raw.price,
    date: raw.date,
    n: raw.n,
    label: raw.label || "",
    stale,
    thin,
    warnings: key === "catchem" ? warnings : warnings,
  };
}

function listingsRow(raw, today) {
  const age = today ? daysBetween(raw.date, today) : null;
  const thin = raw.n < WARN_THIN_LISTINGS;
  const stale = age != null && age > WARN_STALE_DAYS;
  const warnings = [];
  if (stale) warnings.push(`Price is ${age} days old.`);
  if (thin) warnings.push(`${raw.n} listings counted.`);
  return {
    key: "ebayListings",
    name: NAMES.ebayListings,
    missing: "",
    price: raw.price,
    date: raw.date,
    n: raw.n,
    stale,
    thin,
    warnings,
  };
}

function soldRow(raw, rules, today) {
  const minN = Number(rules?.soldMinN);
  const age = today && dayOk(raw.to || raw.date) ? daysBetween(raw.to || raw.date, today) : null;
  const thin = !Number.isFinite(minN) || raw.n == null || raw.n < minN;
  const stale = age != null && age > WARN_SOLD_DAYS;
  const warnings = [];
  if (stale) warnings.push("Last sold is over 30 days old.");
  return {
    key: "ebaySold",
    name: NAMES.ebaySold,
    missing: thin ? "" : "",
    price: thin ? null : raw.price,
    date: raw.date,
    n: raw.n,
    low: raw.low,
    high: raw.high,
    from: raw.from,
    to: raw.to,
    stale,
    thin,
    held: thin,
    warnings,
  };
}

export function soldPanel(sold, rules) {
  if (!sold || sold.licensed !== true) return { text: MISSING.ebaySold, shown: false };
  const minN = Number(rules?.soldMinN);
  if (!Number.isFinite(minN) || sold.n == null || sold.n < minN) return { text: "Not enough sales on file.", shown: false };
  const low = priceOk(sold.low);
  const high = priceOk(sold.high);
  const range = low != null && high != null ? `${money(low)} to ${money(high)}` : "";
  const span = dayOk(sold.from) && dayOk(sold.to) ? `${shortDate(sold.from)} to ${shortDate(sold.to)}` : shortDate(sold.date);
  return {
    shown: true,
    text: `${sold.n} sales, ${span}. Median ${money(sold.price)}.${range ? ` Low to high ${range}.` : ""}`,
    n: sold.n,
    median: sold.price,
    low,
    high,
    from: sold.from,
    to: sold.to,
  };
}

function itemNotesFor(item) {
  const notes = [];
  if (item?.vintage) notes.push("Vintage is on this row.");
  if (item?.japanese) notes.push("Japanese is on this row.");
  if (item?.played && !item?.sealed) notes.push("Played is on this row.");
  return notes;
}

function gapLine(name, gapPct, date) {
  const when = shortDate(date);
  if (gapPct === 0) return `${name} matches our price, dated ${when}.`;
  const dir = gapPct > 0 ? "above" : "under";
  return `${name} is ${pctText(gapPct)} ${dir} our price, dated ${when}.`;
}

export function scoreConfidence(rows, item, rules, today) {
  const spec = rules?.confidence;
  if (!spec || !Array.isArray(spec.lower) || !Number.isFinite(Number(spec.start))) {
    return { score: null, text: "Confidence rules are not on file." };
  }
  let score = Number(spec.start);
  const reasons = [];
  for (const rule of spec.lower) {
    const hit = confidenceHit(rule, rows, item, today);
    if (!hit) continue;
    score -= Number(rule.by) || 0;
    reasons.push(hit);
  }
  const floor = Number.isFinite(Number(spec.floor)) ? Number(spec.floor) : 1;
  score = Math.max(floor, Math.min(Number(spec.start), score));
  const why = reasons.length ? ` ${reasons.join(" ")}` : "";
  return { score, reasons, text: `Confidence ${score} of ${spec.start}.${why}` };
}

function confidenceHit(rule, rows, item, today) {
  if (rule.when === "olderThan") {
    const days = Number(rule.days);
    for (const row of rows) {
      if (!row.date || row.price == null) continue;
      const age = daysBetween(row.date, today);
      if (age != null && age > days) return `${row.name} price is ${age} days old.`;
    }
  }
  if (rule.when === "listingsUnder") {
    const n = Number(rule.n);
    for (const row of rows) {
      if (row.n == null) continue;
      if (row.n < n) return `${row.name} has ${row.n} listings counted.`;
    }
  }
  if (rule.when === "gapOver") {
    const band = Number(rule.pct);
    const base = rows.find((row) => row.key === "catchem" && row.price != null);
    if (!base) return "";
    for (const row of rows) {
      if (row.key === "catchem" || row.price == null) continue;
      const gap = Math.abs((row.price - base.price) / base.price);
      if (gap > band) return `${row.name} is ${pctText(gap)} away from our price.`;
    }
  }
  return "";
}

function esc(value) {
  return String(value ?? "").replace(/[&<>"]/g, (ch) => {
    if (ch === "&") return "&" + "amp;";
    if (ch === "<") return "&" + "lt;";
    if (ch === ">") return "&" + "gt;";
    return "&" + "quot;";
  });
}

const CSS = `.pc-ledger{margin:16px 0;padding:16px;border-radius:18px;background:#f6f1e7;color:#16140f;border:1px solid #16140f}
.pc-ledger h2,.pc-ledger h3{margin:0 0 8px;font:600 18px/1.2 var(--sans,sans-serif);color:#16140f}
.pc-ledger h3{font-size:16px;margin-top:14px}
.pc-ledger p,.pc-ledger li{font:500 15px/1.4 var(--sans,sans-serif);margin:0 0 8px}
.pc-ledger ol{margin:0;padding-left:18px}
.pc-ledger .pc-flag{display:inline-block;margin-left:6px;padding:2px 8px;border-radius:999px;background:#e0b000;color:#16140f;font:600 12px/1.3 var(--sans,sans-serif)}
.pc-ledger .pc-take,.pc-ledger .pc-note,.pc-ledger .pc-about p{font-size:14px}
.pc-ledger summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font:600 15px/1.3 var(--sans,sans-serif);color:#16140f}
@media(max-width:390px){.pc-ledger{padding:12px}.pc-ledger p,.pc-ledger li{font-size:14px}}`;

const ABOUT_ALL = "Collectr, Shiny and eBay sold prices aren't shown because their terms don't allow automated reading.";

function aboutLine(shown) {
  const hidden = [];
  if (!shown.has("collectr")) hidden.push("Collectr");
  if (!shown.has("shiny")) hidden.push("Shiny");
  if (!shown.has("ebaySold")) hidden.push("eBay sold");
  if (!hidden.length) return "";
  if (hidden.length === 3) return ABOUT_ALL;
  const list = hidden.length === 1 ? hidden[0] : `${hidden[0]} and ${hidden[1]}`;
  return `${list} prices aren't shown because their terms don't allow automated reading.`;
}

function publicRows(item, ledger) {
  if (!ledger) return [];
  return ledger.rows.filter((row) => {
    if (row.key === "shiny") return false;
    if (row.key === "collectr") return item?.collectrImported === true && row.price != null;
    if (row.key === "ebaySold") return row.price != null;
    if (row.key === "catchem") return row.price != null;
    if (row.key === "ebayListings") return row.price != null || row.n != null;
    return false;
  });
}

// Public pages. The ledger function still names every missing source.
// This view draws a row only when that source can show a price here.
export function priceLedgerPublicHtml(item, ctx = {}) {
  const rules = ctx.rules || null;
  const asOf = ctx.asOf || item?.catchem?.date || "";
  const ledger = item ? priceLedger(item, rules, asOf) : null;
  const rows = publicRows(item, ledger);
  const shown = new Set(rows.map((row) => row.key));
  const priced = rows.filter((row) => row.price != null);
  const catchRow = priced.find((row) => row.key === "catchem");
  const gaps = catchRow && priced.length >= 2
    ? ledger.gaps.filter((gap) => shown.has(gap.key))
    : [];
  const extra = [];
  if (ledger?.ofCollectr && shown.has("collectr")) extra.push(`<p>${esc(ledger.ofCollectr.line)}</p>`);
  if (ledger && typeof ledger.confidence.score === "number" && Number.isFinite(ledger.confidence.score)) extra.push(`<p>${esc(ledger.confidence.text)}</p>`);
  if (ledger?.itemNotes?.length) extra.push(`<p>${esc(ledger.itemNotes.join(" "))}</p>`);
  if (gaps.length) {
    extra.push("<h3>Gaps</h3>");
    for (const gap of gaps) {
      extra.push(`<p>${esc(gap.line)} Gross gap ${esc(money(gap.gapDollar))} (${esc(pctText(gap.gapPct))}). After 13% fees, proceeds are ${esc(money(gap.proceedsOther))} at ${esc(gap.name)} and ${esc(money(gap.proceedsCatch))} at our price. Gap after fees ${esc(money(gap.gapAfterFees))}.</p>`);
    }
  }
  const lines = rows.map(renderRow).join("");
  const list = lines ? `<ol>${lines}</ol>` : "";
  const about = aboutLine(shown);
  const aboutHtml = about ? `<details class="pc-about"><summary>About these prices</summary><p>${esc(about)}</p></details>` : "";
  // A quiet render drops the take line and the advice note. Collection asks
  // for it: that language belongs in the terms, not on the page.
  const takeHtml = ctx.quiet === true ? "" : `<p class="pc-take">${esc(TAKE_LINE)}</p>`;
  const noteHtml = ctx.quiet === true ? "" : `<p class="pc-note">${esc(DISCLAIMER)}</p>`;
  return `<section class="pc-ledger" aria-label="Price check" data-pc="1"><style>${CSS}</style><h2>Price check</h2>${takeHtml}${list}${extra.join("")}${aboutHtml}${noteHtml}</section>`;
}

export function priceLedgerHtml(item, ctx = {}) {
  const rules = ctx.rules || null;
  const asOf = ctx.asOf || item?.catchem?.date || "";
  const ledger = item ? priceLedger(item, rules, asOf) : null;
  const lines = ledger ? ledger.rows.map(renderRow).join("") : SOURCE_ORDER.map((key) => `<li>${esc(MISSING[key])}</li>`).join("");
  const extra = [];
  if (ledger?.ofCollectr) extra.push(`<p>${esc(ledger.ofCollectr.line)}</p>`);
  if (ledger) extra.push(`<h3>Sold comps</h3><p>${esc(ledger.sold.text)}</p>`);
  else extra.push(`<h3>Sold comps</h3><p>${esc(MISSING.ebaySold)}</p>`);
  if (ledger?.itemNotes?.length) extra.push(`<p>${esc(ledger.itemNotes.join(" "))}</p>`);
  if (ledger) extra.push(`<p>${esc(ledger.confidence.text)}</p>`);
  else extra.push(`<p>Confidence rules are not on file.</p>`);
  if (ledger?.gaps.length) {
    extra.push(`<h3>Gaps</h3>`);
    for (const gap of ledger.gaps) {
      extra.push(`<p>${esc(gap.line)} Gross gap ${esc(money(gap.gapDollar))} (${esc(pctText(gap.gapPct))}). After 13% fees, proceeds are ${esc(money(gap.proceedsOther))} at ${esc(gap.name)} and ${esc(money(gap.proceedsCatch))} at our price. Gap after fees ${esc(money(gap.gapAfterFees))}.</p>`);
    }
  } else if (ledger && ledger.rows[0].price == null) {
    extra.push(`<p>Catch'em price not on file, so the gap is not computed.</p>`);
  }
  const intro = item?.name ? `<p>${esc(item.name)}</p>` : `<p>Open a product to see each source beside the Catch'em price.</p>`;
  return `<section class="pc-ledger" aria-label="Price check" data-pc="1"><style>${CSS}</style><h2>Price check</h2>${intro}<p class="pc-take">${esc(TAKE_LINE)}</p><ol>${lines}</ol>${extra.join("")}<p class="pc-note">${esc(DISCLAIMER)}</p></section>`;
}

function renderRow(row) {
  if (row.missing) return `<li>${esc(row.missing)}</li>`;
  if (row.held) return `<li>${esc(row.name)}: Not enough sales on file.</li>`;
  if (row.key === "ebayListings") {
    const when = row.date ? shortDate(row.date) : "";
    const price = row.price != null ? money(row.price) : "";
    const thin = row.thin ? " (thin)" : "";
    const line = `${row.n} listings counted on eBay${when ? ` on ${when}` : ""}${price ? `, ${price}` : ""}${thin}.`;
    const stale = (row.warnings || []).find((bit) => String(bit).startsWith("Price is"));
    return `<li>${esc(stale ? `${line} ${stale}` : line)}</li>`;
  }
  const bits = [row.name];
  if (row.price != null) bits.push(money(row.price));
  if (row.label) bits.push(row.label);
  if (row.n != null && row.key === "ebaySold") bits.push(`${row.n} sales`);
  if (row.date) bits.push(`dated ${shortDate(row.date)}`);
  const flags = [row.stale ? "Stale" : "", row.thin ? "Thin" : ""].filter(Boolean).map((flag) => `<span class="pc-flag">${flag}</span>`).join("");
  const warns = row.warnings.length ? ` ${row.warnings.join(" ")}` : "";
  return `<li>${esc(bits.join(", "))}.${flags}${warns ? ` ${esc(warns)}` : ""}</li>`;
}

export function selfCheckItem(fileRow, rules) {
  const item = {
    id: String(fileRow.id || ""),
    name: String(fileRow.name || fileRow.id || ""),
    sealed: fileRow.sealed === true,
    catchem: priceOk(fileRow.price) != null && dayOk(fileRow.date) ? { price: priceOk(fileRow.price), date: fileRow.date, n: null, label: "TCGplayer market" } : null,
    collectr: fileRow.collectr || null,
    shiny: fileRow.shiny || null,
    ebaySold: fileRow.ebaySold || null,
    ebayListings: fileRow.ebayListings || null,
  };
  const ledger = priceLedger(item, rules, fileRow.asOf || fileRow.date || "");
  const catchRow = ledger.rows.find((row) => row.key === "catchem");
  const failures = [];
  if (priceOk(fileRow.price) == null || !dayOk(fileRow.date)) failures.push("price is not on the file");
  else if (catchRow.price !== priceOk(fileRow.price) || catchRow.date !== fileRow.date) {
    failures.push(`Catch'em ${catchRow.price ?? "missing"} on ${catchRow.date || "no date"} vs file ${fileRow.price} on ${fileRow.date}`);
  }
  for (const key of ["collectr", "shiny", "ebaySold"]) {
    const row = ledger.rows.find((entry) => entry.key === key);
    const fileHas = item[key] && item[key].price != null;
    if (!fileHas && row.price != null) failures.push(`${NAMES[key]} showed ${row.price} with no file row`);
  }
  return {
    id: item.id,
    status: failures.length ? "FAIL" : "OK",
    failures,
    catchem: catchRow.price,
    date: catchRow.date,
    source: fileRow.source || "TCGplayer market",
    collectr: ledger.rows.find((row) => row.key === "collectr").missing || ledger.rows.find((row) => row.key === "collectr").price,
    shiny: ledger.rows.find((row) => row.key === "shiny").missing || ledger.rows.find((row) => row.key === "shiny").price,
    ebaySold: ledger.sold.text,
  };
}
