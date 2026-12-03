// Drafts live in this browser. Export is the way a cleared browser gets them back.
export const DRAFT_KEY = "catchem-po-drafts";

export function memoryStore(seed = {}) {
  const box = { ...seed };
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(box, key) ? box[key] : null;
    },
    setItem(key, value) {
      box[key] = String(value);
    },
  };
}

function read(store) {
  try {
    const raw = store.getItem(DRAFT_KEY);
    if (!raw) return [];
    const doc = JSON.parse(raw);
    return Array.isArray(doc?.drafts) ? doc.drafts : [];
  } catch {
    return [];
  }
}

function write(store, drafts) {
  store.setItem(DRAFT_KEY, JSON.stringify({ drafts }));
}

function numOrNull(value) {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function saveDraft(store, draft) {
  const rows = read(store);
  const id = String(draft?.id || ("d" + Date.now()));
  const next = {
    id,
    at: draft?.at || new Date().toISOString(),
    card: String(draft?.card || ""),
    cardId: String(draft?.cardId || ""),
    template: String(draft?.template || ""),
    status: draft?.status || "Draft",
    text: String(draft?.text || ""),
    postUrl: String(draft?.postUrl || ""),
    views: numOrNull(draft?.views),
    likes: numOrNull(draft?.likes),
    reposts: numOrNull(draft?.reposts),
    replies: numOrNull(draft?.replies),
  };
  const at = rows.findIndex((row) => row.id === id);
  if (at >= 0) rows[at] = { ...rows[at], ...next };
  else rows.unshift(next);
  write(store, rows);
  return next;
}

export function listDrafts(store) {
  return read(store);
}

export function recentDrafts(store, n = 3) {
  return read(store).slice().sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, n);
}

export function exportDrafts(store) {
  return JSON.stringify({ drafts: read(store) });
}

export function importDrafts(store, json) {
  const doc = typeof json === "string" ? JSON.parse(json) : json;
  const incoming = Array.isArray(doc?.drafts) ? doc.drafts : [];
  const rows = read(store);
  for (const row of incoming) {
    if (!row || !row.id) continue;
    const at = rows.findIndex((item) => item.id === row.id);
    if (at >= 0) rows[at] = row;
    else rows.push(row);
  }
  write(store, rows);
  return read(store);
}

export function setStatus(store, id, status, extra = {}) {
  const rows = read(store);
  const at = rows.findIndex((row) => row.id === id);
  if (at < 0) return null;
  rows[at] = { ...rows[at], ...extra, status };
  write(store, rows);
  return rows[at];
}

export function recordResult(store, id, fields = {}) {
  const extra = {};
  if ("postUrl" in fields) extra.postUrl = String(fields.postUrl || "");
  for (const key of ["views", "likes", "reposts", "replies"]) {
    if (!(key in fields)) continue;
    extra[key] = numOrNull(fields[key]);
  }
  return setStatus(store, id, fields.status || "Posted", extra);
}

export function medianNumber(nums) {
  const xs = (Array.isArray(nums) ? nums : []).filter((n) => Number.isFinite(n)).slice().sort((a, b) => a - b);
  if (!xs.length) return null;
  const mid = Math.floor(xs.length / 2);
  if (xs.length % 2) return xs[mid];
  return (xs[mid - 1] + xs[mid]) / 2;
}

export function templateSummary(drafts) {
  const rows = Array.isArray(drafts) ? drafts : [];
  const buckets = new Map();
  for (const row of rows) {
    const views = numOrNull(row?.views);
    const template = String(row?.template || "");
    if (views == null || !template) continue;
    if (!buckets.has(template)) buckets.set(template, []);
    buckets.get(template).push(views);
  }
  return [...buckets.entries()].map(([template, views]) => ({
    template,
    medianViews: medianNumber(views),
    count: views.length,
  }));
}

export function summaryClientJs() {
  return medianNumber.toString() + "\n" + numOrNull.toString() + "\n" + templateSummary.toString();
}
