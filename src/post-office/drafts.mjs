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
    views: Number.isFinite(Number(draft?.views)) ? Number(draft.views) : null,
    likes: Number.isFinite(Number(draft?.likes)) ? Number(draft.likes) : null,
    reposts: Number.isFinite(Number(draft?.reposts)) ? Number(draft.reposts) : null,
    replies: Number.isFinite(Number(draft?.replies)) ? Number(draft.replies) : null,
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
