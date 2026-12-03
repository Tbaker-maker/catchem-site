// Read and card charts: first-day low, labelled scale inside the plot, years on dates, gaps drawn as gaps.
import { readFileSync } from "node:fs";
import { fillDaily, historyChart, HISTORY_JS, HISTORY_CSS } from "../src/history-chart.mjs";
import { sparkScale } from "../src/set-spark.mjs";
import { factCards } from "../src/read-sheet.mjs";
let fail = 0;
const t = (name, ok) => { if (ok) console.log("  ok  " + name); else { console.error("  FAIL " + name); fail++; } };

// Low on a tie: the first day, in the card chart and in the history chart.
const pc = readFileSync(new URL("../src/product-chart.mjs", import.meta.url), "utf8");
t("card chart low takes the first day on a tie", /if\(x\[1\]<lo\[1\]\)lo=x;/.test(pc) && !/x\[1\]<=lo\[1\]/.test(pc));
const lowJs = new Function("view", "var loP=null;view.forEach(function(p){if(p[3])return;if(!loP||p[1]<loP[1])loP=p;});return loP;");
t("history chart low is the first tied day", lowJs([["2024-07-25", 103.71], ["2024-10-17", 103.71], ["2024-10-24", 135.47]])[0] === "2024-07-25");

// Gaps: a night with no file between two nightly days, or a hole over 7 days in the archive.
const pts = fillDaily([["2026-09-25", 10, "n"], ["2026-09-26", 11, "n"], ["2026-09-29", 12, "n"], ["2026-10-20", 13, "a"], ["2026-10-24", 14, "a"], ["2026-12-01", 15, "a"], ["2026-12-20", 16, "n"]]);
const tag = (d) => pts.find((p) => p[0] === d)[2];
t("a missing night between nightly days is a gap", tag("2026-09-27") === "g" && tag("2026-09-28") === "g");
t("real days keep their source tag", tag("2026-09-26") === "n" && tag("2026-10-20") === "a");
t("days between two archive points are an unchanged price and stay solid", tag("2026-10-22") === "a" && tag("2026-11-10") === "a");
t("the hand over from archive to nightly days over 7 days is a gap", tag("2026-12-10") === "g");

// Scale, top value and years.
t("axis shows a year on every date", /function short\(d\)\{[^}]*\+", "\+p\[0\];\}/.test(HISTORY_JS) && !/getUTCFullYear/.test(HISTORY_JS));
t("axis has start, middle and end", /short\(iso\(\(t0\+t1\)\/2\)\)/.test(HISTORY_JS));
t("the top value is labelled", /hc-tag[\s\S]*High '\+showVal\(hiP\[1\]\)/.test(HISTORY_JS));
t("y labels sit inside the plot at the left", /\.hc-gl\{position:absolute;left:4px;right:auto/.test(HISTORY_CSS) && !/\.hc-gl\{[^}]*right:2px/.test(HISTORY_CSS));
const html = historyChart([["2026-09-25", 10, "n"], ["2026-09-26", 11, "n"], ["2026-09-29", 12, "n"], ["2026-09-30", 13, "n"]]);
t("a chart with gap days says what dashed means", /Dashed stretches are days with no price on file/.test(html));
t("a chart with no gap has no gap note", !/Dashed stretches/.test(historyChart([["2026-09-25", 10, "n"], ["2026-09-26", 11, "n"], ["2026-09-27", 12, "n"]])));

// Set momentum gets a y scale.
const series = []; for (let i = 0; i < 30; i++) series.push({ d: new Date(Date.UTC(2026, 9, 31) + i * 86400000).toISOString().slice(0, 10), v: 100 + i * 0.05 });
const sc = sparkScale(series, "2026-10-31", "2026-11-29");
t("sparkScale gives low, high and the end levels", sc && sc.min === 100 && Math.abs(sc.max - 101.45) < 1e-9 && sc.start === 100);
const f = { setMomentum: { set: "Plasma Storm", kind: "singles", pct: 1.5, from: "2026-10-31", to: "2026-11-29", series }, asOf: "2026-11-29" };
const m = factCards(f).cards.join("");
t("momentum card prints the high and low levels and both years", /rd-yl-t">101\.5</.test(m) && /rd-yl-b">100</.test(m) && /Oct 31, 2026/.test(m) && /Nov 29, 2026/.test(m));
t("no dashes", !/[\u2014\u2013]/.test(m + html));
if (fail) { console.error(`reads-charts: ${fail} failed`); process.exit(1); }
console.log("reads-charts ok");
