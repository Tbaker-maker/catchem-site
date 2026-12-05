// Cheapest Buy It Now line. The row is one night from the listing-counts call.
// A missing row, a stale date, or a total that is not price plus shipping hides the line.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function money2(n) {
  return `$${Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function buyItNowLine(row, today) {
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

// Buy lists rank by landed total when both rows have one. Otherwise the market price order stays.
export function compareBuyRank(a, b) {
  const ta = Number(a?.buyItNow?.total);
  const tb = Number(b?.buyItNow?.total);
  if (ta > 0 && tb > 0 && ta !== tb) return ta - tb;
  return (Number(a?.price) || 0) - (Number(b?.price) || 0);
}
