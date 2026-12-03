// Biz #026. Owner mode is off until this browser asks for it.
import worker, { renderPath, pageKind } from "../src/index.mjs";
import { POST_OFFICE_LINE } from "../src/post-office-flag.mjs";
import { renderStudio } from "../src/post-office/shell.mjs";
import { nextOwner, serverShowsStudio, shouldRedirect, studioPath, ownerBootJs, withOwnerButtons } from "../src/post-office/owner.mjs";
import { renderCard } from "../src/ui.mjs";
import { readHtml } from "../src/reads-era.mjs";
import { heatmapHtml } from "../src/brand-visuals.mjs";
import { ripBody } from "../src/rip.mjs";
import { renderCollection } from "../src/member.mjs";
import { fieldsFromRow } from "../src/post-office/fields.mjs";
import { buildTemplate, draftText, suggestOther } from "../src/post-office/templates.mjs";
import { studioBody } from "../src/post-office/shell.mjs";
import { plateSvg, blueHits } from "../src/post-office/plate.mjs";
import { xCount, intentUrl, copyState } from "../src/post-office/copy.mjs";
import { memoryStore, saveDraft, listDrafts, exportDrafts, importDrafts, recentDrafts, DRAFT_KEY, recordResult, templateSummary } from "../src/post-office/drafts.mjs";
import { buildSchedule } from "../src/post-office/schedule.mjs";
import { checkCopy, copyGate } from "../src/post-office/copy-check.mjs";
import { withoutPostOfficeInSitemap } from "../src/index.mjs";

let fail = 0;
const t = (name, cond) => {
  if (cond) console.log("  ok ", name);
  else { fail += 1; console.log("  FAIL", name); }
};

const fetchImpl = async () => new Response("no", { status: 404 });

t("studio is its own page", pageKind("/post-office/studio") === "studio");
t("the public post office page is unchanged", pageKind("/post-office") === "post");
t("owner is off by default", nextOwner("", "") === "" && serverShowsStudio("") === false && serverShowsStudio("?owner=off") === false);
t("owner=on is the only query that opens the studio", serverShowsStudio("?owner=on") === true && nextOwner("?owner=on", "") === "1");
t("owner=off clears a stored flag", nextOwner("?owner=off", "1") === "");
t("a stored flag returns to the studio query", shouldRedirect(studioPath(), "", "1") === true && shouldRedirect(studioPath(), "?owner=on", "1") === false && shouldRedirect("/", "", "1") === false);

const off = renderStudio({ owner: false });
t("without owner mode the studio is the closed beta page", off.includes(POST_OFFICE_LINE) && off.includes("Closed Beta") && off.includes("Post Office is in closed beta") && !off.includes("po-empty") && !off.includes('class="po-make"') && !off.includes('class="po-studio"'));
const on = renderStudio({ owner: true });
t("with owner mode the studio loads", on.includes("po-studio") && on.includes("Open any card and tap Make a post.") && !on.includes(POST_OFFICE_LINE));

const closed = await (await renderPath("/post-office/studio", fetchImpl)).text();
t("renderPath keeps the studio closed", closed.includes(POST_OFFICE_LINE) && closed.includes('content="noindex"') && !closed.includes("po-empty"));
const opened = await (await renderPath("/post-office/studio", fetchImpl, { officeSearch: "?owner=on" })).text();
t("renderPath opens the studio for owner=on", opened.includes("Open any card and tap Make a post.") && opened.includes('content="noindex"'));

const env = { PUBLIC_FETCH: fetchImpl, ASSETS: { fetch: async () => new Response("missing", { status: 404 }) } };
const liveOff = await worker.fetch(new Request("https://catchemtcg.com/post-office/studio"), env);
const liveOffHtml = await liveOff.text();
t("the route is closed and noindex", liveOff.status === 200 && liveOff.headers.get("x-robots-tag") === "noindex" && liveOffHtml.includes(POST_OFFICE_LINE) && !liveOffHtml.includes("po-empty") && !liveOffHtml.includes("/post-office/app") && !liveOffHtml.includes("Post Office editor"));
const liveOn = await worker.fetch(new Request("https://catchemtcg.com/post-office/studio?owner=on"), env);
const liveOnHtml = await liveOn.text();
t("the route loads the studio when owner=on", liveOn.status === 200 && liveOnHtml.includes("Open any card and tap Make a post."));
const publicOffice = await (await renderPath("/post-office", fetchImpl)).text();
t("public /post-office stays closed beta", publicOffice.includes(POST_OFFICE_LINE) && !publicOffice.includes("po-studio"));

