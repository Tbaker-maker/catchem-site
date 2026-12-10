// Search must find set names, card numbers and mid-name words.
// The shard files only hold rows by the first two letters of a name, so the
// search page and the home box have to fall back to the full index.
import vm from "node:vm";
import { homeFinderSource } from "../src/home-finder.mjs";
import { renderSearch } from "../src/ui.mjs";

let fail = 0;
const t = (n, ok) => { console.log((ok ? "ok   " : "FAIL ") + n); if (!ok) fail++; };

const UMBREON = ["tcgcsv-246723", "Umbreon VMAX (Alternate Art Secret)", "SWSH07: Evolving Skies", "215/203", "", "single", 3000, "swsh07-evolving-skies", "Secret Rare", ["Alternate Art"]];
const BOX = ["tcgcsv-242811", "Evolving Skies Booster Box", "SWSH07: Evolving Skies", "", "", "sealed", 2200, "swsh07-evolving-skies", "", []];
const MEW = ["tcgcsv-517045", "Mew ex - 151/165", "SV: Scarlet & Violet 151", "151/165", "", "single", 40, "sv-151", "Double Rare", []];
const LITE = [UMBREON, BOX, MEW];
const SHARDS = { "sealed-ev": [BOX], "single-um": [UMBREON], "single-me": [MEW] };
const MANIFEST = { asOf: "2026-12-01", shards: Object.fromEntries(Object.keys(SHARDS).map((id) => [id, { file: `shards/${id}.json` }])) };

function fakeFetch(log) {
  return async (url) => {
    const u = String(url);
    log.push(u);
    const send = (body) => ({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(body)) });
    if (u === "/data/feed/search/manifest.json") return send(MANIFEST);
    if (u === "/data/search-lite.json") return send(LITE);
    const m = u.match(/^\/data\/feed\/search\/shards\/(.+)\.json$/);
    if (m) return SHARDS[m[1]] ? send(SHARDS[m[1]]) : { ok: false, status: 404, json: async () => [] };
    if (u.endsWith(".json")) return send({});
    return { ok: false, status: 404, json: async () => ({}) };
  };
}

function el(id) {
  const listeners = {};
  return {
    id, value: "", innerHTML: "", textContent: "", hidden: false, dataset: {}, options: [], form: null,
    attrs: {}, setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return this.attrs[k] ?? null; }, removeAttribute(k) { delete this.attrs[k]; },
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    fire(type, ev = {}) { for (const fn of listeners[type] || []) fn({ type, preventDefault() {}, target: this, ...ev }); },
    querySelector() { return null; }, querySelectorAll() { return []; }, closest() { return null; },
  };
}

function fakeDom(ids) {
  const byId = Object.fromEntries(ids.map((id) => [id, el(id)]));
  return {
    byId,
    document: { getElementById: (id) => byId[id] || null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} },
  };
}

const settle = async () => { for (let i = 0; i < 40; i++) await new Promise((r) => setTimeout(r, 5)); };

// Home search box.
{
  const log = [];
  const { byId, document } = fakeDom(["home-q", "home-finder"]);
  const ctx = { document, fetch: fakeFetch(log), setTimeout, clearTimeout, location: { href: "/" }, console, Promise };
  vm.runInNewContext(homeFinderSource(), ctx);
  const input = byId["home-q"];
  const box = byId["home-finder"];
  for (const [q, want] of [["215/203", "Umbreon VMAX"], ["Evolving Skies", "Umbreon VMAX"], ["151", "Mew ex"]]) {
    input.value = q;
    input.fire("input");
    await settle();
    t(`home box finds ${want} for "${q}"`, !box.hidden && box.innerHTML.includes(want));
  }
  t("home box loads the full index once", log.filter((u) => u === "/data/search-lite.json").length === 1);
}

