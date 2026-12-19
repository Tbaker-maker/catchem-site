// Home tools: six .home-feat sections. Only the Feed carries a preview box, the live read preview.
// Regression: Biz #036 (#579) made the home Feed preview live HTML instead of /img/home/feed.jpg (that screenshot
// had a baked date). Dec 9 audit: the other screenshots also carried baked dates, so every preview became live HTML.
// Dec 18: the Collection, Heatmap, Explore, Rip value and Pack Destruction boxes only repeated the section name and
// description with empty space. Tyler asked for those duplicated tiles to go. The sections, headings and links stay.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let fail = 0;
const t = (name, cond, extra = "") => { if (cond) console.log("  ok ", name); else { fail++; console.log("  FAIL", name, extra); } };

const TOOLS = ["tool-collection", "tool-heatmap", "tool-explore", "tool-feed", "tool-rip", "tool-pack"];

// Split the home tools block into its .home-feat sections.
export function homeFeatSections(html) {
  const start = html.indexOf('id="home-tools"');
  const block = start < 0 ? "" : html.slice(start);
  const out = [];
  const re = /<section class="home-feat" id="([^"]+)">([\s\S]*?)<\/section>/g;
  let m;
  while ((m = re.exec(block))) out.push({ id: m[1], body: m[2] });
  return out;
}

export function checkHomeFeat(html) {
  const secs = homeFeatSections(html);
  const problems = [];
  if (secs.length < 6) problems.push(`home-feat sections: ${secs.length}, needs 6`);
  for (const id of TOOLS) if (!secs.some((s) => s.id === id)) problems.push(`missing section ${id}`);
  for (const s of secs) {
    if (!/<h2>[^<]+<\/h2>/.test(s.body)) problems.push(`${s.id} has no heading`);
    if (!/<a class="go" href="[^"]+">/.test(s.body)) problems.push(`${s.id} has no link`);
    if (/\/img\/home\//.test(s.body)) problems.push(`${s.id} names a dated screenshot`);
    if (s.id === "tool-feed") {
      if (!/<div class="feed-preview" id="feed-preview">/.test(s.body)) problems.push("tool-feed lost its live read preview");
    } else if (/class="shot"|class="feed-preview"|class="fp-k"/.test(s.body)) {
      problems.push(`${s.id} carries a repeated inner tile`);
    }
  }
  return { sections: secs.length, problems };
}

const html = readFileSync(join(ROOT, "index.html"), "utf8");
const live = checkHomeFeat(html);
t("home has the six tool sections", live.sections === 6, JSON.stringify(live));
t("each tool section keeps its heading and link", !live.problems.some((p) => /heading|link/.test(p)), live.problems.join("; "));
t("only the Feed keeps a preview, and it is the live read preview", live.problems.length === 0, live.problems.join("; "));
t("no dated home screenshots", !html.includes("/img/home/"));

// Negative cases.
const withTile = html.replace('<section class="home-feat" id="tool-explore">', '<section class="home-feat" id="tool-explore"><div class="shot"><div class="feed-preview"><p class="fp-k">Explore</p><p>Search by name, set or number.</p></div></div>');
t("a repeated Explore tile fails", checkHomeFeat(withTile).problems.some((p) => p.includes("tool-explore")));
const feedShot = html.match(/<div class="shot"><div class="feed-preview" id="feed-preview">[\s\S]*?<\/div><\/div>/);
t("fixture finds the Feed preview box", !!feedShot);
if (feedShot) {
  const noFeed = html.replace(feedShot[0], "");
  t("a missing Feed preview fails", checkHomeFeat(noFeed).problems.some((p) => p.includes("tool-feed")));
}
const noCollectionSection = html.replace(/<section class="home-feat" id="tool-collection">[\s\S]*?<\/section>/, "");
t("a missing tool section fails", checkHomeFeat(noCollectionSection).problems.some((p) => p.includes("tool-collection")));

// Live smoke uses the same rule.
const smoke = readFileSync(join(ROOT, "scripts/live-smoke.mjs"), "utf8");
t("live smoke counts six home tool sections", smoke.includes('{ sel: ".home-feat", min: 6 }'));
t("live smoke checks the live Feed preview", smoke.includes('{ sel: "#tool-feed .feed-preview", min: 1 }'));
t("live smoke checks the five tools carry no repeated tile", smoke.includes('{ sel: ".home-feat:not(#tool-feed) .shot, .home-feat:not(#tool-feed) .feed-preview", max: 0 }'));
t("live smoke no longer asks every tool section for a preview", !smoke.includes('each: ".shot img, .shot .feed-preview"'));

if (fail) { console.log(`home feat preview: ${fail} failed`); process.exit(1); }
console.log("home feat preview: all passed");
