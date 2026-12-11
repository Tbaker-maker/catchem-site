// The lower home is a short feature list, not product walls or dense counts.
import { readFileSync } from "node:fs";
const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
let fail = 0;
const t = (n, ok) => { console.log((ok ? "ok   " : "FAIL ") + n); if (!ok) fail++; };

const toolsStart = index.indexOf('id="home-tools"');
const tools = toolsStart < 0 ? "" : index.slice(toolsStart, index.indexOf('id="list"'));
const heroEnd = index.indexOf('id="home-wall"');
const below = heroEnd < 0 ? "" : index.slice(heroEnd);

t("feature tools sit below the collage and above the email form",
  toolsStart > index.indexOf('id="home-wall"') && toolsStart < index.indexOf('id="wl"') && index.includes('action="https://formspree.io/f/xgorlypa"'));

t("the six tools, Discord and the email form are in that order",
  ["tool-feed","tool-collection","tool-heatmap","tool-explore","tool-rip","tool-grade","tool-discord","list"].every((id, i, arr) => {
    if (i === 0) return index.includes(`id="${id}"`);
    return index.indexOf(`id="${arr[i-1]}"`) < index.indexOf(`id="${id}"`);
  }));

t("each tool has one heading, one benefit line, one preview and one button",
  tools.includes("Daily reads, published each morning.") &&
  tools.includes("Collection assistance") &&
  tools.includes("Track your collection.") &&
  tools.includes("Search the catalog by name, set or number.") &&
  tools.includes("Dated pull rates for a pack or box, next to its price.") &&
  tools.includes("Sealed prices, month by month, in one grid.") &&
  tools.includes("Grade Worth It") &&
  tools.includes("Raw, PSA 9, and PSA 10, on the reads that carry them.") &&
  tools.includes('href="/feed">Open the Feed') &&
  tools.includes('href="/explore">Explore the catalog') &&
  tools.includes('href="/rip">Open Rip value') &&
  tools.includes('href="/heatmap">Open the heatmap') &&
  tools.includes('href="/collection">Open Collection') &&
  tools.includes('href="/feed?v=reads">Open grading reads') &&
  !tools.includes("/img/home/") &&
  (tools.match(/class="feed-preview"/g) || []).length === 6 &&
  !tools.includes("Make a post") &&
  !/Updated\s+\w+\s+\d/.test(tools.slice(tools.indexOf('id="tool-feed"'), tools.indexOf('id="tool-explore"'))));

t("Discord is public and has no plan pricing",
  tools.includes("An inclusive community for collectors and investors alike.") &&
  tools.includes('href="https://discord.gg/fUSjxDX4Hy"') &&
  !tools.includes("$14.99") && !/premium/i.test(tools));

t("the Post Office tile is off the public homepage",
  !index.includes('id="po-beta-tile"') &&
  !index.includes("Email and social tools, rebuilt. Closed beta."));

t("below the collage there is no heatmap grid, since list, counts or charts",
  !below.includes('id="home-pulse"') &&
  !below.includes('id="since-visit"') &&
  !below.includes('id="since-here"') &&
  !below.includes('id="counts-block"') &&
  !below.includes('id="home-charts"') &&
  !below.includes("What you get") &&
  !below.includes("Daily market reads.") &&
  !below.includes("Since your last visit"));

t("the hero, dock, scroll fix and waitlist form are unchanged in role",
  index.includes('<h1>The Pokédex of <span class="hl">prices.</span></h1>') &&
  index.includes('class="dock"') &&
  index.includes("overflow-x:clip") &&
  /#top\{scroll-margin-top:calc\(56px \+ env\(safe-area-inset-top,\s*0px\)\)\}/.test(index) &&
  index.includes('id="wl"') &&
  index.includes("formspree.io/f/xgorlypa"));

t("no em or en dashes in the feature block", !/[\u2013\u2014]/.test(tools));

if (fail) process.exit(1);
console.log("home-below-fold: all ok");
