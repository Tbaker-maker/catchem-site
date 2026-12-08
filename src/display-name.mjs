// Display-only card name split for set lists. Ids and data are untouched.
// "Paradise Resort - 092 (World Championships 2026)" -> title "Paradise Resort",
// num "092", variants ["World Championships 2026"].
export function splitName(name, num) {
  var s = String(name == null ? "" : name).trim();
  var variants = [];
  var found = "";
  for (var i = 0; i < 6; i++) {
    var p = s.match(/\s*\(([^()]+)\)\s*$/);
    if (p) { variants.unshift(p[1].trim()); s = s.slice(0, p.index).trim(); continue; }
    var d = s.match(/\s+-\s+([A-Za-z]{0,6}\d+[A-Za-z]?(?:\/[A-Za-z]{0,6}\d+)?)\s*$/);
    if (d && !/^(?:19|20)\d{2}$/.test(d[1])) { found = found || d[1]; s = s.slice(0, d.index).trim(); continue; }
    break;
  }
  var n = String(num == null ? "" : num).trim() || found;
  variants = variants.filter(function (v) { return v && v !== n && !/^\d+[a-z]?$/i.test(v); });
  return { title: s || String(name == null ? "" : name).trim(), num: n, variants: variants };
}


// One title that always names the card, its set and its number, so two cards
// with the same name never look like one card. Example: "Charizard GX, Hidden Fates SV49/SV94".
// escapeRe lives inside so itemTitle.toString() can run on the Feed page with only splitName in scope.
export function itemTitle(card) {
  var escapeRe = function (s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); };
  var raw = String(card && card.name || "").trim();
  if (!raw) return "";
  var set = String(card && card.set || "").trim();
  if (/^tcgcsv-\d+$/i.test(set) || /^pokemon-[a-z0-9-]+$/i.test(set)) set = "";
  var sn = splitName(raw, card && (card.number || card.num) || "");
  var title = String(sn.title || raw).trim();
  var num = String(sn.num || "").trim();
  var reNum = /\s+#\s*([A-Za-z]{0,6}\d+[A-Za-z]?(?:\/[A-Za-z]{0,6}\d+)?)\s*$/;
  var hm = title.match(reNum);
  if (hm) { if (!num) num = hm[1]; title = title.replace(reNum, "").trim(); }
  if (num && title.length >= num.length && title.slice(-num.length) === num) {
    title = title.slice(0, -num.length).replace(/[\s#]+$/, "");
  }
  var variants = (sn.variants || []).filter(function (v) {
    if (!v || v === num) return false;
    if (!set) return true;
    var a = v.toLowerCase();
    var b = set.toLowerCase();
    return a !== b && b.indexOf(a) < 0;
  });
  if (variants.length) title = (title + " (" + variants.join(", ") + ")").replace(/\s+/g, " ").trim();
  if (set && new RegExp("\\s*\\(" + escapeRe(set) + "\\)\\s*$", "i").test(title)) {
    title = title.replace(new RegExp("\\s*\\(" + escapeRe(set) + "\\)\\s*$", "i"), "").trim();
  }
  var trail = title.match(/\s*\(([^()]+)\)\s*$/);
  if (trail && set && set.toLowerCase().indexOf(trail[1].toLowerCase()) >= 0) {
    title = title.slice(0, trail.index).trim();
  }
  if (!num && !set) return title;
  if (set && title.toLowerCase().indexOf(set.toLowerCase()) >= 0) {
    if (!num) return title;
    if (title.indexOf(num) >= 0) return title;
    return title + " " + num;
  }
  if (set && num) return title + ", " + set + " " + num;
  if (set) return title + ", " + set;
  return title + " #" + num;
}

// Split only when the headline starts with the name, set and number already on the card.
// Anything else stays one string. Do not guess from parentheses.
export function splitReadHeadline(headline, ctx) {
  var info = ctx && typeof ctx === "object" ? ctx : {};
  var name = String(info.name || "").trim();
  var set = String(info.set || "").trim();
  var num = String(info.num || info.number || "").replace(/^#/, "").trim();
  var text = String(headline == null ? "" : headline).replace(/\s+/g, " ").trim();
  if (!name || !set || !num || !text) return null;
  var prefixes = [name + " (" + set + ") " + num + " ", name + " (" + set + ") #" + num + " "];
  var sentence = "";
  for (var i = 0; i < prefixes.length; i++) {
    if (text.indexOf(prefixes[i]) === 0) {
      sentence = text.slice(prefixes[i].length).trim();
      break;
    }
  }
  if (!sentence) return null;
  return { name: name, setLine: set + " \u00b7 #" + num, sentence: sentence };
}
