// Job 14: no "on this device" in site source.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

let fail = 0;
const t = (name, ok) => { console.log((ok ? "ok   " : "FAIL ") + name); if (!ok) fail++; };

function walk(dir, out = []) {
  let names = [];
  try { names = readdirSync(dir); } catch { return out; }
  for (const name of names) {
    if (name === "node_modules" || name === ".git" || name === "scripts") continue;
    const p = join(dir, name);
    let st;
    try { st = statSync(p); } catch { continue; }
    if (st.isDirectory()) walk(p, out);
    else if (/\.(mjs|html|js|css|svg)$/.test(name)) out.push(p);
  }
  return out;
}

const root = new URL("..", import.meta.url).pathname;
const hits = [];
for (const file of walk(root)) {
  const text = readFileSync(file, "utf8");
  if (/on this device/i.test(text)) {
    const line = text.split(/\n/).findIndex((row) => /on this device/i.test(row)) + 1;
    hits.push(`${file}:${line}`);
  }
}
t("site source has zero on this device", hits.length === 0);
if (hits.length) console.log(hits.slice(0, 20).join("\n"));

const home = readFileSync(join(root, "index.html"), "utf8");
t("home tile heading is collection management assistance", home.includes("Collection management assistance") && !/on this device/i.test(home));

if (fail) { console.log(fail + " failed"); process.exit(1); }
console.log("device phrase ok");
