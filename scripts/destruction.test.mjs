import { renderDestruction, ripRankRows } from "../src/destruction.mjs";
import { pageKind } from "../src/index.mjs";

let fail = 0;
const t = (name, ok) => {
  console.log((ok ? "ok   " : "FAIL ") + name);
  if (!ok) fail++;
};

const closed = {
  published: false,
  reason: "not published: capture rate is not on file",
  method: "Packs ripped is an estimate: graded copies (PSA, BGS, CGC, and SGC) / capture rate / per-card pull rate.",
  source: "Source: PkmnPrices (GemRate)",
  windows: {
    "1d": { published: false, reason: "not published: pop is weekly, so a 1 day window is not on file" },
    "90d": { published: false, reason: "not published: the 90 day window unlocks on 2027-01-19" },
    all: { published: false, reason: "not published: capture rate is not on file" },
  },
  rows: [],
  unranked: [{ id: "x", name: "No source set", reason: "not published: no pull rate source on file" }],
};
const html = renderDestruction(closed, {});
t("the closed page names the capture reason and the source", html.includes("not published: capture rate is not on file") && html.includes("Source: PkmnPrices (GemRate)"));
t("1 day and 90 day say why, and days of stock is not a rank", html.includes("pop is weekly") && html.includes("2027-01-19") && html.includes("Days of stock is not on this page."));
t("an unranked pull-rate row keeps its reason", html.includes("not published: no pull rate source on file"));
t("no snap, no em dash, no raw pop words", !html.includes("scroll-snap") && !html.includes("\u2014") && !html.includes("\u2013") && !html.includes("total_population") && !html.includes("beatChance"));

const rip = {
  ranking: [
    { id: "p1", name: "Fixture Bundle", ev: -19.39, price: 45.97, contentsEV: 26.58, beatChance: 9.3, rank: 1 },
    { id: "p2", name: "Fixture Box", ev: -3.07, price: 20, contentsEV: 16.93, beatChance: 40, rank: 2 },
  ],
};
const ripHtml = renderDestruction(closed, { view: "rip", rip });
t("rip value states the loss and drops beat chance", ripHtml.includes("Loss $19.39") && ripHtml.indexOf("Loss $19.39") < ripHtml.indexOf("$45.97") && !ripHtml.includes("beatChance") && !ripHtml.includes("Beat"));
t("rip rows are ranked from the file", ripRankRows(rip).length === 2 && ripRankRows(rip)[0].cells.loss === "Loss $19.39");
t("listings counted stays unpublished", renderDestruction(closed, { view: "listings" }).includes("not published: a listings rank is not on this file"));
t("/destruction is a page", pageKind("/destruction") === "destruction");

if (fail) {
  console.log(fail + " failed");
  process.exit(1);
}
console.log("destruction ok");
