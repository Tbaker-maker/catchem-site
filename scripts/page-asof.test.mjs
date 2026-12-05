// One as-of from the published data version. An older section names its own date.
import assert from "node:assert/strict";
import { pageAsOfLabel, sectionDateNote, sectionDateText } from "../src/ui.mjs";
import { renderPromos } from "../src/promos.mjs";

const page = "2026-12-05";
const head = pageAsOfLabel(page);
assert.equal(head, "As of Dec 5, 2026");

const mixedNote = sectionDateNote(page, "2026-12-02");
assert.equal(mixedNote, "As of Dec 2, 2026. Not updated today.");
assert.equal(sectionDateText(page, "2026-12-02"), mixedNote);
const mixed = `${head} ${mixedNote}`;
assert.ok(mixed.includes("Not updated today"));
assert.ok(mixed.includes("Dec 2, 2026"));
assert.ok(mixed.includes("As of Dec 5, 2026"));

const sameNote = sectionDateNote(page, page);
assert.equal(sameNote, "");
assert.equal(sectionDateText(page, page), "");
const same = `${head} ${sectionDateText(page, page)}`;
assert.ok(!same.includes("Not updated today"));
assert.equal((same.match(/Dec 5, 2026/g) || []).length, 1);

assert.equal(sectionDateText("", "2026-12-02"), "Dec 2, 2026");
assert.equal(pageAsOfLabel(""), "");
assert.ok(!/[\u2014\u2013]/.test(head + mixedNote));

const promos = renderPromos(page);
assert.ok(promos.includes('var pageDay="2026-12-05"'));
assert.ok(promos.includes("Not updated today."));
assert.ok(promos.includes("File date "));
const matched = renderPromos(page);
assert.ok(matched.includes("fileDay!==page"));

console.log("page as-of ok");
