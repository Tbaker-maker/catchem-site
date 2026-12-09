// Brand on the Sealed Market Pulse heatmap and the share cards.
import { banGuard } from "../src/advice-rules.mjs";
import { BRAND, allowedImageUrl } from "../src/brand.mjs";
import { TOKENS } from "../src/design.mjs";
import { shareSvg } from "../src/share-card.mjs";
import {
  ALLOWED_IMAGE_HOSTS,
  BASELINE,
  KIND_HEIGHT,
  PULSE_SAMPLE,
  brandPage,
  brandShareSvg,
  heatmapHtml,
  kindHeight,
  legacyPage,
  pctLabel,
  cellLabel,
  cellReason,
  heatBand,
  lastMonths,
  latestCell,
  rowMatchesHeat,
  sortHeatRows,
  foldHeatQuery,
  rowSearchText,
  productImage,
  pulseShareCard,
  sealedShareCard,
  rowsFromPulseDoc,
  brandPageFromDoc,
  monthInProgress,
  marketHeading,
  adjustMedian,
  MIRROR_NOTE, SITE_FOOTER,
  releaseForSet,
  quietBlank,
  visibleMomentum,
  momentumOn,
} from "../src/brand-visuals.mjs";

const DASH = /[\u2014\u2013]/;
const NM = /\bNM\b|Near Mint/i;
const SOLD = /\bsold\b|\bsales\b/i;

