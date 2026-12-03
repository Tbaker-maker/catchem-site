// Tyler-only studio. Without owner mode this is the public Closed Beta page.
import { renderPostClosed, pageChrome } from "../ui.mjs";
import { ownerBootTag, studioPath } from "./owner.mjs";
import { buildTemplate, TEMPLATE_IDS, TEMPLATE_LABELS, draftText } from "./templates.mjs";
import { plateSvg } from "./plate.mjs";
import { copyState } from "./copy.mjs";
import { scheduleClientJs } from "./schedule.mjs";
import { summaryClientJs } from "./drafts.mjs";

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
  const plate = draft.hidden ? "" : plateSvg({ draft, primary: item, secondary });
  const copy = copyState(text);
  const intent = copy.intent ? `<a id="po-intent" href="${esc(copy.intent)}">Open in X</a>` : "";
  const over = copy.blocked ? `<p id="po-over">${esc(copy.message)}</p>` : "";
  return `<main id="main" tabindex="-1" class="wrap po-studio">
<style>
.po-studio{background:#F7F5F0;color:#161616}
.po-template{display:inline-flex;min-height:44px;align-items:center;margin:0 8px 8px 0;padding:0 14px;border-radius:999px;background:#FFD23F;color:#161616;text-decoration:none;font-weight:600}
.po-field{margin:4px 0}
.po-line{display:block;margin:12px 0}
.po-actions button,.po-io button{min-height:44px}
</style>
<h1>Post Office</h1>
<nav class="po-templates" aria-label="Templates">${templateLinks(item, secondary, picked)}</nav>
${rows}
${plate}
<label class="po-line">Your line <input id="po-line" name="line" maxlength="180" value="${esc(line)}"></label>
<p id="po-count">${copy.count} characters</p>
${over}
<p class="po-actions"><button type="button" id="po-copy-btn">Copy</button> ${intent} <button type="button" id="po-save">Save draft</button> <button type="button" id="po-schedule">Schedule for 9:00 AM Pacific</button></p>
<pre id="po-copy" hidden>${esc(text)}</pre>
<p class="po-io"><button type="button" id="po-export">Export drafts</button> <label>Import <input id="po-import" type="file" accept="application/json"></label></p>
<p class="po-result"><button type="button" id="po-posted">Mark Posted</button> <button type="button" id="po-skip">Skip</button> <label>Post URL <input id="po-url" type="url"></label> <label>Views <input id="po-views" inputmode="numeric"></label> <label>Likes <input id="po-likes" inputmode="numeric"></label> <label>Reposts <input id="po-reposts" inputmode="numeric"></label> <label>Replies <input id="po-replies" inputmode="numeric"></label></p>
<section id="po-summary"><h2>What worked</h2><p class="po-summary-empty">No typed views yet.</p></section>
<section id="po-recent"><h2>Recent drafts</h2><p class="po-recent-empty">No drafts saved in this browser yet.</p></section>
<script>
${scheduleClientJs()}
${summaryClientJs()}
(function(){
  var currentId = "";
  var btn = document.getElementById("po-copy-btn");
  var pre = document.getElementById("po-copy");
  if (!btn || !pre) return;
  btn.addEventListener("click", function(){
    if (document.getElementById("po-over")) return;
    var text = pre.textContent || "";
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text);
  });
  var KEY = "catchem-po-drafts";
  function read(){
    try { var doc = JSON.parse(localStorage.getItem(KEY) || "{}"); return doc.drafts || []; }
    catch (e) { return []; }
  }
  function write(rows){ localStorage.setItem(KEY, JSON.stringify({ drafts: rows })); }
  function paint(){
    var box = document.getElementById("po-recent");
    var rows = read().slice().sort(function(a, b){ return String(b.at).localeCompare(String(a.at)); });
    if (box) {
      var recent = rows.slice(0, 3);
      if (!recent.length) box.innerHTML = "<h2>Recent drafts</h2><p class=\\"po-recent-empty\\">No drafts saved in this browser yet.</p>";
      else box.innerHTML = "<h2>Recent drafts</h2>" + recent.map(function(row){
        var views = row.views == null ? "" : " · " + row.views + " views";
        return "<p>" + (row.card || "Card") + " · " + (row.template || "") + " · " + (row.status || "Draft") + views + "</p>";
      }).join("");
    }
    var sum = document.getElementById("po-summary");
    if (sum) {
      var stats = templateSummary(rows);
      if (!stats.length) sum.innerHTML = "<h2>What worked</h2><p class=\\"po-summary-empty\\">No typed views yet.</p>";
      else sum.innerHTML = "<h2>What worked</h2>" + stats.map(function(row){
        return "<p>" + row.template + " · median views " + row.medianViews + "</p>";
      }).join("");
    }
  }
  function draftText(){
    var text = pre ? (pre.textContent || "") : "";
    var typed = lineValue();
    if (typed && text.indexOf("Your line: " + typed) < 0) text += "\\nYour line: " + typed;
    return text;
  }
  function lineValue(){
    var line = document.getElementById("po-line");
    return line && line.value ? line.value : "";
  }
  var save = document.getElementById("po-save");
  if (save) save.addEventListener("click", function(){
    var rows = read();
    currentId = "d" + Date.now();
    rows.unshift({ id: currentId, at: new Date().toISOString(), card: ${JSON.stringify(item?.name || "")}, cardId: ${JSON.stringify(item?.id || "")}, template: ${JSON.stringify(picked)}, status: "Draft", text: draftText() });
    write(rows);
    paint();
  });
  var sched = document.getElementById("po-schedule");
  if (sched) sched.addEventListener("click", function(){
    if (document.getElementById("po-over")) return;
    var text = draftText();
    var built = buildSchedule(text, new Date().toISOString());
    var blob = new Blob([built.ics], { type: "text/calendar" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = built.download;
    a.click();
    var rows = read();
    if (!currentId) {
      currentId = "d" + Date.now();
      rows.unshift({ id: currentId, at: new Date().toISOString(), card: ${JSON.stringify(item?.name || "")}, cardId: ${JSON.stringify(item?.id || "")}, template: ${JSON.stringify(picked)}, status: "Scheduled", text: text });
    } else {
      rows = rows.map(function(row){ return row.id === currentId ? Object.assign({}, row, { status: "Scheduled", text: text }) : row; });
    }
    write(rows);
    paint();
  });
  function metric(id){
    var el = document.getElementById(id);
    if (!el || el.value === "") return null;
    var n = Number(el.value);
    return Number.isFinite(n) ? n : null;
  }
  function mark(status){
    var rows = read();
    var text = draftText();
    if (!currentId) currentId = "d" + Date.now();
    var found = false;
    var url = document.getElementById("po-url");
    var next = { id: currentId, at: new Date().toISOString(), card: ${JSON.stringify(item?.name || "")}, cardId: ${JSON.stringify(item?.id || "")}, template: ${JSON.stringify(picked)}, status: status, text: text, postUrl: url && url.value ? url.value : "", views: metric("po-views"), likes: metric("po-likes"), reposts: metric("po-reposts"), replies: metric("po-replies") };
    rows = rows.map(function(row){
      if (row.id !== currentId) return row;
      found = true;
      return Object.assign({}, row, next);
    });
    if (!found) rows.unshift(next);
    write(rows);
    paint();
  }
  var posted = document.getElementById("po-posted");
  if (posted) posted.addEventListener("click", function(){ mark("Posted"); });
  var skip = document.getElementById("po-skip");
  if (skip) skip.addEventListener("click", function(){ mark("Skip"); });
  var exp = document.getElementById("po-export");
  if (exp) exp.addEventListener("click", function(){
    var blob = new Blob([localStorage.getItem(KEY) || '{"drafts":[]}'], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "post-office-drafts.json";
    a.click();
  });
  var imp = document.getElementById("po-import");
  if (imp) imp.addEventListener("change", function(){
    var file = imp.files && imp.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function(){
      try {
        var doc = JSON.parse(String(reader.result || "{}"));
        var rows = read();
        (doc.drafts || []).forEach(function(row){
          if (!row || !row.id) return;
          var at = rows.findIndex(function(item){ return item.id === row.id; });
          if (at >= 0) rows[at] = row; else rows.push(row);
        });
        write(rows);
        paint();
      } catch (e) {}
    };
    reader.readAsText(file);
  });
  paint();
})();
</script>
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