const boot = ownerBootJs();
t("the owner script does not put a public post office href in the page source", !boot.includes('href="/post-office') && !boot.includes("/post-office/app") && !boot.includes("/post-office/studio"));

const card = { id: "tcgcsv-88096", name: "Pikachu", kind: "single", num: "58", set: "Base", price: 1, asOf: "2026-12-02", source: "TCGplayer market", hist: [] };
const cardHtml = renderCard(card, "");
t("a card page has a slot and no button until owner mode", cardHtml.includes('data-po-slot') && cardHtml.includes('data-po-id="tcgcsv-88096"') && cardHtml.includes('data-kind="single"') && !cardHtml.includes('class="po-make"'));
const cardOn = withOwnerButtons(cardHtml, true);
t("owner mode on a card passes that id", cardOn.includes('class="po-make"') && cardOn.includes("id=tcgcsv-88096") && cardOn.includes(studioPath()));

const sealed = renderCard({ ...card, id: "tcgcsv-593355", kind: "sealed", name: "Prismatic Evolutions Elite Trainer Box" }, "");
t("a sealed page passes its id", sealed.includes('data-po-id="tcgcsv-593355"') && sealed.includes('data-kind="sealed"') && !sealed.includes('class="po-make"') && withOwnerButtons(sealed, true).includes("id=tcgcsv-593355"));

const read = readHtml({ id: "r1", headline: "A published read", href: "/c/tcgcsv-88096" }, null, new Set());
t("a read passes the card id", read.includes('data-po-id="tcgcsv-88096"') && read.includes('data-kind="single"') && !read.includes('class="po-make"'));

const heat = heatmapHtml([{ id: "tcgcsv-593355", set: "Prismatic Evolutions", type: "etb", cells: [{ month: "2026-11", pct: 1.2, price: 80, priceDate: "2026-11-30" }] }]);
t("a heatmap row passes the product id", heat.includes('data-po-id="tcgcsv-593355"') && heat.includes('data-kind="sealed"') && !heat.includes('class="po-make"'));

const rip = ripBody({ asOf: "2026-12-02", rows: [{ id: "tcgcsv-593355", name: "Prismatic Evolutions Elite Trainer Box", price: 80, priceAsOf: "2026-12-02", priceSource: "TCGplayer market" }] }, {});
t("a rip row passes the product id", rip.includes('data-po-id="tcgcsv-593355"') && !rip.includes('class="po-make"'));

const collection = renderCollection("");
t("collection items get a slot from the saved id", collection.includes("data-po-slot") && collection.includes("data-kind") && !collection.includes('class="po-make"'));
t("owner mode off leaves every slot without a button", !withOwnerButtons(cardHtml + heat + rip, false).includes('class="po-make"'));

const base = fieldsFromRow({ id: "tcgcsv-42408", name: "Squirtle", set: "Base Set", num: "063/102", artist: "Mitsuhiro Arita", kind: "single", release: "1999-01-09", price: null, source: "TCGplayer market", pid: 42408, hist: [] });
const chase = fieldsFromRow({ id: "tcgcsv-502549", name: "Squirtle", set: "SV: Scarlet & Violet 151", num: "170/165", artist: "Mitsuhiro Arita", kind: "single", release: "2023-09-22", price: 82.51, asOf: "2026-12-02", source: "TCGplayer market", pid: 502549, hist: [["2026-11-02", 70], ["2026-12-02", 82.51]] });
const noArtist = fieldsFromRow({ id: "tcgcsv-1", name: "Box", kind: "sealed", set: "Prismatic", num: "", price: 10, asOf: "2026-12-02", source: "TCGplayer market", pid: 1, hist: [["2026-11-02", 10], ["2026-12-02", 10]] });
const artistDraft = buildTemplate({ template: "artist", primary: base, secondary: chase });
const artistText = draftText(artistDraft);
t("same artist shows both cards and the years", !artistDraft.hidden && artistText.includes("Squirtle") && artistText.includes("Base Set") && artistText.includes("063/102") && artistText.includes("1999") && artistText.includes("Mitsuhiro Arita") && artistText.includes("170/165") && artistText.includes("24 years apart"));
t("template 1 is hidden when the artist is missing", buildTemplate({ template: "artist", primary: noArtist }).hidden === true);
t("empty fields are omitted", !artistText.includes("No data") && !artistText.includes("null") && !artistText.includes("NaN") && !/\bNumber:\s*$/m.test(artistText) && !artistText.includes("0.0%"));
const flat = buildTemplate({ template: "price", primary: noArtist });
t("a flat price does not print 0.0% or a condition", !draftText(flat).includes("0.0%") && !/\bNM\b/.test(draftText(flat)) && draftText(flat).includes("$10.00"));
const moved = buildTemplate({ template: "price", primary: chase });
t("price and date keep the move that is on file", draftText(moved).includes("$82.51") && draftText(moved).includes("Dec 2, 2026") && draftText(moved).includes("TCGplayer market") && /%\n|%/.test(draftText(moved)));
t("the other card suggestion stays inside the list", suggestOther(chase, [base, chase], "artist")?.id === "tcgcsv-42408");
const body = studioBody({ item: chase, secondary: base, template: "artist" });
const copyBlock = (body.match(/<pre id="po-copy"[^>]*>([\s\S]*?)<\/pre>/) || [])[1] || "";
t("the studio renders the artist draft from the fixture", body.includes("24 years apart") && body.includes("Squirtle") && !copyBlock.includes("No data") && !copyBlock.includes("null") && !copyBlock.includes("NaN"));