function visible(html) {
  return String(html)
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function runBrandVisualTests() {
  let fail = 0;
  const t = (name, cond) => {
    console.log(`${cond ? "  ok " : "  FAIL"} ${name}`);
    if (!cond) fail += 1;
  };
  const guard = banGuard("brand-visuals");
  const page = brandPage();
  const legacy = legacyPage();
  const heat = heatmapHtml();
  const pulse = pulseShareCard();
  const sealed = sealedShareCard();
  const pulseSvg = brandShareSvg(pulse);
  const sealedSvg = brandShareSvg(sealed);
  const text = [visible(page), visible(pulseSvg), visible(sealedSvg)].join(" ");

  t("one paper, ink, and gold", BRAND.paper === TOKENS.paper && BRAND.ink === TOKENS.ink && BRAND.gold === TOKENS.brand && BRAND.wordmark === "catch'em");
  t("display face is Space Grotesk", BRAND.font.includes("Space Grotesk") && !BRAND.font.includes("Fraunces") && !BRAND.font.includes("Georgia") && page.includes(BRAND.font) && !page.includes("Fraunces") && !page.includes("Georgia"));
  t("heatmap uses the mark", page.includes(BRAND.wordmark) && page.includes(BRAND.paper) && page.includes(BRAND.gold) && page.includes("border-radius:22px"));
  t("phone cells stay readable", page.includes("font-size:15px") && page.includes("min-height:44px") && page.includes("min-width:44px"));

  const stages = [...heat.matchAll(/data-baseline="(\d+)" data-kind="([^"]+)" data-h="(\d+)"/g)].map((m) => ({
    baseline: Number(m[1]),
    kind: m[2],
    h: Number(m[3]),
  }));
  const box = Math.max(...stages.filter((s) => s.kind === "booster-box").map((s) => s.h));
  const etb = Math.max(...stages.filter((s) => s.kind === "etb").map((s) => s.h));
  t("booster boxes are bigger than ETBs", box === KIND_HEIGHT["booster-box"] && etb === KIND_HEIGHT.etb && box > etb);
  t("shared baseline", stages.length === 4 && stages.every((s) => s.baseline === BASELINE) && page.includes("align-items:flex-end"));
  t("kind heights stay ordered", kindHeight("booster-box") > kindHeight("pc-etb") && kindHeight("pc-etb") > kindHeight("etb"));

  const srcs = [...heat.matchAll(/src="([^"]+)"/g)].map((m) => m[1]);
  t("sample rows use a neutral tile, never a CDN jpg", srcs.length === 0 && heat.includes("bv-ph") && !heat.includes("tcgplayer-cdn") && !heat.includes("card-img"));
  t("a foreign image is dropped", productImage({ image: "https://i.ebayimg.com/images/g/x.jpg", tcgPlayerId: null }) === "" && allowedImageUrl("https://evil.example/a.png") === "");
  const blocked = heatmapHtml([{ ...PULSE_SAMPLE[0], tcgPlayerId: null, image: "https://i.ebayimg.com/images/g/x.jpg", logo: "http://images.pokemontcg.io/swsh7/logo.png" }]);
  t("ebay and plain http never render", !blocked.includes("ebayimg") && !blocked.includes("http://images.pokemontcg.io") && !blocked.includes("tcgplayer-cdn"));
  const cutDoc = {
    products: [
      { id: "tcgcsv-242436", siteId: "tcgcsv-242436", tcgPlayerId: 242436, pass: true, file: "cutouts/swsh7-booster-box.webp" },
      { id: "tcgcsv-593355", siteId: "tcgcsv-593355", tcgPlayerId: 593355, pass: false, file: null },
    ],
  };
  const cutHeat = heatmapHtml(PULSE_SAMPLE, { cutouts: cutDoc });
  t("a passing cutout is the product picture", cutHeat.includes('src="/data/cutouts/swsh7-booster-box.webp"') && !cutHeat.includes("tcgplayer-cdn") && !cutHeat.includes(".jpg"));
  t("a failed cutout stays a neutral tile", (cutHeat.match(/bv-ph/g) || []).length === 3);

  t("october box and a missing month stay the figures on file", heat.includes("-5.1%") && heat.includes("No reading") && heat.includes("2214") === false && heat.includes("-6.4%"));
  t("median is the october figure", pctLabel(-1.6587) === "-1.7%" && heat.includes("-1.7%"));
  t("down months get a red wash", heat.includes("bv-cell bv-down") && /bv-down" style="--wash:0\.[4-8]/.test(heat));
  t("no em or en dash, no advice, no sold", !DASH.test(text) && !guard.test(text) && !SOLD.test(text));
  t("sealed share has no NM", sealed.sealed === true && pulse.sealed === true && !NM.test(sealedSvg) && !NM.test(pulseSvg) && !NM.test(visible(heat)));
  t("share cards use the same mark", pulseSvg.includes(BRAND.gold) && pulseSvg.includes(BRAND.paper) && pulseSvg.includes("catch'em") && pulseSvg.includes("catchemtcg.com/heatmap") && !pulseSvg.includes("sealed-pulse") && pulseSvg.includes(pulse.source) && pulseSvg.includes(pulse.date) && pulseSvg.includes('font-size="156"'));
  const longTitle = brandShareSvg({ ...sealedShareCard(), title: "Celebrations Elite Trainer Box" });
  const titleYs = [...longTitle.matchAll(/<tspan x="72" y="(\d+)"/g)].map((m) => Number(m[1]));
  t("a long share title starts below the wordmark", titleYs.length >= 1 && titleYs.every((y) => y >= 200) && longTitle.includes('id="share-brand"') && longTitle.includes("Celebrations") && longTitle.includes("Trainer Box") && !longTitle.includes('y="172"') && pulseSvg.includes("Sealed market median") && !pulseSvg.includes('y="172"'));
  t("phone heatmap keeps the month tracks and a footer safe area", page.includes("--name-w:200px") && page.includes("minmax(72px,1fr)") && page.includes("safe-area-inset-bottom") && page.includes("parkHeatScroll"));
  t("share cards stay compact with no giant watermark", pulseSvg.includes('viewBox="0 0 1080 1080"') && !pulseSvg.includes('fill-opacity="0.07"') && sealedSvg.includes('viewBox="0 0 1080 1080"'));
  t("sealed share carries a cutout when one passed, never the old jpg", (() => {
    const pageWithCut = brandPageFromDoc({
      asOf: "2026-10-27",
      source: "TCGplayer market",
      marketMedian: { "2026-10": -1.6587 },
      rows: [PULSE_SAMPLE[0]],
    }, { cutouts: cutDoc });
    return pageWithCut.includes("/data/cutouts/swsh7-booster-box.webp") && !pageWithCut.includes("tcgplayer-cdn") && !pageWithCut.includes("_in_400x400");
  })());
  t("product images get a drop shadow so white boxes read", page.includes("drop-shadow"));
  t("stage plate keeps white ETBs readable", page.includes("rgba(239,233,222,.06)") && KIND_HEIGHT.etb >= 54);

  const og = shareSvg(new URLSearchParams("n=Evolving%20Skies%20Booster%20Box&p=2214.94&s=1"));
  t("public share card uses the same gold and font", og.includes(BRAND.gold) && og.includes(BRAND.font) && og.includes("catch'em") && !og.includes("#d4af37") && !og.includes("Georgia") && !NM.test(og));
  t("before is the old equal square", legacy.includes("height:36px") && legacy.includes("#3ddc84") && legacy.includes("#ff7b72") && !legacy.includes(BRAND.gold) && !legacy.includes("data-h=\"72\""));

  t("phone keeps a sticky product column while months scroll", /@media \(max-width:520px\)\{[\s\S]*\.bv-name\{min-height:72px/.test(page) && page.includes("minmax(72px,1fr)") && page.includes("position:sticky;left:0"));
  const dates = (svg) => (visible(svg).match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{1,2}, \d{4}/g) || []);
  t("one date per share card", dates(sealedSvg).length === 1 && dates(pulseSvg).length === 1);
  t("page date stays Oct 27, 2026", visible(page).includes("Oct 27, 2026"));
  t("data date is explicit", page.includes('class="bv-asof"') && page.includes('data-as-of="2026-10-27"') && page.includes("Data date"));

  const pre = heatmapHtml([{
    id: "me2pt5-etb",
    name: "Ascended Heroes Elite Trainer Box",
    set: "Ascended Heroes",
    type: "etb",
    release: "2026-01-30",
    cells: [
      { month: "2025-11", pct: null, price: null, missing: "no price" },
      { month: "2025-12", pct: null, price: 80, priceDate: "2025-12-31", missing: "no prior month" },
      { month: "2026-01", pct: 19.4, price: 95, priceDate: "2026-01-31", direction: "up" },
    ],
  }]);
  t("months before release are quiet blanks", (pre.match(/class="bv-blank"/g) || []).length === 2 && pre.includes('class="bv-blank" data-month="2025-11"') && pre.includes('class="bv-blank" data-month="2025-12"') && !pre.includes(">No reading</button>"));
  t("a percent on the release month still shows", pre.includes("+19.4%"));
  t("a missing reason of before release is blank", quietBlank({ month: "2025-11", pct: null, missing: "before release" }, "") === true);
  t("a real gap after release still says No reading", heatmapHtml([{
    id: "sm5-booster-box",
    set: "Ultra Prism",
    type: "booster-box",
    release: "2018-02-02",
    cells: [{ month: "2026-09", pct: null, price: null, missing: "no price" }],
  }]).includes(">No reading<"));
  const firstMonth = heatmapHtml([{
    id: "xy12-booster-box",
    set: "Evolutions",
    type: "booster-box",
    release: "2016-11-02",
    cells: [
      { month: "2026-08", pct: null, price: null, missing: "no price" },
      { month: "2026-09", pct: null, price: 2579.99, priceDate: "2026-09-29", missing: "no prior month" },
      { month: "2026-10", pct: 2.4035, price: 2642, priceDate: "2026-10-31", direction: "up" },
    ],
  }]);
  t("a first month with a price shows the price, not No reading", firstMonth.includes(">$2,579.99<") && cellLabel({ pct: null, price: 2579.99, missing: "no prior month" }) === "$2,579.99" && !firstMonth.includes("Evolutions Sep 2026 No reading"));
  t("a later month with a percent still shows the percent", firstMonth.includes(">+2.4%<") && firstMonth.includes("$2,642.00 +2.4%"));
  t("a month with no price still says No reading", firstMonth.includes(">No reading<") && firstMonth.includes("Evolutions Aug 2026 No reading") && cellLabel({ pct: null, price: null, missing: "no price" }) === "No reading");
  t("a missing price names the reason on hover", firstMonth.includes("No reading. No price on file") && cellReason({ pct: null, price: null, missing: "no price" }, "2016-11-02") === "No price on file");
  t("a first month names no prior month on hover", firstMonth.includes("No prior month on file") && cellReason({ pct: null, price: 2579.99, missing: "no prior month" }, "2016-11-02") === "No prior month on file");
  t("release names match the set file", releaseForSet("Chaos Rising", [{ name: "ME04: Chaos Rising", release: "2026-05-22" }]) === "2026-05-22" && releaseForSet("Ultra Prism", [{ name: "SM - Ultra Prism", release: "2018-02-02" }]) === "2018-02-02" && releaseForSet("Sun & Moon", [{ name: "SM Base Set", release: "2017-02-03" }]) === "2017-02-03" && releaseForSet("151", [{ name: "SV: Scarlet & Violet 151", release: "2023-09-22" }]) === "2023-09-22");

  const momRow = {
    id: "swsh7-booster-box",
    set: "Evolving Skies",
    type: "booster-box",
    momentum: [
      { id: "momentum-picking-up", label: "Picking up", proven: true },
      { id: "momentum-slowing", label: "Slowing", proven: false },
      { id: "not-a-signal", label: "Nope label", proven: true },
    ],
    cells: [{ month: "2026-10", pct: -5.1, direction: "down", price: 10, priceDate: "2026-10-27" }],
  };
  const momOff = heatmapHtml([momRow], { momentum: false });
  const momOn = heatmapHtml([momRow], { momentum: true });
  t("momentum stays off unless the pulse flag is on", !momOff.includes("Picking up") && !momOff.includes("Slowing") && momentumOn({}) === false && momentumOn({ flag: "off" }) === false && momentumOn({ flag: "on" }) === true);
  t("only a proven known label shows", momOn.includes("Picking up") && !momOn.includes("Slowing") && !momOn.includes("Nope label") && visibleMomentum(momRow, true).length === 1);

  const liveDoc = {
    asOf: "2026-10-27",
    source: "TCGplayer market",
    about: "History before Oct 14 2026 comes from archived TCGplayer market prices.",
    marketMedian: { "2026-09": -0.8687, "2026-10": -1.6587 },
    rows: [
      {
        id: "swsh7-booster-box",
        name: "Evolving Skies Booster Box",
        set: "Evolving Skies",
        type: "booster-box",
        tcgPlayerId: "242436",
        cells: [
          { month: "2026-09", pct: -6.4146, price: 2296.51, priceDate: "2026-09-30", priceSource: "archived-market" },
          { month: "2026-10", pct: -5.1195, price: 2178.94, priceDate: "2026-10-27", priceSource: "tcgcsv-daily" },
        ],
      },
    ],
  };
  const liveRows = rowsFromPulseDoc(liveDoc);
  t("live doc keeps Sep 30 archive month end", liveRows[0].cells[0].price === 2296.51 && liveRows[0].cells[0].priceDate === "2026-09-30" && liveRows[0].cells[0].priceSource === "archived-market");
  t("live doc Oct is own print", liveRows[0].cells[1].price === 2178.94 && liveRows[0].cells[1].priceDate === "2026-10-27");
  const livePage = brandPageFromDoc(liveDoc);
  t("live page names the mirror note and the heatmap URL", livePage.includes(MIRROR_NOTE) && livePage.includes("catchemtcg.com/heatmap") && !livePage.includes("sealed-pulse") && livePage.includes("-6.4%") && livePage.includes("-5.1%"));

  t("mirror note names Oct 14 cutoff", MIRROR_NOTE.includes("Oct 14, 2026") && MIRROR_NOTE.includes("archived TCGplayer market prices") && !MIRROR_NOTE.includes("outside price file") && !MIRROR_NOTE.includes("mirrored third-party"));
  t("site footer is informational", SITE_FOOTER.includes("informational") && SITE_FOOTER.includes("source and date"));
  t("brand page shows mirror note and footer", page.includes(MIRROR_NOTE) && page.includes(SITE_FOOTER) && livePage.includes(SITE_FOOTER));
  t("footer has no sold wording", !/\bsold\b/i.test(SITE_FOOTER) && !/[\u2013\u2014]/.test(SITE_FOOTER + MIRROR_NOTE));
  t("mirrored cell names source and read date in plain words", livePage.includes("Archived TCGplayer market, read Sep 30, 2026") && livePage.includes("TCGplayer market, read Oct 27, 2026") && !livePage.includes("Outside price file") && !livePage.includes("Nightly price file") && !livePage.includes("price file") && !livePage.includes("mirrored third-party") && !livePage.includes("archived-market") && !livePage.includes("tcgsv-daily") && !livePage.includes("tcgcsv-daily"));
  t("color scale legend is on the page", page.includes("bv-legend") && page.includes("Month change") && page.includes("bv-swatch-up") && page.includes("aria-label=\"Color scale for month change\""));
  t("cell tip carries a price when present", livePage.includes("$2,178.94") && livePage.includes('title="') && /title="[^"]*\$2,178\.94 -5\.1%/.test(livePage));
  t("near-zero prints as 0.0%", pctLabel(-0.04) === "0.0%" && pctLabel(0) === "0.0%" && pctLabel(-0.2) === "-0.2%");
  t("phone keeps horizontal scroll for many months", /@media \(max-width:520px\)\{[\s\S]*overflow-x:auto/.test(page));

  const filterRows = [
    { set: "Evolutions", name: "Evolutions Booster Box", type: "booster-box", era: "XY", cells: [
      { month: "2026-10", pct: 2.4, price: 2642, direction: "up" },
      { month: "2026-11", pct: 7.4, price: 2838.93, direction: "up" },
      { month: "2026-12", pct: 0, price: 2838.93, direction: "flat" },
    ]},
    { set: "Forbidden Light", name: "Forbidden Light Booster Box", type: "booster-box", era: "Sun & Moon", cells: [
      { month: "2026-10", pct: -0.97, price: 1631.98, direction: "down" },
      { month: "2026-11", pct: 6.16, price: 1732.48, direction: "up" },
    ]},
    { set: "Hidden Fates", name: "Hidden Fates Elite Trainer Box", type: "etb", era: "Sun & Moon", cells: [
      { month: "2026-10", pct: -3.09, price: 547.32, direction: "down" },
    ]},
    { set: "Empty Set", name: "Empty Set Booster Box", type: "booster-box", era: "XY", cells: [
      { month: "2026-10", pct: null, price: null, missing: "no price" },
    ]},
  ];
  const months = ["2026-10", "2026-11", "2026-12"];
  t("last 3 months stay the last three on file", lastMonths(["2026-01","2026-02","2026-03","2026-04"], "3").join() === "2026-02,2026-03,2026-04");
  t("a heat price band is taken from the latest price", heatBand(547.32) === "500-1999" && heatBand(2642) === "2000-up" && heatBand(0) === "");
  t("search finds a word in the middle of a name", foldHeatQuery("light") && rowMatchesHeat(filterRows[1], months, { q: "light" }) === true && rowMatchesHeat(filterRows[0], months, { q: "light" }) === false);
  t("type and era filters hide other rows", rowMatchesHeat(filterRows[2], months, { type: "etb" }) === true && rowMatchesHeat(filterRows[0], months, { type: "etb" }) === false && rowMatchesHeat(filterRows[1], months, { era: "Sun & Moon" }) === true && rowMatchesHeat(filterRows[0], months, { era: "Sun & Moon" }) === false);
  t("a down filter uses the latest percent in range", rowMatchesHeat(filterRows[1], months, { move: "down", range: "3" }) === false && rowMatchesHeat(filterRows[1], lastMonths(months, "all"), { move: "up" }) === true);
  t("hide empty drops rows with no price in range", rowMatchesHeat(filterRows[3], months, { hideEmpty: true }) === false && rowMatchesHeat(filterRows[0], months, { hideEmpty: true }) === true);
  t("sort by biggest move puts the largest month change first", sortHeatRows(filterRows, months, "move", "all")[0].set === "Evolutions");
  const tools = heatmapHtml(filterRows);
  t("the heatmap has search, type, era, move, price, months and sort", tools.includes('id="heat-q"') && tools.includes('id="heat-type"') && tools.includes('id="heat-era"') && tools.includes('id="heat-move"') && tools.includes('id="heat-band"') && tools.includes('id="heat-range"') && tools.includes('id="heat-sort"') && tools.includes('id="heat-hide-empty"') && tools.includes("checked"));
  t("rows wrap so filters can hide a whole product", tools.includes('class="bv-row"') && tools.includes('data-type="etb"') && tools.includes('data-era="Sun &amp; Moon"'));
  t("the filter script ships with the page", page.includes('id="heat-q"') && page.includes("Hide empty rows") && page.includes("Nothing matches these filters."));
  t("listings counted can appear on a hover, not sold", !/\bsold\b/i.test(tools) && !DASH.test(tools));

  if (fail) console.log(`brand visuals: ${fail} failed`);
  else console.log("brand visuals: all passed");

  // Dec 2 review: names were cut to "Phantas..." and the page header showed twice.
  const longName = heatmapHtml([{ ...PULSE_SAMPLE[0], set: "Phantasmal Flames and a Very Long Product Name" }]);
  t("the heatmap card has no second brand band", !heat.includes("bv-band") && !longName.includes("bv-band"));
  t("the full page keeps exactly one brand band and one data date", (page.match(/<header class="bv-band"/g) || []).length === 1 && (page.match(/class="bv-asof"/g) || []).length === 1);
  t("a product name is printed whole and carries a tooltip", longName.includes("<strong title=\"Phantasmal Flames and a Very Long Product Name\">Phantasmal Flames and a Very Long Product Name</strong>"));
  const copyRule = (page.match(/\.bv-copy strong\{[^}]*\}/) || [""])[0];
  t("a product name wraps, never ellipsis", copyRule.includes("white-space:normal") && !copyRule.includes("ellipsis") && !copyRule.includes("nowrap"));
  t("the name column is wider on desktop and tablet than on a phone", page.includes("--name-w,280px") && page.includes("--name-w:240px") && page.includes("--name-w:200px"));

  // Dec 2 review: thumbnails stayed blank about 5 seconds. 50+ cutouts of about 110 KB each were all eager.
  const many = Array.from({ length: 20 }, () => PULSE_SAMPLE[0]);
  const manyHeat = heatmapHtml(many, { cutouts: cutDoc });
  const imgTags = manyHeat.match(/<img [^>]*bv-?[^>]*>|<img alt="" style="[^>]*>/g) || [];
  t("only the first 8 heatmap rows fetch right away", imgTags.filter((x) => x.includes('loading="eager"') && x.includes('fetchpriority="high"')).length === 8 && imgTags.filter((x) => x.includes('loading="lazy"')).length === imgTags.length - 8, String(imgTags.length));
  t("a heatmap picture reserves its height", imgTags.every((x) => /style="height:\d+px"/.test(x)) && imgTags.length > 8);
  // Dec 2 re-check: pictures still waiting to load sat at 0 width on the left edge. Passed cutouts carry their own size.
  const sized = { products: [{ ...cutDoc.products[0], width: 700, height: 900 }, cutDoc.products[1]] };
  const sizedTags = (heatmapHtml(Array.from({ length: 12 }, () => PULSE_SAMPLE[0]), { cutouts: sized }).match(/<img alt=""[^>]*>/g) || []);
  t("a heatmap picture carries its width and height so a waiting one still holds its space", sizedTags.length === 12 && sizedTags.every((x) => x.includes('width="700" height="900"')) && sizedTags.some((x) => x.includes('loading="lazy"')));
  const frozenDoc = {
    asOf: "2026-12-03",
    source: "TCGplayer market",
    marketMedian: { "2026-11": -0.318, "2026-12": 0 },
    rows: [
      {
        id: "sm9-booster-box",
        name: "Team Up Booster Box",
        set: "Team Up",
        type: "booster-box",
        cells: [
          { month: "2026-11", pct: 1.81, price: 11950, priceDate: "2026-11-30", prevPrice: 11737, prevDate: "2026-10-31" },
          { month: "2026-12", pct: 0, price: 11950, priceDate: "2026-12-03", prevPrice: 11950, prevDate: "2026-11-30", priceSource: "tcgcsv-daily" },
        ],
      },
      {
        id: "real-dec",
        name: "Moved Box",
        set: "Moved",
        type: "booster-box",
        cells: [
          { month: "2026-11", pct: 1, price: 100, priceDate: "2026-11-30" },
          { month: "2026-12", pct: -1.88, price: 98.12, priceDate: "2026-12-03", prevPrice: 100, prevDate: "2026-11-30" },
        ],
      },
    ],
  };
  function monthButton(html, month) {
    const re = new RegExp('<button[^>]*data-month="' + month + '"[^>]*>[\\s\\S]*?</button>');
    return (String(html).match(re) || [""])[0];
  }
  const frozenPage = brandPageFromDoc(frozenDoc);
  t("a repeated December price is No reading, not a carried dollar", (() => {
    const cell = monthButton(frozenPage, "2026-12");
    return cell.includes(">No reading<") && !cell.includes("$") && !/last price/i.test(cell) && !frozenPage.includes(">0.0%<");
  })());
  const bareDec = heatmapHtml([{
    id: "sm7-etb",
    name: "Celestial Storm Elite Trainer Box",
    set: "Celestial Storm",
    type: "etb",
    cells: [
      { month: "2026-11", pct: 1.2, price: 2801.99, priceDate: "2026-11-30", direction: "up" },
      { month: "2026-12", pct: null, price: 2801.99, priceDate: "2026-11-30", prevPrice: 2801.99, prevDate: "2026-11-30", missing: "no new price", carried: true },
    ],
  }]);
  const bareCell = monthButton(bareDec, "2026-12");
  t("a December with no own price says No reading and hides the dollar", bareCell.includes(">No reading") && !bareCell.includes("$") && !/last price/i.test(bareCell));
  const ownDec = heatmapHtml([{
    id: "sm12-etb",
    name: "Cosmic Eclipse Elite Trainer Box",
    set: "Cosmic Eclipse",
    type: "etb",
    cells: [
      { month: "2026-11", pct: 1, price: 4000, priceDate: "2026-11-30", direction: "up" },
      { month: "2026-12", pct: 4.2, price: 4168, priceDate: "2026-12-07", prevPrice: 4000, prevDate: "2026-11-30", direction: "up", reading: true },
    ],
  }]);
  const ownCell = monthButton(ownDec, "2026-12");
  t("a December reading is a signed percent", ownCell.includes(">+4.2%<") && ownCell.includes("$4,168.00"));
  t("a real December change still shows", frozenPage.includes("-1.9%"));
  t("the December median leaves the repeated price out", adjustMedian(frozenDoc.rows, { ym: "2026-12", pct: 0 }).pct === -1.88 && frozenPage.includes("-1.9%"));
  t("no new prices publishes no median", adjustMedian([{ cells: [{ month: "2026-11", price: 10, priceDate: "2026-11-30" }, { month: "2026-12", pct: 0, price: 10, priceDate: "2026-12-03", prevPrice: 10, prevDate: "2026-11-30" }] }], { ym: "2026-12", pct: 0 }).pct == null);

  // Dec 9 audit: a month that has not ended must not be labelled month end.
  t("a month is in progress only inside itself, before its last day",
    monthInProgress("2026-12", "2026-12-09") === true
    && monthInProgress("2026-12", "2026-12-31") === false
    && monthInProgress("2026-12", "2027-01-01") === false
    && monthInProgress("2026-11", "2026-12-07") === false
    && monthInProgress("2026-02", "2026-02-27") === true
    && monthInProgress("2026-02", "2026-02-28") === false
    && monthInProgress("2026-12", "") === false);
  t("the heading names a running month as so far",
    marketHeading("2026-12", "2026-12-09") === "December so far."
    && marketHeading("2026-12", "2026-12-31") === "Month end market."
    && marketHeading("2026-11", "2026-12-07") === "Month end market.");
  const runningPage = brandPageFromDoc({
    asOf: "2026-12-09",
    source: "TCGplayer market",
    marketMedian: { "2026-11": -0.9, "2026-12": 1.2 },
    rows: [{
      id: "run-box", name: "Running Box", set: "Running", type: "booster-box",
      cells: [
        { month: "2026-11", pct: -1, price: 100, priceDate: "2026-11-30", priceSource: "archived-market" },
        { month: "2026-12", pct: 2, price: 102, priceDate: "2026-12-09", priceSource: "tcgcsv-daily" },
      ],
    }],
  });
  t("a running month heads the page as so far, never month end",
    runningPage.includes("<h1>December so far.</h1>") && !runningPage.includes("Month end market.")
    && runningPage.includes("Dec 2026 so far, sealed market median +1.2%. TCGplayer market, Dec 9, 2026."));
  const closedPage = brandPageFromDoc({
    asOf: "2026-11-30",
    source: "TCGplayer market",
    marketMedian: { "2026-11": -0.9 },
    rows: [{
      id: "run-box", name: "Running Box", set: "Running", type: "booster-box",
      cells: [{ month: "2026-11", pct: -1, price: 100, priceDate: "2026-11-30", priceSource: "archived-market" }],
    }],
  });
  t("a finished month keeps the month end heading",
    closedPage.includes("<h1>Month end market.</h1>") && closedPage.includes("Nov 2026 sealed market median -0.9%."));
  const wrappedTitle = brandShareSvg({ ...sealedShareCard(), title: "Celebrations Elite Trainer Box" });
  const wrappedText = [...wrappedTitle.matchAll(/<tspan x="72" y="\d+">([^<]*)<\/tspan>/g)].map((m) => m[1]).join("");
  t("a wrapped share title keeps its words apart as plain text", wrappedText === "Celebrations Elite Trainer Box");
  return fail;
}



const isMain = process.argv[1] && process.argv[1].endsWith("brand-visuals.test.mjs");
if (isMain) {
  const fail = runBrandVisualTests();
  if (fail) process.exit(1);
}
