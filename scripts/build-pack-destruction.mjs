// Builds data/pack-destruction.json from the Gate 9 package text (Drive: "Pack Destruction Gate 9 package - Dec 10 2026").
// Usage: node scripts/build-pack-destruction.mjs <package.md> [out.json]
// Every figure is parsed from the package table; nothing is typed by hand.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";

const [, , src, out = "data/pack-destruction.json"] = process.argv;
if (!src) { console.error("usage: node scripts/build-pack-destruction.mjs <package.md> [out.json]"); process.exit(2); }
const text = readFileSync(src, "utf8");
const sha = createHash("sha256").update(text).digest("hex");

const HELD_REASON = "held: pull rate sample size not on file";
const CAPTURE_LABEL = "Catch'em estimate, no source measures this";
// Sets held at Gate 9 for the Gate 3 gap. A held set joins only if its sample size is recorded in the package.
const HELD_AT_GATE_9 = ["Destined Rivals", "Crown Zenith", "Journey Together", "Shining Fates"];
const ALWAYS_HELD = ["Shining Fates"];

const num = (s) => Number(String(s).replace(/,/g, ""));
const rows = [];
for (const line of text.split("\n")) {
  if (!/^\| \d+ \|/.test(line)) continue;
  const c = line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((x) => x.trim());
  if (c.length !== 8) throw new Error("unexpected column count: " + line);
  rows.push({ rank: Number(c[0]), set: c[1], chaseCard: c[2], graded: c[3], split: c[4], popSource: c[5], pull: c[6], est: c[7] });
}
if (rows.length !== 14) throw new Error("expected 14 ranked rows, found " + rows.length);

const methodLine = text.split("\n").find((l) => l.startsWith("- The grading rate is"));
const rate = methodLine && methodLine.match(/central (\d+)%, band (\d+) to (\d+)%/);
if (!rate) throw new Error("grading rate line not found");

function graders(split) {
  const out = {};
  for (const part of split.split(";").map((p) => p.trim())) {
    const m = part.match(/^(PSA|CGC|BGS|SGC) ([\d,]+)$/);
    if (m) { out[m[1]] = num(m[2]); continue; }
    const nf = part.match(/^(SGC|CGC\/BGS) not (found|landed)$/);
    if (nf) { for (const g of nf[1].split("/")) out[g] = null; continue; }
    if (part === "rest all graders") { out.restAllGraders = "not split per grader in the package"; continue; }
    throw new Error("unparsed split part: " + part);
  }
  return out;
}

function sample(pull) {
  const hits = pull.match(/([\d,]+) hits in ([\d,]+) packs/);
  if (hits) return { hits: num(hits[1]), packs: num(hits[2]), text: hits[0] };
  const plus = pull.match(/([\d,]+)\+ packs/);
  if (plus) return { hits: null, packs: null, minimumPacks: num(plus[1]), text: plus[0] };
  return null;
}

const approved = [];
const held = [];
const notes = [];
for (const r of rows) {
  const pm = r.pull.match(/^1 in ([\d,]+) \(([^,]+), (.+)\)$/);
  if (!pm) throw new Error("unparsed pull rate: " + r.pull);
  const oneIn = num(pm[1]);
  const pullSource = pm[2];
  const sampleInfo = sample(r.pull);
  const em = r.est.match(/^([\d,]+M) \/ about ([\d,]+M) \/ ([\d,]+M)(, all floor)?$/);
  if (!em) throw new Error("unparsed estimate: " + r.est);
  const gm = r.graded.match(/^([\d,]+) (.*)$/);
  const total = num(gm[1]);
  const readDate = gm[2].replace(/^\(|\)$/g, "");
  const psaOnly = /PSA ONLY/.test(r.graded);

  const isHeldName = HELD_AT_GATE_9.includes(r.set);
  const alwaysHeld = ALWAYS_HELD.includes(r.set);
  if (isHeldName && (!sampleInfo || alwaysHeld)) {
    held.push({ rank: r.rank, set: r.set, chaseCard: r.chaseCard, reason: HELD_REASON,
      packagePullRate: r.pull, packageNote: alwaysHeld ? "stays held until a sample size is recorded" : "sample size not recorded in the package" });
    continue;
  }
  if (!sampleInfo) { held.push({ rank: r.rank, set: r.set, chaseCard: r.chaseCard, reason: HELD_REASON, packagePullRate: r.pull }); continue; }
  if (psaOnly) { held.push({ rank: r.rank, set: r.set, chaseCard: r.chaseCard, reason: "held: graded total is PSA only", packagePullRate: r.pull }); continue; }

  const split = graders(r.split);
  const known = Object.values(split).filter((v) => typeof v === "number");
  const splitSum = known.reduce((a, b) => a + b, 0);
  if (splitSum !== total) notes.push(r.set + ": the package gives PSA " + split.PSA + " and rest all graders; the per-grader split is not broken out, and the graded total " + total + " is the figure used");

  // Method check: floor = pulled / 35%, average = pulled / 30%, ceiling = pulled / 25%, rounded to the nearest million.
  const pulled = total * oneIn;
  const calc = { floor: pulled / (Number(rate[3]) / 100), average: pulled / (Number(rate[1]) / 100), ceiling: pulled / (Number(rate[2]) / 100) };
  const pkg = { floor: num(em[1].replace("M", "")), average: num(em[2].replace("M", "")), ceiling: num(em[3].replace("M", "")) };
  const mismatch = ["floor", "average", "ceiling"].filter((k) => Math.abs(Math.round(calc[k] / 1e6) - pkg[k]) > 1);
  if (mismatch.length) { notes.push(r.set + ": estimate does not match the method (" + mismatch.join(", ") + "); row left out"); continue; }

  approved.push({
    rank: r.rank,
    set: r.set,
    chaseCard: r.chaseCard,
    graded: { total, readDate, psaOnlyFloor: false, perGrader: split, source: r.popSource },
    pullRate: { oneInPacks: oneIn, source: pullSource, date: null, dateNote: "pull rate read date not stated per row in the package", sample: sampleInfo, packageText: r.pull },
    estimate: {
      unit: "packs opened, millions",
      floor: { value: em[1], gradingRate: rate[3] + "%" },
      average: { value: em[2], gradingRate: rate[1] + "%" },
      ceiling: { value: em[3], gradingRate: rate[2] + "%" },
      label: "sensitivity range",
    },
  });
}

const doc = {
  generatedBy: "scripts/build-pack-destruction.mjs",
  source: { title: "Pack Destruction Gate 9 package - Dec 10 2026", driveFileId: "1S5qyGDvURSVmTwv6FIbV2YxTGR44tgPB", prepared: "Dec 10, 2026", sha256: sha },
  method: "Estimated packs opened = graded copies of one chase card (PSA + CGC + BGS + SGC) divided by the grading rate, times packs per pull of that chase card.",
  gradingRate: { central: rate[1] + "%", band: rate[2] + "% to " + rate[3] + "%", label: CAPTURE_LABEL },
  warnings: ["Every figure is an estimate, not a count.", "Pop counts graded cards, not packs."],
  rows: approved,
  held,
  notes,
};
writeFileSync(out, JSON.stringify(doc, null, 2) + "\n");
console.log("rows", approved.length, "held", held.length, "notes", notes.length);