const shots = {
  artist: plateSvg({ draft: artistDraft, primary: base, secondary: chase }),
  chases: plateSvg({ draft: buildTemplate({ template: "chases", primary: chase, secondary: base }), primary: chase, secondary: base }),
  pc: plateSvg({ draft: buildTemplate({ template: "pc", primary: chase, why: "First partner." }), primary: chase }),
  price: plateSvg({ draft: moved, primary: chase }),
};
for (const [name, svg] of Object.entries(shots)) {
  t("snapshot " + name + " is a 1200x675 plate", svg.includes('width="1200"') && svg.includes('height="675"') && svg.includes("catchemtcg.com") && blueHits(svg).length === 0);
}
t("the price plate prints price, date, and source on one line", shots.price.includes("$82.51, Dec 2, 2026, TCGplayer market"));
t("a chart is drawn only from the series on file", shots.price.includes("<path ") && !shots.artist.includes("<path "));
t("a missing picture is named and draws no image", (() => {
  const gap = fieldsFromRow({ id: "tcgcsv-9", name: "No pic", kind: "single", price: 2, asOf: "2026-12-02", source: "TCGplayer market", hist: [] });
  const svg = plateSvg({ draft: buildTemplate({ template: "price", primary: gap }), primary: gap });
  return svg.includes("Picture not on file") && !svg.includes("<image");
})());
t("palette check fails on blue", blueHits("#2D5BFF and blue and rgb(20,40,200) and hsl(220, 80%, 50%)").length >= 3 && blueHits(shots.price + shots.artist + shots.chases + shots.pc).length === 0);

const link = "https://catchemtcg.com/c/tcgcsv-502549";
const sample = "Squirtle " + link;
t("a link counts as 23", xCount(sample) === Array.from(sample).length - Array.from(link).length + 23);
t("280 is allowed and 281 is blocked", copyState("a".repeat(280)).blocked === false && copyState("a".repeat(281)).blocked === true && copyState("a".repeat(281)).message.includes("over 280"));
const intent = intentUrl("Price $82.51");
t("the intent url is text only", intent.startsWith("https://x.com/intent/post?text=") && intent.includes(encodeURIComponent("Price $82.51")) && !intent.includes("media=") && !intent.includes("url="));
const shown = studioBody({ item: chase, template: "price" });
t("a draft over 280 blocks copy", shown.includes("over 280") && shown.includes('id="po-over"') && !shown.includes("https://x.com/intent/post?text="));
const tiny = fieldsFromRow({ id: "tcgcsv-2", name: "Abra", kind: "single", set: "Base", num: "43", price: 1.25, asOf: "2026-12-02", source: "TCGplayer market", hist: [] });
const tinyHtml = studioBody({ item: tiny, template: "pc", line: "Desk copy." });
t("a short draft shows the count and a text intent", tinyHtml.includes("characters") && tinyHtml.includes("https://x.com/intent/post?text=") && !tinyHtml.includes("media="));

