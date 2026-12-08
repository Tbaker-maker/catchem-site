import { ROOT_CSS, logoHtml } from "./design.mjs";
// Tools hub. Only pages the worker already answers.

import { siteDockInner, siteFooterInner, siteNavInner } from "./site-nav.mjs";

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => {
    if (c === "&") return "&" + "amp;";
    if (c === "<") return "&" + "lt;";
    if (c === ">") return "&" + "gt;";
    if (c === '"') return "&" + "quot;";
    return "&" + "#39;";
  });
}

export const TOOLS = [
  {
    href: "/explore",
    title: "Explore",
    line: "Sets, sealed products, and singles, each with a dated source.",
  },
  {
    href: "/heatmap",
    title: "Sealed Market Pulse",
    line: "Sealed month changes, dated.",
  },
  {
    href: "/reads",
    title: "Your reads",
    line: "Dated reads on cards, sets, and sealed you follow.",
  },
  {
    href: "/releases",
    title: "Release calendar",
    line: "Upcoming Pokémon TCG releases with a confirmed date and source.",
  },
  {
    href: "/pack-destruction",
    title: "Pack Destruction",
    line: "How many packs are gone, as an estimate.",
  },
  {
    href: "/rip",
    title: "Estimated rip value",
    line: "History-based estimates, each with a date.",
  },
];

const CSS = `
body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.45 var(--sans)}
a,a:visited,a:hover{color:var(--ink)}
.skip-link{position:absolute;left:8px;top:-60px;z-index:1000;background:var(--paper);color:var(--ink);min-height:44px;padding:8px 12px;border-radius:6px;text-decoration:underline;text-underline-offset:2px}
.skip-link:focus,.skip-link:focus-visible{top:8px;color:var(--ink);outline:3px solid var(--ink);outline-offset:2px}
main{max-width:32rem;margin:0 auto;padding:24px 16px 48px;display:flex;flex-direction:column;gap:12px}
.mark{margin:0;font:600 26px/1 var(--display);letter-spacing:-.03em}
.mark span{color:var(--ink)}
h1{margin:0;font:600 34px/1.15 var(--display)}
.lead{margin:0 0 4px;color:var(--dim)}
.tools{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px}
.tools a{display:flex;flex-direction:column;justify-content:center;gap:4px;min-height:44px;padding:14px 16px;border-radius:18px;background:var(--surface);border:1px solid var(--line);color:var(--ink);text-decoration:none}
.tools a:focus-visible{outline:2px solid var(--brand);outline-offset:3px}
.tools strong{color:var(--ink);text-decoration:underline;text-underline-offset:2px;font:600 18px/1.3 var(--sans)}
.tools span{font:400 15px/1.4 var(--sans)}
.affiliation{margin:0 0 8px;color:var(--dim);font-size:13px}
footer{max-width:32rem;margin:0 auto;padding:0 16px 32px}
.site-bar{display:flex;align-items:center;justify-content:space-between;gap:10px 16px;padding:0 16px;min-height:56px;border-bottom:1px solid var(--line);background:var(--paper);position:sticky;top:0}
.site-bar .logo{color:var(--ink);text-decoration:none;min-height:44px;display:inline-flex;align-items:center}
.site-bar .logo .logo-word{color:var(--ink)}
.menu-btn{display:none;min-height:44px;min-width:44px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--ink)}
#site-nav{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center}
#site-nav a,#site-nav summary{color:var(--dim);text-decoration:none;font:500 14px/1 var(--sans);min-height:44px;min-width:44px;display:inline-flex;align-items:center}
.nav-more{position:relative}
.nav-more summary{list-style:none;cursor:pointer}
.nav-group{margin:8px 0 0;color:var(--ink);font:600 12px/1.2 var(--sans)}
.nav-more-list{display:flex;flex-direction:column}
.dock{position:fixed;left:0;right:0;bottom:0;display:flex;background:var(--surface);border-top:1px solid var(--line);z-index:6}
.dock a{color:var(--dim);text-decoration:none;font:500 11px/1.15 var(--sans);min-height:48px;min-width:44px;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center}
.site-foot{color:var(--dim);font:14px/1.45 var(--sans);max-width:40rem;margin:24px auto;padding:0 16px 32px}
.site-foot a{color:var(--ink);text-decoration:underline;text-underline-offset:2px;min-height:44px;display:inline-flex;align-items:center}
@media (max-width:1023px){
  .menu-btn{display:inline-flex;align-items:center;justify-content:center}
  #site-nav{display:none;position:absolute;top:56px;left:0;right:0;background:var(--surface);border-bottom:1px solid var(--line);padding:8px 12px;flex-direction:column}
  #site-nav.open{display:flex}
  body{padding-bottom:88px}
}
@media (min-width:1024px){
  .dock{display:none}
}
@media (min-width:1280px){
  main{padding-top:48px}
  .tools{flex-direction:column}
}
`.trim();

export function renderToolsPage() {
  const items = TOOLS.map((row) => `<li><a class="tool" href="${esc(row.href)}"><strong>${esc(row.title)}</strong><span>${esc(row.line)}</span></a></li>`).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="A short list of Catch'em pages that already work."><title>Tools · Catch'em</title><style>${ROOT_CSS}${CSS}</style></head><body><a class="skip-link" href="#main">Skip to content</a><header class="site-bar">${logoHtml("/")}<button class="menu-btn" type="button" aria-expanded="false" aria-controls="site-nav">Menu</button><nav id="site-nav">${siteNavInner()}</nav></header><main id="main"><h1>Tools</h1><p class="lead">Pages that already work.</p><ul class="tools">${items}</ul></main><nav class="dock" aria-label="Primary">${siteDockInner()}</nav><footer class="site-foot">${siteFooterInner()}</footer><script>var menuBtn=document.querySelector(".menu-btn");var siteNav=document.getElementById("site-nav");if(menuBtn&&siteNav)menuBtn.addEventListener("click",function(){var open=siteNav.classList.toggle("open");menuBtn.setAttribute("aria-expanded",open?"true":"false")});</script></body></html>`;
}
