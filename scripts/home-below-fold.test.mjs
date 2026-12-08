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

t("the five tools, Discord and the email form are in that order",
  ["tool-feed","tool-explore","tool-rip","tool-heatmap","tool-collection","tool-discord","list"].every((id, i, arr) => {
    if (i === 0) return index.includes(`id="${id}"`);
    return index.indexOf(`id="${arr[i-1]}"`) < index.indexOf(`id="${id}"`);
  }));

t("each tool has one heading, one benefit line, one preview and one button",
  tools.includes("Daily reads, published each morning.") &&
  tools.includes("Search the catalog by name, set or number.") &&
  tools.includes("Dated pull rates for a pack or box, next to its price.") &&
  tools.includes("Sealed prices, month by month, in one grid.") &&
  tools.includes("Track your collection.") &&
  tools.includes('href="/feed">Open the Feed') &&
  tools.includes('href="/explore">Explore the catalog') &&
  tools.includes('href="/rip">Open Rip value') &&
  tools.includes('href="/heatmap">Open the heatmap') &&
  tools.includes('href="/collection">Open Collection') &&
  ["/img/home/explore.jpg","/img/home/rip.jpg","/img/home/heatmap.jpg","/img/home/collection.jpg"].every((src) => tools.includes(src)) &&
  tools.includes('class="feed-preview"') &&
  !tools.includes("/img/home/feed.jpg") &&
  !tools.includes("Make a post") &&
  !/Updated\s+\w+\s+\d/.test(tools.slice(tools.indexOf('id="tool-feed"'), tools.indexOf('id="tool-explore"'))));

t("Discord is public and has no plan pricing",
  tools.includes("An inclusive community for collectors and investors alike.") &&
  tools.includes('href="https://discord.gg/fUSjxDX4Hy"') &&
  !tools.includes("$14.99") && !/premium/i.test(tools));

t("the Post Office Closed Beta pill and copy stay",
  index.includes('<span class="po-beta">Closed Beta</span>') &&
  index.includes("Email and social tools, rebuilt. Closed beta.") &&
  index.includes('id="po-beta-tile"'));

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
