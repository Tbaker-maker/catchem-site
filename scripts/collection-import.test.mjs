import { readFileSync } from "node:fs";
import { flagLine } from "../src/advice-rules.mjs";
import {
  parseCsv,
  mapCsvRow,
  matchCatalogue,
  previewImport,
  holdingsFromPreview,
  validSku,
  csvTemplateText,
  isExampleRow,
  CSV_TEMPLATE_HEADERS,
  importLine,
  stripImportFields,
} from "../src/collection-import.mjs";
import { handleCollectionImport, renderCollection } from "../src/member.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

t("sku", validSku("tcgcsv-12") === "tcgcsv-12" && validSku("nope") === "");

const csv = `id,name,set,qty,condition,kind
tcgcsv-1,Alpha,Demo Set,2,LP,single
,Beta,Demo Set,1,,single
tcgcsv-9,Box NM,Demo Set,1,,sealed
bad,, ,1,,
`;
const parsed = parseCsv(csv);
t("parse headers", parsed.headers.includes("id") && parsed.headers.includes("name") && parsed.rows.length === 4);

const catalogue = [
  { sku: "tcgcsv-1", name: "Alpha", set: "Demo Set", setSlug: "demo-set", kind: "single", price: 10, asOf: "2026-10-28" },
  { sku: "tcgcsv-2", name: "Beta", set: "Demo Set", setSlug: "demo-set", kind: "single", price: 5, asOf: "2026-10-28" },
  { sku: "tcgcsv-9", name: "Box", set: "Demo Set", setSlug: "demo-set", kind: "sealed", price: 100, asOf: "2026-10-28", listings: 12, listingsAsOf: "2026-10-27" },
];

const mapped = mapCsvRow(parsed.headers, parsed.rows[0]);
t("map row", mapped.id === "tcgcsv-1" && mapped.qty === 2 && mapped.condition === "LP");

t("match by id", matchCatalogue({ id: "tcgcsv-1" }, catalogue)?.sku === "tcgcsv-1");
t("match by name+set fills slug", matchCatalogue({ name: "Beta", set: "Demo Set" }, catalogue)?.setSlug === "demo-set");

const preview = previewImport({ text: csv, catalogue });
t("preview accepts matches", preview.ok && preview.accepted === 3 && preview.rejected === 1);
t("sealed drops NM", preview.rows.some((r) => r.ok && r.holding.kind === "sealed" && r.holding.condition == null && !/\bNM\b/.test(r.holding.name)));
t("setSlug filled", preview.rows.filter((r) => r.ok).every((r) => r.holding.setSlug === "demo-set"));
t("preview note", /Preview only/i.test(preview.note));


const template = csvTemplateText();
t("template has header and two example rows", template.startsWith(CSV_TEMPLATE_HEADERS.join(",")) && template.split("\n").filter(Boolean).length === 3);
t("template marks examples", /note/.test(template) && (template.match(/example/g) || []).length >= 2);
const templatePreview = previewImport({ text: template, catalogue });
t("importer accepts template examples", templatePreview.ok && templatePreview.accepted === 2 && templatePreview.rejected === 0);
t("example flag on accepted rows", templatePreview.rows.every((r) => r.ok && r.holding.example === true));
const mappedEx = mapCsvRow(["id","name","note"], ["tcgcsv-1","Alpha","example"]);
t("isExampleRow", isExampleRow(mappedEx, ["id","name","note"], ["tcgcsv-1","Alpha","example"]));

const holdings = holdingsFromPreview(preview);
t("holdings from preview", holdings.length === 3 && holdings[0].id === "tcgcsv-1");

const src = readFileSync(new URL("../src/collection-import.mjs", import.meta.url), "utf8");
t("no em dash", !/[\u2013\u2014]/.test(src));
t("no sold claim", !/\bsold\b/i.test(src));
const memberSrc = readFileSync(new URL("../src/member.mjs", import.meta.url), "utf8");
t("collection page offers template download", memberSrc.includes("csv-template") && memberSrc.includes("catchem-collection-template.csv"));

for (const line of [preview.note, "No catalogue match.", "Missing id or name.", "Held. No exact catalogue match. Not guessed.", "Held. Duplicate. The first row was kept.", "Held. The value is not a price.", "Held. Quantity is not a positive number.", "Held. Missing id and name.", "Sealed rows do not use a condition.", "Paste your own rows, or upload a CSV. Nothing is read from another site. A value column is your import. It stays in this browser, on your collection only. It is not a public price."]) {
  t("advice clean: " + line, flagLine(line).length === 0);
}

