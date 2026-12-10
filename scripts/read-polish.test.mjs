// Read page type and layout. The read's own sentence is the headline and the card name is a linked meta line above it. The feed rail does not squeeze this page.
import { readFileSync } from "node:fs";
import { renderFeed } from "../src/ui.mjs";
import { readSheet } from "../src/read-sheet.mjs";

let fail = 0;
const t = (name, ok) => {
  console.log((ok ? "ok   " : "FAIL ") + name);
  if (!ok) fail++;
};

const page = renderFeed({
  reads: [{ id: "high-1", name: "Lugia EX", headline: "Lugia EX went from $80 to $90.", asOf: "2026-12-02", price: 90, source: "TCGplayer market" }],
}, "high-1", "Updated", { page: "read" });

t("the read headline is the read's own sentence", page.includes(">Lugia EX went from $80 to $90.</h1>") && !page.includes(">Read</h1>"));
t("the card name is a linked meta line above the headline", page.includes('class="read-product"') && page.includes(">Lugia EX</a>") && page.indexOf('class="read-product"') < page.indexOf("<h1>"));
t("the eyebrow names the kind and the day", page.includes("READ · DEC 2, 2026") && !page.includes("TOP READ"));
t("back and make a post share one row", page.includes('class="read-tools"') && page.includes('id="feed-back"') && page.includes('href="/post-office">Make a post</a>'));
t("the read page is wider than the feed rail", page.includes("feed-page read-page") && page.includes(".feed-page.read-page{max-width:1180px}") && page.includes(".feed-page.read-page{display:block}"));
t("the read page grids two columns on desktop", page.includes("grid-template-columns:340px minmax(0,1fr)") && page.includes(".rs-side{grid-column:1;position:sticky;top:72px}") && page.includes(".rs-main{grid-column:2"));
t("the headline scales down on phones", page.includes("@media (max-width:767px){.feed-page.read-page h1{font-size:30px}}"));
t("the level switch is three equal segments under the headline", page.includes(".rs-levels button{flex:1 1 0") && page.indexOf("<h1>") < page.indexOf('class="rs-levels"') && page.indexOf('class="rs-levels"') < page.indexOf("In plain words:"));
t("primary actions use the yellow button", page.includes(".read-tools a,.read-tools button,.feed-page.read-page [data-act=\"track\"]{appearance:none;border:0;background:var(--brand);color:var(--brand-ink)"));
t("the source line is not red", page.includes(".source-line{font-size:14px;color:var(--dim)}") && !page.includes(".source-line{font-size:12px;color:var(--down)}"));
t("the feed title stays The Feed", renderFeed({ reads: [] }, "", "").includes(">The Feed</h1>"));

const sheet = readSheet({
  id: "high-1",
  name: "Lugia EX",
  image: "/img/lugia.png",
  number: "134/135",
  set: "Plasma Storm",
}, { logo: "/img/pop5/logo.png", meta: { rarity: "Ultra Rare", artist: "Ken Sugimori" } });
t("the hero image is the large face", sheet.includes('class="rd-face"') && sheet.includes('width="240"') && sheet.includes("box-shadow:var(--shadow)"));
t("set facts are labelled", sheet.includes(">Number<") && sheet.includes("134/135") && sheet.includes(">Rarity<") && sheet.includes("Ultra Rare") && sheet.includes("Illustrated by Ken Sugimori") && sheet.includes(">Set<"));
t("similar cards span the row", sheet.includes('.rd-card[data-bd="similar"]{grid-column:1 / -1}') || readFileSync(new URL("../src/read-sheet.mjs", import.meta.url), "utf8").includes('.rd-card[data-bd="similar"]{grid-column:1 / -1}'));

const banned = /[\u2014\u2013]/;
t("new read chrome has no em dash", !banned.test(page.slice(page.indexOf("read-kicker"), page.indexOf("read-kicker") + 400)));

if (fail) {
  console.log(fail + " failed");
  process.exit(1);
}
console.log("read polish ok");
