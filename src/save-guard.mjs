// A save with a missing required field stores nothing.
// Email digest stays disabled while that channel is off.

export function saveMiss(kind, input = {}) {
  const src = input && typeof input === "object" ? input : {};
  if (kind === "alerts") {
    if (!String(src.quietStart || "").trim()) return { field: "q0", message: "Quiet from is empty." };
    if (!String(src.quietEnd || "").trim()) return { field: "q1", message: "Quiet until is empty." };
    return null;
  }
  if (kind === "email") {
    if (src.digestLive !== true) return { field: "brief-email-addr", message: "Email digests are not on yet.", disabled: true };
    if (!String(src.email || "").trim()) return { field: "brief-email-addr", message: "Email is empty." };
    return null;
  }
  if (kind === "letter") {
    if (!String(src.letterName || "").replace(/\s+/g, " ").trim()) return { field: "letter_name", message: "Name is empty." };
    return null;
  }
  if (kind === "csv") {
    if (!(Number(src.previewCount) > 0)) return { field: "csv-text", message: "Preview the rows before saving.", disabled: true };
    return null;
  }
  return { field: "", message: "Nothing to save." };
}

export function quietZoneLabel(zone) {
  const name = String(zone || "").trim() || "America/Los_Angeles";
  return "Times are " + name + ".";
}
