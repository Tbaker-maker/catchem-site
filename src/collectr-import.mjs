// Collectr import. Two doors in, one matching pipeline.
// Door one is the showcase link. It never fetches Collectr: their terms bar
// automated collection of showcase content, and the showcase data sits
// behind a bot wall and an anonymous session, so there is no honest server
// fetch to build. The link gets a plain answer and points at door two.
// Door two is the export file the user carries themselves, the route every
// comparable product uses. The file is parsed here, matched to the Catch'em
// catalogue, and priced from Catch'em published data, never from the file.
// The Price, Price Override and Average Cost Paid columns are not read at
// all, so nothing downstream can carry a Collectr price. A grade is kept on
// the import record only: holdings have no grade field today, so a graded
// item lands as the card itself and its grade stays on this import's lists.
// Copy rules: no em/en dashes, listings counted, no NM on sealed, no advice.
import { parseCsv } from "./collection-import.mjs";
import { loadJson } from "./data.mjs";
import { officialSrc, sealedCutoutSrc, noPublicCardPhoto } from "./catalogue-image.mjs";

const CONDITIONS = ["NM", "LP", "MP", "HP", "DMG"];
const GRADERS = ["PSA", "CGC", "BGS", "TAG", "SGC", "CSG", "ACE", "GMA"];
const MAX_ROWS = 3000;
const MAX_TEXT = 3000000;

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function dayOf(value) {
  const day = String(value || "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : "";
}

// ---------------------------------------------------------------------------
// Door one: the showcase link. Parsing and a plain answer. No network.
// ---------------------------------------------------------------------------

export const SHOWCASE_DOOR_LINE = "We cannot pull a collection in from the link. Collectr does not let other sites read a showcase automatically, and its pages sit behind a bot check.";

export const SHOWCASE_DOOR_STEPS = [
  "Open Collectr and go to your Portfolio screen.",
  "Tap the three dots, then Export, and save the file. Export is a Collectr Pro feature.",
  "Upload that file below. Matching and prices happen here, from Catch'em data.",
];

export function parseShowcaseUrl(raw) {
  const text = String(raw || "").trim();
  if (!text) return { ok: false, error: "Paste your showcase link first." };
  const hostMatch = text.match(/^(?:https?:\/\/)?([A-Za-z0-9.-]+\.[A-Za-z]{2,})(?:[/:?#]|$)/);
  if (hostMatch && !/(^|\.)getcollectr\.com$/i.test(hostMatch[1])) {
    return { ok: false, error: "That link is not a Collectr showcase link." };
  }
  const uuid = text.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  if (uuid) return { ok: true, profileId: uuid[0], handle: "" };
  const handle = text.match(/@([A-Za-z0-9_.-]{2,40})/);
  if (handle) return { ok: true, profileId: "", handle: handle[1] };
  return { ok: false, error: "That does not look like a Collectr showcase link. It ends in a long code or an @name." };
}

export function showcaseDoor(raw) {
  const parsed = parseShowcaseUrl(raw);
  if (!parsed.ok) return { ok: false, door: "link", canFetch: false, error: parsed.error };
  return {
    ok: true,
    door: "link",
    canFetch: false,
    profileId: parsed.profileId,
    handle: parsed.handle,
    line: SHOWCASE_DOOR_LINE,
    steps: SHOWCASE_DOOR_STEPS.slice(),
  };
}

// ---------------------------------------------------------------------------
// Normalisation shared by the parser and the matcher.
// ---------------------------------------------------------------------------

export function normText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function setKeyOf(setName) {
  const s = String(setName || "").trim().replace(/^[A-Za-z]{1,5}:\s*/, "").replace(/^pokemon\s+/i, "");
  return normText(s);
}

export function canonNumber(value) {
  const raw = String(value || "").toUpperCase().replace(/[^A-Z0-9/]+/g, "");
  if (!raw) return "";
  return raw.split("/").map((part) => {
    const m = part.match(/^([A-Z]*)(\d+)([A-Z]*)$/);
    if (!m) return part;
    return m[1] + m[2].replace(/^0+(?=\d)/, "") + m[3];
  }).join("/");
}

export function plainNameOf(display, number) {
  const text = String(display || "").replace(/\s+/g, " ").trim();
  if (number) {
    const tail = text.match(/^(.*) - (\S+)( \([^)]*\))?$/);
    if (tail && canonNumber(tail[2]) === canonNumber(number)) return tail[1].trim();
    const hash = text.match(/^(.*) #(\S+)$/);
    if (hash && canonNumber(hash[2]) === canonNumber(number)) return hash[1].trim();
  }
  return text;
}

export function variantKeyOf(text) {
  const t = normText(text);
  if (!t) return "";
  if (/1st edition/.test(t) || /first edition/.test(t)) return "1st edition";
  if (/reverse/.test(t)) return "reverse holo";
  if (/holo/.test(t)) return "holo";
  if (t === "normal" || t === "non holo" || t === "unlimited") return "normal";
  return "";
}

const CONDITION_WORDS = [
  ["near mint", "NM"],
  ["lightly played", "LP"],
  ["moderately played", "MP"],
  ["heavily played", "HP"],
  ["damaged", "DMG"],
];

export function conditionOf(raw) {
  const text = String(raw || "").trim();
  if (!text) return "";
  const upper = text.toUpperCase();
  if (CONDITIONS.includes(upper)) return upper;
  const t = normText(text);
  for (const [words, code] of CONDITION_WORDS) {
    if (t === words || t.startsWith(words + " ")) return code;
  }
  return "";
}

export function gradeOf(raw) {
  const text = String(raw || "").replace(/\s+/g, " ").trim();
  if (!text) return null;
  const num = text.match(/(\d+(?:\.\d+)?)\s*$/);
  if (!num) return { grader: "", value: "", raw: text };
  const head = text.slice(0, text.length - num[0].length).toUpperCase().replace(/[^A-Z ]/g, " ").replace(/\s+/g, " ").trim();
  const grader = GRADERS.find((g) => head === g || head.startsWith(g + " ")) || "";
  return { grader, value: num[1], raw: text };
}

export function gradeLabel(grade) {
  if (!grade) return "";
  if (grade.grader && grade.value) return grade.grader + " " + grade.value;
  if (grade.value) return "Graded " + grade.value;
  return grade.raw || "";
}

// ---------------------------------------------------------------------------
// Door two: parse the export file the user carried. Price columns are never
// read: there is no header lookup for them anywhere below, on purpose.
// ---------------------------------------------------------------------------

function headerIndex(headers, names) {
  for (const name of names) {
    const i = headers.indexOf(name);
    if (i >= 0) return i;
  }
  return -1;
}

export function mapCollectrRow(headers, cells) {
  const get = (names) => {
    const i = headerIndex(headers, names);
    return i >= 0 ? String(cells[i] ?? "").trim() : "";
  };
  const qtyText = get(["quantity", "qty", "count"]);
  const qtyNum = Number(qtyText);
  const qtyBad = qtyText !== "" && (!Number.isFinite(qtyNum) || qtyNum <= 0);
  const gradeName = get(["grade_name", "grader"]);
  const gradeValue = get(["grade_value"]);
  const gradeRaw = get(["grade"]) || (gradeName || gradeValue ? (gradeName + " " + gradeValue).trim() : "");
  const watch = normText(get(["watchlist"]));
  return {
    name: get(["product name", "product_name", "name", "product"]),
    set: get(["set", "catalog_group", "set name"]),
    number: get(["card number", "card_number", "collector number", "number"]),
    variant: get(["variant", "variants", "product_sub_type", "sub type", "subtype"]),
    condition: conditionOf(get(["condition", "card_condition", "card condition"])),
    grade: gradeOf(gradeRaw),
    qty: qtyBad || qtyText === "" ? 1 : Math.min(99, Math.round(qtyNum)),
    qtyBad,
    category: get(["category", "catalog_category_name"]),
    portfolio: get(["portfolio name", "portfolio", "collection"]),
    watchlist: watch === "true" || watch === "yes" || watch === "1",
  };
}

export function parseCollectrExport(text) {
  const rawText = String(text || "");
  const parsed = parseCsv(rawText.slice(0, MAX_TEXT));
  if (parsed.error) return { ok: false, error: parsed.error, rows: [], read: 0, watchlist: 0, truncated: false, portfolios: [] };
  const headers = parsed.headers;
  if (!headers.length || headerIndex(headers, ["product name", "product_name", "name", "product"]) < 0) {
    return { ok: false, error: "That file does not look like a Collectr export. It needs a Product Name column.", rows: [], read: 0, watchlist: 0, truncated: false, portfolios: [] };
  }
  const body = parsed.rows.slice(0, MAX_ROWS);
  const truncated = parsed.rows.length > MAX_ROWS || rawText.length > MAX_TEXT;
  let watchlist = 0;
  const portfolios = [];
  const byKey = new Map();
  const lines = [];
  for (const cells of body) {
    const row = mapCollectrRow(headers, cells);
    if (row.watchlist) { watchlist += 1; continue; }
    if (row.portfolio && !portfolios.includes(row.portfolio)) portfolios.push(row.portfolio);
    const key = [
      normText(row.name), setKeyOf(row.set), canonNumber(row.number),
      normText(row.variant), row.condition, gradeLabel(row.grade),
    ].join("|");
    const held = byKey.get(key);
    if (held) {
      held.qty = Math.min(99, held.qty + row.qty);
      continue;
    }
    const line = { ...row, key: "r" + lines.length };
    byKey.set(key, line);
    lines.push(line);
  }
  return { ok: true, error: "", rows: lines, read: lines.length, watchlist, truncated, portfolios };
}

// ---------------------------------------------------------------------------
// The catalogue, in the shape the matcher uses. Built from search-lite rows:
// [id, display name, set, number, illustrator, kind, price, set slug, rarity, tags].
// ---------------------------------------------------------------------------

export function catalogueFromSearchLite(rows) {
  const out = [];
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!Array.isArray(row) || !row[0]) continue;
    const display = String(row[1] || "");
    const number = String(row[3] || "");
    const kind = row[5] === "sealed" ? "sealed" : "single";
    out.push({
      sku: String(row[0]),
      display,
      name: plainNameOf(display, number),
      set: String(row[2] || ""),
      setKey: setKeyOf(row[2]),
      setSlug: String(row[7] || ""),
      number,
      numberKey: canonNumber(number),
      kind,
      price: Number(row[6]) > 0 ? Number(row[6]) : null,
      rarity: String(row[8] || ""),
      tags: Array.isArray(row[9]) ? row[9].map(String) : [],
      variantText: display + " " + String(row[8] || "") + " " + (Array.isArray(row[9]) ? row[9].join(" ") : ""),
    });
  }
  return out;
}

function holdingOf(entry, line, asOf) {
  const kind = entry.kind;
  let name = entry.number ? entry.name + " #" + entry.number : entry.name;
  if (kind === "sealed") name = name.replace(/\bNM\b/g, "").replace(/\s+/g, " ").trim();
  return {
    id: entry.sku,
    sku: entry.sku,
    name,
    kind,
    condition: kind === "sealed" ? null : (line.condition || "NM"),
    qty: line.qty,
    price: entry.price,
    asOf: asOf || "",
    set: entry.set,
    setSlug: entry.setSlug,
    change7: null,
    change30: null,
    change90: null,
    listings: null,
    listingsAsOf: "",
    href: kind === "sealed" ? "/p/" + entry.sku : "/c/" + entry.sku,
    source: "TCGplayer market price",
    num: entry.number || "",
  };
}

function lineView(line, kind) {
  return {
    key: line.key,
    name: line.name,
    set: line.set,
    number: line.number,
    kind,
    qty: line.qty,
    condition: line.condition || "",
    grade: gradeLabel(line.grade),
  };
}

const TYPE_GROUPS = [
  ["booster box", ["booster", "box"]],
  ["booster bundle", ["booster", "bundle"]],
  ["booster pack", ["booster", "pack"]],
  ["elite trainer box", ["elite", "trainer", "box"]],
  ["blister", ["blister"]],
  ["tin", ["tin"]],
  ["collection box", ["collection", "box"]],
  ["deck", ["deck"]],
  ["bundle", ["bundle"]],
];

function typeSignature(tokens) {
  const set = new Set(tokens);
  for (const [label, words] of TYPE_GROUPS) {
    if (words.every((w) => set.has(w))) return label;
  }
  return "";
}

function tokenScore(a, b) {
  const sa = new Set(a);
  const sb = new Set(b);
  let hit = 0;
  for (const tok of sa) if (sb.has(tok)) hit += 1;
  const union = new Set([...sa, ...sb]).size;
  return union ? hit / union : 0;
}

function resolvePool(pool, line) {
  // Returns { entry } for an automatic match, or { candidates } for a pick.
  if (!pool.length) return { candidates: [] };
  if (pool.length === 1) return { entry: pool[0] };
  const want = variantKeyOf(line.variant);
  if (want && want !== "normal") {
    const strong = pool.filter((e) => variantKeyOf(e.variantText) === want);
    if (strong.length === 1) return { entry: strong[0] };
    const rest = pool.filter((e) => variantKeyOf(e.variantText) !== want);
    return { candidates: [...strong, ...rest] };
  }
  const plain = pool.filter((e) => {
    const v = variantKeyOf(e.variantText);
    return v === "" || v === "normal";
  });
  if (plain.length === 1) return { entry: plain[0] };
  const rest = pool.filter((e) => !plain.includes(e));
  return { candidates: [...plain, ...rest] };
}

export function matchCollectrLines(lines, catalogue, opts = {}) {
  const asOf = dayOf(opts.asOf);
  const bySetNumber = new Map();
  const bySetNumberSeg = new Map();
  const bySetName = new Map();
  const byNameNumber = new Map();
  const byName = new Map();
  const push = (map, key, entry) => {
    if (!key) return;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(entry);
  };
  for (const entry of Array.isArray(catalogue) ? catalogue : []) {
    const nameKey = normText(entry.name);
    push(bySetName, entry.setKey + "|" + nameKey, entry);
    push(byName, nameKey, entry);
    if (entry.kind === "single" && entry.numberKey) {
      push(bySetNumber, entry.setKey + "|" + entry.numberKey, entry);
      push(bySetNumberSeg, entry.setKey + "|" + entry.numberKey.split("/")[0], entry);
      push(byNameNumber, nameKey + "|" + entry.numberKey, entry);
    }
  }

  const auto = [];
  const confirm = [];
  const unmatched = [];
  const counts = () => ({ read: 0, auto: 0, confirm: 0, unmatched: 0 });
  const summary = { read: 0, auto: 0, confirm: 0, unmatched: 0, graded: 0, singles: counts(), sealed: counts() };
  const tally = (kind, tier) => {
    summary[tier] += 1;
    summary[kind === "sealed" ? "sealed" : "singles"][tier] += 1;
  };

  const prepared = (Array.isArray(catalogue) ? catalogue : []).map((entry) => {
    const tokens = normText(entry.name).split(" ").filter((t) => t.length > 1);
    return { entry, tokens, sig: typeSignature(tokens) };
  });
  const fuzzy = (line, kindWanted) => {
    const tokens = normText(line.name).split(" ").filter((t) => t.length > 1);
    if (!tokens.length) return [];
    const sig = typeSignature(tokens);
    const lineSet = setKeyOf(line.set);
    const scored = [];
    for (const p of prepared) {
      if (p.entry.kind !== kindWanted) continue;
      if (sig && p.sig && sig !== p.sig) continue;
      const score = tokenScore(tokens, p.tokens);
      const floor = kindWanted === "sealed" ? 0.5 : 0.6;
      if (score >= floor) scored.push({ entry: p.entry, score });
    }
    scored.sort((a, b) => b.score - a.score || (a.entry.setKey === lineSet ? -1 : 1));
    const sameSet = scored.filter((s) => s.entry.setKey === lineSet);
    return (sameSet.length ? sameSet : scored).slice(0, 4).map((s) => s.entry);
  };

  for (const line of Array.isArray(lines) ? lines : []) {
    summary.read += 1;
    if (line.grade) summary.graded += 1;
    if (!line.name) {
      const kind = line.number ? "single" : "sealed";
      summary[kind === "sealed" ? "sealed" : "singles"].read += 1;
      tally(kind, "unmatched");
      unmatched.push({ ...lineView(line, kind), name: line.set || "A row with no name", note: "Missing a product name." });
      continue;
    }
    if (line.qtyBad) {
      const kind = line.number ? "single" : "sealed";
      summary[kind === "sealed" ? "sealed" : "singles"].read += 1;
      tally(kind, "unmatched");
      unmatched.push({ ...lineView(line, kind), note: "Quantity is not a positive number." });
      continue;
    }
    const setKey = setKeyOf(line.set);
    const nameKey = normText(line.name);
    const numKey = canonNumber(line.number);
    let pool = [];
    let kindWanted = numKey ? "single" : "sealed";
    if (numKey) {
      pool = bySetNumber.get(setKey + "|" + numKey) || [];
      if (!pool.length && !numKey.includes("/")) pool = bySetNumberSeg.get(setKey + "|" + numKey) || [];
      if (!pool.length) pool = byNameNumber.get(nameKey + "|" + numKey) || [];
      if (!pool.length) pool = (bySetName.get(setKey + "|" + nameKey) || []).filter((e) => e.kind === "single");
    } else {
      pool = (bySetName.get(setKey + "|" + nameKey) || []).filter((e) => e.kind === "sealed");
      if (!pool.length) pool = (byName.get(nameKey) || []).filter((e) => e.kind === "sealed");
      if (!pool.length) {
        pool = (bySetName.get(setKey + "|" + nameKey) || []).filter((e) => e.kind === "single");
        kindWanted = pool.length ? "single" : "sealed";
      }
    }
    const kind = pool.length ? pool[0].kind : kindWanted;
    summary[kind === "sealed" ? "sealed" : "singles"].read += 1;
    const resolved = resolvePool(pool, line);
    if (resolved.entry) {
      tally(kind, "auto");
      auto.push({ ...lineView(line, kind), holding: holdingOf(resolved.entry, line, asOf) });
      continue;
    }
    let candidates = resolved.candidates || [];
    let reason = "More than one printing matches. Pick the one you own.";
    if (!candidates.length) {
      candidates = fuzzy(line, kind);
      reason = "No exact match. These are close. Pick the one you own, or none of these.";
    }
    if (candidates.length) {
      tally(kind, "confirm");
      confirm.push({
        ...lineView(line, kind),
        reason,
        candidates: candidates.map((entry) => ({
          sku: entry.sku,
          name: entry.number ? entry.name + " #" + entry.number : entry.name,
          set: entry.set,
          number: entry.number || "",
          kind: entry.kind,
          holding: holdingOf(entry, line, asOf),
        })),
      });
      continue;
    }
    tally(kind, "unmatched");
    unmatched.push({
      ...lineView(line, kind),
      note: kind === "sealed" ? "Not in the Catch'em catalogue under this name." : "Not in the Catch'em catalogue under this set and number.",
    });
  }
  return { summary, auto, confirm, unmatched };
}

export function collectrHoldingsFromPreview(preview, picks = {}) {
  const out = [];
  const seen = new Map();
  const take = (holding) => {
    if (!holding || !/^tcgcsv-\d+$/.test(String(holding.id || ""))) return;
    const k = holding.id + "|" + (holding.condition || "");
    if (seen.has(k)) {
      const kept = seen.get(k);
      kept.qty = Math.min(99, (Number(kept.qty) || 1) + (Number(holding.qty) || 1));
      return;
    }
    const copy = { ...holding };
    seen.set(k, copy);
    out.push(copy);
  };
  for (const row of Array.isArray(preview?.auto) ? preview.auto : []) take(row?.holding);
  for (const row of Array.isArray(preview?.confirm) ? preview.confirm : []) {
    const sku = picks && row ? picks[row.key] : "";
    if (!sku) continue;
    const cand = (row.candidates || []).find((c) => c.sku === sku);
    if (cand) take(cand.holding);
  }
  return out;
}

function candidateImage(cand, images, cuts) {
  const shaped = { id: cand.sku, sku: cand.sku, kind: cand.kind, name: cand.name };
  const cut = cand.kind === "sealed" ? sealedCutoutSrc(shaped, cuts) : null;
  const pic = cut && cut.src ? cut : officialSrc(shaped, images);
  let src = pic && pic.src ? String(pic.src) : "";
  const proxy = src.match(/\/api\/card-img\?pid=(\d+)/);
  if (proxy && noPublicCardPhoto(proxy[1])) src = "";
  return src;
}

export async function handleCollectrImport(request, fetchImpl = fetch) {
  if (request.method !== "POST") return json({ ok: false, error: "Use POST." }, 405);
  let body = {};
  try { body = await request.json(); } catch { return json({ ok: false, error: "Bad import request." }, 400); }
  const action = String(body.action || "");
  if (action === "url") {
    const door = showcaseDoor(body.url);
    return json(door, door.ok ? 200 : 400);
  }
  if (action === "preview") {
    const parsed = parseCollectrExport(body.text);
    if (!parsed.ok) return json({ ok: false, error: parsed.error }, 400);
    const [lite, counts, imagesDoc, cuts] = await Promise.all([
      loadJson("search-lite.json", fetchImpl).catch(() => null),
      loadJson("counts.json", fetchImpl).catch(() => null),
      loadJson("catalogue-images.json", fetchImpl).catch(() => null),
      loadJson("sealed-cutouts.json", fetchImpl).catch(() => null),
    ]);
    if (!Array.isArray(lite)) return json({ ok: false, error: "The catalogue is not available right now." }, 503);
    const catalogue = catalogueFromSearchLite(lite);
    const result = matchCollectrLines(parsed.rows, catalogue, { asOf: dayOf(counts && counts.asOf) });
    const images = imagesDoc && imagesDoc.images && typeof imagesDoc.images === "object" && !Array.isArray(imagesDoc.images) ? imagesDoc.images : {};
    for (const row of result.confirm) {
      for (const cand of row.candidates) {
        const src = candidateImage(cand, images, cuts);
        cand.image = src;
        cand.placeholder = !src;
      }
    }
    return json({
      ok: true,
      note: "Preview only. Nothing is saved until you confirm.",
      read: parsed.read,
      watchlist: parsed.watchlist,
      truncated: parsed.truncated,
      portfolios: parsed.portfolios,
      summary: result.summary,
      auto: result.auto,
      confirm: result.confirm,
      unmatched: result.unmatched,
    });
  }
  if (action === "holdings") {
    const holdings = collectrHoldingsFromPreview(body.preview, body.picks || {});
    return json({ ok: true, holdings, n: holdings.length });
  }
  return json({ ok: false, error: "Unknown import action." }, 400);
}

// ---------------------------------------------------------------------------
// The panel and its client script. member.mjs mounts both without carrying
// any of this copy, the same split the generic CSV import uses for its
// endpoint module. The client script is a plain string: no template markers
// inside, and it leans on the collection page globals (esc, signedIn,
// localRows, saveLocal, paint, summarise, placeholderHtml).
// ---------------------------------------------------------------------------

export function collectrImportPanel() {
  return `<details id="collectr-import" class="rowcard" aria-labelledby="collectr-import-h">
<summary id="collectr-import-h">Bring a collection from Collectr</summary>
<p class="muted">Moving from Collectr? Two ways in. Paste your showcase link and we point you at the file step, or upload the export file from Collectr and every item is matched to the Catch'em catalogue here. Prices always come from Catch'em data. Nothing in the file sets a price, and a graded item is saved as the card itself, with its grade kept on the import list.</p>
<label for="collectr-url">Your Collectr showcase link<input id="collectr-url" name="collectr-url" autocomplete="off" placeholder="app.getcollectr.com/showcase/profile/..."></label>
<button type="button" id="collectr-url-check">Check link</button>
<p id="collectr-url-note" class="muted" role="status" aria-live="polite"></p>
<ol id="collectr-steps" class="muted" hidden></ol>
<label>Collectr export file<input id="collectr-file" type="file" accept=".csv,text/csv"></label>
<p><button type="button" id="collectr-preview">Match my export</button></p>
<p id="collectr-note" class="muted" role="status" aria-live="polite"></p>
<div id="collectr-results"></div>
<button type="button" id="collectr-save" hidden>Save matched items</button>
<div id="collectr-last"></div>
</details>`;
}

export function collectrImportClient() {
  return `
var collectrPreview=null;
var collectrPicks={};
var collectrText="";
function collectrEl(id){ return document.getElementById(id); }
function collectrStoreLast(preview){
  try {
    localStorage.setItem("catchem-collectr-import", JSON.stringify({
      at: new Date().toISOString().slice(0,10),
      summary: preview.summary || null,
      unmatched: (preview.unmatched || []).map(function(r){ return { name:r.name, set:r.set, number:r.number, kind:r.kind, note:r.note }; })
    }));
  } catch(err) {}
}
function collectrSearchLink(name){
  return "<a class=\\"tap quiet\\" href=\\"/search?q=" + encodeURIComponent(String(name || "")) + "\\">Search the catalogue</a>";
}
function paintCollectrLast(){
  var box=collectrEl("collectr-last");
  if(!box) return;
  var last=null;
  try { last=JSON.parse(localStorage.getItem("catchem-collectr-import") || "null"); } catch(err) {}
  if(!last || !last.summary){ box.innerHTML=""; return; }
  var s=last.summary;
  var html="<h3>Last import</h3><p class=\\"muted\\">" + esc(last.at || "") + ": " + esc(s.auto) + " matched, " + esc(s.confirm) + " needed a pick, " + esc(s.unmatched) + " not matched.</p>";
  var un=Array.isArray(last.unmatched) ? last.unmatched : [];
  if(un.length){
    html+="<p class=\\"muted\\">Not imported yet. These stay on this list until they are added by hand.</p>";
    html+=un.map(function(r){
      return "<p>" + esc(r.name) + (r.set ? " · " + esc(r.set) : "") + (r.number ? " · " + esc(r.number) : "") + " " + collectrSearchLink(r.name) + "</p>";
    }).join("");
  }
  box.innerHTML=html;
}
function collectrCountsLine(s){
  return "Read " + s.read + " items: " + s.auto + " matched on their own, " + s.confirm + " need a pick, " + s.unmatched + " not matched.";
}
function paintCollectr(preview){
  var note=collectrEl("collectr-note");
  var box=collectrEl("collectr-results");
  var save=collectrEl("collectr-save");
  collectrPreview=preview;
  collectrPicks={};
  if(!preview || !preview.ok){
    note.textContent=(preview && preview.error) || "Matching failed.";
    box.innerHTML="";
    save.hidden=true;
    return;
  }
  collectrStoreLast(preview);
  var s=preview.summary || { read:0, auto:0, confirm:0, unmatched:0, sealed:{ read:0, auto:0, confirm:0, unmatched:0 } };
  var line=collectrCountsLine(s);
  if(preview.watchlist) line+=" " + preview.watchlist + " watchlist rows were left out. A watchlist is not a holding.";
  if(preview.truncated) line+=" Only the first rows were read. Split the file and run it again for the rest.";
  note.textContent=line + " " + (preview.note || "");
  var html="";
  var sl=s.sealed || { read:0, auto:0, confirm:0, unmatched:0 };
  html+="<p class=\\"muted\\">Sealed: " + esc(sl.read) + " read, " + esc(sl.auto) + " matched, " + esc(sl.confirm) + " need a pick, " + esc(sl.unmatched) + " not matched.</p>";
  var auto=preview.auto || [];
  if(auto.length){
    html+="<h3>Matched</h3>" + auto.slice(0,40).map(function(r){
      var h=r.holding || {};
      return "<p>" + esc(h.name || r.name) + (h.set ? " · " + esc(h.set) : "") + " · " + esc(r.kind) + " x " + esc(r.qty) + (r.condition ? " · " + esc(r.condition) : "") + (r.grade ? " · " + esc(r.grade) : "") + "</p>";
    }).join("") + (auto.length>40 ? "<p class=\\"muted\\">Showing first 40 matched lines.</p>" : "");
  }
  var conf=preview.confirm || [];
  if(conf.length){
    html+="<h3>Pick the one you own</h3>" + conf.map(function(r){
      var cands=(r.candidates || []).map(function(c){
        var art=c.image ? "<img class=\\"hit-photo\\" data-kind=\\"" + esc(c.kind) + "\\" src=\\"" + esc(c.image) + "\\" alt=\\"\\" width=\\"44\\" height=\\"62\\">" : "";
        return "<button type=\\"button\\" class=\\"cand\\" data-key=\\"" + esc(r.key) + "\\" data-sku=\\"" + esc(c.sku) + "\\" aria-pressed=\\"false\\">" + art + esc(c.name) + (c.set ? " · " + esc(c.set) : "") + (c.number ? " · " + esc(c.number) : "") + "</button>";
      }).join(" ");
      return "<div class=\\"collectr-confirm\\"><p>" + esc(r.name) + (r.set ? " · " + esc(r.set) : "") + (r.number ? " · " + esc(r.number) : "") + " x " + esc(r.qty) + (r.grade ? " · " + esc(r.grade) : "") + "</p><p class=\\"muted\\">" + esc(r.reason || "") + "</p><p>" + cands + " <button type=\\"button\\" class=\\"cand quiet\\" data-key=\\"" + esc(r.key) + "\\" data-sku=\\"\\" aria-pressed=\\"false\\">None of these</button></p></div>";
    }).join("");
  }
  var un=preview.unmatched || [];
  if(un.length){
    html+="<h3>Not matched</h3>" + un.map(function(r){
      return "<p>" + esc(r.name) + (r.set ? " · " + esc(r.set) : "") + (r.number ? " · " + esc(r.number) : "") + " <span class=\\"muted\\">" + esc(r.note || "") + "</span> " + collectrSearchLink(r.name) + "</p>";
    }).join("");
  }
  box.innerHTML=html;
  box.querySelectorAll("img.hit-photo").forEach(function(img){
    img.onerror=function(){
      if(typeof placeholderHtml === "function"){
        var hold=document.createElement("span");
        hold.innerHTML=placeholderHtml(img.getAttribute("data-kind") || "single");
        if(hold.firstChild) img.replaceWith(hold.firstChild); else img.remove();
      } else { img.remove(); }
    };
  });
  box.querySelectorAll("button.cand").forEach(function(btn){
    btn.onclick=function(){
      var key=btn.getAttribute("data-key");
      collectrPicks[key]=btn.getAttribute("data-sku") || "";
      box.querySelectorAll("button.cand[data-key=\\"" + key + "\\"]").forEach(function(b){ b.setAttribute("aria-pressed", b===btn ? "true" : "false"); });
      collectrSaveState();
    };
  });
  collectrSaveState();
}
function collectrSaveState(){
  var save=collectrEl("collectr-save");
  if(!save || !collectrPreview){ if(save) save.hidden=true; return; }
  var picked=Object.keys(collectrPicks).some(function(k){ return !!collectrPicks[k]; });
  save.hidden=!((collectrPreview.summary && collectrPreview.summary.auto>0) || picked);
}
var collectrUrlBtn=collectrEl("collectr-url-check");
if(collectrUrlBtn) collectrUrlBtn.onclick=function(){
  var note=collectrEl("collectr-url-note");
  var steps=collectrEl("collectr-steps");
  note.textContent="Checking the link.";
  fetch("/api/collection/collectr", { method:"POST", headers:{ "content-type":"application/json" }, body: JSON.stringify({ action:"url", url: collectrEl("collectr-url").value || "" }) })
    .then(function(r){ return r.json(); })
    .then(function(j){
      if(!j || !j.ok){ note.textContent=(j && j.error) || "That link did not check out."; steps.hidden=true; return; }
      note.textContent=j.line || "";
      steps.innerHTML=(j.steps || []).map(function(s){ return "<li>" + esc(s) + "</li>"; }).join("");
      steps.hidden=!(j.steps && j.steps.length);
    })
    .catch(function(){ note.textContent="The link check failed."; });
};
var collectrFile=collectrEl("collectr-file");
if(collectrFile) collectrFile.onchange=function(ev){
  var file=ev.target.files && ev.target.files[0];
  if(!file) return;
  var reader=new FileReader();
  reader.onload=function(){ collectrText=String(reader.result || ""); collectrEl("collectr-note").textContent="File loaded. Match it when ready."; };
  reader.readAsText(file);
};
var collectrPreviewBtn=collectrEl("collectr-preview");
if(collectrPreviewBtn) collectrPreviewBtn.onclick=function(){
  if(!collectrText){ collectrEl("collectr-note").textContent="Choose the export file first."; return; }
  collectrEl("collectr-note").textContent="Matching your items.";
  fetch("/api/collection/collectr", { method:"POST", headers:{ "content-type":"application/json" }, body: JSON.stringify({ action:"preview", text: collectrText }) })
    .then(function(r){ return r.json(); })
    .then(paintCollectr)
    .catch(function(){ paintCollectr({ ok:false, error:"Matching failed." }); });
};
var collectrSaveBtn=collectrEl("collectr-save");
if(collectrSaveBtn) collectrSaveBtn.onclick=function(){
  if(!collectrPreview) return;
  fetch("/api/collection/collectr", { method:"POST", headers:{ "content-type":"application/json" }, body: JSON.stringify({ action:"holdings", preview: collectrPreview, picks: collectrPicks }) })
    .then(function(r){ return r.json(); })
    .then(function(j){
      var rows=(j && j.holdings) || [];
      var note=collectrEl("collectr-note");
      if(!rows.length){ note.textContent="Nothing to save."; return; }
      signedIn().then(function(view){
        if(view && view.signedIn){
          fetch("/api/me", { method:"POST", headers:{ "content-type":"application/json" }, body: JSON.stringify({ action:"merge", rows: rows }) })
            .then(function(r){ return r.json(); })
            .then(function(me){
              note.textContent="Saved " + rows.length + " items to the account.";
              if(me && me.collection) paint(me.collection, me.summary || summarise(me.collection));
              collectrSaveBtn.hidden=true;
              paintCollectrLast();
            });
          return;
        }
        var local=localRows();
        var byId={};
        local.forEach(function(r){ byId[r.id]=r; });
        rows.forEach(function(r){ byId[r.id]=r; });
        var next=Object.keys(byId).map(function(k){ return byId[k]; });
        saveLocal(next);
        paint(next, summarise(next));
        note.textContent="Saved " + rows.length + " items in this browser.";
        collectrSaveBtn.hidden=true;
        paintCollectrLast();
      });
    })
    .catch(function(){ collectrEl("collectr-note").textContent="Save failed."; });
};
paintCollectrLast();
`;
}
