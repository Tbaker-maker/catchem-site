import assert from "node:assert/strict";
import { cleanText, cleanPage, money } from "../src/clean-text.mjs";
import { ensureAffiliation } from "../src/affiliation.mjs";
const Y = 2026;
assert.equal(money(540.3), "$540.30");
assert.equal(money(-19), "");
assert.equal(money("x"), "");
assert.equal(cleanText("Low $540.3 now", Y), "Low $540.30 now");
assert.equal(cleanText("$1,695.7", Y), "$1,695.70");
assert.equal(cleanText("$12.34", Y), "$12.34");
assert.equal(cleanText("CGC 10 after fees $-19", Y), "");
assert.equal(cleanText("query_error", Y), "");
assert.equal(cleanText("$NaN", Y), "");
assert.equal(cleanText("Down -$5.00 this week", Y), "Down -$5.00 this week");
assert.equal(cleanText("Date: 2026-10-15", Y), "Date: Oct 15");
assert.equal(cleanText("2025-10-16", Y), "Oct 16, 2025");
assert.equal(cleanText("Graded copies vary. data/enrichment-distilled.json, Aug 23, 2026", Y), "Graded copies vary. Aug 23, 2026");
assert.equal(cleanText("eBay ask $489.98, Oct 15, 2026. ebay-browse-api", Y), "eBay ask $489.98, Oct 15, 2026.");
assert.equal(cleanText("TCGplayer market via TCGCSV", Y), "TCGplayer market");
assert.equal(cleanText("Source: TCGplayer market via TCGCSV", Y), "Source: TCGplayer market");
assert.equal(cleanText("come from the public TCGCSV feed.", Y), "come from the public TCGplayer feed.");
const page = '<a href="/c/tcgcsv-1" data-d="2026-10-15">tcgcsv $5.5</a><script>var a="2026-10-15 $-1";</script><textarea>2026-10-15</textarea><p>after fees $-20</p>';
const out = cleanPage(page, Y);
assert.ok(out.includes('href="/c/tcgcsv-1" data-d="2026-10-15">TCGplayer $5.50</a>'), out);
assert.ok(out.includes('var a="2026-10-15 $-1"'));
assert.ok(out.includes("<textarea>2026-10-15</textarea>"));
assert.ok(out.includes("<p></p>"));
assert.ok(ensureAffiliation("<main><h1>x $3.1</h1></main>").includes("$3.10"));
assert.equal(cleanText("Prices labeled TCGplayer market come via TCGCSV, published the day before.", Y), "Prices labeled TCGplayer market come from TCGplayer, published the day before.");
assert.equal(cleanText("Mega Evolution\u2014Delta Reign", Y), "Mega Evolution: Delta Reign");
assert.equal(cleanText("A \u2014 B", Y), "A, B");
console.log("clean-text ok");

// Live sweep Nov 25: home said "come from the public TCGplayer feed", other pages
// "come from TCGplayer, published the day before the date shown". One sentence sitewide.
{
  const { readFileSync } = await import("node:fs");
  const home = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const ui = readFileSync(new URL("../src/ui.mjs", import.meta.url), "utf8");
  const nav = readFileSync(new URL("../src/site-nav.mjs", import.meta.url), "utf8");
  const said = (txt) => [...new Set((txt.match(/Prices labeled TCGplayer market come [^.<]*\./g) || []))];
  const all = [...new Set([...said(home), ...said(ui), ...said(nav)])];
  assert.deepEqual(all, ["Prices labeled TCGplayer market come from TCGplayer, published the day before the date shown."]);
}

// Live sweep 2, Nov 25: copy fact printed "catchemtcg.com/p/TCGplayer-279606", a dead link.
{
  assert.equal(cleanText("Tin: $51.77 TCGplayer market, Nov 25. catchemtcg.com/p/tcgcsv-279606"), "Tin: $51.77 TCGplayer market, Nov 25. catchemtcg.com/p/tcgcsv-279606");
  assert.equal(cleanText("Prices come via TCGCSV"), "Prices come from TCGplayer");
  assert.equal(cleanText("Source: tcgcsv nightly"), "Source: TCGplayer nightly");
}
console.log("copy fact links keep their product id");
