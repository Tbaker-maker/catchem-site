// The premium pill under a sealed product title must be readable. Dec 2 review: on /p/tcgcsv-709035
// the "Below its usual premium" pill rendered as a solid green bar, because text and fill were the same token.
import { premiumFlagLine } from "../src/ui.mjs";
import { ROOT_CSS } from "../src/design.mjs";

let fail = 0;
const t = (name, ok, extra = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : " " + extra}`); if (!ok) fail++; };

const tokens = Object.fromEntries([...ROOT_CSS.matchAll(/--([a-z-]+):([^;}]+)/g)].map((m) => [m[1], m[2].trim()]));
const rgb = (v) => {
  let x = String(v).trim();
  const ref = x.match(/^var\(--([a-z-]+)\)$/);
  if (ref) return rgb(tokens[ref[1]]);
  const hex = x.match(/^#([0-9a-f]{6})$/i);
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16));
  const rg = x.match(/^rgba\((\d+),(\d+),(\d+),([.\d]+)\)$/);
  if (rg) { const a = Number(rg[4]); const base = rgb(tokens.surface); return [1, 2, 3].map((i, n) => Math.round(Number(rg[i]) * a + base[n] * (1 - a))); }
  throw new Error("cannot resolve " + x);
};
const lum = (c) => { const l = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; };
const ratio = (a, b) => { const [hi, lo] = [lum(rgb(a)), lum(rgb(b))].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

for (const flag of ["below", "above"]) {
  const html = premiumFlagLine({ premiumFlag: flag });
  const bg = (html.match(/background:([^;]+);/) || [])[1];
  const fg = (html.match(/[; "]color:([^;]+);/) || [])[1];
  t(`${flag}: pill has its words`, html.includes(flag === "below" ? "Below its usual premium" : "Above its usual premium"));
  t(`${flag}: text and fill are different colors`, !!bg && !!fg && bg !== fg, `${fg} on ${bg}`);
  t(`${flag}: contrast is at least 4.5 to 1`, ratio(fg, bg) >= 4.5, ratio(fg, bg).toFixed(2));
}
t("no flag, no pill", premiumFlagLine({}) === "");
if (fail) { console.log(fail + " failed"); process.exit(1); }
console.log("premium pill ok");
