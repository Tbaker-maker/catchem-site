// Reads price files already on disk. No network. Writes one OK or FAIL line per item.
import { readFileSync, writeFileSync } from "node:fs";
import { selfCheckItem } from "../src/price-check.mjs";

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : "";
};

const pricesPath = flag("--prices");
const idsPath = flag("--ids");
const rulesPath = flag("--rules");
const logPath = flag("--log");
if (!pricesPath || !idsPath || !logPath) {
  console.error("need --prices, --ids, and --log");
  process.exit(1);
}

const pricesDoc = JSON.parse(readFileSync(pricesPath, "utf8"));
const ids = JSON.parse(readFileSync(idsPath, "utf8"));
const rules = rulesPath ? JSON.parse(readFileSync(rulesPath, "utf8")) : null;
const byId = new Map();
const rows = Array.isArray(pricesDoc) ? pricesDoc : (pricesDoc.prices || []);
for (const row of rows) {
  if (row && row.id != null) byId.set(String(row.id), row);
}
const fileDate = String(pricesDoc.date || "").slice(0, 10);
const items = ids.map((id) => {
  const row = byId.get(String(id));
  if (!row || !(Number(row.market ?? row.price) > 0)) {
    return selfCheckItem({ id, price: null, date: "", source: pricesDoc.source || "" }, rules);
  }
  return selfCheckItem({
    id,
    price: Number(row.market ?? row.price),
    date: String(row.date || fileDate).slice(0, 10),
    source: row.source || pricesDoc.source || "TCGplayer market",
  }, rules);
});
const failed = items.filter((item) => item.status !== "OK").length;
const log = {
  ran: new Date().toISOString().slice(0, 10),
  pricesFile: pricesPath,
  fileDate,
  source: pricesDoc.source || "",
  note: "Reads the price file passed in. One OK or FAIL per item. No auto-correct.",
  ok: items.length - failed,
  fail: failed,
  items,
};
writeFileSync(logPath, `${JSON.stringify(log, null, 2)}\n`);
console.log(`price check self ${items.length - failed} ok, ${failed} fail`);
process.exit(failed ? 1 : 0);
