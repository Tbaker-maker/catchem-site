// Shared Feed picks. Pure: no KV, no env, no Node-only APIs.
// The Feed and the weekly letter both import this model.

export const PICKS_VERSION = 1;
export const VIEW_IDS = ["facts", "movers", "reads", "patterns", "releases", "news"];
export const VIEW_LEVELS = ["less", "normal", "more", "off"];
export const ERA_CODES = ["SV", "SWSH", "SM", "ME", "XY", "BW", "HGSS", "DP", "EX", "WOTC"];
export const PRODUCTS = ["both", "sealed", "single"];
export const PRICE_BANDS = ["u25", "25-100", "100-500", "500+"];
export const DIRECTIONS = ["either", "up", "down"];
export const PATTERN_IDS = ["quiet-high", "quiet-climber"];
export const SET_CAP = 25;

const ERA_FROM_NAME = {
  "scarlet and violet": "SV",
  "sword and shield": "SWSH",
  "sun and moon": "SM",
  "mega evolution": "ME",
};

const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
const SLUG = /^[a-z0-9-]+$/;

export function defaultPicks() {
  const views = {};
  for (const id of VIEW_IDS) views[id] = "normal";
  return {
    v: PICKS_VERSION,
    updatedAt: "",
    views,
    product: "both",
    eras: [],
    sets: [],
    priceBands: [],
    direction: "either",
    patterns: PATTERN_IDS.slice(),
    letter: { usePicks: true },
  };
}

function cleanTime(value) {
  const text = String(value || "");
  return TIME.test(text) ? text : "";
}

function cleanSets(value) {
  const parts = Array.isArray(value) ? value : [];
  const out = [];
  for (const part of parts) {
    const slug = String(part || "").trim().toLowerCase();
    if (!slug || slug.length > 80 || !SLUG.test(slug) || out.includes(slug)) continue;
    out.push(slug);
    if (out.length >= SET_CAP) break;
  }
  return out;
}

function cleanEnumList(value, allowed, cap = SET_CAP) {
  const parts = Array.isArray(value) ? value : [];
  const out = [];
  for (const id of allowed) {
    if (parts.includes(id) && !out.includes(id)) out.push(id);
    if (out.length >= cap) break;
  }
  return out;
}

export function normalizePicks(raw) {
  try {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return defaultPicks();
    const views = {};
    const given = raw.views && typeof raw.views === "object" && !Array.isArray(raw.views) ? raw.views : {};
    for (const id of VIEW_IDS) views[id] = VIEW_LEVELS.includes(given[id]) ? given[id] : "normal";
    const use = raw.letter && typeof raw.letter === "object" ? raw.letter.usePicks : undefined;
    return {
      v: PICKS_VERSION,
      updatedAt: cleanTime(raw.updatedAt),
      views,
      product: PRODUCTS.includes(raw.product) ? raw.product : "both",
      eras: cleanEnumList(raw.eras, ERA_CODES),
      sets: cleanSets(raw.sets),
      priceBands: cleanEnumList(raw.priceBands, PRICE_BANDS),
      direction: DIRECTIONS.includes(raw.direction) ? raw.direction : "either",
      patterns: Array.isArray(raw.patterns) ? cleanEnumList(raw.patterns, PATTERN_IDS) : PATTERN_IDS.slice(),
      letter: { usePicks: use === false ? false : true },
    };
  } catch {
    return defaultPicks();
  }
}

function rawList(obj, key) {
  return obj && Array.isArray(obj[key]) ? obj[key] : [];
}

function unionList(left, right, allowed) {
  const out = [];
  for (const item of [...left, ...right]) {
    if (allowed && !allowed.includes(item)) continue;
    if (out.includes(item)) continue;
    out.push(item);
    if (out.length >= SET_CAP) break;
  }
  return out;
}

function timeOf(value) {
  const n = Date.parse(cleanTime(value));
  return Number.isFinite(n) ? n : 0;
}

function unset(value) {
  return value == null || value === "";
}

