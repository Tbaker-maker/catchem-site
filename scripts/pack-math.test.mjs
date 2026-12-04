// Pack math section: flag, no flag, no row. No dashes, no advice, no fee rate.
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { banGuard } from "../src/advice-rules.mjs";
import { packMathRowFor, renderPackMath } from "../src/pack-math.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let fail = 0;
const t = (name, ok) => {
  if (ok) console.log("  ok ", name);
  else { fail += 1; console.log("  FAIL", name); }
};
const BANNED = banGuard("pack math", /\b(sold|No data|NM|LP|MP|hidden gem|cards inside)\b/i);
const dash = (html) => /[\u2013\u2014]/.test(html);
const blue = (html) => /var\(--(?:blue|accent)\)|#2d5bff|#00f\b|#0000ff/i.test(html);

const flagRow = {
  id: "me3-booster-box",
  packs: 36,
  sealedPrice: 170.42,
  sealedPerPack: 4.73,
  sealedAsOf: "2026-12-03",
  looseId: "me3-pack",
  loosePrice: 5.74,
  looseAsOf: "2026-12-03",
  looseTotal: 206.64,
  gapUsd: 36.22,
  gapPct: 21.3,
  netSealed: 148.27,
  netLoose: 179.78,
  flag: "Break down read",
};
const quiet = {
  id: "tcgcsv-712094",
  packs: 36,
  sealedPrice: 198.21,
  sealedPerPack: 5.51,
  sealedAsOf: "2026-12-03",
  looseId: "tcgcsv-712099",
  loosePrice: 6.37,
  looseAsOf: "2026-12-03",
  looseTotal: 229.32,
  gapUsd: 31.11,
  gapPct: 15.7,
  netSealed: 172.44,
  netLoose: 199.51,
};
const premium = {
  ...flagRow,
  id: "swsh7-booster-box",
  sealedPrice: 2235.31,
  sealedPerPack: 62.09,
  loosePrice: 43.05,
  looseTotal: 1549.8,
  gapUsd: -685.51,
  gapPct: -30.7,
  netSealed: 1944.72,
  netLoose: 1348.33,
  flag: "Sealed premium",
};

const flagged = renderPackMath(flagRow);
t("a flag row shows the label and the take", flagged.includes("Break down read") && flagged.includes("A take is our read of the numbers, not advice."));
t("a flag row shows packs, per pack, loose, total, gap, and net", flagged.includes("36 packs") && flagged.includes("$4.73") && flagged.includes("$5.74") && flagged.includes("$206.64") && flagged.includes("$36.22") && flagged.includes("21.3%") && flagged.includes("$148.27") && flagged.includes("$179.78"));
t("the source line names TCGplayer market and the catalog day", flagged.includes("TCGplayer market, 2026-12-03."));
t("the loose pack links to its page", flagged.includes('href="/p/me3-pack"'));

const plain = renderPackMath(quiet);
t("a row with no flag shows the math", plain.includes("$198.21") && plain.includes("$229.32") && plain.includes("15.7%"));
t("a row with no flag has no label and no take", !/Break down read|Sealed premium|Near breakeven/.test(plain) && !plain.includes("A take is our read"));
t("a missing net is left off", !renderPackMath({ ...quiet, netSealed: null, netLoose: null }).includes("After fees"));
t("a missing gap is left off", (() => {
  const html = renderPackMath({ ...quiet, gapUsd: null, gapPct: null });
  return html.includes("$198.21") && !html.includes("The gap is") && !html.includes("0.0%") && !html.includes("$0.00");
})());
t("a real zero gap stays on the row", renderPackMath({ ...quiet, gapUsd: 0, gapPct: 0 }).includes("The gap is $0.00 (0.0%)."));

t("no row renders nothing", renderPackMath(null) === "" && renderPackMath({}) === "" && renderPackMath({ id: "tin" }) === "");

const neg = renderPackMath(premium);
t("a negative gap stays visible", neg.includes("-$685.51") && neg.includes("-30.7%") && neg.includes("Sealed premium"));

const doc = { rows: [flagRow, quiet] };
const redirects = { products: { "me3-booster-box": "/p/tcgcsv-672394" } };
t("a catalog id joins the tcgcsv page", packMathRowFor(doc, "tcgcsv-672394", redirects)?.id === "me3-booster-box");
t("a tcgcsv row matches its own page", packMathRowFor(doc, "tcgcsv-712094", redirects)?.id === "tcgcsv-712094");
t("an unknown page has no row", packMathRowFor(doc, "tcgcsv-1", redirects) == null);

for (const html of [flagged, plain, neg]) {
  t("no dash, no banned phrase, no blue", !dash(html) && !BANNED.test(html) && !blue(html));
}
t("different price days are both named", renderPackMath({ ...quiet, looseAsOf: "2026-12-02" }).includes("Sealed price 2026-12-03. Loose pack price 2026-12-02."));

const [index, ui, lib] = await Promise.all([
  readFile(join(root, "src/index.mjs"), "utf8"),
  readFile(join(root, "src/ui.mjs"), "utf8"),
  readFile(join(root, "src/pack-math.mjs"), "utf8"),
]);
t("one mount under the price", (ui.match(/\$\{opts\.packMathHtml \|\| ""\}/g) || []).length === 1);
t("the page reads pack-math.json once", (index.match(/derived\/pack-math\.json/g) || []).length === 1);
t("public code has no fee rate, no threshold, and no blue token", !/0\.13|13%|0\.15|15%|0\.10|var\(--(?:blue|accent)\)/.test(lib) && !dash(lib));

if (fail) {
  console.log(`pack math ${fail} failed`);
  process.exit(1);
}
console.log("pack math ok");
