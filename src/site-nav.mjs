// One header, one dock, one footer. Post Office stays out until the flag is on.

const ICON = {
  feed: '<rect x="4" y="5" width="16" height="5" rx="2"/><rect x="4" y="13" width="16" height="6" rx="2"/>',
  explore: '<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>',
  collection: '<rect x="5" y="4" width="14" height="16" rx="2"/><path d="M9 9h6"/><path d="M9 13h6"/><path d="M9 17h4"/>',
  heatmap: '<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="11" y="3" width="10" height="6" rx="1"/><rect x="3" y="11" width="10" height="10" rx="1"/><rect x="15" y="11" width="6" height="10" rx="1"/>',
  rip: '<path d="M12 3l2 6h6l-5 4 2 6-5-3-5 3 2-6-5-4h6z"/>',
};

export const PRIMARY = Object.freeze([
  ["/feed", "Feed", "feed"],
  ["/explore", "Explore", "explore"],
  ["/rip", "Estimated rip value", "rip"],
  ["/heatmap", "Heatmap", "heatmap"],
  ["/collection", "Collection", "collection"],
]);

export const MORE = Object.freeze({
  Prices: [
    ["/sets", "Sets"],
    ["/watch", "Watch"],
    ["/indexes", "Indexes"],
    ["/weekly", "Weekly"],
    ["/promos", "Promos"],
    ["/compare", "Compare"],
    ["/artists", "Artists"],
  ],
  Tools: [
    ["/tools", "Tools"],
    ["/scanner", "Scanner"],
    ["/alerts", "Alerts"],
    ["/releases", "Releases"],
    ["/reads", "Reads"],
  ],
  Learn: [
    ["/methodology", "Methodology"],
    ["/status", "Status"],
    ["/corrections", "Corrections"],
  ],
});

function link(href, label, active) {
  const on = active === label ? ' aria-current="page"' : "";
  return `<a href="${href}"${on}>${label}</a>`;
}

export function siteNavInner({ active = "", postOffice = false } = {}) {
  const primary = PRIMARY.map(([href, label]) => link(href, label, active)).join("");
  const search = link("/search", "Search", active);
  const groups = Object.entries(MORE).map(([name, rows]) => {
    const extra = name === "Tools" && postOffice ? link("/post-office", "Make a post", active) : "";
    return `<p class="nav-group">${name}</p>${rows.map(([href, label]) => link(href, label, active)).join("")}${extra}`;
  }).join("");
  return `${primary}${search}<details class="nav-more"><summary>More</summary><div class="nav-more-list">${groups}</div></details>`;
}

export function siteDockInner({ active = "" } = {}) {
  const short = { "/rip": "Rip" };
  return PRIMARY.map(([href, label, icon]) => {
    const on = active === label ? ' aria-current="page"' : "";
    const text = short[href] || label;
    return `<a href="${href}"${on}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[icon]}</svg><span>${text}</span></a>`;
  }).join("");
}

export function siteFooterInner({ track = false } = {}) {
  const record = track ? ' · <a href="/track-record">Track record</a>' : "";
  return `<p>Catch'em. From Base Set to the latest drops.</p><p>Prices and counts are informational. Each number shows its source and date.</p><p>Not affiliated with Nintendo, The Pokémon Company, or Creatures.</p><p>Catch'em is a fan project. Card names are © Pokémon / Nintendo / Creatures / GAME FREAK. Prices labeled TCGplayer market come from TCGplayer, published the day before the date shown. This product uses TCGplayer data but is not endorsed or certified by TCGplayer.</p><p><a href="/methodology">Methodology</a>${record} · <a href="/status">Status</a> · <a href="/corrections">Corrections</a> · <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a> · <a href="/disclaimer">Disclaimer</a></p>`;
}
