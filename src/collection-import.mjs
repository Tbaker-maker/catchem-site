// Collection CSV import. Preview before save. Fill setSlug from catalogue when missing.
// A value column is the user's own import. It is not a public price.
// Copy rules: no em/en dashes, listings counted, no NM on sealed, no advice.
import { gapMath, money, pctText, shortDate } from "./price-check.mjs";

const CONDITIONS = ["NM", "LP", "MP", "HP", "DMG"];

export const CSV_TEMPLATE_HEADERS = ["id", "name", "set", "qty", "condition", "kind", "value", "value_date", "note"];

// Two clearly marked example rows. Importer accepts them when they match the catalogue.
export const CSV_TEMPLATE_ROWS = [
  ["tcgcsv-1", "Alpha", "Demo Set", "1", "NM", "single", "", "", "example"],
  ["tcgcsv-9", "Box", "Demo Set", "1", "", "sealed", "", "", "example"],
];

export function csvTemplateText() {
  const lines = [CSV_TEMPLATE_HEADERS.join(",")];
  for (const row of CSV_TEMPLATE_ROWS) {
    lines.push(row.map((cell) => {
      const s = String(cell ?? "");
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    }).join(","));
  }
  return lines.join("\n") + "\n";
}

export function isExampleRow(mapped, headers, cells) {
  const noteIdx = headers.indexOf("note");
  if (noteIdx >= 0 && /^example$/i.test(String(cells[noteIdx] ?? "").trim())) return true;
  const name = String(mapped?.name || "").trim();
  if (/^\[example\]/i.test(name) || /^example\b/i.test(name)) return true;
  return false;
}

function cleanMoney(raw) {
  const text = String(raw ?? "").trim();
  if (!text) return { empty: true, price: null };
  const n = Number(text.replace(/[$,]/g, ""));
  if (!Number.isFinite(n) || n <= 0) return { empty: false, price: null };
  return { empty: false, price: Math.round(n * 100) / 100 };
}

function dayOk(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || "").slice(0, 10));
}

export function importLine(catchPrice, importValue, importDate) {
  const price = cleanMoney(importValue);
  if (price.empty || price.price == null) return "";
  const when = shortDate(String(importDate || "").slice(0, 10));
  const bits = [`Your import, ${money(price.price)}${when ? `, dated ${when}` : ""}.`];
  const base = Number(catchPrice);
  if (base > 0) {
    const math = gapMath(base, price.price);
    if (math.gapPct === 0) bits.push("Your import matches our price.");
    else bits.push(`Your import is ${pctText(math.gapPct)} ${math.gapPct > 0 ? "above" : "under"} our price.`);
  }
  return bits.join(" ");
}

export function stripImportFields(row) {
  if (!row || typeof row !== "object") return row;
  const copy = { ...row };
  delete copy.importValue;
  delete copy.importDate;
  delete copy.importLine;
  return copy;
}

export function validSku(value) {
  const id = String(value || "").trim();
  return /^tcgcsv-\d+$/.test(id) ? id : "";
}

export function parseCsv(text) {
  const raw = String(text || "").replace(/^\uFEFF/, "");
  if (!raw.trim()) return { headers: [], rows: [], error: "CSV is empty." };
  const lines = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    const next = raw[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cur += '"';
        i++;
        continue;
      }
      if (ch === '"') {
        inQuotes = false;
        continue;
      }
      cur += ch;
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === "," ) {
      lines.push(cur);
      cur = "";
      // accumulate fields into row buffer via parallel arrays below
      continue;
    }
    if (ch === "\n" || (ch === "\r" && next === "\n") || ch === "\r") {
      lines.push(cur);
      cur = "";
      if (ch === "\r" && next === "\n") i++;
      lines.push("\n");
      continue;
    }
    cur += ch;
  }
  lines.push(cur);

  const rows = [];
  let row = [];
  for (const cell of lines) {
    if (cell === "\n") {
      rows.push(row);
      row = [];
      continue;
    }
    row.push(cell);
  }
  if (row.length && row.some((c) => String(c).trim())) rows.push(row);
  if (!rows.length) return { headers: [], rows: [], error: "CSV is empty." };

  const headers = rows[0].map((h) => String(h || "").trim().toLowerCase());
  const body = rows.slice(1).filter((r) => r.some((c) => String(c || "").trim()));
  return { headers, rows: body, error: "" };
}

function headerIndex(headers, names) {
  for (const name of names) {
    const i = headers.indexOf(name);
    if (i >= 0) return i;
  }
  return -1;
}

export function mapCsvRow(headers, cells) {
  const get = (names) => {
    const i = headerIndex(headers, names);
    return i >= 0 ? String(cells[i] ?? "").trim() : "";
  };
  const id = validSku(get(["id", "sku", "tcgcsv", "tcgcsv_id", "productid", "product_id"]));
  const name = get(["name", "product", "card", "title"]);
  const setName = get(["set", "setname", "set_name", "expansion"]);
  const setSlugRaw = get(["setslug", "set_slug", "slug"]).toLowerCase();
  const setSlug = /^[a-z0-9-]+$/.test(setSlugRaw) ? setSlugRaw : "";
  const kindRaw = get(["kind", "type"]).toLowerCase();
  const kind = kindRaw === "sealed" ? "sealed" : kindRaw === "single" ? "single" : "";
  const qtyText = get(["qty", "quantity", "count", "amount"]);
  const qtyNum = Number(qtyText);
  const qtyBad = qtyText !== "" && (!Number.isFinite(qtyNum) || qtyNum <= 0);
  const qty = !qtyBad && qtyText !== "" ? Math.min(99, Math.round(qtyNum)) : 1;
  const condRaw = get(["condition", "cond"]).toUpperCase();
  const condition = CONDITIONS.includes(condRaw) ? condRaw : "";
  const moneyCell = cleanMoney(get(["value", "import_value", "your_value", "imported"]));
  const importDate = dayOk(get(["value_date", "import_date", "your_date", "as_of"])) ? get(["value_date", "import_date", "your_date", "as_of"]).slice(0, 10) : "";
  return {
    id,
    name,
    set: setName,
    setSlug,
    kind,
    qty,
    qtyBad,
    condition,
    importValue: moneyCell.price,
    importValueBad: !moneyCell.empty && moneyCell.price == null,
    importDate,
  };
}

