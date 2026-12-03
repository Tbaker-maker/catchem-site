import { renderAlerts, renderCollection } from "../src/member.mjs";
import { renderReadsPage } from "../src/reads.mjs";
import { quietZoneLabel, saveMiss } from "../src/save-guard.mjs";

let fail = 0;
const t = (name, ok, extra = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : " " + extra}`); if (!ok) fail++; };

const alertsMiss = saveMiss("alerts", {});
const emailMiss = saveMiss("email", { digestLive: false, email: "" });
const letterMiss = saveMiss("letter", { letterName: "  " });
const csvMiss = saveMiss("csv", { previewCount: 0 });
t("empty quiet times name the first field", alertsMiss.field === "q0" && alertsMiss.message === "Quiet from is empty.");
t("a quiet end still missing is named", saveMiss("alerts", { quietStart: "22:00" }).field === "q1");
t("filled quiet times can save", saveMiss("alerts", { quietStart: "22:00", quietEnd: "08:00" }) === null);
t("email save is blocked while digests are off", emailMiss.disabled === true && emailMiss.message === "Email digests are not on yet.");
t("an empty letter name is named", letterMiss.field === "letter_name" && letterMiss.message === "Name is empty.");
t("csv save is blocked before a preview", csvMiss.disabled === true && csvMiss.message === "Preview the rows before saving.");
t("a preview can save", saveMiss("csv", { previewCount: 2 }) === null);
t("the zone label names Pacific by default", quietZoneLabel() === "Times are America/Los_Angeles." && quietZoneLabel("America/Vancouver") === "Times are America/Vancouver.");

const alerts = renderAlerts("");
const collection = renderCollection("");
const reads = renderReadsPage({ picker: true });
t("alerts start disabled and name the zone", alerts.includes('id="pref-save" disabled') && alerts.includes("Times are America/Los_Angeles.") && alerts.includes("Quiet from is empty."));
t("csv save starts disabled", collection.includes('id="csv-confirm" hidden disabled') && collection.includes("Preview the rows before saving."));
t("a letter save starts disabled and names an empty name", reads.includes('id="rd-save" disabled') && reads.includes("Name is empty."));
t("no em or en dash in the guard copy", !/[\u2013\u2014]/.test([alertsMiss.message, emailMiss.message, letterMiss.message, csvMiss.message, quietZoneLabel()].join(" ")));

if (fail) { console.log(fail + " failed"); process.exit(1); }
console.log("save guard ok");
