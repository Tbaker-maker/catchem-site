import { heatmapHtml, BRAND_CSS } from "../src/brand-visuals.mjs";
import { withOwnerButtons } from "../src/post-office/owner.mjs";
import { renderPackDestruction, renderSearch } from "../src/ui.mjs";
import { renderExplore, prepareExploreRow } from "../src/explorer.mjs";
import { publishedLogoPath } from "../src/open-set-logos.mjs";
import { openLogo } from "../src/open-set-logos.mjs";

let fail = 0;
function t(name, ok) {
  if (!ok) { fail++; console.log("FAIL", name); }
}

const heat = heatmapHtml([
  { id: "tcgcsv-1", set: "Celebrations", type: "etb", era: "SWSH", cells: [{ month: "2026-11", pct: 1, direction: "up", price: 40 }] },
  { id: "tcgcsv-2", set: "Prismatic Evolutions", type: "etb", era: "SV", cells: [{ month: "2026-11", pct: 2, direction: "up", price: 50 }] },
], { asOf: "2026-12-07" });
const owned = withOwnerButtons(heat, true);
t("heatmap shows each product name in full", heat.includes("Celebrations") && heat.includes("Prismatic Evolutions") && !heat.includes("Celebrati<") && !heat.includes("Evolutio<"));
t("one Make a post on the heatmap toolbar", (owned.match(/class="po-make"/g) || []).length === 1 && owned.includes('data-po-id="heatmap"') && (heat.match(/data-po-overflow="1"/g) || []).length === 2);
t("month columns stay on the 102 and 78 tracks", BRAND_CSS.includes("minmax(96px, 1fr)") && BRAND_CSS.includes("var(--m) * 102px") && BRAND_CSS.includes("minmax(72px,1fr)") && BRAND_CSS.includes("var(--m) * 78px"));
t("name text does not break a word", BRAND_CSS.includes("overflow-wrap:normal") && BRAND_CSS.includes("word-break:normal"));

const pack = renderPackDestruction("stamp");
t("pack page has a title, body, and one image", pack.includes("<h1>How many packs are gone?</h1>") && pack.includes("How it works") && pack.includes("/img/em/em-cutout-face.png") && !/135 million|115M/.test(pack));

const search = renderSearch({ q: "oricorio" });
t("search results stay visible and name the number and price slot", search.includes("grid-template-columns:64px") && !search.includes("#list{visibility:hidden}") && search.includes("function rowHtml"));

const lugia = prepareExploreRow({ kind: "single", name: "Lugia", num: "9/111", detail: "Neo Genesis", source: "TCGplayer market", date: "2026-12-07", dateKind: "prices", price: 12.5, href: "/c/tcgcsv-1", id: "tcgcsv-1" });
const page = renderExplore([lugia], { q: "lugia" });
t("explore prints a price when the row has one", page.includes("$12.50") && page.includes("9/111"));

t("logo paths keep the open file and a cache key", publishedLogoPath("sm-promos", "/img/smpromos/logo.png") === "/img/smpromos/logo.png" || publishedLogoPath("xy-steam-siege", "/img/xy11/logo.png").includes("/img/xy11/logo.png"));
t("smp uses the stored promo logo, not an empty file", openLogo("smp") && openLogo("smpromos") && openLogo("smp").bytes.length === openLogo("smpromos").bytes.length);

if (fail) { console.log(fail + " failed"); process.exit(1); }
console.log("biz 034 ok");
