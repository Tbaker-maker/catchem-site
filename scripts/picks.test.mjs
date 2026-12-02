import { readFileSync } from "node:fs";
import {
  ERA_CODES,
  PATTERN_IDS,
  VIEW_IDS,
  defaultPicks,
  mergePicks,
  normalizePicks,
  picksToPlan,
  planToPicks,
} from "../src/picks.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

function same(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

const defaults = defaultPicks();
t("garbage normalizes to defaults", same(normalizePicks(null), defaults) && same(normalizePicks("nope"), defaults) && same(normalizePicks(4), defaults) && same(normalizePicks([]), defaults));
t("unknown keys are dropped", !("extra" in normalizePicks({ extra: 1, product: "sealed" })) && normalizePicks({ product: "sealed" }).product === "sealed");

const many = [];
for (let i = 0; i < 40; i++) many.push("set-" + i);
many.push("Bad Slug", "sv-black-bolt", "SV-BLACK-BOLT");
const sized = normalizePicks({ sets: many, views: { facts: "nope", hidden: "more" }, priceBands: ["500+", "u25", "nope"] });
t("oversize sets clamp at 25", sized.sets.length === 25 && sized.sets[0] === "set-0" && sized.sets[24] === "set-24" && !sized.sets.includes("sv-black-bolt"));
t("bad view levels and unknown views fall back", sized.views.facts === "normal" && !("hidden" in sized.views) && VIEW_IDS.every((id) => sized.views[id]));
t("price bands stay on the known list", same(sized.priceBands, ["u25", "500+"]));

const round = normalizePicks({
  sets: ["sv-black-bolt", "me-30th-celebration"],
  eras: ["WOTC", "SV", "nope"],
  product: "sealed",
  views: { facts: "less", movers: "more" },
  direction: "up",
  patterns: ["quiet-climber"],
});
const plan = picksToPlan(round);
const back = planToPicks(plan);
t("round trip keeps sets, eras, and product", same(back.sets, round.sets) && same(back.eras, round.eras) && back.product === round.product);
t("plan link does not set letter schedule fields", plan.frequency == null && plan.channels == null && plan.email == null && plan.length == null && plan.deep == null);
t("plan points come from the picks", plan.points.includes("top") && plan.points.includes("up") && !plan.points.includes("down") && plan.points.includes("vintage") && plan.sealed === true && plan.singles === false && plan.product === "sealed");

const letter = planToPicks({
  sets: ["sv-black-bolt"],
  eras: ["Scarlet and Violet", "Sword and Shield"],
  product: "singles",
  singles: true,
  savedAt: "2026-12-01T00:00:00Z",
});
t("a letter plan maps era names and singles", same(letter.eras, ["SV", "SWSH"]) && letter.product === "single" && letter.sets[0] === "sv-black-bolt" && letter.updatedAt === "2026-12-01T00:00:00Z");

const older = "2026-12-01T00:00:00Z";
const newer = "2026-12-02T00:00:00Z";
const server = {
  updatedAt: older,
  views: { facts: "less" },
  product: "sealed",
  sets: ["sv-black-bolt"],
  eras: ["SV"],
  patterns: ["quiet-high"],
};
const draft = {
  updatedAt: newer,
  views: { facts: "off", movers: "more" },
  product: "single",
  sets: ["me-ascended-heroes"],
  eras: ["ME"],
  patterns: ["quiet-climber"],
  direction: "down",
};
const merged = mergePicks(server, draft);
t("merge unions lists and takes the newer scalar", merged.sets.length === 2 && merged.sets.includes("sv-black-bolt") && merged.sets.includes("me-ascended-heroes") && merged.eras.includes("SV") && merged.eras.includes("ME") && merged.product === "single" && merged.views.facts === "off" && merged.direction === "down" && merged.patterns.includes("quiet-high") && merged.patterns.includes("quiet-climber"));
const kept = mergePicks({ ...draft, updatedAt: newer }, { ...server, updatedAt: older, product: "both" });
t("an older draft does not replace a newer scalar", kept.product === "single" && kept.views.facts === "off");
const filled = mergePicks({ updatedAt: newer, sets: ["sv-black-bolt"] }, { updatedAt: older, product: "sealed", direction: "up" });
t("an unset server scalar takes the draft", filled.product === "sealed" && filled.direction === "up" && filled.sets.includes("sv-black-bolt"));

const free = defaultPicks();
free.sets = ERA_CODES.concat(PATTERN_IDS).concat(["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m"]).slice(0, 25).map((id, n) => "set-" + n + "-" + id.toLowerCase());
for (const id of VIEW_IDS) free.views[id] = "more";
const open = normalizePicks(free);
const openPlan = picksToPlan(open);
const blob = JSON.stringify(open) + JSON.stringify(openPlan);
t("a free row with 25 sets and every view more is untrimmed", open.sets.length === 25 && VIEW_IDS.every((id) => open.views[id] === "more") && openPlan.sets.length === 25 && !blob.includes("Premium"));

t("defaults keep both patterns and any price", same(defaults.patterns, PATTERN_IDS) && defaults.priceBands.length === 0 && defaults.direction === "either" && defaults.letter.usePicks === true && defaults.product === "both");
const src = readFileSync(new URL("../src/picks.mjs", import.meta.url), "utf8");
t("picks model has no em or en dash", !/[\u2014\u2013]/.test(src));

if (fail) process.exit(1);
console.log("picks ok");
