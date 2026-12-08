import assert from "node:assert/strict";
import { handleSetLogo } from "../src/index.mjs";
import { catalogueUrl, brandedTile } from "../src/catalogue-image.mjs";
import { releasesBody } from "../src/features.mjs";
import { openLogo } from "../src/open-set-logos.mjs";
const png = new Uint8Array([137, 80, 78, 71]);
const seen = [];
const fake = async (u) => { seen.push(u); return u.includes("Catchem-data") && u.includes("/sv1/") || u.includes("pokemontcg.io/base1/") ? new Response(png, { status: 200 }) : new Response("", { status: 404 }); };
const get = (p, m = "GET") => handleSetLogo(new Request("https://x" + p, { method: m }), p, fake);
let r = await get("/img/me55/logo.png");
assert.equal(r.status, 200);
assert.equal(r.headers.get("content-type"), "image/webp");
assert.equal(seen.length, 0, "stored open logo, no catalogue fetch");
const me55 = new Uint8Array(await r.arrayBuffer());
assert.ok(me55.length > 32, "stored logo is not empty");
assert.equal((await get("/img/me55/logo.png", "HEAD")).body, null);
seen.length = 0;
r = await get("/img/sv1/logo.png");
assert.equal(r.status, 200);
assert.equal(r.headers.get("content-type"), "image/png");
assert.equal(seen.length, 1, "catalogue file first when no stored logo");
r = await get("/img/base1/logo.png"); assert.equal(r.status, 200);
r = await get("/img/base1/logo.png", "HEAD"); assert.equal(r.status, 200); assert.equal(r.body, null);
assert.equal((await get("/img/nope9/logo.png")).status, 404);
seen.length = 0;
assert.equal((await get("/img/../x/logo.png")).status, 404);
assert.equal((await get("/img/me1/other.png")).status, 404);
assert.equal(seen.length, 0, "bad paths never fetch");
assert.equal(catalogueUrl("/img/me6/logo.png"), "/img/me6/logo.png");
assert.equal(catalogueUrl("/img/base1/1"), "/data/editor/tcg/base1/1_hires.png");
for (const id of ["me1", "me6", "mep", "smpromos", "xy11", "svscarletandvioletpromocards"]) {
  const local = openLogo(id);
  assert.ok(local && local.bytes && local.bytes.length > 32, id + " stored logo");
}
const plate = brandedTile("logo", { kind: "set", name: "Battle Academy" });
assert.equal(plate.includes("tile-logo"), true);
assert.equal(plate.includes("Battle Academy"), true);
assert.equal(plate.includes(">Set<"), false);
assert.equal(brandedTile("card").includes("Catch'em"), true);
assert.equal(brandedTile("sealed", { kind: "sealed", name: "Elite Trainer Box" }).includes("ETB"), true);
const rel = releasesBody({ releases: [
  { name: "Delta Reign (ME06)", date: "2026-11-06", source: "https://www.pokemon.com/us/pokemon-tcg", type: "main-set" },
  { name: "30th Celebration Binder Collection", date: "2026-12-04", source: "https://www.pokemon.com/us/pokemon-tcg", type: "product" },
] }, "2026-10-01", [
  { name: "ME06: Delta Reign", logo: "/img/me6/logo.png" },
  { name: "ME: 30th Celebration", logo: "/img/me55/logo.png" },
  { name: "Celebrations", logo: "/img/cel25/logo.png" },
]);
// A release never shows a set-logo placeholder tile (Dec 2 review: black "ME: 30th Celebration" box).
assert.equal(rel.includes("/img/me6/logo.png"), false);
assert.equal(rel.includes("/img/me55/logo.png"), false);
assert.equal(rel.includes("/img/cel25/logo.png"), false);
console.log("set-logo ok");
