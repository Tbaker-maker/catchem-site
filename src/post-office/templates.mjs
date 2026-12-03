// Four drafts. A field with no value is left out. Never a dash, null, NaN, or "No data".
import { visiblePairs } from "./fields.mjs";

export const TEMPLATE_IDS = ["artist", "chases", "pc", "price"];

export const TEMPLATE_LABELS = {
  artist: "Same artist, then and now",
  chases: "Two chases",
  pc: "My PC",
  price: "Price and date",
};

function yearsApart(a, b) {
  const x = Number(a?.year);
  const y = Number(b?.year);
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 1900 || y < 1900) return "";
  const n = Math.abs(y - x);
  if (!n) return "";
  return n === 1 ? "1 year apart" : n + " years apart";
}

function cardLines(item) {
  return visiblePairs(item).filter((row) => ["Name", "Set", "Number", "Year", "Artist", "Price", "Source"].includes(row[0]));
}

export function suggestOther(primary, list, template) {
  const rows = (Array.isArray(list) ? list : []).filter((row) => row && row.id && row.id !== primary?.id);
  if (!primary) return null;
  if (template === "artist") {
    if (!primary.artist) return null;
    const same = rows.filter((row) => row.artist && row.artist === primary.artist);
    if (!same.length) return null;
    const withYear = same.filter((row) => /^\d{4}$/.test(String(row.year || "")));
    const pool = withYear.length ? withYear : same;
    pool.sort((a, b) => String(a.year || "").localeCompare(String(b.year || "")));
    const oldest = pool[0];
    const newest = pool[pool.length - 1];
    if (primary.id === oldest.id) return newest.id === primary.id ? null : newest;
    if (primary.id === newest.id) return oldest;
    return oldest.year && newest.year && String(primary.year || "") >= String(newest.year || "") ? oldest : newest;
  }
  if (template === "chases") {
    return rows.find((row) => primary.set && row.set === primary.set) || rows.find((row) => primary.artist && row.artist === primary.artist) || null;
  }
  return null;
}

export function buildTemplate({ template, primary, secondary = null, line = "", why = "" } = {}) {
  const id = TEMPLATE_IDS.includes(template) ? template : "price";
  const personal = String(line || "").replace(/\s+/g, " ").trim();
  const reason = String(why || personal || "").replace(/\s+/g, " ").trim();
  if (id === "artist" && !primary?.artist) {
    return { id, hidden: true, label: TEMPLATE_LABELS.artist, lines: [], note: "Same artist, then and now stays off this card. No artist is on file." };
  }
  const lines = [];
  if (id === "artist") {
    lines.push(["Template", TEMPLATE_LABELS.artist]);
    for (const row of cardLines(primary)) lines.push(["Then " + row[0].toLowerCase(), row[1]]);
    if (secondary) for (const row of cardLines(secondary)) lines.push(["Now " + row[0].toLowerCase(), row[1]]);
    const apart = yearsApart(primary, secondary);
    if (apart) lines.push(["Years", apart]);
  } else if (id === "chases") {
    lines.push(["Template", TEMPLATE_LABELS.chases]);
    lines.push(["Question", "Which one goes in the binder?"]);
    for (const row of cardLines(primary)) lines.push(["First " + row[0].toLowerCase(), row[1]]);
    if (secondary) for (const row of cardLines(secondary)) lines.push(["Second " + row[0].toLowerCase(), row[1]]);
  } else if (id === "pc") {
    lines.push(["Template", TEMPLATE_LABELS.pc]);
    for (const row of cardLines(primary)) lines.push([row[0], row[1]]);
    if (reason) lines.push(["Why", reason]);
  } else {
    for (const row of visiblePairs(primary)) lines.push(row);
  }
  if (personal && id !== "pc") lines.push(["Your line", personal]);
  else if (personal && id === "pc" && personal !== reason) lines.push(["Your line", personal]);
  return { id, hidden: false, label: TEMPLATE_LABELS[id], lines, note: "" };
}

export function draftText(draft) {
  if (!draft || draft.hidden) return "";
  return (draft.lines || []).map((row) => row[0] + ": " + row[1]).join("\n");
}
