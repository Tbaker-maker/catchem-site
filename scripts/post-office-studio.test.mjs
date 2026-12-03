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

if (fail) process.exit(1);
console.log("post office studio ok");
