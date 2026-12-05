// Cheapest Buy It Now line. Off until eBay's display rules can be met.
// The price block also shows TCGplayer market, and the file is nightly.
// BUY_IT_NOW_PUBLIC stays false. Pass { on: true } only in a test of the sentence.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const BUY_IT_NOW_PUBLIC = false;

export function money2(n) {
  return `$${Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function buyItNowLine(row, today, opts = {}) {
  if (!opts.on && !BUY_IT_NOW_PUBLIC) return "";
  if (!row || typeof row !== "object") return "";
  const day = String(row.date || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day !== String(today || "").slice(0, 10)) return "";
  const price = Number(row.price);
  const shipping = Number(row.shipping);
  const total = Number(row.total);
  const n = row.listingsCounted;
  if (!(price > 0) || !Number.isFinite(shipping) || shipping < 0 || !(total > 0)) return "";
  if (Math.round((price + shipping) * 100) !== Math.round(total * 100)) return "";
  if (!Number.isInteger(n) || n < 1) return "";
  const parts = day.split("-");
  const when = `${MONTHS[+parts[1] - 1]} ${+parts[2]}`;
  return `Cheapest Buy It Now on eBay: ${money2(price)} + ${money2(shipping)} shipping = ${money2(total)}, dated ${when}, ${n.toLocaleString("en-US")} listings counted`;
}

// Buy lists rank by landed total only while the public flag is on.
export function compareBuyRank(a, b, opts = {}) {
  const on = opts.on === true || BUY_IT_NOW_PUBLIC;
  const ta = Number(a?.buyItNow?.total);
  const tb = Number(b?.buyItNow?.total);
  if (on && ta > 0 && tb > 0 && ta !== tb) return ta - tb;
  return (Number(a?.price) || 0) - (Number(b?.price) || 0);
}
