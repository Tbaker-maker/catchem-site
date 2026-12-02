import { readFileSync } from "node:fs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

const yml = readFileSync(new URL("../.github/workflows/test.yml", import.meta.url), "utf8");
const suites = [
  "picks.test.mjs",
  "picks-api.test.mjs",
  "picks-account.test.mjs",
  "picks-return.test.mjs",
  "picks-fail.test.mjs",
  "picks-ci.test.mjs",
];
for (const name of suites) {
  t(name + " is named in the test job", yml.includes("node scripts/" + name));
}
t("the ci list has no em or en dash", !/[\u2014\u2013]/.test(yml.slice(yml.indexOf("picks.test.mjs"))));

if (fail) process.exit(1);
console.log("picks ci ok");
