// One evidence snapshot for a published read. Figures come only from the
// record. Nothing is invented, and the word sold is never rewritten.

function one(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function day(value) {
  const m = String(value || "").match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : "";
}

function money(n) {
  const x = Number(n);
  if (!Number.isFinite(x) || !(x > 0)) return null;
  return x;
}

export function readEvidence(row) {
  const soldRaw = row && row.sold;
  let sold = null;
  if (soldRaw && typeof soldRaw === "object") {
    const n = Number(soldRaw.n);
    const median = money(soldRaw.median);
    const first = day(soldRaw.first);
    const last = day(soldRaw.last);
    if (Number.isInteger(n) && n > 0 && median && first && last) {
      sold = { n, median, first, last };
    }
  }
  const thin = row && row.thin;
  let listings = null;
  if (thin && typeof thin === "object") {
    const n = Number(thin.listingsCounted);
    const date = day(thin.listingsDate);
    if (Number.isInteger(n) && n >= 0 && date) listings = { n, date };
  }
  const amount = money(row && row.price);
  const priceDate = day(row && (row.priceAsOf || row.asOf));
  const market = amount ? { amount, source: one(row && row.source), date: priceDate } : null;
  const g = row && row.grading;
  let grading = null;
  if (g && typeof g === "object" && money(g.raw) && money(g.psa9) && money(g.psa10)) {
    grading = { raw: money(g.raw), psa9: money(g.psa9), psa10: money(g.psa10) };
  }
  return {
    headline: one(row && row.headline),
    plain: one(row && row.plain),
    market,
    sold,
    listings,
    grading,
    source: one(row && row.source),
  };
}
