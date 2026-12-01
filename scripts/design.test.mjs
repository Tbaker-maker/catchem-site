import { readFileSync } from "node:fs";
import { flagLine } from "../src/advice-rules.mjs";
import { DESIGN_CSS, TOKENS, itemTile, tileSpark } from "../src/design.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

const src = readFileSync(new URL("../src/design.mjs", import.meta.url), "utf8");
const tokenBlock = src.slice(src.indexOf("export const TOKENS"), src.indexOf("export const DESIGN_CSS"));
const hexes = src.match(/#[0-9a-fA-F]{3,8}/g) || [];
t("hex colors live only in the token block", hexes.length > 0 && hexes.every((hex) => tokenBlock.includes(hex)));
t("the scale is six sizes, three radii, one shadow", Object.keys(TOKENS).filter((k) => k.startsWith("size")).length === 6 && Object.keys(TOKENS).filter((k) => k.startsWith("radius")).length === 3 && TOKENS.shadow && DESIGN_CSS.includes(TOKENS.paper) && DESIGN_CSS.includes("96px") && DESIGN_CSS.includes("120px"));

const one = itemTile({
  name: "Mew",
  set: "Triumphant",
  number: "97",
  price: 12.5,
  priceDate: "2026-11-21",
  source: "TCGplayer market",
  spark: [["2026-11-21", 12.5]],
  changePct: 1.2,
  changeWindow: "30 day",
  href: "/c/tcgcsv-1",
});
t("one dated point draws no sparkline", !one.includes("<svg") && !one.includes("<polyline") && tileSpark([["2026-11-21", 12.5]]) === "");
t("a price shows its date and source", one.includes("$12.50") && one.includes("TCGplayer market, 2026-11-21"));

const two = itemTile({
  name: "Box",
  set: "A set",
  price: 40,
  priceDate: "2026-11-21",
  source: "TCGplayer market",
  spark: [["2026-10-22", 30], ["2026-11-21", 40]],
  href: "/p/tcgcsv-2",
  image: "https://tcgplayer-cdn.tcgplayer.com/product/2_in_400x400.jpg",
});
t("two dated points draw a sparkline and an allowed image", two.includes("<polyline") && two.includes("tcgplayer-cdn.tcgplayer.com"));
const bare = itemTile({ name: "No photo", price: 4, priceDate: "2026-11-21", source: "TCGplayer market" });
t("a missing image is a named tile, not an empty box", bare.includes("ds-fall") && bare.includes("No photo") && !bare.includes("<img"));
const nodate = itemTile({ name: "Undated", price: 9, source: "TCGplayer market", spark: [["2026-11-01", 8], ["2026-11-21", 9]] });
t("a price without a date is left off", !nodate.includes("$9") && !nodate.includes("ds-price"));

const visible = (one + two + bare).replace(/<[^>]+>/g, " ");
t("component text has no dash and no sold", !/[\u2014\u2013]/.test(visible) && !/\bsold\b/i.test(visible) && flagLine(visible).length === 0);

if (fail) {
  console.log(fail + " failed");
  process.exit(1);
}
console.log("design ok");
