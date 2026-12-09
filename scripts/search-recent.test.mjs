import { renderSearch, recentChipLabel } from "../src/ui.mjs";
const h = renderSearch({});
let fail = 0; const t = (n, ok) => { console.log((ok ? "ok   " : "FAIL ") + n); if (!ok) fail++; };
t("search has recent and popular searches", h.includes("catchem-recent-q") && h.includes("Popular") && h.includes("id=\"sugg\""));
const mod = [...h.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)].map((m) => m[1].replace(/^import .*$/gm, ""));
for (const s of mod) { try { new Function(s); } catch (e) { t("search script parses: " + e.message, false); } }
t("no em dash", !/\u2014/.test(h));
const lite = [
  ["tcgcsv-644298", "Mega Evolution Booster Box", "ME01: Mega Evolution", "", "", "sealed", 289.12, "me01-mega-evolution", ""],
  ["tcgcsv-644362", "Mega Evolution Booster Bundle", "ME01: Mega Evolution", "", "", "sealed", 63.91, "me01-mega-evolution", ""],
  ["tcgcsv-644351", "Mega Evolution Half Booster Box", "ME01: Mega Evolution", "", "", "sealed", 0, "me01-mega-evolution", ""],
];
t("a recent chip that is a catalogue id names the product", recentChipLabel("tcgcsv-644351", lite) === "Mega Evolution Half Booster Box");
t("a recent chip that is a product code names the product", recentChipLabel("me1-bb", lite) === "Mega Evolution Booster Bundle");
t("a recent chip that is plain words stays as typed", recentChipLabel("charizard", lite) === "charizard");
if (fail) process.exit(1);
