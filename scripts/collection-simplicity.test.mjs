// The Dec 9 simplicity audit fixes: the Collection page answers a tap at
// once, says so when a save or a load fails, carries one search and one
// switch order, and parks what is not live yet. These checks pin the shape
// of those fixes in the shell and the client script: optimistic repaints
// with a restore, a designed boot state, and honest failure lines.
import { readFileSync } from "node:fs";
import { renderCollection } from "../src/member.mjs";

let fail = 0;
const t = (name, ok, detail) => {
  console.log((ok ? "ok   " : "FAIL ") + name);
  if (!ok) {
    fail++;
    console.log("::error::collection-simplicity " + name + (detail ? " " + detail : ""));
  }
};

const shell = renderCollection("");
const source = readFileSync(new URL("../src/member.mjs", import.meta.url), "utf8");

// 1. Optimistic, honest data controls.
t("remove repaints locally before the server answers", source.includes("var next=prev.filter(function(row){ return row.id!==id; });") && source.includes("paint(next, summarise(next));"));
t("a failed remove restores the rows and says so", source.includes("paint(prev, summarise(prev)); saveFailed();") && source.includes("That did not save. Check your connection and try again."));
t("saveHolding paints the merged rows at once", source.includes("merged.unshift(row);") && source.includes("paint(merged, summarise(merged));"));
t("saveHolding catches failure instead of hanging", source.includes("catch(function(){ paint(prev, summarise(prev)); saveFailed(); return { ok:false, j:null }; })"));
t("the add form marks its button while saving", source.includes("submitBtn.disabled=true") && source.includes('textContent="Saving."'));
t("a shared save note line lives above the grid", shell.includes('id="save-note"'));

// 2. A designed boot: loading text up front, a failure state with Retry.
t("the overview opens on a loading line, not a blank frame", shell.includes('id="boot"') && shell.includes("Loading your collection."));
t("a failed boot names itself and offers a retry", source.includes("Your collection could not load. Check your connection and try again.") && source.includes("function bootCollection()") && source.includes("bootCollection();"));
t("paint clears the boot state", source.includes('var bootEl=document.getElementById("boot");'));

// 3. One search: the guide points at the add-form search.
t("the guide has no search of its own", !shell.includes('id="guided-q"') && !shell.includes('id="guided-hits"') && !source.includes("guidedSuggest") && !source.includes("paintGuidedRemote"));
t("the guide points at the one search, sealed included", shell.includes('id="guide-to-search"') && shell.includes("It covers cards and sealed products."));
t("the guide progress still counts to three", shell.includes("0 of 3") && source.includes("paintGuidedProgress") && source.includes("finishGuided"));

// 4. The first screen is hook, total, chart, search, grid.
const h1At = shell.indexOf("<h1>My collection</h1>");
const ovwAt = shell.indexOf('id="ovw-h"');
const signAt = shell.indexOf('id="sign-picks"');
t("sign-in sits below the overview", h1At > 0 && ovwAt > h1At && signAt > ovwAt);
t("the windows explainer sentence is gone", !shell.includes('id="windows-note"') && !shell.includes("Each window covers the priced items"));
t("the sample banner keeps its label and drops the feature list", shell.includes("<strong>Sample collection.</strong>") && !shell.includes("show what this page does"));
t("the add steps paragraph is gone", !shell.includes('id="add-steps"') && !shell.includes("Search, tap a hit, choose a condition"));

// 5. No price check block on /collection.
t("the price check panel stays off this page", !shell.includes('class="pc-ledger"') && source.includes("opts.priceLedgerItem ? priceLedgerPublicHtml"));

// 6. The smart chain feels instant and the score can fail honestly.
t("pin and hide apply on the card at once", source.includes('card.parentNode.insertBefore(card, card.parentNode.firstChild)') && source.includes("if(card) card.remove();"));
t("the goal heading switches with the buttons", source.includes('panelH.textContent=goal==="selling"?"Selling view"'));
t("the brief paints before the set files land", source.includes("post([]).then(function(smart){") && source.includes("loadSetDocs(rows).then(function(setDocs){"));
t("the score has an honest failure line", source.includes("Score could not load just now.") && source.includes("function scoreFailed()"));

// 7. One switch order everywhere: All, Sealed, Singles.
const showAll = shell.indexOf('data-show="all"');
const showSealed = shell.indexOf('data-show="sealed"');
const showSingle = shell.indexOf('data-show="single"');
const fAll = shell.indexOf('data-kfilter="all"');
const fSealed = shell.indexOf('data-kfilter="sealed"');
const fSingle = shell.indexOf('data-kfilter="single"');
t("both switches run All, Sealed, Singles", showAll > 0 && showSealed > showAll && showSingle > showSealed && fAll > 0 && fSealed > fAll && fSingle > fSealed);

// 8. Details: a timeout and a true failure message.
t("details times out with a plain line", source.includes("This is taking a while. Check your connection and tap Details again.") && source.includes("}, 8000);"));
t("a failed breakdown no longer claims the data is missing", source.includes("The breakdown could not load. Check your connection and tap Details again."));

// 9. Movers are tappable.
t("mover names link to the item page", source.includes('card.innerHTML=artHtml(shape)+"<div><h3><a href='));

// 10. Chart failure is stated, with a retry.
t("the chart box carries a retry button", shell.includes('id="chart-retry"'));
t("a failed series says the total is current", source.includes("The value chart could not load. Your total above is current.") && source.includes("function chartFail()"));

// 11. The art opens the breakdown.
t("tapping the art opens details", source.includes('artEl.addEventListener("click", function(){ detailBtn.click(); })'));

// 12. Parked asks off the page; one Import disclosure.
t("the email digest section is off the page", !shell.includes('id="brief-email"') && !shell.includes("Email digest") && !source.includes("brief-email-save"));
const importAt = shell.indexOf('<summary id="import-h">Import</summary>');
const csvAt = shell.indexOf("<h3>Import a CSV</h3>");
const collectrAt = shell.indexOf('id="collectr-import"');
const savedAt = shell.indexOf('id="saved"');
const importEnd = shell.indexOf("</details>", csvAt);
t("collectr import sits near the top, above the saved items; csv stays in the import disclosure", collectrAt > 0 && savedAt > collectrAt && importAt > collectrAt && csvAt > importAt && importEnd > csvAt);

// 13. Search polish.
t("short typing gets a hint, not silence", source.includes('count.textContent=q.length?"Keep typing to search.":""'));
t("show more says it is loading", source.includes('more.textContent="Loading more."'));

t("copy rules hold on the new lines", !/[\u2014\u2013]/.test(shell) && !source.includes("on this device"));

if (fail) { console.log("collection-simplicity: " + fail + " failed"); process.exit(1); }
console.log("collection-simplicity tests passed");
