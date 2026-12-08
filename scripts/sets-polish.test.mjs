// /sets tiles without official logos, and display-only name split on set lists.
import { splitName, itemTitle } from "../src/display-name.mjs";
import { renderSets, renderSetShell } from "../src/ui.mjs";
let fail = 0;
const t = (n, c) => { console.log(`${c ? "  ok " : "  FAIL"} ${n}`); if (!c) fail++; };
const a = splitName("Paradise Resort - 092 (World Championships 2026)", "");
t("strip number suffix and variant", a.title === "Paradise Resort" && a.num === "092" && a.variants.join() === "World Championships 2026");
t("Ace Trainer goes to the subline", splitName("Dragonite (Ace Trainer)", "149/165").title === "Dragonite" && splitName("Dragonite (Ace Trainer)", "149/165").variants[0] === "Ace Trainer");
t("30th Celebration goes to the subline", splitName("Pikachu - 001/030 (30th Celebration)").variants[0] === "30th Celebration");
t("row number wins over the name suffix", splitName("Misty's Psyduck - 193/182", "193/182").num === "193/182" && splitName("Misty's Psyduck - 193/182", "193/182").title === "Misty's Psyduck");
t("plain names untouched", splitName("Charizard ex", "").title === "Charizard ex" && !splitName("Charizard ex", "").variants.length);
t("hyphen inside a name is kept", splitName("Ho-Oh ex", "").title === "Ho-Oh ex");
const vance = splitName("Oricorio - 2023 (Vance Kelley)", "042/264");
t("a championship year stays in the name and the printed number stays", vance.title === "Oricorio - 2023" && vance.num === "042/264" && vance.variants.join() === "Vance Kelley");
const sets = renderSets({ sets: [
  { slug: "mee-mega-evolution-energies", name: "MEE: Mega Evolution Energies", era: "Mega Evolution", logo: "/img/mee/logo.png", single: 16, sealed: 0 },
  { slug: "jumbo-cards", name: "Jumbo Cards", era: "Promos", logo: "/img/jumbocards/logo.png", single: 1, sealed: 0 },
  { slug: "me03-perfect-order", name: "ME03: Perfect Order", era: "Mega Evolution", logo: "/img/me3/logo.png", single: 1, sealed: 0 },
] }, "s", {});
t("MEE shows the Mega Evolution logo with an Energies pill", sets.includes('src="/img/me1/logo.png"') && sets.includes('<span class="set-pill">Energies</span>') && !sets.includes('src="/img/mee/logo.png"'));
t("no-parent set gets a gradient name tile", sets.includes('<span class="set-tile-name">Jumbo Cards</span>') && !sets.includes("/img/jumbocards/logo.png"));
t("official logos stay", sets.includes('src="/img/me3/logo.png?v=2"'));
t("no micro brand label in tiles", !/set-tile[^]*?Catch'em<\/span>/.test(sets.split("</main>")[0].split("<h1>Sets</h1>")[1] || ""));
t("set list script carries the split", renderSetShell("x", "s", {}).includes("function splitName"));
// Live sweep 2, Nov 25: /sets printed "e-Reader Sample Cards ... 1 cards".
{
  const one = renderSets({ sets: [{ slug: "e-reader-sample-cards", name: "e-Reader Sample Cards", era: "WOTC", single: 1, sealed: 0, release: "2002-08-01" }] }, "");
  t("a set with one card says 1 card", one.includes(">1 card<") && !one.includes("1 cards"));
}

t("two Charizard GX titles name their set and number", itemTitle({ name: "Charizard GX (Hidden Fates) SV49/SV94", set: "Hidden Fates", number: "SV49/SV94" }) === "Charizard GX, Hidden Fates SV49/SV94" && itemTitle({ name: "Charizard GX (Burning Shadows) 150/147", set: "SM - Burning Shadows", number: "150/147" }) === "Charizard GX, SM - Burning Shadows 150/147" && itemTitle({ name: "Charizard GX (Hidden Fates) SV49/SV94", set: "Hidden Fates", number: "SV49/SV94" }) !== itemTitle({ name: "Charizard GX (Burning Shadows) 150/147", set: "SM - Burning Shadows", number: "150/147" }));
t("Lugia keeps Team Plasma and adds set and number once", itemTitle({ name: "Lugia EX (Team Plasma) (Plasma Storm) 134/135", set: "Plasma Storm", number: "134/135" }) === "Lugia EX (Team Plasma), Plasma Storm 134/135");
t("Latios carries the set, not only the species", itemTitle({ name: "Latios - 012/110 (Delta Species)", set: "EX Holon Phantoms", number: "12/110" }) === "Latios (Delta Species), EX Holon Phantoms 12/110");
t("a name with no set keeps a single hash number", itemTitle({ name: "Pikachu - 088" }) === "Pikachu #088");
t("a name ending in its number keeps one copy", itemTitle({ name: "Chansey ex (EX Ruby and Sapphire) 96/109", number: "96/109" }).split("96/109").length === 2);
t("a sealed product with no number adds the set when it is not already in the name", itemTitle({ name: "30th Celebration Knock Out Collection Case", set: "ME: 30th Celebration" }) === "30th Celebration Knock Out Collection Case, ME: 30th Celebration");
t("an empty name stays empty", itemTitle({}) === "" && itemTitle(null) === "");
t("no em dash in a title we build", !/[—–]/.test(itemTitle({ name: "Charizard GX", set: "Hidden Fates", number: "SV49/SV94" })));

if (fail) process.exit(1);
