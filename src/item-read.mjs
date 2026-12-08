import { ROOT_CSS } from "./design.mjs";
// "Our read" block on /c/* and /p/* pages, from the item's row in feed/items/<set>.json.
// Every figure carries its date. Empty fields hide; no block when nothing is backed.
import { factChips, factCards, READ_FOOT, numbersTable, oneSentence, TABLE_CSS } from "./read-sheet.mjs";
import { banGuard } from "./advice-rules.mjs";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Shared advice-phrase rules (Catchem-data rules/advice-phrases.json). "supply" is a house rule: say listings counted.
const BANNED = banGuard("item read", /\bsupply\b/i);
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const short = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(iso || "") ? `${months[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}` : "");
function detailLabel(title) {
  const t = String(title || "Detail").trim() || "Detail";
  if ((t === "At the high" || t === "Listings counted") && !t.endsWith(":")) return t + ":";
  return t;
}

export function itemReadBlock(f, { skipRip = false, skipRotation = false, skipWindows = false, kind = "", read = null } = {}) {
  if (!f || typeof f !== "object") return "";
  const doc = { ...f, id: f.id || "item", asOf: f.asOf || f.item?.priceAsOf || "", kind: kind || f.kind || f.item?.kind || "" };
  if (skipRip) delete doc.rip;
  // Same chips, same order as the feed read: listings counted, price windows, eBay gap, rotation.
  const chips = factChips(doc, { table: true });
  if (!skipRotation && doc.rotation && (doc.rotation.mark || doc.rotation.status)) chips.push(`<li class="rd-chip">${esc([doc.rotation.mark ? `Mark ${doc.rotation.mark}` : "", doc.rotation.status].filter(Boolean).join(" · "))}</li>`);
  const fc = factCards(doc);
  const line = oneSentence(String(doc.line || doc.breakdown?.sections?.[0]?.text || "").trim());
  const lineHtml = line && !BANNED.test(line) && !/[\u2014\u2013]/.test(line) ? `<p class="ir-line">${esc(line)}</p>` : "";
  // Extra section paras only when they add a signal not already in the lead line.
  const extras = Array.isArray(doc.breakdown?.sections) ? doc.breakdown.sections : [];
  const detail = extras
    .filter((s) => s && s.text && s.text !== line && !line.includes(s.text) && !BANNED.test(s.text) && !/[\u2014\u2013]/.test(s.text))
    .slice(0, 2)
    .map((s) => `<p class="ir-detail"><strong>${esc(detailLabel(s.title))}</strong> ${esc(s.text)}${s.note ? ` <span class="muted">${esc(s.note)}</span>` : ""}</p>`)
    .join("");
  const all = chips;
  const cardsHtml = fc.ordered || `${fc.range || ""}${fc.cards.join("")}${fc.similar || ""}`;
  const body = `${lineHtml}${numbersTable(read, doc)}${detail}${all.length ? `<ul class="rd-chips">${all.join("")}</ul>` : ""}${fc.pattern}${cardsHtml ? `<div class="rd-cards">${cardsHtml}</div>` : ""}`;
  if (!body) return "";
  return `<section class="item-read" aria-label="Our read"><style>${ROOT_CSS}${CSS}${TABLE_CSS}</style><h2>Our read</h2>${body}<p class="muted ir-src">${esc(`Source: TCGplayer market prices, eBay asks and listings counted. As of ${short(doc.asOf)}.`)}</p>${READ_FOOT}</section>`;
}

const CSS = `.item-read{display:grid;gap:12px;margin:16px 0;padding:16px;border-radius:20px;background:var(--paper);border:1px solid var(--line)}
.item-read h2{margin:0;font-size:18px}.ir-line{margin:0;font-size:16px;line-height:1.45}.ir-detail{margin:0;font-size:14px;line-height:1.45}.ir-detail strong{font-weight:650}.ir-src{margin:0;font-size:13px}
.item-read .rd-chips{display:flex;gap:8px;flex-wrap:wrap;list-style:none;margin:0;padding:0}
.item-read .rd-chip{min-height:44px;max-width:100%;box-sizing:border-box;display:inline-flex;align-items:center;padding:8px 14px;border-radius:22px;background:var(--veil);font:600 14px/1.3 var(--sans);overflow-wrap:anywhere}
.item-read .rd-pattern,.item-read .rd-card{padding:14px 16px;border-radius:18px;background:var(--surface);border:1px solid var(--line)}
.item-read .rd-card h3,.item-read .rd-pattern h3{margin:0 0 6px;font-size:15px}.item-read .rd-card p,.item-read .rd-pattern p{margin:0 0 6px}
.item-read .rd-lead{font-weight:650;font-size:16px;line-height:1.35}
.item-read .rd-small{font-size:13px;color:var(--dim)}
.item-read .rd-bars{display:grid;gap:6px;margin:8px 0 4px;min-height:44px}
.item-read .rd-bar{display:grid;grid-template-columns:92px minmax(0,1fr);gap:8px;align-items:center;min-height:18px}
.item-read .rd-bar span{font-size:12px;color:var(--dim)}
.item-read .rd-bar i{display:block;height:8px;border-radius:999px;background:var(--line)}
.item-read .rd-bar.is-pat i{background:var(--up-bg)}
.item-read .rd-pattern,.item-read .rd-card{overflow:hidden}
.item-read a.rd-mom{display:block;color:inherit;text-decoration:none;min-height:44px}
.item-read a.rd-mom:focus-visible{outline:2px solid var(--brand);outline-offset:3px}
.item-read .rd-spark{display:block;width:100%;height:72px;min-height:72px;max-width:100%;margin:2px 0 8px}
.item-read .rd-spark-wrap{position:relative}
.item-read .rd-spark-wrap .rd-spark{margin-bottom:0}
.item-read .rd-yl{position:absolute;left:4px;font-size:11px;line-height:1.2;padding:1px 5px;border-radius:6px;background:var(--surface);color:var(--dim);border:1px solid var(--veil)}
.item-read .rd-yl-t{top:2px}.item-read .rd-yl-b{bottom:2px}
.item-read .rd-spark-x{display:flex;justify-content:space-between;gap:8px;font-size:12px;color:var(--dim);margin:2px 0 6px}
.item-read .rd-cards{display:grid;gap:10px}@media(min-width:800px){.item-read .rd-cards{grid-template-columns:1fr 1fr}}`;
