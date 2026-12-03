// /destruction. Packs ripped stays an estimate. Loss is stated before the price.
// Days of stock is not a rank on this page.
import { renderRankedTable } from "./ranked-table.mjs";

const VIEWS = [
  ["chase", "By chase card"],
  ["product", "By product"],
  ["set", "By set"],
  ["rip", "Rip value"],
  ["listings", "Listings counted"],
];

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&" + "amp;")
    .replace(/</g, "&" + "lt;")
    .replace(/>/g, "&" + "gt;")
    .replace(/"/g, "&" + "quot;");
}

export function ripRankRows(doc) {
  const list = Array.isArray(doc && doc.ranking) ? doc.ranking : [];
  const out = [];
  for (const row of list) {
    const ev = Number(row && row.ev);
    const price = Number(row && row.price);
    const contents = Number(row && row.contentsEV);
    if (!row || !row.id || !(ev < 0) || !(price > 0)) continue;
    out.push({
      id: String(row.id),
      href: "/p/" + encodeURIComponent(String(row.id)),
      cells: {
        name: String(row.name || row.id),
        loss: "Loss $" + Math.abs(ev).toFixed(2),
        price: "$" + price.toFixed(2),
        contents: Number.isFinite(contents) ? "$" + contents.toFixed(2) : "",
      },
      sort: { name: String(row.name || ""), loss: Math.abs(ev), price, contents: Number.isFinite(contents) ? contents : 0 },
    });
  }
  return out;
}

function packRows(doc) {
  return (Array.isArray(doc && doc.rows) ? doc.rows : []).map((row) => ({
    id: String(row.id || ""),
    href: row.id ? "/c/" + encodeURIComponent(String(row.id)) : "",
    cells: {
      name: String(row.name || row.id || ""),
      estimate: String(row.estimate || ""),
      window: String(row.window || ""),
    },
    sort: { name: String(row.name || ""), estimate: Number(row.estimateMid) || 0, window: String(row.window || "") },
  }));
}

function unranked(doc) {
  return (Array.isArray(doc && doc.unranked) ? doc.unranked : []).map((row) => ({
    id: String(row.id || ""),
    cells: { name: String(row.name || row.id || "") },
    reason: String(row.reason || "not published: no reason on file"),
  }));
}

export function renderDestruction(doc, opts = {}) {
  const view = VIEWS.some((pair) => pair[0] === opts.view) ? opts.view : "chase";
  const file = doc && typeof doc === "object" ? doc : null;
  const reason = file && file.reason ? String(file.reason) : "not published: packs ripped file is not on this page";
  const source = file && file.source ? String(file.source) : "Source: PkmnPrices (GemRate)";
  const method = file && file.method ? String(file.method) : "Packs ripped is an estimate.";
  const nav = VIEWS.map(([id, label]) => `<a href="/destruction?v=${id}">${esc(label)}</a>`).join("");
  const windows = file && file.windows && typeof file.windows === "object" ? file.windows : {};
  const windowHtml = ["all", "30d", "7d", "1d", "90d"].map((key) => {
    const row = windows[key] || {};
    const line = row.published ? key + " is published" : String(row.reason || "not published: " + key + " is not on file");
    return `<li>${esc(line)}</li>`;
  }).join("");
  let table;
  if (view === "rip") {
    const rows = ripRankRows(opts.rip);
    table = renderRankedTable({
      id: "rip-value",
      title: "Rip value",
      caption: rows.length ? "Loss is stated first. Every product here is a loss on the estimate. This is not a recommendation to open." : "not published: rip value rank is not on this page",
      columns: [
        { key: "name", label: "Product" },
        { key: "loss", label: "Loss", numeric: true },
        { key: "price", label: "Price", numeric: true },
        { key: "contents", label: "Contents estimate", numeric: true },
      ],
      rows,
      sort: "loss",
      dir: "desc",
      page: Number(opts.page) || 1,
      pageSize: 25,
      href: (q) => "/destruction?v=rip&sort=" + q.sort + "&dir=" + q.dir + "&page=" + q.page,
    });
  } else if (view === "listings") {
    table = renderRankedTable({
      id: "listings",
      title: "Listings counted",
      caption: "not published: a listings rank is not on this file",
      columns: [{ key: "name", label: "Name" }, { key: "count", label: "Listings counted", numeric: true }],
      rows: [],
      sort: "count",
      dir: "desc",
    });
  } else {
    const rows = view === "chase" ? packRows(file) : [];
    const left = view === "chase" ? unranked(file) : [];
    const title = view === "set" ? "By set" : view === "product" ? "By product" : "By chase card";
    const caption = rows.length ? method : (view === "chase" ? reason : "not published: " + title.toLowerCase() + " needs a published packs ripped row");
    table = renderRankedTable({
      id: "packs-" + view,
      title,
      caption,
      columns: [
        { key: "name", label: "Name" },
        { key: "estimate", label: "Estimate range" },
        { key: "window", label: "Window" },
      ],
      rows,
      unranked: left,
      sort: "estimate",
      dir: "desc",
      page: Number(opts.page) || 1,
      pageSize: 25,
      href: (q) => "/destruction?v=" + view + "&sort=" + q.sort + "&dir=" + q.dir + "&page=" + q.page,
    });
  }
  return `<nav class="rk-sort" aria-label="Packs ripped views">${nav}</nav>
<p class="rk-note">${esc(source)}</p>
<p class="rk-note">${esc(method)}</p>
<ul>${windowHtml}</ul>
${table}
<p class="rk-note">Days of stock is not on this page.</p>
<p class="rk-note">A take is our read of the numbers, not advice.</p>`;
}
