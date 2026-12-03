import { savedWatchRows, watchDocument } from "../src/return-visit.mjs";
import { RETURN_BOOT } from "../src/return-visit.mjs";

let fail = 0;
const t = (name, ok, extra = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : " " + extra}`); if (!ok) fail++; };

const products = [{
  id: "tcgcsv-9001",
  name: "Fixture Charizard",
  href: "/c/tcgcsv-9001",
  kind: "single",
  source: "TCGplayer market",
  hist: [["2026-12-02", 10], ["2026-12-03", 12.5]],
}];
const rows = savedWatchRows(products, ["tcgcsv-9001", "tcgcsv-9002"], "2026-12-03");
t("a watched fixture keeps its name, price, source and date", rows[0].name === "Fixture Charizard" && rows[0].price === 12.5 && rows[0].source === "TCGplayer market" && rows[0].date === "2026-12-03");
t("an id with no movers row stays visible and names the gap", rows[1].id === "tcgcsv-9002" && rows[1].price === null && rows[1].missing === "Price is not on the movers file.");
const page = watchDocument();
t("the watch page keeps the device line and a saved slot", page.includes("This list lives on this device. Clearing browser data removes it.") && page.includes('id="rv-saved"') && page.includes('id="rv-confirm"'));
t("the boot renders a saved card and an undo", RETURN_BOOT.includes("function savedCard") && RETURN_BOOT.includes("rv-undo") && RETURN_BOOT.includes("rv-remove") && RETURN_BOOT.includes("showSaved"));
let bootOk = true;
try { new Function(RETURN_BOOT); } catch (err) { bootOk = false; t("boot parses", false, String(err)); }
if (bootOk) t("boot parses", true);
t("no em or en dash in the new watch copy", !/[\u2013\u2014]/.test(page + rows.map((row) => row.missing).join(" ")));

if (fail) { console.log(fail + " failed"); process.exit(1); }
console.log("watch saved ok");