const store = memoryStore();
saveDraft(store, { id: "d1", at: "2026-12-03T12:00:00Z", card: "Squirtle", cardId: "tcgcsv-502549", template: "price", status: "Draft", text: "Price: $82.51" });
const reloaded = memoryStore({ [DRAFT_KEY]: store.getItem(DRAFT_KEY) });
t("a draft survives reload", listDrafts(reloaded)[0].card === "Squirtle" && listDrafts(reloaded)[0].text === "Price: $82.51");
const empty = memoryStore();
t("a second browser has no drafts", listDrafts(empty).length === 0);
const round = memoryStore();
importDrafts(round, exportDrafts(reloaded));
t("export and import round trip", listDrafts(round)[0].cardId === "tcgcsv-502549");
saveDraft(store, { id: "d2", at: "2026-12-03T13:00:00Z", card: "Abra", template: "pc", status: "Draft", text: "Abra" });
saveDraft(store, { id: "d3", at: "2026-12-03T14:00:00Z", card: "Box", template: "price", status: "Posted", text: "Box" });
saveDraft(store, { id: "d4", at: "2026-12-03T15:00:00Z", card: "Tin", template: "chases", status: "Skip", text: "Tin" });
t("home shows the 3 most recent", recentDrafts(store).map((row) => row.id).join(",") === "d4,d3,d2");

const winter = buildSchedule("Price $1.25", "2026-01-14T20:00:00Z");
const december = buildSchedule("Price $1.25", "2026-12-03T19:12:00Z");
const summer = buildSchedule("Price $1.25", "2026-07-15T18:00:00Z");
const spring = buildSchedule("Price $1.25", "2026-03-07T20:00:00Z");
const fall = buildSchedule("Price $1.25", "2026-10-31T19:00:00Z");
const oldFall = buildSchedule("Price $1.25", "2025-11-01T18:00:00Z");
const late = buildSchedule("Price $1.25", "2026-12-04T06:30:00Z");
t("a January 2026 reminder is 9 AM Pacific at 17:00Z", winter.start === "20260115T170000Z" && winter.local === "2026-01-15 09:00" && winter.ics.includes("DTSTART:20260115T170000Z") && winter.ics.includes("Price $1.25") && !winter.ics.includes("ATTENDEE") && !winter.ics.includes("METHOD:REQUEST"));
t("December 2026 stays on the daylight offset, 9 AM at 16:00Z", december.start === "20261204T160000Z" && december.local === "2026-12-04 09:00");
t("summer reminder is 9 AM Pacific the next day", summer.start === "20260716T160000Z" && summer.local === "2026-07-16 09:00");
t("the March daylight change still lands on 9 AM", spring.start === "20260308T160000Z" && spring.local === "2026-03-08 09:00");
t("November 2026 does not fall back and still lands on 9 AM", fall.start === "20261101T160000Z" && fall.local === "2026-11-01 09:00");
t("the 2025 fall back still lands on 9 AM standard time", oldFall.start === "20251102T170000Z" && oldFall.local === "2025-11-02 09:00");
t("a late Pacific evening still schedules the next local morning", late.start === "20261204T160000Z" && late.local === "2026-12-04 09:00");
t("the studio offers the calendar download", tinyHtml.includes('id="po-schedule"') && tinyHtml.includes("function buildSchedule") && tinyHtml.includes("America/Vancouver"));

const metrics = memoryStore();
saveDraft(metrics, { id: "m1", at: "2026-12-01T00:00:00Z", card: "A", template: "price", status: "Draft", text: "A" });
t("a blank draft does not invent zero views", listDrafts(metrics)[0].views == null);
recordResult(metrics, "m1", { status: "Posted", postUrl: "https://x.com/LongedEth/status/1", views: 10, likes: 2, reposts: 1, replies: 0 });
saveDraft(metrics, { id: "m2", at: "2026-12-02T00:00:00Z", card: "B", template: "price", status: "Posted", text: "B", views: 30, likes: 1, reposts: 0, replies: 1 });
saveDraft(metrics, { id: "m3", at: "2026-12-03T00:00:00Z", card: "C", template: "pc", status: "Posted", text: "C", views: 8 });
saveDraft(metrics, { id: "m4", at: "2026-12-03T01:00:00Z", card: "D", template: "chases", status: "Skip", text: "D" });
const summary = templateSummary(listDrafts(metrics));
const priceStat = summary.find((row) => row.template === "price");
const pcStat = summary.find((row) => row.template === "pc");
const posted = listDrafts(metrics).find((row) => row.id === "m1");
t("posted metrics round trip", posted.status === "Posted" && posted.views === 10 && posted.likes === 2 && posted.reposts === 1 && posted.replies === 0 && posted.postUrl.includes("status/1"));
t("median views use only typed numbers", priceStat.medianViews === 20 && priceStat.count === 2 && pcStat.medianViews === 8 && !summary.some((row) => row.template === "chases"));
t("the studio has posted, skip, and the summary", tinyHtml.includes('id="po-posted"') && tinyHtml.includes('id="po-skip"') && tinyHtml.includes('id="po-summary"') && tinyHtml.includes("No typed views yet.") && tinyHtml.includes("function templateSummary"));

