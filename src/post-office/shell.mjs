// Tyler-only studio. Without owner mode this is the public Closed Beta page.
import { renderPostClosed, pageChrome } from "../ui.mjs";
import { ownerBootTag, studioPath } from "./owner.mjs";
import { buildTemplate, TEMPLATE_IDS, TEMPLATE_LABELS, draftText } from "./templates.mjs";

const EMPTY = "Open any card and tap Make a post.";

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&" + "amp;")
    .replace(/</g, "&" + "lt;")
    .replace(/>/g, "&" + "gt;")
    .replace(/"/g, "&" + "quot;")
    .replace(/'/g, "&#" + "39;");
}

function templateLinks(item, secondary, picked) {
  return TEMPLATE_IDS.map((id) => {
    if (id === "artist" && !item.artist) return "";
    const q = new URLSearchParams();
    q.set("owner", "on");
    q.set("id", item.id);
    if (secondary?.id) q.set("id2", secondary.id);
    q.set("template", id);
    const current = id === picked ? ' aria-current="page"' : "";
    return `<a class="po-template"${current} href="${esc(studioPath() + "?" + q.toString())}">${esc(TEMPLATE_LABELS[id])}</a>`;
  }).join("");
}

export function studioBody({ item = null, secondary = null, template = "", line = "" } = {}) {
  if (!item) {
    return `<main id="main" tabindex="-1" class="wrap po-studio"><h1>Post Office</h1><p class="po-empty">${EMPTY}</p></main>`;
  }
  const picked = TEMPLATE_IDS.includes(template) ? template : (item.artist ? "artist" : "price");
  const draft = buildTemplate({ template: picked, primary: item, secondary, line });
  const rows = draft.hidden
    ? `<p class="po-note">${esc(draft.note)}</p>`
    : draft.lines.map((row) => `<p class="po-field"><b>${esc(row[0])}</b> ${esc(row[1])}</p>`).join("");
  const text = draftText(draft);
  return `<main id="main" tabindex="-1" class="wrap po-studio">
<h1>Post Office</h1>
<nav class="po-templates" aria-label="Templates">${templateLinks(item, secondary, picked)}</nav>
${rows}
<label class="po-line">Your line <input id="po-line" name="line" maxlength="180" value="${esc(line)}"></label>
<pre id="po-copy" hidden>${esc(text)}</pre>
</main>`;
}

export function renderStudio({ owner = false, item = null, secondary = null, template = "", line = "" } = {}) {
  const boot = ownerBootTag();
  if (!owner) {
    const closed = renderPostClosed({});
    if (closed.includes("</body>")) return closed.replace("</body>", boot + "</body>");
    return closed + boot;
  }
  const body = studioBody({ item, secondary, template, line });
  const page = pageChrome("Post Office", body, "Post Office", "", "", false);
  if (page.includes("</body>")) return page.replace("</body>", boot + "</body>");
  return page + boot;
}
