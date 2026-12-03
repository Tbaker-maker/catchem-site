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
t("home page names its tool screenshots under /img/home/", local.length >= 5 && local.every((p) => p.startsWith("/img/home/")));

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
t("/img/{set}/logo.png still serves set logos", logo.status === 200 && logo.headers.get("content-type") === "image/png");
globalThis.fetch = realFetch;

if (fail) { console.log(fail + " failed"); process.exit(1); }
console.log("home assets ok");