const dash = "price \u2014 up";
const endash = "price \u2013 up";
t("listings called sold fail and listings counted pass", checkCopy("12 listings sold").some((f) => f.rule === "listings") && checkCopy("12 listings counted").every((f) => f.rule !== "listings"));
t("sealed condition fails and a single condition passes", checkCopy("Near Mint", { kind: "sealed" }).some((f) => f.rule === "condition") && checkCopy("NM", { kind: "sealed" }).some((f) => f.rule === "condition") && checkCopy("NM", { kind: "single" }).every((f) => f.rule !== "condition") && checkCopy("Elite Trainer Box", { kind: "sealed" }).every((f) => f.rule !== "condition"));
t("an em dash and an en dash fail", checkCopy(dash).some((f) => f.rule === "dash") && checkCopy(endash).some((f) => f.rule === "dash") && checkCopy("price, up").every((f) => f.rule !== "dash"));
const adviceLine = "You should sell this now.";
const shared = (await import("../src/advice-rules.mjs")).flagLine(adviceLine);
t("advice uses the shared list", shared.length > 0 && checkCopy(adviceLine).some((f) => f.rule === shared[0].rule && f.reason === shared[0].reason) && checkCopy("Shop the listing.").length === 0);
t("a promise fails and a price line passes", checkCopy("This is guaranteed.").length > 0 && checkCopy("To the moon.").length > 0 && checkCopy("Price: $82.51").length === 0);
t("urgency, hidden gem, No data, null, NaN, and 0.0% fail", checkCopy("Last chance.").some((f) => f.rule === "urgency") && checkCopy("A calm price line.").every((f) => f.rule !== "urgency") && checkCopy("This is a hidden gem").some((f) => f.rule === "hidden-gem") && checkCopy("No data").some((f) => f.rule === "no-data") && checkCopy("null").some((f) => f.rule === "null") && checkCopy("NaN").some((f) => f.rule === "nan") && checkCopy("0.0%").some((f) => f.rule === "zero-pct"));
const branded = copyGate({ generated: "You should sell this now.", personal: "Desk copy.", override: true });
const personalOnly = copyGate({ generated: "Price: $1.25", personal: "You should sell this now.", override: false });
const overridden = copyGate({ generated: "Price: $1.25", personal: "You should sell this now.", override: true });
t("a personal line can pass after the flag and branded text cannot", branded.ok === false && personalOnly.ok === false && overridden.ok === true && personalOnly.flags[0].line.includes("sell"));
t("a published price draft passes the copy check", copyGate({ generated: draftText(moved), kind: "single" }).ok === true);
t("the studio shows the flag slot, the override, and the png control", tinyHtml.includes('id="po-flags"') && tinyHtml.includes("Use my line anyway") && tinyHtml.includes('id="po-png"') && tinyHtml.includes("canvas.width = 1200") && tinyHtml.includes("Picture not on file") && tinyHtml.includes("function makeChecker"));
const provider = /xAI|OpenAI|Anthropic|ChatGPT|\bClaude\b|\bGrok\b/;
t("studio html names no model provider and has no prompt field", !provider.test(tinyHtml) && !provider.test(off) && !provider.test(publicOffice) && !tinyHtml.includes('name="prompt"') && !tinyHtml.includes('id="prompts"') && !tinyHtml.includes("<textarea"));
t("the studio palette stays off blue", blueHits(tinyHtml).length === 0);

const mapXml = `<?xml version="1.0"?><urlset><url><loc>https://catchemtcg.com/</loc></url><url><loc>https://catchemtcg.com/post-office/studio</loc></url><url><loc>https://catchemtcg.com/post-office</loc></url></urlset>`;
const stripped = await withoutPostOfficeInSitemap(new Response(mapXml, { status: 200, headers: { "content-type": "application/xml" } }), false);
const strippedText = await stripped.text();
t("the sitemap drops the studio path", !strippedText.includes("/post-office") && strippedText.includes("https://catchemtcg.com/</loc>"));
const robotEnv = { PUBLIC_FETCH: fetchImpl, ASSETS: { fetch: async () => new Response("User-agent: *\nAllow: /\n", { status: 200, headers: { "content-type": "text/plain" } }) } };
const robot = await worker.fetch(new Request("https://catchemtcg.com/robots.txt"), robotEnv);
const robotText = await robot.text();
t("robots names the studio", robotText.includes("Disallow: /post-office") && robotText.includes("Disallow: /post-office/studio"));

if (fail) process.exit(1);
console.log("post office studio ok");
