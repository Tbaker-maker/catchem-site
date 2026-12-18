// Home tools: all five .home-feat sections have a preview.
// Regression: Biz #036 (#579) made the home Feed preview live HTML instead of /img/home/feed.jpg (that screenshot
// had a baked date). Live smoke still counted ".home-feat img" and failed with 4 of 5 on every device.
// Dec 9 audit: the other four screenshots also carried baked dates (Dec 3, "Data date 2026-12-03") inside a page
// stamped with the current update date, so all five previews are live HTML now. No dated screenshots remain.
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

// A section's preview: a screenshot <img> inside .shot, or the live HTML .feed-preview inside .shot.
export function previewOf(section) {
  const shot = section.body.match(/<div class="shot">([\s\S]*?)<\/div>\s*<\/div>|<div class="shot">([\s\S]*)/);
  const inner = shot ? (shot[1] ?? shot[2] ?? "") : "";
  if (/<img\b[^>]*\ssrc="\/img\/home\/[^"]+"/.test(inner)) return "img";
  if (/class="feed-preview"/.test(inner) && /<p>[^<]+<\/p>/.test(inner)) return "feed-preview";
  return null;
}

export function checkHomeFeat(html) {
  const secs = homeFeatSections(html);
  const problems = [];
  if (secs.length < 6) problems.push(`home-feat sections: ${secs.length}, needs 6`);
  for (const id of TOOLS) if (!secs.some((s) => s.id === id)) problems.push(`missing section ${id}`);
  for (const s of secs) if (!previewOf(s)) problems.push(`empty section: ${s.id} has no preview in .shot`);
  return { sections: secs.length, kinds: secs.map((s) => `${s.id}:${previewOf(s)}`), problems };
}

const html = readFileSync(join(ROOT, "index.html"), "utf8");
const live = checkHomeFeat(html);
t("home has the six tool sections", live.sections === 6, JSON.stringify(live));
t("every home tool section has a preview (screenshot or live Feed preview)", live.problems.length === 0, live.problems.join("; "));
t("every tool preview is live HTML, no dated screenshots",
  live.kinds.join(",") === "tool-collection:feed-preview,tool-heatmap:feed-preview,tool-explore:feed-preview,tool-feed:feed-preview,tool-rip:feed-preview,tool-pack:feed-preview", live.kinds.join(","));

// Negative cases: the check must still fail when a preview is really missing.
const feedShot = html.match(/<div class="shot"><div class="feed-preview" id="feed-preview">[\s\S]*?<\/div><\/div>/);
t("fixture finds the Feed preview box", !!feedShot);
if (feedShot) {
  const noFeed = html.replace(feedShot[0], '<div class="shot"></div>');
  t("an empty Feed preview box fails", checkHomeFeat(noFeed).problems.some((p) => p.includes("tool-feed")));
}
const noExplore = html.replace(/<div class="shot"><div class="feed-preview"><p class="fp-k">Explore<\/p><p>[^<]*<\/p><\/div><\/div>/, '<div class="shot"></div>');
t("a missing Explore preview fails", checkHomeFeat(noExplore).problems.some((p) => p.includes("tool-explore")));
const noCollectionSection = html.replace(/<section class="home-feat" id="tool-collection">[\s\S]*?<\/section>/, "");
t("a missing tool section fails", checkHomeFeat(noCollectionSection).problems.some((p) => p.includes("tool-collection")));

// Live smoke must use the same rule: five sections, each with a screenshot or the live Feed preview.
const smoke = readFileSync(join(ROOT, "scripts/live-smoke.mjs"), "utf8");
t("live smoke counts six home tool sections", smoke.includes('{ sel: ".home-feat", min: 6 }'));
t("live smoke counts screenshots and the live Feed preview", smoke.includes('{ sel: ".home-feat .shot img, .home-feat .shot .feed-preview", min: 6 }'));
t("live smoke checks each home tool section for a preview", smoke.includes('{ sel: ".home-feat", each: ".shot img, .shot .feed-preview" }'));
t("live smoke no longer asks for five .home-feat images", !smoke.includes('sel: ".home-feat img"'));

if (fail) { console.log(`home feat preview: ${fail} failed`); process.exit(1); }
console.log("home feat preview: all passed");
