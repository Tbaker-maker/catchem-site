// Chart tooltips and price labels must never be dark text on a dark box (Round 29, Dec 4).
import { readFileSync } from "node:fs";
let fail = 0;
const DARK = /background:rgba\((1\d|2\d),(1\d|2\d),(1\d|2\d),\.[5-9]\d*\)/;
function rule(src, sel) { const m = src.match(new RegExp("(^|[}\\s])" + sel.replace(/[.]/g, "\\.") + "\\{([^}]*)\\}", "g")); return m || []; }
const hist = readFileSync(new URL("../src/history-chart.mjs", import.meta.url), "utf8");
const prod = readFileSync(new URL("../src/product-chart.mjs", import.meta.url), "utf8");
for (const [name, src, sel] of [["history", hist, ".hc-tip"], ["history", hist, ".hc-gl"], ["product", prod, ".pc-tag"], ["product", prod, ".hc-gl"]]) {
  for (const r of rule(src, sel)) {
    if (DARK.test(r) && !/color:#F7F5F0/i.test(r)) { console.error(`FAIL ${name} ${sel} has a dark box without light text: ${r.trim()}`); fail++; }
  }
}
if (!/\.hc-tip\{[^}]*color:#F7F5F0/i.test(hist)) { console.error("FAIL .hc-tip must set light text on its dark box"); fail++; }
if (fail) process.exit(1);
console.log("ok chart tooltip and price labels are readable");
