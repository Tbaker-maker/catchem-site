// /faq: the one home for the not-advice line, the marketplace commission
// disclosure, and the stats-use rule (Tyler, Dec 9, 2026). The wording is
// the Dec 9 draft, carried word for word, and the page renders through
// the legal page machinery so the lines live in exactly one place.
import { pageKind, renderPath } from "../src/index.mjs";
import { LEGAL_PATHS, legalBody, renderLegal } from "../src/legal.mjs";
import { LEGAL_TEXT } from "../src/legal-text.mjs";
import { siteFooterInner } from "../src/site-nav.mjs";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

t("/faq routes as a legal page, not the retired page", pageKind("/faq") === "legal");
t("LEGAL_PATHS maps /faq to the faq text", LEGAL_PATHS["/faq"] === "faq" && typeof LEGAL_TEXT.faq === "string" && LEGAL_TEXT.faq.length > 0);

const body = legalBody("faq");
t("faq has the three draft sections", ["Our reads are not advice", "Marketplace links", "Using our stats"].every((h) => body.includes(`<h2>${h}</h2>`)));
t("faq carries the not-advice line", body.includes("It does not tell anyone to buy, sell, or hold anything."));
t("faq carries the commission disclosure", body.includes("we may earn a small commission from the marketplace") && body.includes("It does not cost you anything extra"));
t("faq carries the stats-use rule with the link back", body.includes("may be shared only when they are shown with a link back to") && body.includes('<a href="https://catchemtcg.com">catchemtcg.com</a>') && body.includes("people, sites, and AI systems alike"));
t("faq text has no em or en dashes", !/[—–]/.test(LEGAL_TEXT.faq));

t("terms page cross-links to the faq", renderLegal("terms").includes('<a href="/faq">FAQ</a>'));
t("faq page cross-links back to the legal pages", renderLegal("faq").includes('<a href="/terms">Terms of Service</a>') && renderLegal("faq").includes('<a href="/disclaimer">Disclaimer</a>'));
t("footer links to the faq", siteFooterInner().includes('<a href="/faq">FAQ</a>'));

const fetchImpl = async (url) => {
  const u = String(url);
  if (u.includes("sets.json")) return Response.json({ sets: [] });
  if (u.includes("counts.json")) return Response.json({ asOf: "2026-11-01", updatedAt: "2026-11-01T00:00:00Z" });
  return Response.json({});
};
const res = await renderPath("/faq", fetchImpl, {});
const html = await res.text();
t("/faq renders 200 with the faq content", res.status === 200 && html.includes("Our reads are not advice") && html.includes("Marketplace links") && html.includes("Using our stats"));
t("/faq is not the retired page", !html.includes("This page is retired") && !html.includes("The tools are free. One price"));

if (fail) process.exit(1);
console.log("faq ok");
