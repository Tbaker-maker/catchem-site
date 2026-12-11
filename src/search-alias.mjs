// One alias table for site search, the heatmap, rip, and explore.
// The table lives inside aliasInstall so a page can paste that function
// into a browser script and still resolve nicknames.

export function aliasInstall() {
  const ALIAS_PATTERNS = [
    ["moonbreon|moonbrean|moonbreom|moon brionne|moonbrionne|moon brion", "umbreon vmax alternate 215"],
    ["van gogh pikachu|vangogh pikachu|van gogh|grey felt hat", "pikachu grey felt hat"],
    ["poke center|pokemon center|pc etb", "pokemon center elite trainer box"],
    ["prismatics", "prismatic evolutions"],
    ["crowns edith", "crown zenith"],
    ["\\bsv151\\b", "151"],
    ["\\betv\\b|\\be t v\\b", "elite trainer box"],
    ["\\betb\\b", "elite trainer box"],
    ["\\bbb\\b", "booster box"],
    ["\\bsir\\b", "special illustration"],
    ["\\bsar\\b", "special art"],
    ["\\bir\\b", "illustration rare"],
    ["\\btg\\b", "trainer gallery"],
    ["alt art|\\balt\\b", "alternate"],
    ["1st edition|first edition|\\b1st\\b", "1st edition"],
    ["\\bpe\\b", "prismatic evolutions"],
    ["\\bes\\b", "evolving skies"],
    ["\\blo\\b", "lost origin"],
    ["\\bfs\\b", "fusion strike"],
    ["\\bneo genesis\\b", "neo genesis"],
    ["\\b151\\b", "151"],
    ["\\bupc\\b", "ultra premium collection"],
    ["\\bcz\\b", "crown zenith"],
    ["\\bzard\\b", "charizard"],
    ["charzard", "charizard"],
    ["rocket set|team rocket set", "team rocket"],
  ];
  const MEANINGS = [
    ["moonbreon", "moonbreon"],
    ["etb", "etb"],
    ["rocket set", "rocket set"],
    ["sv151", "sv151"],
    ["prismatics", "prismatics"],
  ];

  function aliasPairs() {
    return ALIAS_PATTERNS.map((pair) => [new RegExp(pair[0], "g"), pair[1]]);
  }

  function aliasExpand(text) {
    let s = String(text || "");
    for (let i = 0; i < ALIAS_PATTERNS.length; i++) {
      s = s.replace(new RegExp(ALIAS_PATTERNS[i][0], "g"), ALIAS_PATTERNS[i][1]);
    }
    return s;
  }

  function foldAlias(s) {
    return String(s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "").replace(/\s+/g, " ").trim();
  }

  function editDistance(a, b) {
    if (a === b) return 0;
    if (!a || !b) return Math.max(a.length, b.length);
    if (Math.abs(a.length - b.length) > 2) return 3;
    const m = [];
    for (let i = 0; i <= b.length; i++) m[i] = [i];
    for (let j = 0; j <= a.length; j++) m[0][j] = j;
    for (let i = 1; i <= b.length; i++) {
      for (let j = 1; j <= a.length; j++) {
        const cost = b[i - 1] === a[j - 1] ? 0 : 1;
        m[i][j] = Math.min(m[i - 1][j - 1] + cost, m[i][j - 1] + 1, m[i - 1][j] + 1);
      }
    }
    return m[b.length][a.length];
  }

  function didYouMean(raw) {
    const q = foldAlias(raw);
    if (!q || q.length < 4) return "";
    if (aliasExpand(q) !== q) return "";
    let best = "";
    let bestD = 3;
    for (let i = 0; i < MEANINGS.length; i++) {
      const d = editDistance(q, MEANINGS[i][0]);
      if (d > 0 && d < bestD) {
        bestD = d;
        best = MEANINGS[i][1];
      }
    }
    return bestD <= 2 ? best : "";
  }

  return { aliasExpand, aliasPairs, didYouMean };
}

const installed = aliasInstall();
export const aliasExpand = installed.aliasExpand;
export const aliasPairs = installed.aliasPairs;
export const didYouMean = installed.didYouMean;
