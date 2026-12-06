// /feed must not request a card photo the image host does not serve.
// Live smoke on 2026-12-05 failed /feed because pid 639446 (sealed, no public
// image) and pid 657212 (single, no public image) answered 404.
import { feedFaceSrc, officialSrc } from "../src/catalogue-image.mjs";
import { renderFeed } from "../src/ui.mjs";

let fail = 0;
const t = (name, ok) => { console.log(`${ok ? "ok  " : "FAIL"} ${name}`); if (!ok) fail++; };

const sealed = { id: "move-tcgcsv-639446-7", sku: "tcgcsv-639446", kind: "sealed", name: "Sample Case", href: "/p/tcgcsv-639446", image: "", headline: "Sample Case is down 15.4% this week.", path: "Sample Case is down 15.4% this week.", asOf: "2026-12-04", price: 10 };
const promo = { id: "move-tcgcsv-657212-7", sku: "tcgcsv-657212", kind: "single", name: "Sample Cosmos", href: "/c/tcgcsv-657212", image: "", headline: "Sample Cosmos is down 11.2% this week.", path: "Sample Cosmos is down 11.2% this week.", asOf: "2026-12-04", price: 4 };
const kept = { id: "move-tcgcsv-593856-7", sku: "tcgcsv-593856", kind: "single", name: "Sample Gold", href: "/c/tcgcsv-593856", image: "", headline: "Sample Gold is down 4% this week.", path: "Sample Gold is down 4% this week.", asOf: "2026-12-04", price: 2 };
const sealedPhoto = { id: "move-tcgcsv-668632-7", sku: "tcgcsv-668632", kind: "sealed", name: "Sample Box", href: "/p/tcgcsv-668632", image: "", headline: "Sample Box is down 9% this week.", path: "Sample Box is down 9% this week.", asOf: "2026-12-04", price: 20 };

const face = (row) => JSON.stringify(feedFaceSrc(row));
t("a sealed product with no public image is not a card-img request", !face(sealed).includes("card-img") && !face(sealed).includes("639446"));
t("a single with no public image is not a card-img request", !face(promo).includes("card-img") && !face(promo).includes("657212"));
t("a single with a public image still uses the proxy", feedFaceSrc(kept).src === "/api/card-img?pid=593856");
t("a sealed product with a public image still uses the proxy on the feed", feedFaceSrc(sealedPhoto).src === "/api/card-img?pid=668632");
t("a product page still points sealed at the proxy", officialSrc({ id: "swsh5-pack", kind: "sealed", tcgPlayerId: 229276 }).src === "/api/card-img?pid=229276");

const html = renderFeed({ asOf: "2026-12-04", reads: [sealed, promo, kept] }, "", "test");
t("the feed page does not preload a missing photo", !html.includes("pid=639446") && !html.includes("pid=657212"));
t("the feed script uses the same face helper as the preload", html.includes("function feedFaceSrc") && html.includes("feedFaceSrc(card, catalogueImages)") && html.includes("feedFaceSrc(ahead, catalogueImages)"));

if (fail) { console.log(fail + " failed"); process.exit(1); }
console.log("feed no photo ok");
