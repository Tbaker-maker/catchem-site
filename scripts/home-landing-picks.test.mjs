// Daily fan picks. Same board, same three cards. Missing sold or listings never appear.
import { readFileSync } from "node:fs";
import { qualify, pickFan, renderFan, fanSlots, displayName } from "../src/home-landing.mjs";
import { flagLine } from "../src/advice-rules.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

const sold = { n: 8, median: 20, first: "2026-11-01", last: "2026-12-16" };
const listed = { n: 12, day: "2026-12-16" };
function item(id, pct, extra = {}) {
  return {
    id,
    name: extra.name || ("Card " + id),
    number: extra.number || "",
    set: extra.set || id,
    price: extra.price || 12.5,
    priceDay: extra.priceDay || "2026-12-01",
    changePct: pct,
    windowDays: extra.win || 7,
    href: extra.href || ("/c/" + id),
    src: extra.src || ("/api/card-img?pid=" + String(id).replace(/\D/g, "")),
    listings: extra.listings === undefined ? { ...listed, n: extra.listingsN || 12 } : extra.listings,
    sold: extra.sold === undefined ? sold : extra.sold,
  };
}
const board = (rows) => ({ asOf: "2026-12-18", rows });
const ids = (picks) => picks.map((p) => p.id).join(",");

const pool = qualify(board([
  item("rise-a", 10, { listingsN: 20 }),
  item("rise-b", 8, { listingsN: 9 }),
  item("rise-c", 3),
  item("fall-a", -9, { listingsN: 15 }),
  item("fall-b", -2),
  item("sylveon", 40, { name: "Sylveon VMAX", sold: null, listingsN: 30 }),
  item("no-list", 30, { listings: null }),
  item("same", 7, { set: "rise-a" }),
]));
t("a listing without sold, or sold without a listing, is skipped", !pool.some((p) => p.id === "sylveon" || p.id === "no-list"));
const once = pickFan(pool);
const twice = pickFan(pool);
t("the same board returns the same three picks", ids(once) === ids(twice) && once.length === 3);
t("both directions qualify, so the bigger side gets two", once.filter((p) => p.pct > 0).length === 2 && once.filter((p) => p.pct < 0).length === 1 && once[0].id === "rise-a" && once.some((p) => p.id === "fall-a"));
t("a second card from the same set is skipped", !once.some((p) => p.id === "same"));
const featuredOut = pickFan(pool, { featuredId: "rise-a" });
t("the featured product is not in the fan", !featuredOut.some((p) => p.id === "rise-a") && featuredOut.length === 3 && featuredOut[0].id === "fall-a");
const yesterdayOut = pickFan(pool, { yesterdayIds: ["rise-a"] });
t("yesterday is skipped while other qualifiers fill the fan", !yesterdayOut.some((p) => p.id === "rise-a") && yesterdayOut.length === 3);
const short = qualify(board([
  item("fresh-a", 4),
  item("fresh-b", -3),
  item("yday", 12, { listingsN: 40 }),
]));
const withYesterday = pickFan(short, { yesterdayIds: ["yday"] });
t("yesterday fills the third seat when the day would otherwise be short", withYesterday.length === 3 && withYesterday.some((p) => p.id === "yday"));
const two = pickFan(qualify(board([item("only-a", 4), item("only-b", -6)])));
const one = pickFan(qualify(board([item("only-a", 4)])));
t("two qualifiers draw two cards and one qualifier draws no fan", two.length === 2 && one.length === 0 && renderFan(one, "2026-12-18") === "");
const fallOnly = pickFan(qualify(board([item("f1", -8), item("f2", -5), item("f3", -2), item("f4", -1)])));
t("one direction fills the fan when the other has no qualifier", fallOnly.length === 3 && fallOnly.every((p) => p.pct < 0));
const tieList = pickFan(qualify(board([
  item("b", 5, { listingsN: 4 }),
  item("a", 5, { listingsN: 9 }),
  item("c", -5, { listingsN: 9 }),
])));
t("a tie on the move goes to more listings, then the lower id", tieList[0].id === "a" && tieList[1].id === "c");
let html = renderFan(once, "2026-12-18");
// Fan dates carry no-break spaces and a word joiner so they stay on one line; compare the visible text.
const plain = (s) => s.replace(/\u00a0/g, " ").replace(/\u2060/g, "");
html = plain(html);
const slots = fanSlots(once);
t("the largest move is the centre card and it carries Em", slots[1].slot === "fan-c" && slots[1].em && slots[1].row.id === "rise-a" && html.includes('class="fan-slot fan-c em-home"') && (html.match(/\/img\/em\/em-cutout-face\.png/g) || []).length === 1);
t("every card has dated listings available and a dated eBay sold median", (html.match(/listings available, Dec 16, 2026/g) || []).length === 3 && (html.match(/eBay sold median \$20\.00, 8 comps, Nov 1, 2026 to Dec 16, 2026/g) || []).length === 3);
t("the caption uses the board date and the price keeps its own earlier date", html.includes("as of Dec 18, 2026.") && html.includes("TCGplayer market, Dec 1, 2026") && !html.includes("unavailable") && !/listings counted/i.test(html));
t("a number already in the name is not repeated", displayName({ name: "Pikachu 025/165", number: "025/165" }) === "Pikachu 025/165" && displayName({ name: "Pikachu", number: "025/165" }) === "Pikachu 025/165");
const visible = plain(html).replace(/<[^>]+>/g, " ");
t("fan copy has no banned contrast, no dash and no advice", !/unavailable|listings counted|not sales|not sold|packs gone/i.test(visible) && !/[\u2013\u2014]/.test(visible) && flagLine(visible).length === 0);
const twoHtml = renderFan(two, "2026-12-18");
t("a two card fan still centres the leader with Em", twoHtml.includes('class="fan-slot fan-c em-home"') && twoHtml.includes('class="fan-slot fan-l"') && !twoHtml.includes("fan-r") && (twoHtml.match(/\/img\/em\/em-cutout-face\.png/g) || []).length === 1);
const css = readFileSync(new URL("../index.html", import.meta.url), "utf8");
t("the fan CSS holds a 5 degree desktop fan and a compact side-by-side phone fan", /\.fan-l\{[^}]*rotate\(-5deg\)/.test(css) && /\.fan-r\{[^}]*rotate\(5deg\)/.test(css) && /@media \(max-width:759px\)\{[\s\S]*?\.fan-r\{transform:translateY\([^;]*?\) rotate\(3deg\)\}/.test(css) && !/\.fan\{display:flex;flex-direction:column/.test(css) && /@media \(min-width:1280px\)/.test(css) && /\.fan-line\{[^}]*font:600 13px/.test(css));

if (fail) process.exit(1);
console.log("home-landing picks ok");
