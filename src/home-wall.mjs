// Home hero product wall. Reads movers.json rows that are already on file.
// Singles use the small TCGplayer photo by product id. Sealed uses only a passed cutout.
// Held prices are left out. Fewer than three usable rows draws no wall and no numbers.
import { sealedCutoutSrc, tcgPid } from "./catalogue-image.mjs";
import { loadJson } from "./data.mjs";

export const HOME_WALL_MARK = '<div class="wall" id="home-wall"></div>';

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => {
    if (c === "&") return "&" + "amp;";
    if (c === "<") return "&" + "lt;";
    if (c === ">") return "&" + "gt;";
    if (c === '"') return "&" + "quot;";
    return "&" + "#39;";
  });
}

function money(v) {
  return "$" + Number(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function dayText(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  return m && MONTHS[Number(m[2]) - 1] ? `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}` : "";
}

function usable(row, held, sealed, cutDoc) {
  if (!row || typeof row !== "object" || held[row.id]) return null;
  const price = Number(row.price);
  const pct = Number(row.changePct);
  const win = Number(row.windowDays);
  if (!(price > 0) || !Number.isFinite(pct) || !(win > 0)) return null;
  if (!/^\/(c|p)\/[A-Za-z0-9._-]+$/.test(String(row.href || ""))) return null;
  let src = "";
  if (sealed) {
    const cut = sealedCutoutSrc({ ...row, kind: "sealed" }, cutDoc);
    src = cut ? cut.src : "";
  } else {
    const pid = tcgPid(row);
    src = pid ? "/api/card-img?pid=" + pid : "";
  }
  if (!src) return null;
  return { id: String(row.id), name: String(row.name || ""), href: String(row.href), price, pct, win, src, sealed };
}

export function pickWall(doc, cutDoc, hold) {
  const held = hold && hold.ids && typeof hold.ids === "object" ? hold.ids : {};
  const list = (key, sealed) => (Array.isArray(doc && doc[key]) ? doc[key] : []).map((row) => usable(row, held, sealed, cutDoc)).filter(Boolean);
  const rise = list("singlesRising", false);
  const fall = list("singlesFalling", false);
  const box = list("sealedRising", true);
  const order = [rise[0], box[0], rise[1], box[1], fall[0], rise[2]];
  const seen = new Set();
  const out = [];
  for (const row of order) {
    if (!row || seen.has(row.id)) continue;
    seen.add(row.id);
    out.push(row);
  }
  return out.length >= 3 ? out : [];
}

export function wallHtml(doc, cutDoc, hold) {
  const day = dayText(doc && doc.asOf);
  const rows = day ? pickWall(doc, cutDoc, hold) : [];
  if (!rows.length) return HOME_WALL_MARK;
  const cards = rows.map((row, i) => {
    const up = row.pct >= 0;
    const mag = Math.abs(Math.round(row.pct * 10) / 10);
    const side = i === 0 ? " side" : i === 2 ? " side r" : "";
    const chip = `<span class="chip ${up ? "up" : "down"}" aria-label="${up ? "up" : "down"} ${mag} percent in ${row.win} days">${up ? "\u25B2" : "\u25BC"} ${mag}% <small>${row.win}d</small></span>`;
    const eager = i < 2 ? ' loading="eager" fetchpriority="high"' : ' loading="lazy"';
    return `<a class="wc wc${i + 1}${side}" href="${esc(row.href)}"><img src="${esc(row.src)}" alt="${esc(row.name)}" width="156" height="150"${eager}><span class="wc-p"><b>${money(row.price)}</b>${chip}</span></a>`;
  }).join("");
  return `<div class="wall" id="home-wall"><div class="glow" aria-hidden="true"></div>${cards}<p class="wall-src">TCGplayer market, ${esc(day)}.</p></div>`;
}

export async function paintHomeWall(html, fetchImpl = fetch) {
  const src = String(html || "");
  if (!src.includes(HOME_WALL_MARK)) return src;
  let block = HOME_WALL_MARK;
  try {
    const [doc, cut, hold] = await Promise.all([
      loadJson("movers.json", fetchImpl),
      loadJson("sealed-cutouts.json", fetchImpl).catch(() => null),
      loadJson("price-hold.json", fetchImpl).catch(() => null),
    ]);
    block = wallHtml(doc, cut, hold);
  } catch {
    block = HOME_WALL_MARK;
  }
  return src.replace(HOME_WALL_MARK, () => block);
}