export function mergePicks(server, draft) {
  try {
    const next = normalizePicks(draft);
    if (!server || typeof server !== "object" || Array.isArray(server)) return next;
    const prior = normalizePicks(server);
    const draftNewer = timeOf(draft.updatedAt) > timeOf(server.updatedAt);
    const sets = unionList(cleanSets(rawList(server, "sets")), cleanSets(rawList(draft, "sets")));
    const eras = unionList(cleanEnumList(rawList(server, "eras"), ERA_CODES), cleanEnumList(rawList(draft, "eras"), ERA_CODES), ERA_CODES);
    const priceBands = unionList(
      cleanEnumList(rawList(server, "priceBands"), PRICE_BANDS),
      cleanEnumList(rawList(draft, "priceBands"), PRICE_BANDS),
      PRICE_BANDS,
    );
    const serverPatterns = Array.isArray(server.patterns) ? cleanEnumList(server.patterns, PATTERN_IDS) : [];
    const draftPatterns = Array.isArray(draft.patterns) ? cleanEnumList(draft.patterns, PATTERN_IDS) : PATTERN_IDS.slice();
    const patterns = unionList(serverPatterns, draftPatterns, PATTERN_IDS);
    const views = {};
    const serverViews = server.views && typeof server.views === "object" ? server.views : {};
    for (const id of VIEW_IDS) {
      views[id] = unset(serverViews[id]) || draftNewer ? next.views[id] : prior.views[id];
    }
    const letterUnset = !server.letter || typeof server.letter !== "object" || unset(server.letter.usePicks);
    return normalizePicks({
      v: PICKS_VERSION,
      updatedAt: draftNewer ? next.updatedAt || prior.updatedAt : prior.updatedAt || next.updatedAt,
      views,
      product: unset(server.product) || draftNewer ? next.product : prior.product,
      eras,
      sets,
      priceBands,
      direction: unset(server.direction) || draftNewer ? next.direction : prior.direction,
      patterns,
      letter: { usePicks: letterUnset || draftNewer ? next.letter.usePicks : prior.letter.usePicks },
    });
  } catch {
    return defaultPicks();
  }
}

function pointsFromPicks(picks) {
  const points = [];
  if (picks.views.facts !== "off") points.push("top");
  if (picks.views.movers !== "off") {
    if (picks.direction !== "down") points.push("up");
    if (picks.direction !== "up") points.push("down");
  }
  if (picks.views.reads !== "off") points.push("listings");
  if (picks.views.patterns !== "off" && picks.patterns.length) points.push("pattern");
  if (picks.sets.length) points.push("sets");
  if (picks.eras.includes("WOTC")) points.push("vintage");
  if (picks.views.releases !== "off") points.push("rotation");
  if (picks.views.news !== "off") points.push("news");
  return points;
}

// Fills sets, eras, sealed or singles, product, and points.
// Does not set frequency, channels, email, length, or deep, and does not trim.
export function picksToPlan(picks) {
  try {
    const row = normalizePicks(picks);
    const product = row.product === "sealed" ? "sealed" : row.product === "single" ? "singles" : "both";
    return {
      sets: row.sets.slice(),
      eras: row.eras.slice(),
      sealed: row.product === "sealed" || row.product === "both",
      singles: row.product === "single" || row.product === "both",
      product,
      points: pointsFromPicks(row),
    };
  } catch {
    return { sets: [], eras: [], sealed: true, singles: true, product: "both", points: [] };
  }
}

function eraCode(value) {
  const text = String(value || "").trim();
  if (ERA_CODES.includes(text)) return text;
  return ERA_FROM_NAME[text.toLowerCase()] || "";
}

function productFromPlan(plan) {
  const product = String(plan?.product || "");
  if (product === "both") return "both";
  if (product === "sealed") return "sealed";
  if (product === "single" || product === "singles") return "single";
  if (plan?.sealed === true && plan?.singles === true) return "both";
  if (plan?.sealed === true) return "sealed";
  if (plan?.singles === true) return "single";
  return "both";
}

export function planToPicks(plan) {
  try {
    if (!plan || typeof plan !== "object" || Array.isArray(plan)) return defaultPicks();
    const eras = [];
    for (const part of Array.isArray(plan.eras) ? plan.eras : []) {
      const code = eraCode(part);
      if (code && !eras.includes(code)) eras.push(code);
    }
    return normalizePicks({
      updatedAt: plan.updatedAt || plan.savedAt || "",
      product: productFromPlan(plan),
      eras,
      sets: plan.sets,
      letter: { usePicks: true },
    });
  } catch {
    return defaultPicks();
  }
}
