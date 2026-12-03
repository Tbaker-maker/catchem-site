// Published fields for one studio draft. A missing value is omitted.
// Nothing here is invented. Price is the product row's TCGplayer market figure.
import { FEE_RATE, feeNoteText } from "../read-sheet.mjs";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function dayLabel(iso) {
  const s = String(iso || "").slice(0, 10);
  if (!DAY.test(s)) return "";
  return MONTHS[Number(s.slice(5, 7)) - 1] + " " + Number(s.slice(8, 10)) + ", " + s.slice(0, 4);
}

export function money(n) {
  const v = Number(n);
  if (!Number.isFinite(v) || !(v > 0)) return "";
  return "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function pctText(pct) {
  if (!Number.isFinite(pct)) return "";
  const abs = Math.abs(pct);
  if (abs < 0.05) return "";
  const digits = abs < 1 ? 2 : 1;
  const v = Math.round(pct * 10 ** digits) / 10 ** digits;
  if (Math.abs(v) < 0.05) return "";
  return (v > 0 ? "+" : "") + v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits }) + "%";
}

export function seriesPoints(row) {
  const hist = Array.isArray(row?.hist) ? row.hist : (Array.isArray(row?.series) ? row.series : []);
  const out = [];
  for (const point of hist) {
    if (!Array.isArray(point)) continue;
    const day = String(point[0] || "").slice(0, 10);
    const price = Number(point[1]);
    if (!DAY.test(day) || !(price > 0)) continue;
    out.push([day, price]);
  }
  out.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return out;
}

function windowOf(series) {
  if (series.length < 2) return null;
  const end = series[series.length - 1];
  const target = new Date(Date.parse(end[0] + "T00:00:00Z") - 30 * 86400000).toISOString().slice(0, 10);
  let then = null;
  for (const point of series) {
    if (point[0] <= target) then = point;
    else break;
  }
  if (!then || then[0] === end[0]) then = series[0];
  if (!then || then[0] === end[0] || !(then[1] > 0)) return null;
  const days = Math.round((Date.parse(end[0] + "T00:00:00Z") - Date.parse(then[0] + "T00:00:00Z")) / 86400000);
  if (!(days > 0)) return null;
  const pct = ((end[1] - then[1]) / then[1]) * 100;
  if (!Number.isFinite(pct)) return null;
  return { pct, days, p0: then[1], d0: then[0], p1: end[1], d1: end[0] };
}

function medianOf(series) {
  if (series.length < 2) return null;
  const vals = series.map((point) => point[1]).sort((a, b) => a - b);
  const mid = Math.floor(vals.length / 2);
  const med = vals.length % 2 ? vals[mid] : (vals[mid - 1] + vals[mid]) / 2;
  return med > 0 ? med : null;
}

function cleanText(value) {
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  if (!text || text === "null" || text === "undefined" || text === "NaN") return "";
  return text;
}

export function fieldsFromRow(row) {
  if (!row || typeof row !== "object" || !row.id) return null;
  const kind = row.kind === "sealed" ? "sealed" : "single";
  const series = seriesPoints(row);
  const win = windowOf(series);
  const price = Number(row.price) > 0 ? Number(row.price) : (series.length ? series[series.length - 1][1] : 0);
  const date = DAY.test(String(row.asOf || row.priceDate || "").slice(0, 10))
    ? String(row.asOf || row.priceDate).slice(0, 10)
    : (series.length ? series[series.length - 1][0] : "");
  const release = DAY.test(String(row.release || "").slice(0, 10)) ? String(row.release).slice(0, 10) : "";
  const year = release ? release.slice(0, 4) : (DAY.test(String(row.year || "")) ? String(row.year).slice(0, 4) : (/^\d{4}$/.test(String(row.year || "")) ? String(row.year) : ""));
  const artist = kind === "sealed" ? "" : cleanText(row.artist);
  const pid = Number(row.pid);
  const imageUrl = pid > 0 ? "/api/card-img?pid=" + String(Math.trunc(pid)) : "";
  const change = win ? pctText(win.pct) : "";
  let fee = "";
  if (win && win.p0 > 0 && win.p1 > 0 && change) {
    const note = feeNoteText(win.p0, win.p1);
    if (note && !note.includes("0.0%") && !note.includes("NaN")) fee = note;
  }
  const median = medianOf(series);
  const listings = Number.isInteger(row.listings) && row.listings >= 0 ? row.listings : null;
  const pageUrl = "https://catchemtcg.com" + (kind === "sealed" ? "/p/" : "/c/") + encodeURIComponent(String(row.id));
  const item = {
    id: String(row.id),
    kind,
    name: cleanText(row.name),
    set: cleanText(row.set || row.ownSet),
    num: cleanText(row.num || row.number),
    year,
    artist,
    price: price > 0 ? price : null,
    priceText: money(price),
    date,
    dateText: dayLabel(date),
    source: cleanText(row.source) || (price > 0 ? "TCGplayer market" : ""),
    change,
    period: win && change ? (win.days === 1 ? "1 day" : win.days + " days") : "",
    startPrice: win && change ? money(win.p0) : "",
    startDate: win && change ? dayLabel(win.d0) : "",
    median: median ? money(median) : "",
    feeNote: fee,
    listings: listings == null ? "" : listings.toLocaleString("en-US") + " listings counted",
    pageUrl,
    imageUrl,
    imageGap: imageUrl ? "" : "Picture not on file",
    series,
    readUrl: cleanText(row.readUrl),
  };
  void FEE_RATE;
  return item;
}

export function visiblePairs(item) {
  if (!item) return [];
  const rows = [
    ["Name", item.name],
    ["Set", item.set],
    ["Number", item.num],
    ["Year", item.year],
    ["Artist", item.artist],
    ["Price", item.priceText && item.dateText ? item.priceText + ", " + item.dateText : item.priceText],
    ["Source", item.source],
    ["Change", item.change],
    ["Period", item.period],
    ["Start price", item.startPrice],
    ["Start date", item.startDate],
    ["Median", item.median],
    ["Fee note", item.feeNote],
    ["Listings counted", item.listings],
    ["Page", item.pageUrl],
    ["Read", item.readUrl],
  ];
  return rows.filter((row) => row[1]);
}
