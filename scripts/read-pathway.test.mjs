// Read pathway layer: the label never touches the numbers.
// Fixture names and prices are fake.
import { shapeRead, renderReadShape, scoreRead, LEVELS } from "../src/read-shape.mjs";
import { pathwayIdOf, pathwayLabel, pathwayLead, pathwayCopyOk, PATHWAY_LABELS } from "../src/read-pathway.mjs";

let fail = 0;
const t = (name, cond) => { console.log(`${cond ? "  ok " : " FAIL"} ${name}`); if (!cond) fail++; };

const anchor = {
  id: "backto-faux-1",
  kind: "backto",
  pathway: "the-anchor",
  name: "Faux VSTAR GG01/GG02",
  headline: "Down 26% in the last 90 days: Faux VSTAR went from $316.65 on Sep 9 to $233.57 on Dec 8.",
  price: 233.57,
  changePct: -26.2,
  windowDays: 90,
  startDate: "2026-09-09",
  endDate: "2026-12-08",
  asOf: "2026-12-08",
  source: "TCGplayer market, Sep 9 and Dec 8",
  image: "https://images.pokemontcg.io/swsh12pt5gg/GG69_hires.png",
};
const plain = {
  id: "plain-faux-2",
  kind: "plain",
  name: "Faux ex #001/100",
  headline: "Up 10% in 7 days: Faux ex went from $10.00 to $11.00.",
  price: 11,
  changePct: 10,
  windowDays: 7,
  fromPrice: 10,
  toPrice: 11,
  startDate: "2026-12-01",
  endDate: "2026-12-08",
  asOf: "2026-12-08",
  source: "TCGplayer market, Dec 1 and Dec 8",
  image: "https://images.pokemontcg.io/base1/4_hires.png",
};

t("pathway copy passes the guard", pathwayCopyOk());
t("every label is short enough for a card face", Object.values(PATHWAY_LABELS).every((v) => v.length <= 28));
t("a stamped row keeps its pathway id", pathwayIdOf(anchor) === "the-anchor");
t("the label names the lens", pathwayLabel(anchor) === "The Anchor");
t("the lead asks the pathway question", pathwayLead(anchor) === "Which old price are you judging this against?");
t("an unstamped row gets no label", pathwayLabel(plain) === "" && pathwayLead(plain) === "");
t("an unknown pathway gets no label", pathwayLabel({ pathway: "nope" }) === "");

for (const row of [anchor, plain]) {
  const shapes = LEVELS.map((level) => shapeRead(row, level, { rows: [anchor, plain] }));
  const numbers = shapes[0].numbers.join("\n");
  t(`${row.id}: numbers identical across levels`, shapes.every((s) => s.numbers.join("\n") === numbers));
  t(`${row.id}: renders without throwing`, typeof renderReadShape(row, { rows: [anchor, plain] }) === "string");
  const scored = scoreRead(row, { rows: [anchor, plain] });
  t(`${row.id}: shape scores full marks`, scored.score === 9);
  t(`${row.id}: recalls differ by level`, new Set(shapes.map((s) => s.recall)).size === 3);
}

if (fail) { console.log(fail + " failed"); process.exit(1); }
console.log("read pathway ok");