const owned = `id,name,set,qty,condition,kind,value,value_date
tcgcsv-1,Alpha,Demo Set,1,NM,single,"$118.00",2026-12-01
tcgcsv-1,Alpha again,Demo Set,1,LP,single,50,2026-12-01
tcgcsv-404,Alpha,Demo Set,1,NM,single,20,2026-12-01
,Alph,Demo Set,1,NM,single,9,2026-12-01
tcgcsv-9,Box NM,Demo Set,1,NM,sealed,90,2026-12-01
tcgcsv-2,Beta,Demo Set,nope,NM,single,5,2026-12-01
tcgcsv-2,Beta,Demo Set,1,NM,single,abc,2026-12-01
`;
const ownedPreview = previewImport({ text: owned, catalogue: catalogue.map((row) => row.sku === "tcgcsv-1" ? { ...row, price: 100 } : row) });
const ownedOk = ownedPreview.rows.filter((row) => row.ok);
t("a value column is the user's import", ownedOk.some((row) => row.holding.id === "tcgcsv-1" && row.holding.importValue === 118 && row.holding.importLine === "Your import, $118.00, dated Dec 1. Your import is 18% above our price."));
t("a duplicate is held and not guessed into a second row", ownedPreview.rows.filter((row) => row.held && row.note.includes("Duplicate")).length === 1 && holdingsFromPreview(ownedPreview).filter((row) => row.id === "tcgcsv-1").length === 1);
t("an unknown id is held and not matched by name", ownedPreview.rows.some((row) => row.held && row.input.id === "tcgcsv-404" && row.note.includes("Not guessed")) && !ownedPreview.rows.some((row) => row.ok && row.holding.id === "tcgcsv-404"));
t("a partial name is not guessed", ownedPreview.rows.some((row) => row.held && row.input.name === "Alph") && !ownedOk.some((row) => row.holding.name === "Alpha" && row.input.name === "Alph"));
t("a sealed row keeps the import and drops the condition", ownedOk.some((row) => row.holding.kind === "sealed" && row.holding.condition == null && row.holding.importValue === 90 && !/\bNM\b/.test(row.holding.name) && !/\bNM\b/.test(row.holding.importLine || "") && row.note.includes("Sealed rows do not use a condition.")));
t("a bad quantity is held", ownedPreview.rows.some((row) => row.held && row.input.id === "tcgcsv-2" && row.note.includes("Quantity")));
t("a bad value is held", ownedPreview.rows.filter((row) => row.input.id === "tcgcsv-2" && row.held && row.note.includes("not a price")).length === 1);
t("the import line does not name a blocked source", !importLine(100, 118, "2026-12-01").includes("Collectr") && !importLine(10, 10, "2026-12-01").includes("No data") && importLine(10, 10, "2026-12-01") === "Your import, $10.00, dated Dec 1. Your import matches our price.");
t("a missing date is left off", importLine(10, 10, "Dec 1") === "Your import, $10.00. Your import matches our price." && !importLine(10, 10, "Dec 1").includes("dated"));
const stripped = stripImportFields({ id: "tcgcsv-1", importValue: 118, importDate: "2026-12-01", importLine: "Your import, $118.00." });
t("account rows drop the import", stripped.importValue == null && stripped.importDate == null && stripped.importLine == null && stripped.id === "tcgcsv-1");

const accountRes = await handleCollectionImport(new Request("https://catchemtcg.com/api/collection/import", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ action: "holdings", preview: ownedPreview }),
}));
const accountBody = await accountRes.json();
t("the holdings response has no import price", accountRes.status === 200 && accountBody.holdings.some((row) => row.id === "tcgcsv-1") && !JSON.stringify(accountBody).includes("118") && !JSON.stringify(accountBody).includes("importValue"));

const page = renderCollection("stamp");
t("the public collection page offers paste and does not print an import price", page.includes("Paste your own rows") && page.includes("catchem-import-values") && page.includes("your-import") && page.includes("About these prices") && !page.includes("Your import, $"));
t("collection source does not name a blocked source", !memberSrc.includes("Collectr") && !memberSrc.includes("Shiny") && memberSrc.includes("Saved in this browser.") && !memberSrc.includes("rows on this device"));
t("parser does not fetch", !/\bfetch\s*\(/.test(src));

if (fail) { console.error(fail + " failed"); process.exit(1); }
console.log("collection-import tests passed");
