// Collection add search. Same catalogue Explore already pages, 25 hits at a time.
// Pictures use the sealed cutout, then the same official source as /c/ and /p/.
import { exploreView, loadExploreRows } from "./explorer.mjs";
import { loadJson } from "./data.mjs";
import { officialSrc, sealedCutoutSrc, noPublicCardPhoto } from "./catalogue-image.mjs";

function clean(s) {
  return String(s ?? "").replace(/\s*[\u2013\u2014]\s*/g, " - ").replace(/\s+/g, " ").trim();
}

function idOf(row) {
  const href = String(row && row.href || "");
  const m = href.match(/^\/(?:c|p)\/([^/?#]+)/);
  if (!m) return "";
  try { return decodeURIComponent(m[1]); } catch { return m[1]; }
}

export async function searchCollectionCatalogue(query = {}, fetchImpl = fetch) {
  const q = clean(query.q).slice(0, 80);
  const kind = query.kind === "single" || query.kind === "sealed" ? query.kind : "";
  const setName = clean(query.set).slice(0, 80);
  let page = Number(query.page);
  if (!Number.isFinite(page) || page < 1) page = 1;
  page = Math.floor(page);
  if (q.replace(/[^a-z0-9]+/gi, "").length < 2) {
    return { q, kind: kind || "all", set: setName, page: 1, pages: 1, total: 0, sets: [], hits: [] };
  }
  const loaded = await loadExploreRows(fetchImpl, { q, kind: "" });
  let products = (Array.isArray(loaded) ? loaded : []).filter((row) => row && (row.kind === "single" || row.kind === "sealed"));
  if (kind) products = products.filter((row) => row.kind === kind);
  const seen = new Set();
  const sets = [];
  for (const row of products) {
    const name = clean(row.detail);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    sets.push(name);
  }
  sets.sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));
  const narrowed = setName ? products.filter((row) => clean(row.detail) === setName) : products;
  const view = exploreView(narrowed, { q, page, kind: "" });
  const [imagesDoc, cuts] = await Promise.all([
    loadJson("catalogue-images.json", fetchImpl).catch(() => null),
    loadJson("sealed-cutouts.json", fetchImpl).catch(() => null),
  ]);
  const images = imagesDoc && imagesDoc.images && typeof imagesDoc.images === "object" && !Array.isArray(imagesDoc.images) ? imagesDoc.images : {};
  const hits = view.rows.map((row) => {
    const id = idOf(row);
    const shaped = { id, sku: id, kind: row.kind, name: row.name };
    const cut = row.kind === "sealed" ? sealedCutoutSrc(shaped, cuts) : null;
    const pic = cut && cut.src ? cut : officialSrc(shaped, images);
    let src = pic && pic.src ? String(pic.src) : "";
    const proxy = src.match(/\/api\/card-img\?pid=(\d+)/);
    if (proxy && noPublicCardPhoto(proxy[1])) src = "";
    const price = Number(row.price);
    return {
      id,
      name: row.name,
      set: row.detail || "",
      num: row.num || "",
      kind: row.kind,
      price: price > 0 ? price : null,
      source: row.source || "",
      date: row.date || "",
      href: row.href || "",
      image: src,
      placeholder: !src,
    };
  });
  return { q, kind: kind || "all", set: setName, page: view.page, pages: view.pages, total: view.total, sets, hits };
}