// Search page.
{
  const page = renderSearch({});
  const script = (page.match(/<script type="module">([\s\S]*?)<\/script>/) || ["", ""])[1];
  t("search page script found", script.length > 1000);
  t("search page has one filter system: no art chips row", !page.includes('id="art-chips"'));
  t("search filter keeps the art values in the one select", ["Textured or Etched", "Holo", "Regular"].every((v) => page.includes('<option value="' + v + '">')));
  t("search rows carry the price source line", script.includes("TCGplayer market, ") && script.includes("date not on file"));
  t("search rows never sit in a checking state", !script.includes("Price being checked"));
  for (const [q, want] of [["215/203", "Umbreon VMAX"], ["Evolving Skies", "Umbreon VMAX"], ["151", "Mew ex"]]) {
    const log = [];
    const { byId, document } = fakeDom(["q", "vtag", "list", "meta", "finder", "sugg"]);
    const ctx = {
      document, fetch: fakeFetch(log), setTimeout, clearTimeout, console, Promise, URLSearchParams,
      location: { href: "/search", search: "?q=" + encodeURIComponent(q) },
      Event: class { constructor(type) { this.type = type; } },
      localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
      window: {}, navigator: {},
    };
    ctx.window = ctx;
    byId.q.dispatchEvent = function (ev) { this.fire(ev.type); };
    try { vm.runInNewContext(script, ctx); } catch (e) { t(`search page script runs (${e.message})`, false); continue; }
    await settle();
    t(`search page finds ${want} for "${q}"`, byId.list.innerHTML.includes(want));
    if (q === "Evolving Skies") {
      const html = byId.list.innerHTML;
      t("search page keeps the closest match first, not the highest price", html.indexOf("Evolving Skies Booster Box") >= 0 && html.indexOf("Evolving Skies Booster Box") < html.indexOf("Umbreon VMAX"));
    }
  }
}

if (fail) process.exit(1);
console.log("search full index ok");

{
  const many = [];
  for (let i = 0; i < 45; i++) many.push(["tcgcsv-" + (8000 + i), "Rayquaza " + i, "SV: Fake", (i + 1) + "/100", "", "single", 2.3 + i, "sv-fake", "Rare", []]);
  const page = renderSearch({});
  const script = (page.match(/<script type="module">([\s\S]*?)<\/script>/) || ["", ""])[1];
  const log = [];
  const ids = ["q", "vtag", "list", "meta", "finder", "sugg"];
  const { byId, document } = fakeDom(ids);
  let html = "";
  Object.defineProperty(byId.list, "innerHTML", {
    get() { return html; },
    set(v) {
      html = String(v);
      if (html.includes('id="s-more"')) {
        if (!byId["s-more"]) byId["s-more"] = el("s-more");
      } else delete byId["s-more"];
    },
  });
  const send = (body) => ({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(body)) });
  const ctx = {
    document, setTimeout, clearTimeout, console, Promise, URLSearchParams,
    fetch: async (url) => {
      log.push(String(url));
      if (String(url) === "/data/search-lite.json") return send(many);
      if (String(url).endsWith(".json")) return send(String(url).includes("manifest") ? { shards: {} } : {});
      return { ok: false, status: 404, json: async () => ({}) };
    },
    location: { href: "/search", search: "?q=Rayquaza" },
    Event: class { constructor(type) { this.type = type; } },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    window: {}, navigator: {},
  };
  ctx.window = ctx;
  byId.q.dispatchEvent = function (ev) { this.fire(ev.type); };
  try { vm.runInNewContext(script, ctx); } catch (e) { t("show more script runs (" + e.message + ")", false); }
  await settle();
  const before = (byId.list.innerHTML.match(/Rayquaza/g) || []).length;
  const btn = byId["s-more"];
  if (btn && typeof btn.onclick === "function") btn.onclick();
  await settle();
  const after = (byId.list.innerHTML.match(/Rayquaza/g) || []).length;
  t("show more keeps the matches and closes the finder", before >= 1 && after > before && byId.finder.hidden === true && !byId.list.innerHTML.includes("skel-row"));
}

if (fail) process.exit(1);