export function matchCatalogue(row, catalogue) {
  const list = Array.isArray(catalogue) ? catalogue.filter(Boolean) : [];
  if (row.id) {
    return list.find((c) => c.sku === row.id || c.id === row.id) || null;
  }
  const wantName = String(row.name || "").trim().toLowerCase();
  const wantSet = String(row.set || "").trim().toLowerCase();
  if (!wantName) return null;
  const hits = [];
  for (const c of list) {
    const n = String(c.name || "").trim().toLowerCase();
    if (!n || n !== wantName) continue;
    const set = String(c.set || "").trim().toLowerCase();
    if (wantSet && set !== wantSet) continue;
    hits.push(c);
  }
  return hits.length === 1 ? hits[0] : null;
}

function heldRow(mapped, note) {
  return { ok: false, held: true, reason: note, note, input: mapped, holding: null };
}

export function previewImport({ text, catalogue }) {
  const parsed = parseCsv(text);
  if (parsed.error) {
    return { ok: false, error: parsed.error, rows: [], accepted: 0, rejected: 0 };
  }
  const headers = parsed.headers;
  if (!headers.length) {
    return { ok: false, error: "CSV needs a header row.", rows: [], accepted: 0, rejected: 0 };
  }
  const out = [];
  let accepted = 0;
  let rejected = 0;
  const seen = new Set();
  for (const cells of parsed.rows.slice(0, 500)) {
    const mapped = mapCsvRow(headers, cells);
    const example = isExampleRow(mapped, headers, cells);
    if (example) {
      mapped.name = String(mapped.name || "").replace(/^\[example\]\s*/i, "").replace(/^example\s*[:\-]?\s*/i, "").trim();
      mapped.example = true;
    }
    if (!mapped.id && !mapped.name) {
      rejected += 1;
      out.push(heldRow(mapped, "Held. Missing id and name."));
      continue;
    }
    if (mapped.qtyBad) {
      rejected += 1;
      out.push(heldRow(mapped, "Held. Quantity is not a positive number."));
      continue;
    }
    if (mapped.importValueBad) {
      rejected += 1;
      out.push(heldRow(mapped, "Held. The value is not a price."));
      continue;
    }
    const hit = matchCatalogue(mapped, catalogue);
    if (!hit) {
      rejected += 1;
      out.push(heldRow(mapped, "Held. No exact catalogue match. Not guessed."));
      continue;
    }
    const kind = mapped.kind || (hit.kind === "sealed" ? "sealed" : "single");
    const id = hit.sku || hit.id;
    if (seen.has(id)) {
      rejected += 1;
      out.push(heldRow(mapped, "Held. Duplicate. The first row was kept."));
      continue;
    }
    seen.add(id);
    const holding = {
      id,
      sku: id,
      name: hit.name || mapped.name,
      kind,
      condition: kind === "sealed" ? null : (mapped.condition || "NM"),
      qty: mapped.qty,
      price: Number(hit.price) > 0 ? Number(hit.price) : null,
      asOf: hit.asOf || "",
      set: hit.set || mapped.set || "",
      setSlug: hit.setSlug || mapped.setSlug || "",
      change7: hit.change7 ?? null,
      change30: hit.change30 ?? null,
      change90: hit.change90 ?? null,
      listings: kind === "sealed" && hit.listings != null ? hit.listings : null,
      listingsAsOf: kind === "sealed" && hit.listingsAsOf ? hit.listingsAsOf : "",
      href: kind === "sealed" ? `/p/${id}` : `/c/${id}`,
      source: "TCGplayer market price",
    };
    if (kind === "sealed" && holding.name) {
      holding.name = String(holding.name).replace(/\bNM\b/g, "").replace(/\s+/g, " ").trim();
    }
    if (mapped.importValue != null) {
      holding.importValue = mapped.importValue;
      holding.importDate = mapped.importDate;
      holding.importLine = importLine(holding.price, mapped.importValue, mapped.importDate);
    }
    const notes = [];
    if (kind === "sealed" && mapped.condition) notes.push("Sealed rows do not use a condition.");
    if (example) notes.push("Example row.");
    accepted += 1;
    if (example) holding.example = true;
    out.push({ ok: true, reason: example ? "Example row." : "", note: notes.join(" "), input: mapped, holding });
  }
  return {
    ok: true,
    error: "",
    headers,
    rows: out,
    accepted,
    rejected,
    truncated: parsed.rows.length > 500,
    note: "Preview only. Nothing is saved until you confirm.",
  };
}

export function holdingsFromPreview(preview) {
  const rows = Array.isArray(preview?.rows) ? preview.rows : [];
  const out = [];
  const seen = new Set();
  for (const row of rows) {
    if (!row?.ok || !row.holding) continue;
    const id = row.holding.id;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(row.holding);
  }
  return out;
}
