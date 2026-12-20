// Scrolling back to the top must not stall. In WebKit, smooth scrolling on <html> stops
// part way when the page height changes mid-scroll (a lazy image above the fold finishing or failing).
// So: no smooth scrolling on the root, and every home preview reserves its space up front.
// Dec 9 audit: the dated tool screenshots became live HTML previews, which reserve
// their box with a min-height and cannot shift the page by loading late.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "index.html"), "utf8");
let fail = 0;
const t = (name, cond) => { if (cond) console.log("  ok ", name); else { fail++; console.log("  FAIL", name); } };

t("no smooth scrolling on the page", !/scroll-behavior\s*:\s*smooth/.test(html));
const imgs = [...html.matchAll(/<img\b[^>]*src="\/img\/home\/[^"]+"[^>]*>/g)].map((m) => m[0]);
t("no home screenshots remain, and every live preview reserves its box without an image", imgs.length === 0 && !html.includes("/img/home/") && (html.match(/class="feed-preview"/g) || []).length === 1 && html.includes('id="feed-preview"') && /\.home-feat \.feed-preview\{[^}]*min-height:148px/.test(html));
for (const tag of imgs) {
  const w = tag.match(/\swidth="(\d+)"/), h = tag.match(/\sheight="(\d+)"/), ar = tag.match(/style="aspect-ratio:(\d+)\/(\d+)"/);
  const name = tag.match(/src="([^"]+)"/)[1];
  t(name + " reserves its box (width, height and aspect-ratio agree)", !!(w && h && ar && ar[1] === w[1] && ar[2] === h[1]));
}
if (fail) { console.log(fail + " failed"); process.exit(1); }
console.log("home stable scroll ok");
