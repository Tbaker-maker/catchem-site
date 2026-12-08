// Every local image the home page names must be served by the Worker, not 404.
// Regression: /img/home/*.jpg shipped in the build but the Worker sent all of /img/ to the set-logo handler.
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import worker from "../src/index.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let fail = 0;
const t = (name, cond) => { if (cond) console.log("  ok ", name); else { fail++; console.log("  FAIL", name); } };

const html = readFileSync(join(ROOT, "index.html"), "utf8");
const local = [...new Set([...html.matchAll(/(?:src|srcset|poster)="(\/img\/[^"\s?]+)/g)].map((m) => m[1]))];
const homeShots = ["/img/home/explore.jpg", "/img/home/rip.jpg", "/img/home/heatmap.jpg", "/img/home/collection.jpg"];
t("home page names its remaining tool screenshots under /img/home/", homeShots.every((p) => local.includes(p)) && local.every((p) => p.startsWith("/img/home/")) && html.includes('class="feed-preview"') && !html.includes("/img/home/feed.jpg"));

// Stand-in for the built site-public: serves what the repo's img/ folder holds, like build.mjs copies it.
const ASSETS = { fetch: async (req) => {
  const p = new URL(req.url).pathname;
  const f = join(ROOT, p.replace(/^\//, ""));
  return p.startsWith("/img/") && existsSync(f)
    ? new Response(readFileSync(f), { status: 200, headers: { "content-type": "image/jpeg" } })
    : new Response("nf", { status: 404 });
} };
const realFetch = globalThis.fetch;
globalThis.fetch = async (u) => { throw new Error("static image must not hit the network: " + u); };

for (const p of local) {
  t(p + " exists in the repo img/ folder", existsSync(join(ROOT, p.replace(/^\//, ""))));
  let r;
  try { r = await worker.fetch(new Request("https://catchemtcg.com" + p), { ASSETS }, { waitUntil() {} }); } catch (e) { r = { status: "threw " + e.message }; }
  t(p + " is served by the Worker (200)", r.status === 200);
}

// Set logos still go to the catalogue handler.
globalThis.fetch = async (u) => String(u).includes("/me55/logo.png") ? new Response(new Uint8Array([137, 80, 78, 71]), { status: 200 }) : new Response("", { status: 404 });
const logo = await worker.fetch(new Request("https://catchemtcg.com/img/me55/logo.png"), { ASSETS }, { waitUntil() {} });
t("/img/{set}/logo.png still serves set logos", logo.status === 200 && logo.headers.get("content-type") === "image/webp");
globalThis.fetch = realFetch;

// Workers have no Buffer. The icons must build without it (live /favicon.ico threw error 1101).
const design = await import("../src/design.mjs?no-buffer");
const realBuffer = globalThis.Buffer;
globalThis.Buffer = undefined;
let ico, png, iconErr = "";
try { ico = design.faviconIco(); png = design.appleTouchPng(); } catch (e) { iconErr = e.message; }
globalThis.Buffer = realBuffer;
t("favicon.ico builds without Buffer" + (iconErr ? " (" + iconErr + ")" : ""), !!ico && ico.length > 100 && ico[2] === 1 && ico[22] === 137 && ico[23] === 80);
t("apple-touch-icon.png builds without Buffer" + (iconErr ? " (" + iconErr + ")" : ""), !!png && png.length > 100 && png[0] === 137 && png[1] === 80 && png[2] === 78 && png[3] === 71);
const r2 = await worker.fetch(new Request("https://catchemtcg.com/favicon.ico"), { ASSETS }, { waitUntil() {} });
t("/favicon.ico is served (200, image/x-icon)", r2.status === 200 && r2.headers.get("content-type") === "image/x-icon");

if (fail) { console.log(fail + " failed"); process.exit(1); }
console.log("home assets ok");
