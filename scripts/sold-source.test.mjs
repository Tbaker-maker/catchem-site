// The offload list stays empty. The label names the licensed source.
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ABOUT_SOLD_LINE, SOLD_SOURCE_LINE, SOLD_SOURCE_NAME, readOffloadSold } from "../src/sold-source.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let fail = 0;
const t = (name, ok) => { if (ok) console.log("  ok ", name); else { fail += 1; console.log("  FAIL", name); } };

const rows = readOffloadSold();
t("the offload list is empty", Array.isArray(rows) && rows.length === 0);
t("the source name is SoldComps.io", SOLD_SOURCE_NAME === "SoldComps.io");
t("the attribution line is the one their terms require", SOLD_SOURCE_LINE === "Sold data by SoldComps.io");
t("the note says sold prices are not on the page yet", ABOUT_SOLD_LINE === "Sold prices are not on this page yet.");
const src = await readFile(join(root, "src/sold-source.mjs"), "utf8");
t("no fetch and no dash", !/\bfetch\s*\(/.test(src) && !/[\u2014\u2013]/.test(src) && !/[\u2014\u2013]/.test(ABOUT_SOLD_LINE));

if (fail) {
  console.log(`${fail} failed`);
  process.exit(1);
}
console.log("sold source ok");
