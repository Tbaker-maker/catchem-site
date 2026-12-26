// Shared ranked table. Sort and page are links, so the HTML is the ranking.
// Rows that are not ranked sit under the table with the reason they were left out.
// Under 768 the same rows stack. From 768 they are a wrapping table. No sideways scroll.

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&" + "amp;")
    .replace(/</g, "&" + "lt;")
    .replace(/>/g, "&" + "gt;")
    .replace(/"/g, "&" + "quot;");
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function sortValue(row, col) {
  const raw = row && row.sort && Object.prototype.hasOwnProperty.call(row.sort, col.key) ? row.sort[col.key] : (row && row.cells ? row.cells[col.key] : "");
  if (col.numeric) return num(raw);
  return String(raw ?? "").toLowerCase();
}

function compareRows(a, b, col, dir) {
  const av = sortValue(a, col);
  const bv = sortValue(b, col);
  const aMissing = col.numeric ? av == null : av === "";
  const bMissing = col.numeric ? bv == null : bv === "";
  if (aMissing && bMissing) return String(a.id || "").localeCompare(String(b.id || ""));
  if (aMissing) return 1;
  if (bMissing) return -1;
  let cmp = 0;
  if (col.numeric) cmp = av - bv;
  else cmp = av < bv ? -1 : av > bv ? 1 : 0;
  if (cmp === 0) cmp = String(a.id || "").localeCompare(String(b.id || ""));
  return dir === "asc" ? cmp : -cmp;
}

export function rankRows(cfg) {
  const columns = Array.isArray(cfg && cfg.columns) ? cfg.columns : [];
  const key = columns.some((c) => c && c.key === cfg.sort) ? cfg.sort : (columns[0] && columns[0].key) || "";
  const col = columns.find((c) => c && c.key === key) || { key, numeric: false };
  const dir = cfg && cfg.dir === "asc" ? "asc" : "desc";
  const pageSize = Math.max(1, Math.round(Number(cfg && cfg.pageSize) || 25));
  const ranked = (Array.isArray(cfg && cfg.rows) ? cfg.rows : []).filter(Boolean).slice().sort((a, b) => compareRows(a, b, col, dir));
  const pages = Math.max(1, Math.ceil(ranked.length / pageSize) || 1);
  const page = Math.min(pages, Math.max(1, Math.round(Number(cfg && cfg.page) || 1)));
  const start = (page - 1) * pageSize;
  const slice = ranked.slice(start, start + pageSize).map((row, i) => ({ row, rank: start + i + 1 }));
  const unranked = (Array.isArray(cfg && cfg.unranked) ? cfg.unranked : []).filter(Boolean);
  return { columns, key, col, dir, pageSize, page, pages, ranked, slice, unranked };
}

const CSS = `<style>
.rk{min-width:0;max-width:100%;color:inherit}
.rk-sort,.rk-page{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}
.rk-sort a,.rk-page a,.rk-table th a{min-height:44px;box-sizing:border-box;display:inline-flex;align-items:center;padding:8px 12px;border-radius:12px;border:1px solid var(--line, #d7d3cb);color:inherit;text-decoration:none;font:600 14px/1.3 var(--sans, sans-serif);overflow-wrap:anywhere}
.rk-sort a[aria-current="true"]{border-color:var(--accent, #8a6a12)}
.rk-page span{font:600 14px/1.3 var(--sans, sans-serif)}
.rk-note,.rk-reason{margin:0;overflow-wrap:anywhere}
.rk-unranked{margin:16px 0 0}
.rk-unranked h3{margin:0 0 8px;font:600 16px/1.3 var(--sans, sans-serif)}
.rk-unranked ul{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.rk-unranked li{padding:12px;border-radius:16px;border:1px solid var(--line, #d7d3cb);background:var(--panel, transparent);min-width:0}
.rk-table-wrap{display:none;max-width:100%;overflow:visible}
.rk-table{width:100%;border-collapse:collapse;table-layout:fixed}
.rk-table th,.rk-table td{text-align:left;vertical-align:top;padding:8px 10px;border-bottom:1px solid var(--line, #d7d3cb);overflow-wrap:anywhere;word-break:break-word;white-space:normal}
.rk-cards{display:grid;gap:10px}
.rk-card{min-width:0;padding:12px;border-radius:16px;border:1px solid var(--line, #d7d3cb);background:var(--panel, transparent)}
.rk-card a{min-height:44px;display:inline-flex;align-items:center;color:inherit;overflow-wrap:anywhere}
.rk-card dl{display:grid;gap:6px;margin:8px 0 0}
.rk-card dt{font:600 12px/1.2 var(--sans, sans-serif);color:var(--dim, #5c584f)}
.rk-card dd{margin:2px 0 0;overflow-wrap:anywhere}
.rk-rank{margin:0;font:600 12px/1.2 var(--sans, sans-serif);color:var(--dim, #5c584f)}
@media (min-width:768px){
  .rk-cards{display:none}
  .rk-table-wrap{display:block}
}
</style>`;

function hrefFor(cfg, query) {
  if (typeof cfg.href === "function") return cfg.href(query);
  const params = new URLSearchParams();
  Object.keys(query).forEach((k) => { if (query[k] != null && query[k] !== "") params.set(k, String(query[k])); });
  return "?" + params.toString();
}

function dirWord(col, dir) {
  if (col && col.numeric) return dir === "asc" ? "low to high" : "high to low";
  return dir === "asc" ? "A to Z" : "Z to A";
}

function nextDir(active, dir, col) {
  if (!active) return col && col.numeric ? "desc" : "asc";
  return dir === "asc" ? "desc" : "asc";
}

function cellText(row, key) {
  const cells = row && row.cells && typeof row.cells === "object" ? row.cells : {};
  return cells[key] == null ? "" : String(cells[key]);
}

export function renderRankedTable(cfg) {
  const state = rankRows(cfg || {});
  const title = cfg && cfg.title ? String(cfg.title) : "";
  const caption = cfg && cfg.caption ? String(cfg.caption) : "";
  const id = esc(cfg && cfg.id ? cfg.id : "ranked");
  const sortLinks = state.columns.map((col) => {
    const active = col.key === state.key;
    const dir = nextDir(active, state.dir, col);
    const label = col.label + (active ? ", " + dirWord(col, state.dir) : "");
    const href = hrefFor(cfg, { sort: col.key, dir: active ? dir : nextDir(false, state.dir, col), page: 1 });
    return `<a href="${esc(href)}"${active ? ' aria-current="true"' : ""}>${esc(label)}</a>`;
  }).join("");
  const pageLinks = [];
  if (state.pages > 1 && state.page > 1) {
    pageLinks.push(`<a href="${esc(hrefFor(cfg, { sort: state.key, dir: state.dir, page: state.page - 1 }))}">Previous</a>`);
  }
  pageLinks.push(`<span>Page ${state.page} of ${state.pages}</span>`);
  if (state.pages > 1 && state.page < state.pages) {
    pageLinks.push(`<a href="${esc(hrefFor(cfg, { sort: state.key, dir: state.dir, page: state.page + 1 }))}">Next</a>`);
  }
  const head = state.columns.map((col) => {
    const active = col.key === state.key;
    const dir = nextDir(active, state.dir, col);
    const href = hrefFor(cfg, { sort: col.key, dir: active ? dir : nextDir(false, state.dir, col), page: 1 });
    const aria = active ? ` aria-sort="${state.dir === "asc" ? "ascending" : "descending"}"` : "";
    return `<th${aria}><a href="${esc(href)}">${esc(col.label)}</a></th>`;
  }).join("");
  const body = state.slice.map(({ row, rank }) => {
    const tds = state.columns.map((col, i) => {
      const text = cellText(row, col.key);
      if (i === 0 && row.href) return `<td><a href="${esc(row.href)}">${esc(text)}</a></td>`;
      return `<td>${esc(text)}</td>`;
    }).join("");
    return `<tr><td class="rk-rank">${rank}</td>${tds}</tr>`;
  }).join("");
  const cards = state.slice.map(({ row, rank }) => {
    const nameCol = state.columns[0];
    const name = nameCol ? cellText(row, nameCol.key) : "";
    const nameHtml = row.href ? `<a href="${esc(row.href)}">${esc(name)}</a>` : esc(name);
    const facts = state.columns.slice(1).map((col) => `<div><dt>${esc(col.label)}</dt><dd>${esc(cellText(row, col.key))}</dd></div>`).join("");
    return `<article class="rk-card"><p class="rk-rank">Rank ${rank}</p>${nameHtml}<dl>${facts}</dl></article>`;
  }).join("");
  const unranked = state.unranked.map((row) => {
    const name = cellText(row, state.columns[0] ? state.columns[0].key : "name") || String(row.id || "");
    const reason = String(row.reason || "not ranked: no reason on file");
    return `<li><p class="rk-note">${esc(name)}</p><p class="rk-reason">${esc(reason)}</p></li>`;
  }).join("");
  const empty = state.ranked.length ? "" : `<p class="rk-note">Nothing is ranked in this table.</p>`;
  return `${CSS}<section class="rk" id="${id}" data-ranked="${esc(state.ranked.length)}" data-page="${state.page}">
${title ? `<h2>${esc(title)}</h2>` : ""}
${caption ? `<p class="rk-note">${esc(caption)}</p>` : ""}
<nav class="rk-sort" aria-label="Sort">${sortLinks}</nav>
<nav class="rk-page" aria-label="Pages">${pageLinks.join("")}</nav>
${empty}
<div class="rk-cards">${cards}</div>
<div class="rk-table-wrap"><table class="rk-table"><thead><tr><th>Rank</th>${head}</tr></thead><tbody>${body}</tbody></table></div>
${unranked ? `<section class="rk-unranked"><h3>Not ranked</h3><ul>${unranked}</ul></section>` : ""}
</section>`;
}
