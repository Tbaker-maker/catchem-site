// Homepage copy: one Em, a plain apostrophe, six tools, no placeholders.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { qualify, pickFan, renderFan, renderFeatured, withSingleEm, pickFeatured } from "../src/home-landing.mjs";
import { paintHomeWall, HOME_WALL_MARK, HOME_FEATURED_MARK } from "../src/home-wall.mjs";
import { didYouMean } from "../src/search-alias.mjs";
import { homeFinderSource } from "../src/home-finder.mjs";
import { flagLine } from "../src/advice-rules.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const nav = readFileSync(new URL("../src/site-nav.mjs", import.meta.url));
t("the homepage has no hard-coded catalogue count", !index.includes("31,000") && index.includes("Look up cards and sealed products, free, no account.") && index.includes("Math.round(items/1000)*1000"));
t("the homepage wordmark is a plain apostrophe and the face SVG is gone", index.includes('<span class="logo-word logo-plain" aria-hidden="true">\'</span>') && !index.includes("logo-apos") && !index.includes("M16 10 V5"));
t("six tools stay in order, with the research preview, and the two placeholders stay off", ["tool-collection", "tool-heatmap", "tool-explore", "tool-feed", "tool-rip", "tool-pack"].every((id, i, arr) => i === 0 || index.indexOf(`id="${arr[i - 1]}"`) < index.indexOf(`id="${id}"`)) && index.includes(">Research preview<") && index.includes('href="/pack-destruction"') && !index.includes("Grade Worth It") && !index.includes("Ask Em") && !index.includes("How many packs are gone") && !index.includes("packs gone"));
const dock = index.slice(index.indexOf('<nav class="dock"'), index.indexOf("</nav>", index.indexOf('<nav class="dock"')));
const dockLabels = [...dock.matchAll(/<span>([^<]+)<\/span>/g)].map((m) => m[1]);
t("the homepage dock is still Feed, Explore, Rip value, Heatmap, Collection", dockLabels.join("|") === "Feed|Explore|Rip value|Heatmap|Collection" && !index.includes("All tools"));
t("site-nav.mjs is unchanged from main", createHash("sha256").update(nav).digest("hex") === "56fb075aa0e9aeaaddb335c7fec4e9288558562b21882240d18eca60c718fd84");
const banned = ["listings counted", "not sales", "not sold", "packs gone", "asking price", "not advice", "No data", "hidden gem", "investors", "unavailable"];
t("the homepage has none of the banned phrases or dashes", banned.every((p) => !index.toLowerCase().includes(p.toLowerCase())) && !/[\u2013\u2014]/.test(index));
t("the typo hint is wired to Did you mean", didYouMean("rokcet set") === "rocket set" && homeFinderSource().includes("Did you mean "));
const quick = index.slice(index.indexOf('class="quick-links"'), index.indexOf("</nav>", index.indexOf('class="quick-links"')));
t("the three quick links are present and clean", quick.includes('href="/feed">More market reads') && quick.includes('href="/rip">Open it or keep it sealed?') && quick.includes('href="/heatmap">Compare sealed prices') && flagLine(quick.replace(/<[^>]+>/g, " ")).length === 0);

const sold = { n: 8, median: 20, first: "2026-11-01", last: "2026-12-16" };
const row = (id, pct) => ({ id, name: "Card " + id, set: id, price: 10, priceDay: "2026-12-16", changePct: pct, windowDays: 7, href: "/c/" + id, src: "/api/card-img?pid=1", listings: { n: 4, day: "2026-12-16" }, sold });
const three = qualify({ asOf: "2026-12-18", rows: [row("a", 9), row("b", 4), row("c", -3)] });
const two = qualify({ asOf: "2026-12-18", rows: [row("a", 9), row("b", -3)] });
const ems = (html) => (String(html).match(/\/img\/em\/em-cutout-face\.png/g) || []).length;
const fan3 = withSingleEm(renderFan(pickFan(three), "2026-12-18"), "");
const fan2 = withSingleEm(renderFan(pickFan(two), "2026-12-18"), "");
const featured = renderFeatured(pickFeatured({ reads: [{ id: "r1", headline: "The published headline.", image: "/img/r.png", asOf: "2026-12-18", productId: "a", href: "/c/a" }] }, three, { boardAsOf: "2026-12-18" }), "2026-12-18");
const noFan = withSingleEm("", featured);
const alone = withSingleEm("", "");
t("exactly one Em image in the three card, two card, and no fan states", ems(fan3.fan + fan3.featured) === 1 && ems(fan2.fan + fan2.featured) === 1 && ems(noFan.fan + noFan.featured) === 1 && noFan.featured.includes("em-aside") && ems(alone.featured) === 1 && !index.includes("/img/em/"));

const painted = await paintHomeWall(`<p class="lede" id="home-lede">Look up cards and sealed products, free, no account.</p>${HOME_WALL_MARK}${HOME_FEATURED_MARK}`, async (url) => {
  if (String(url).endsWith("/movers.json")) return new Response(JSON.stringify({ asOf: "2026-12-18", singlesRising: [], singlesFalling: [] }), { status: 200, headers: { "content-type": "application/json" } });
  if (String(url).endsWith("/counts.json")) return new Response(JSON.stringify({ items: 31206 }), { status: 200, headers: { "content-type": "application/json" } });
  return new Response("no", { status: 404 });
});
t("a painted lede rounds counts.json and a missing count keeps the shell sentence", painted.includes('Look up about <span id="lede-n">31,000</span> cards and sealed products, free, no account.') && ems(painted) === 1 && index.includes("Look up cards and sealed products, free, no account."));

if (fail) process.exit(1);
console.log("home-landing copy ok");
