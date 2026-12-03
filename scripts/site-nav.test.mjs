// One header and one dock. Post Office stays out of the nav until the flag is on.
import { readFileSync } from "node:fs";
import { renderPath, pageKind } from "../src/index.mjs";
import { renderNotFound } from "../src/ui.mjs";
import { siteDockInner, siteFooterInner, siteNavInner } from "../src/site-nav.mjs";
import { deadLocals } from "./dead-paths.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

const norm = (html) => String(html || "").replace(/\s+/g, "").replace(/aria-current="page"/g, "");
const navOf = (html) => {
  const a = html.indexOf('<nav id="site-nav">');
  const b = html.indexOf("</nav>", a);
  return a < 0 ? "" : norm(html.slice(a + '<nav id="site-nav">'.length, b));
};
const dockOf = (html) => {
  const a = html.indexOf('<nav class="dock"');
  if (a < 0) return "";
  const open = html.indexOf(">", a);
  const b = html.indexOf("</nav>", open);
  return norm(html.slice(open + 1, b));
};

const expectedNav = norm(siteNavInner());
const expectedDock = norm(siteDockInner());
t("closed nav has five primary links, search, and no Post Office or graded", expectedNav.includes('href="/feed"') && expectedNav.includes('href="/explore"') && expectedNav.includes('href="/rip"') && expectedNav.includes('href="/heatmap"') && expectedNav.includes('href="/collection"') && expectedNav.includes(">Search<") && !expectedNav.includes("/post-office") && !expectedNav.includes("/graded") && (siteNavInner().match(/<p class="nav-group">/g) || []).length === 3);
t("dock is Feed, Explore, Rip value, Heatmap, Collection", (siteDockInner().match(/<a /g) || []).length === 5 && expectedDock.includes(">Feed<") && expectedDock.includes(">Explore<") && expectedDock.includes(">Ripvalue<") && expectedDock.includes(">Heatmap<") && expectedDock.includes(">Collection<") && !expectedDock.includes("/reads") && !expectedDock.includes("/releases"));

const footer = siteFooterInner();
t("footer names methodology, status, corrections, terms, privacy, disclaimer", ["/methodology", "/status", "/corrections", "/terms", "/privacy", "/disclaimer"].every((href) => footer.includes(`href="${href}"`)) && !footer.includes("/how-it-works") && !footer.includes("/graded"));
const linked = [...(siteNavInner() + footer).matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
t("nav and footer links are routes the worker can serve", deadLocals(linked, pageKind).length === 0);

const home = readFileSync(new URL("../index.html", import.meta.url), "utf8");
t("home uses the same header and dock", navOf(home) === expectedNav && dockOf(home) === expectedDock);

const fetchImpl = async (url) => {
  const u = String(url);
  if (u.includes("sets.json")) return Response.json({ sets: [] });
  if (u.includes("counts.json")) return Response.json({ asOf: "2026-11-01", updatedAt: "2026-11-01T00:00:00Z" });
  return Response.json({});
};
const routes = ["/search", "/explore", "/sets", "/methodology", "/status", "/terms", "/tools", "/collection", "/watch", "/releases", "/reads", "/rip", "/indexes", "/weekly", "/scanner", "/promos", "/artists", "/compare", "/alerts"];
for (const path of routes) {
  try {
    const res = await renderPath(path, fetchImpl, {});
    const html = await res.text();
    const same = res.status === 200 && navOf(html) === expectedNav && dockOf(html) === expectedDock;
    t(path + " renders the shared header and dock", same);
    if (!same) console.log("   status", res.status, "nav", navOf(html).slice(0, 80));
  } catch (err) {
    t(path + " renders the shared header and dock", false);
    console.log("   threw", err.message);
  }
}
const missing = renderNotFound("");
t("404 uses the shared header and dock", navOf(missing) === expectedNav && dockOf(missing) === expectedDock);

const setsOn = await (await renderPath("/sets", fetchImpl, { POST_OFFICE: "on" })).text();
t("an open flag adds Make a post and a closed page does not", setsOn.includes('href="/post-office">Make a post</a>') && !siteNavInner().includes("/post-office"));
const closed = await (await renderPath("/post-office", fetchImpl, {})).text();
t("the closed beta page keeps the shared dock and hides the editor", closed.includes("Closed Beta") && navOf(closed) === expectedNav && !closed.includes("/post-office/app") && !closed.includes("Post Office editor"));

const src = readFileSync(new URL("../src/site-nav.mjs", import.meta.url), "utf8");
t("nav copy has no em or en dash and does not say sold", !/[\u2014\u2013]/.test(src) && !/\bsold\b/i.test(src));

if (fail) {
  console.log(fail + " failed");
  process.exit(1);
}
console.log("site nav ok");
