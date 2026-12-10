// Rows for the Feed view tabs (Facts, Movers, Reads, Quiet patterns, Releases, News).
//
// reads.json rows carry a `view` field once the nightly publish has stamped them
// (Catchem-data scripts/lib/read-views.mjs). Until a publish does, or if a file is old,
// the same kind-to-view table is applied here, so a tab is never empty only because a file
// is a night behind. Movers and Releases are not reads rows at all: their rows come from
// movers.json and releases.json. Counts are the number of rows drawn, never a constant.

const FACT_KINDS = new Set(["rotation", "year-range", "season", "year-ago", "pokemon", "release", "high", "backto"]);
const READ_KINDS = new Set(["breadth", "climb", "sealedchase", "setheat", "listings", "rarity-band", "artist-band", "release-cycle", "streak", "single", "turned", "sealed", "mixed", "deep"]);
const ROW_VIEWS = new Set(["facts", "reads", "patterns", "news", "learning"]);

function isRipRow(row) {
  const kind = String(row?.kind || "");
  const family = String(row?.family || "");
  const text = `${row?.headline || ""} ${row?.path || ""}`;
  return kind === "rip" || family === "rip" || /\brip value\b/i.test(text) || /\bodds\b/i.test(text);
}

// Same table as Catchem-data read-views.mjs viewOf. A rip row gets no view.
export function viewOf(row) {
  if (!row || isRipRow(row)) return "";
  if (row.kind === "learning" || row.readKind === "learning" || row.lesson === true) return "learning";
  const id = String(row.id || "");
  const kind = String(row.kind || row.readKind || "");
  const family = String(row.family || "");
  const pathway = String(row.pathway?.id || "");
  if (pathway === "quiet-high" || pathway === "quiet-climber") return "patterns";
  if (kind === "newsline") return "news";
  if (id.startsWith("deep-rotation-") || id.startsWith("deep-pokemon-")) return "facts";
  if (FACT_KINDS.has(kind) || family === "rotation" || family === "fact" || family === "calendar") return "facts";
  if (READ_KINDS.has(kind) || family === "deep" || family === "breadth" || family === "pattern" || family === "listings") return "reads";
  return "";
}

export function tagReads(reads) {
  const out = [];
  for (const row of Array.isArray(reads) ? reads : []) {
    if (!row || typeof row !== "object") continue;
    const stamped = ROW_VIEWS.has(row.view) ? row.view : viewOf(row);
    if (!stamped) continue;
    out.push(row.view === stamped ? row : { ...row, view: stamped });
  }
  return out;
}

const isDay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ""));

// movers.json keeps each history oldest first; the tile expects key 0 newest.
function sparkOf(hist) {
  return Array.isArray(hist) ? hist.filter((p) => Array.isArray(p) && Number.isFinite(Number(p[1]))).slice().reverse() : [];
}

export function moverRows(doc) {
  if (!doc || typeof doc !== "object") return [];
  const asOf = isDay(doc.asOf) ? doc.asOf : "";
  const seen = new Set();
  const out = [];
  for (const key of ["singlesRising", "singlesFalling", "sealedRising", "sealedFalling"]) {
    for (const m of Array.isArray(doc[key]) ? doc[key] : []) {
      if (!m || !m.id || !m.name || seen.has(m.id)) continue;
      const price = Number(m.price);
      const pct = Number(m.changePct);
      const days = Number(m.windowDays);
      if (!(price > 0) || !Number.isFinite(pct) || !(days > 0)) continue;
      seen.add(m.id);
      out.push({
        id: String(m.id),
        view: "movers",
        name: String(m.name),
        set: m.set ? String(m.set) : "",
        image: m.image ? String(m.image) : "",
        href: typeof m.href === "string" && m.href.startsWith("/") ? m.href : "",
        price,
        priceAsOf: asOf,
        source: "TCGplayer market",
        changePct: pct,
        windowDays: days,
        spark: sparkOf(m.hist),
      });
    }
  }
  // Biggest move first, whichever way it went.
  return out.sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct));
}

export function releaseRows(doc) {
  const list = doc && Array.isArray(doc.releases) ? doc.releases : [];
  const out = [];
  for (const r of list) {
    if (!r || !r.name || !isDay(r.date)) continue;
    const price = Number(r.market?.price);
    out.push({
      id: "release-" + String(r.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + r.date,
      view: "releases",
      name: String(r.name),
      date: r.date,
      ...(price > 0 ? { price, priceAsOf: isDay(r.market?.date) ? r.market.date : "" } : {}),
      ...(r.market?.id ? { href: "/p/" + String(r.market.id) } : {}),
    });
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

// One list of tagged rows plus the views object the switcher prints.
export function buildFeedViews({ reads, movers, releases, asOf } = {}) {
  const rows = [...tagReads(reads), ...moverRows(movers), ...releaseRows(releases)];
  const day = isDay(asOf) ? asOf : "";
  const views = {};
  for (const id of ["facts", "movers", "reads", "learning", "patterns", "releases", "news"]) {
    const count = rows.filter((r) => r.view === id).length;
    views[id] = { count, asOf: day, ship: count > 0 };
  }
  views.top = { count: rows.length, asOf: day, ship: true };
  return { rows, views };
}
