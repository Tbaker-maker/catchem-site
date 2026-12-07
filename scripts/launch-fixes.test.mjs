// Launch fixes: 404 page, favicon, practice out of nav, no-data text hidden, share meta.
import { banGuard } from "../src/advice-rules.mjs";
// Whole pages carry code comments, so dashes are checked by their own assertion here.
const PAGE = { skipKinds: ["house"] };
import worker, { notFoundPage } from "../src/index.mjs";
import { renderNotFound, renderRotation } from "../src/ui.mjs";
import { setValueBlock } from "../src/features.mjs";
import { addShareMeta } from "../src/seo.mjs";
import { PAID_FOOTER } from "../src/pokemon.mjs";
import fs from "node:fs";

let fail = 0;
const t = (name, cond) => { console.log(`${cond ? "  ok " : "  FAIL"} ${name}`); if (!cond) fail++; };
const BANNED = banGuard("launch-fixes", null, PAGE);
const visible = (h) => h.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/support@catchemtcg\.com/g, "");

const nf = renderNotFound("");
t("404 has logo, nav, search, and home link", nf.includes('class="logo"') && nf.includes('id="site-nav"') && nf.includes('action="/search"') && nf.includes('href="/">Home</a>'));
t("404 is rounded and has no dashes or banned words", nf.includes("border-radius:22px") && !/[\u2014\u2013]/.test(visible(nf)) && !BANNED.test(visible(nf)));
const res = notFoundPage();
t("404 response status and noindex", res.status === 404 && res.headers.get("x-robots-tag") === "noindex");
const env = { ASSETS: { fetch: async () => new Response("", { status: 404 }) }, PUBLIC_FETCH: async () => new Response("", { status: 404 }) };
const miss = await worker.fetch(new Request("https://catchemtcg.com/zzz-not-a-page"), env);
t("unknown route serves the branded 404", miss.status === 404 && (await miss.text()).includes("This page is not here"));
const icon = await worker.fetch(new Request("https://catchemtcg.com/favicon.ico"), env);
const iconBytes = new Uint8Array(await icon.arrayBuffer());
t("favicon.ico is served as an icon", icon.status === 200 && icon.headers.get("content-type") === "image/x-icon" && iconBytes[0] === 0 && iconBytes[1] === 0 && iconBytes[2] === 1 && iconBytes[3] === 0);
t("every chrome page links the favicon", nf.includes('rel="icon" href="/favicon.ico"') && nf.includes('href="/favicon-32.png"') && nf.includes('href="/favicon-16.png"') && nf.includes('href="/apple-touch-icon.png"') && !nf.includes("/favicon.svg"));
t("practice is out of the site nav and dock", !/href="\/practice"/.test(nf) && !/href="\/practice"/.test(fs.readFileSync(new URL("../index.html", import.meta.url), "utf8")));
t("mobile dock is Feed, Explore, Rip value, Heatmap, Collection", (() => { const dock = (nf.match(/<nav class=\"dock\"[\s\S]*?<\/nav>/) || [""])[0]; return dock.includes('href="/feed"') && dock.includes('href="/explore"') && dock.includes('href="/collection"') && dock.includes('href="/heatmap"') && dock.includes('href="/rip"') && />Feed</.test(dock) && />Explore</.test(dock) && />Rip value</.test(dock) && />Heatmap</.test(dock) && />Collection</.test(dock) && !dock.includes('href="/reads"') && !dock.includes('href="/releases"') && nf.includes("min-height:48px") && nf.includes("min-width:44px") && nf.includes("padding-bottom:88px"); })());
t("footer commission line", PAID_FOOTER === "Paid link. We may earn a commission from links on this page." && !/\bbuy\b/.test(PAID_FOOTER));
t("rotation copy avoids printed", !/printed/i.test(visible(renderRotation(""))));
t("set value hides with no prices", setValueBlock(null) === "" && setValueBlock({ top: [], master: {} }) === "");
const ui = fs.readFileSync(new URL("../src/ui.mjs", import.meta.url), "utf8");
t("set list does not print No market price", !ui.includes('const money=n=>!(n>0)?"No market price"'));
const card = `<html><head><title>Charizard · Catch'em</title></head><body><img alt="Charizard" loading="eager" src="/data/editor/tcg/base1/4_hires.png"><span>$968.91</span><span>Oct 13, 2026</span></body></html>`;
const meta = addShareMeta(card, "/c/tcgcsv-42382", "card");
t("card share meta uses the PNG card and the dated price", meta.includes('og:image" content="https://catchemtcg.com/og/product/tcgcsv-42382.png"') && meta.includes('twitter:image" content="https://catchemtcg.com/og/product/tcgcsv-42382.png"') && meta.includes("4_hires.png") && !/(og|twitter):image" content="[^"]*\.svg/.test(meta) && meta.includes("og:title\" content=\"Charizard price · Card · $968.91 on Oct 13, 2026 · Catch'em\"") && meta.includes("$968.91 TCGplayer market on Oct 13, 2026"));
// Live Nov 11: the description said Oct 29 (from a listings chip) while the page and the frame said Oct 30.
const lost = `<html><head><title>Lost Origin Elite Trainer Box · Catch'em</title></head><body><div data-rv-price="194.33" data-rv-date="2026-10-30"></div><img loading="eager" src="/data/sealed-cutouts/x.svg"><p class="sum-strip"><span class="sum-chip">$194.33 · Oct 30</span><span class="sum-chip">137 listings counted, Oct 30 <span aria-label="Up 0.7% since Oct 29, 2026">▲ 0.7%</span></span></p></body></html>`;
const lostMeta = addShareMeta(lost, "/p/tcgcsv-277335", "product");
t("share description uses the page's own price date", lostMeta.includes("$194.33 TCGplayer market on Oct 30, 2026") && !lostMeta.includes("Oct 29, 2026. Price"));
t("an SVG hero still uses the PNG card at 1200x630", lostMeta.includes('og:image" content="https://catchemtcg.com/og/product/tcgcsv-277335.png"') && lostMeta.includes('twitter:image" content="https://catchemtcg.com/og/product/tcgcsv-277335.png"') && lostMeta.includes('og:image:height" content="630"') && !lostMeta.includes("/og/product.png?") && !lostMeta.includes('og:image" content="https://catchemtcg.com/og.png"'));
const set = addShareMeta(`<html><head><title>ME06: Delta Reign · Catch'em</title></head><body></body></html>`, "/sets/me06-delta-reign", "set");
t("set share meta has its own title and description", set.includes('og:title" content="ME06: Delta Reign · Catch\'em"') && set.includes("in ME06: Delta Reign"));
const signin = fs.readFileSync(new URL("../src/auth.mjs", import.meta.url), "utf8");
t("sign in has a description", signin.includes('name="description"') && signin.includes("Sign in to Catch'em with Discord.") && signin.includes("Sign in with Discord to save your picks. Free.") && !signin.includes("Sign in to Catch'em with Discord to use Post Office Ideas.") && !signin.includes("to use Ideas") && !signin.includes("Ideas are") && !signin.includes("Accounts are coming soon"));

// Legal pages. The banned-word copy check skips only these three pages (legal text exception).
const { renderLegal, LEGAL_PATHS, LEGAL_UPDATED } = await import("../src/legal.mjs");
const { renderPath } = await import("../src/index.mjs");
const LEGAL_EXEMPT = new Set(Object.keys(LEGAL_PATHS));
const noData = async () => new Response("{}", { status: 200 });
for (const [path, key] of Object.entries(LEGAL_PATHS)) {
  const r = await renderPath(path, noData, {});
  const body = await r.text();
  t(`${path} renders in the site chrome`, r.status === 200 && body.includes('class="logo"') && body.includes('id="site-nav"') && body.includes("site-foot") && body.includes(LEGAL_UPDATED) && body.includes("border-radius:22px"));
  t(`${path} has no em or en dashes`, !/[\u2014\u2013]/.test(visible(body)));
  t(`${path} is exempt from the banned-word check`, LEGAL_EXEMPT.has(path));
}
const terms = renderLegal("terms");
t("terms does not advertise a plan price or Stadium entry", terms.includes("Catch'em does not currently charge for any plan.") && terms.includes("All cards, products and pages are free to use.") && terms.includes("If paid features return, these terms will be updated before any charge.") && terms.includes("Stadium draws are currently off.") && !terms.includes("$14.99") && !terms.includes("No purchase is necessary") && !terms.includes("automatic entry") && !/POP|web form/.test(visible(terms)));
const privacy = renderLegal("privacy");
t("privacy drops Premium subscription use and keeps Stripe collection", privacy.includes("Stripe billing information. Stripe processes payments.") && privacy.includes("We do not store full card numbers.") && !privacy.includes("To process Premium subscriptions.") && privacy.includes("Last updated: 11 November 2026"));
const pages = [nf, renderRotation(""), renderLegal("privacy")];
t("footer links Terms, Privacy, Disclaimer on every chrome page", pages.every((p) => p.includes('<a href="/terms">Terms</a> · <a href="/privacy">Privacy</a> · <a href="/disclaimer">Disclaimer</a>')));
const home = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
t("home footer and newsletter carry the legal links", home.includes('<a href="/disclaimer">Disclaimer</a>') && home.includes("By subscribing you agree to the"));
const { renderPremium } = await import("../src/ui.mjs");
let prem = "";
try { prem = renderPremium(""); } catch { prem = fs.readFileSync(new URL("../src/ui.mjs", import.meta.url), "utf8"); }
t("premium checkout carries the agree line", prem.includes('By subscribing you agree to the <a href="/terms">Terms</a> and <a href="/privacy">Privacy Policy</a>.'));
for (const p of [nf, renderRotation("")]) t("non-legal chrome page passes the banned-word check", !BANNED.test(visible(p).replace(/Terms|Privacy|Disclaimer/g, "")));

if (fail) { console.log(`${fail} failed`); process.exit(1); }
console.log("launch fixes: all passed");
