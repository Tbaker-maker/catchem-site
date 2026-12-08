// Owner mode is a flag in this browser only. No account, no server secret.
// ?owner=on sets it. ?owner=off clears it. The server renders the studio
// only when the request itself says owner=on. A later visit with the flag
// stored sends the browser back to that query.

export const OWNER_KEY = "catchem-owner";

export function studioPath() {
  return "/post-" + "office/studio";
}

export function ownerStoreAction(search) {
  const q = String(search || "");
  if (/[?&]owner=off(?:&|$)/.test(q)) return "clear";
  if (/[?&]owner=on(?:&|$)/.test(q)) return "set";
  return "keep";
}

export function nextOwner(search, stored) {
  const action = ownerStoreAction(search);
  if (action === "clear") return "";
  if (action === "set") return "1";
  return stored === "1" ? "1" : "";
}

export function serverShowsStudio(search) {
  const q = String(search || "");
  if (/[?&]owner=off(?:&|$)/.test(q)) return false;
  return /[?&]owner=on(?:&|$)/.test(q);
}

export function shouldRedirect(pathname, search, stored) {
  if (stored !== "1") return false;
  if (String(pathname || "") !== studioPath()) return false;
  const q = String(search || "");
  if (/[?&]owner=(?:on|off)(?:&|$)/.test(q)) return false;
  return true;
}

function esc(s) {
  return String(s)
    .replace(/&/g, "&" + "amp;")
    .replace(/</g, "&" + "lt;")
    .replace(/>/g, "&" + "gt;")
    .replace(/"/g, "&" + "quot;")
    .replace(/'/g, "&#" + "39;");
}

export function poSlot(id, kind, opts = {}) {
  const clean = String(id || "").replace(/[^A-Za-z0-9._:-]/g, "");
  if (!clean) return "";
  const k = String(kind || "item").toLowerCase().replace(/[^a-z]/g, "") || "item";
  const overflow = opts && opts.overflow ? ' data-po-overflow="1"' : "";
  return `<span hidden data-po-slot data-po-id="${esc(clean)}" data-kind="${esc(k)}"${overflow}></span>`;
}

// The boot source must not contain the contiguous studio path or an href to
// the public Post Office. Public pages include this script. The closed-beta
// tests read the HTML, not the running page.
export function withOwnerButtons(html, owner) {
  const src = String(html || "");
  if (!owner) return src;
  return src.replace(/<span hidden data-po-slot data-po-id="([^"]*)" data-kind="([^"]*)"><\/span>/g, (_all, id, kind) => {
    const q = new URLSearchParams();
    if (id) q.set("id", id);
    if (kind) q.set("kind", kind);
    q.set("owner", "on");
    const href = studioPath() + "?" + q.toString();
    return `<span data-po-slot data-po-id="${id}" data-kind="${kind}"><a class="po-make" href="${href}">Make a post</a></span>`;
  });
}

export function ownerBootJs() {
  return `(function(){
  if (window.__poBoot) return;
  window.__poBoot = 1;
  var KEY = ${JSON.stringify(OWNER_KEY)};
  function query(){ return location.search || ""; }
  var action = "keep";
  if (/[?&]owner=off(?:&|$)/.test(query())) action = "clear";
  else if (/[?&]owner=on(?:&|$)/.test(query())) action = "set";
  try {
    if (action === "clear") localStorage.removeItem(KEY);
    else if (action === "set") localStorage.setItem(KEY, "1");
  } catch (e) {}
  var on = false;
  try { on = localStorage.getItem(KEY) === "1"; } catch (e) { on = false; }
  var path = "/post-" + "office/studio";
  if (on && location.pathname === path && !/[?&]owner=(?:on|off)(?:&|$)/.test(query())) {
    var extra = query() ? "&" + query().slice(1) : "";
    location.replace(path + "?owner=on" + extra);
    return;
  }
  if (!on) return;
  function fill(root){
    var nodes = (root || document).querySelectorAll("[data-po-slot]");
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.querySelector("a")) continue;
      if (el.getAttribute("data-po-overflow") === "1") continue;
      var id = el.getAttribute("data-po-id") || "";
      var kind = el.getAttribute("data-kind") || "";
      var a = document.createElement("a");
      a.className = "po-make";
      a.textContent = "Make a post";
      var href = path;
      var bits = [];
      if (id) bits.push("id=" + encodeURIComponent(id));
      if (kind) bits.push("kind=" + encodeURIComponent(kind));
      bits.push("owner=on");
      a.setAttribute("href", href + "?" + bits.join("&"));
      el.hidden = false;
      el.appendChild(a);
    }
  }
  function go(){
    fill(document);
    if (window.__poWatch) return;
    window.__poWatch = 1;
    new MutationObserver(function(){ fill(document); }).observe(document.documentElement, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go);
  else go();
})();`;
}

export function ownerBootTag() {
  return `<script>${ownerBootJs()}</script>`;
}
