// Lead Deep Read: one heading and one picture. The picture is the top item's
// art when that file has one. No second copy of the heading under the title.

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => {
    if (c === "&") return "&" + "amp;";
    if (c === "<") return "&" + "lt;";
    if (c === ">") return "&" + "gt;";
    if (c === '"') return "&" + "quot;";
    return "&" + "#39;";
  });
}

export function leadImageFromCards(card) {
  const field = "image";
  function keep(src) {
    const s = String(src || "");
    if (!s || /\/og\.png(?:$|\?)/i.test(s) || /em-cutout-face/i.test(s)) return "";
    if (s.charAt(0) === "/" || s.indexOf("https://") === 0) return s;
    return "";
  }
  const faces = Array.isArray(card && card.lineCards) ? card.lineCards : [];
  for (const row of faces) {
    const pics = Array.isArray(row && row.cards) ? row.cards : (row && row[field] ? [{ image: row[field] }] : []);
    for (const pic of pics) {
      const src = keep(pic && pic[field]);
      if (src) return src;
    }
  }
  return keep(card && (card[field] || card.logo));
}

export function deepLeadMarkup(heading, imageSrc) {
  const head = String(heading || "");
  const src = String(imageSrc || "");
  const ok = src.charAt(0) === "/" || src.indexOf("https://") === 0;
  const img = ok ? `<img class="deep-lead-img" alt="" width="72" height="100" loading="eager" decoding="async" src="${esc(src)}">` : "";
  return img + "<h2>" + esc(head) + "</h2>";
}
