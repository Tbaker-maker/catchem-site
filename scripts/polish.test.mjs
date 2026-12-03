import { renderStatus, renderSearch, todayStrip, statusLights, ptStamp } from "../src/ui.mjs";
import { pageKind, renderPath } from "../src/index.mjs";

let fail = 0;
const t = (name, cond) => { if (cond) console.log("  ok ", name); else { fail++; console.log("  FAIL", name); } };

const search = renderSearch();
t("slash focuses search and does not steal a field", search.includes('ev.key!=="/"') && search.includes('tag==="INPUT"') && search.includes("skel-row") && search.includes('id="q"'));
t("empty charts keep a rounded placeholder", search.includes(".chart:empty{"));

const status = renderStatus({ status: { note: "From the files.", steps: [
  { name: "TCGCSV day", file: "data/history/tcgcsv-daily/2026-10-13.json", result: "file is present", detail: "2026-10-13" },
  { name: "eBay sealed prices", file: "data/sealed-prices.json", result: "file is present", detail: "2026-10-13T11:37:01.524Z" },
  { name: "Reads", file: "research/assets/public/reads.json", result: "time is in the file, pass or fail is not", detail: "2026-10-13" },
] } }, "");
t("status lights use the file", status.includes("Prices") && status.includes('class="light ok"') && status.includes("2026-10-13") && status.includes("Listings counted") && status.includes('class="light wait"') && status.includes("Reads"));
t("a feed with no step stays off", !statusLights({ steps: [{ name: "Movers", file: "x", result: "file is present", detail: "2026-10-13" }] }).includes("Prices"));

const tidy = renderStatus({ status: { note: "From the files.", lastFile: "data/heartbeat.json", lastFileTimePt: "2026-11-30 19:17 PT", ebayUpdatedAt: "2026-12-01T02:57:28.089Z", steps: [
  { name: "TCGCSV day", file: "data/history/tcgcsv-daily/2026-12-01.json", result: "file is present", detail: "2026-12-01" },
  { name: "eBay sealed prices", file: "data/sealed-prices.json", result: "file is present", detail: "2026-12-01T02:57:28.089Z" },
  { name: "fetch", file: "data/heartbeat.json", result: "time is in the file, pass or fail is not", detail: "2026-12-01T02:55:27.246Z" },
] } }, "");
t("status clock times are labeled PT, not raw UTC", ptStamp("2026-12-01T02:57:28.089Z") === "2026-11-30 18:57 PT" && tidy.includes("2026-11-30 18:57 PT") && !/\d{4}-\d{2}-\d{2}T\d{2}:/.test(tidy.replace(/<script[\s\S]*?<\/script>/g, "")));
const tidyText = tidy.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "");
t("status has no empty brackets and no double stop", !tidyText.includes("()") && !tidyText.includes("hours..") && !tidyText.includes('<span class="muted"></span>'));
// Dec 2 review: the public page printed a private path, missing price days and "PPT refresh".
const leaky = renderStatus({
  status: { note: "n", lastFile: "data/heartbeat.json", lastFileTimePt: "2026-11-30 19:17 PT", missingDays: ["2026-09-28", "2026-11-01"], counts: { items: 31186, sealed: 2339, slab: 0 }, newestPriceDay: "2026-12-02",
    steps: [
      { name: "TCGCSV day", file: "data/history/tcgcsv-daily/2026-12-01.json", result: "file is present", detail: "2026-12-01" },
      { name: "PPT refresh", file: "data/ppt.json", result: "not in the files" },
      { name: "Reads", file: "research/assets/public/reads.json", result: "file is present", detail: "2026-12-02" },
    ] },
  sources: { files: [{ file: "x.json", readers: ["site"], note: "Scored rows append to catchem-data-private data/private/reads-scorecard/accuracy.jsonl." }] },
  gap: { rows: 5, tcgplayerOnly: 3, byType: [{ type: "Single", lose: 3 }] },
  errors: [{ message: "boom", count: 2 }],
}, "");
const leakyText = leaky.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "");
t("public status prints no step names, file paths or private repo names", !/PPT|catchem-data-private|\.jsonl|\.json|data\/|research\/assets/.test(leakyText));
t("public status prints no missing days, picture coverage, source list or error log", !/Missing price days|Sep 28|2026-09-28|Pictures with|Search rows|Files the site|Client errors|boom/.test(leakyText));
t("public status keeps the three lights and the newest price day", leakyText.includes("Prices") && leakyText.includes("Reads") && leakyText.includes("Newest price day: 2026-12-02") && leakyText.includes("items 31,186"));
{
  const route = await renderPath("/status", async (url) => String(url).endsWith("/feed/status.json") ? new Response(JSON.stringify({ steps: [{ name: "Reads", file: "r", result: "file is present", detail: "2026-12-02" }] }), { status: 200 }) : new Response("no", { status: 404 }), {});
  const text = await route.text();
  t("the status route is noindex in the page and the header", route.headers.get("x-robots-tag") === "noindex" && text.includes('<meta name="robots" content="noindex">'));
}
t("a bad time is passed through unchanged", ptStamp("not a time") === "not a time" && ptStamp("") === "");

const strip = todayStrip({ asOf: "2026-10-13", supply: "off", lines: [
  { slot: "mover", text: "Lugia up.", href: "/c/tcgcsv-1" },
  { slot: "fact", text: "Five cards up.", href: "/c/tcgcsv-2" },
  { slot: "supply", text: "Should stay off." },
] });
t("today strip keeps the mover and the pattern and hides listings when that line is off", strip.includes("Biggest move") && strip.includes("Lugia up.") && strip.includes("Pattern") && strip.includes("Five cards up.") && !strip.includes("Should stay off") && !strip.includes("listings") && !/[\u2014\u2013]|No data/i.test(strip));
t("an empty today file draws nothing", todayStrip({ lines: [] }) === "" && pageKind("/status") === "status");

if (fail) { console.log(`polish: ${fail} failed`); process.exit(1); }
console.log("polish ok");
