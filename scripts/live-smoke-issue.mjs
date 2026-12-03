// Live smoke alerting. Opens or updates one GitHub issue, or closes it on a green run.
// Dry run prints the body and does not call gh:
//   SMOKE_ISSUE_DRY_RUN=1 node scripts/live-smoke-issue.mjs
import { spawnSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const ISSUE_TITLE = "Live smoke failing";
export const PROBLEM_LIMIT = 20;

const SAMPLE_LOG = [
  "FAIL chromium-desktop-1280 /feed",
  "       empty section: .fv-link has 0, needs at least 3",
  "FAIL webkit-iphone13 /status",
  "       page text must not match /PPT/",
].join("\n");

export function lastAttempt(text) {
  const parts = String(text || "").split(/retrying in 45s[^\n]*\n/);
  return parts[parts.length - 1] || "";
}

export function parseSmokeLog(text) {
  const rows = [];
  let cur = null;
  for (const line of lastAttempt(text).split("\n")) {
    const head = /^(FAIL|ok {2}) (\S+) (\S+)$/.exec(line);
    if (head) {
      cur = null;
      if (head[1] !== "FAIL") continue;
      cur = { device: head[2], page: head[3], problems: [] };
      rows.push(cur);
      continue;
    }
    if (!cur) continue;
    const problem = /^ {7}(\S.*)$/.exec(line);
    if (!problem) continue;
    if (problem[1].startsWith("note:")) continue;
    cur.problems.push(problem[1]);
  }
  return rows;
}

export function smokeIssueBody({ runUrl, rows, limit = PROBLEM_LIMIT, note } = {}) {
  const lines = ["Live smoke failed."];
  if (runUrl) lines.push("", "Run: " + runUrl);
  if (note) lines.push("", note);
  const flat = [];
  for (const row of rows || []) {
    const problems = row.problems || [];
    if (!problems.length) {
      flat.push({ device: row.device || "", page: row.page || "", problem: "" });
      continue;
    }
    for (const problem of problems) flat.push({ device: row.device || "", page: row.page || "", problem });
  }
  const shown = flat.slice(0, limit);
  const extra = Math.max(0, flat.length - shown.length);
  if (shown.length) {
    lines.push("", "Problem lines:");
    shown.forEach((row, i) => {
      lines.push(`${i + 1}. ${row.device} ${row.page}`.trimEnd());
      if (row.problem) lines.push(`   ${row.problem}`);
    });
  } else if (!note) {
    lines.push("", "No page lines were captured.");
  }
  if (extra) lines.push("", `${extra} more problem ${extra === 1 ? "line" : "lines"} not shown.`);
  return lines.join("\n").replace(/\n+$/, "") + "\n";
}

export function smokeIssueAction({ failed, openNumber } = {}) {
  if (failed && openNumber) return "update";
  if (failed) return "open";
  if (openNumber) return "close";
  return "none";
}

export function findOpenIssueNumber(list) {
  const hits = (Array.isArray(list) ? list : []).filter((row) => row && row.title === ISSUE_TITLE && row.state !== "closed");
  if (!hits.length) return null;
  hits.sort((a, b) => Number(a.number) - Number(b.number));
  return Number(hits[0].number);
}

export function smokeIssuePlan({ deploy, browsers, smoke, logText, runUrl } = {}) {
  let failed = false;
  let note = "";
  let rows = [];
  if (deploy === "failure") {
    failed = true;
    note = "Workers Builds did not succeed for this commit. No page was checked.";
  } else if (browsers === "failure") {
    failed = true;
    note = "Browser install failed. No page was checked.";
  } else if (smoke === "failure") {
    failed = true;
    rows = parseSmokeLog(logText || "");
  } else if (smoke === "success") {
    failed = false;
  } else {
    failed = true;
    note = "Live smoke did not run. No page was checked.";
  }
  const body = failed ? smokeIssueBody({ runUrl, rows, note }) : "";
  return { failed, note, rows, body };
}

function gh(args) {
  const result = spawnSync("gh", args, { encoding: "utf8" });
  if (result.error || result.status !== 0) {
    const detail = (result.stderr || result.stdout || result.error?.message || "gh failed").trim();
    throw new Error(detail.slice(0, 500));
  }
  return result.stdout || "";
}

function readLog(path) {
  if (!path || !existsSync(path)) return "";
  return readFileSync(path, "utf8");
}

export function applySmokeIssue({ plan, openNumber, dryRun, ghRun = gh } = {}) {
  const action = smokeIssueAction({ failed: plan.failed, openNumber });
  if (dryRun) {
    process.stdout.write(plan.body || smokeIssueBody({ runUrl: "https://example.test/run/1", rows: plan.rows, note: plan.note }));
    return { action, called: false };
  }
  if (action === "none") {
    console.log("no open Live smoke failing issue");
    return { action, called: false };
  }
  if (action === "open") {
    const out = ghRun(["issue", "create", "--title", ISSUE_TITLE, "--body", plan.body]);
    process.stdout.write(out);
    return { action, called: true };
  }
  if (action === "update") {
    ghRun(["issue", "edit", String(openNumber), "--body", plan.body]);
    console.log(`updated issue #${openNumber}`);
    return { action, called: true };
  }
  ghRun(["issue", "close", String(openNumber), "--reason", "completed", "--comment", "Live smoke passed on this run. Closing this issue."]);
  console.log(`closed issue #${openNumber}`);
  return { action, called: true };
}

function main() {
  const dryRun = process.env.SMOKE_ISSUE_DRY_RUN === "1";
  if (dryRun) {
    const logText = process.env.SMOKE_ISSUE_LOG ? readLog(process.env.SMOKE_ISSUE_LOG) : SAMPLE_LOG;
    const rows = parseSmokeLog(logText);
    const body = smokeIssueBody({
      runUrl: process.env.SMOKE_RUN_URL || "https://example.test/run/1",
      rows,
      note: process.env.SMOKE_NOTE || "",
    });
    process.stdout.write(body);
    return;
  }
  const plan = smokeIssuePlan({
    deploy: process.env.SMOKE_DEPLOY || "",
    browsers: process.env.SMOKE_BROWSERS || "",
    smoke: process.env.SMOKE_RUN || "",
    logText: readLog(process.env.SMOKE_LOG || ""),
    runUrl: process.env.SMOKE_RUN_URL || "",
  });
  let openNumber = null;
  if (!dryRun) {
    const raw = gh(["issue", "list", "--state", "open", "--limit", "50", "--json", "number,title", "--search", 'in:title "Live smoke failing"']);
    openNumber = findOpenIssueNumber(JSON.parse(raw || "[]"));
  }
  applySmokeIssue({ plan, openNumber, dryRun });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (error) {
    console.error(String(error && error.message || error));
    process.exit(1);
  }
}
