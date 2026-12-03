// Unit test for the live smoke issue body. Dry run must print the body and must not call gh.
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ISSUE_TITLE, findOpenIssueNumber, parseSmokeLog, smokeIssueAction, smokeIssueBody, smokeIssuePlan,
} from "./live-smoke-issue.mjs";

let fail = 0;
const t = (name, ok, extra = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : " " + extra}`); if (!ok) fail++; };

const rows = [
  { device: "chromium-desktop-1280", page: "/feed", problems: ["empty section: .fv-link has 0, needs at least 3"] },
  { device: "webkit-iphone13", page: "/rip", problems: Array.from({ length: 25 }, (_, i) => `problem ${i + 1}`) },
];
const body = smokeIssueBody({ runUrl: "https://github.com/example/run/9", rows });
t("title is exact", ISSUE_TITLE === "Live smoke failing");
t("body names the page and the device", body.includes("chromium-desktop-1280 /feed") && body.includes("webkit-iphone13 /rip"));
t("body keeps the first 20 problem lines", body.includes("20. webkit-iphone13 /rip") && body.includes("problem 19") && !body.includes("problem 20"));
t("body counts the lines left out", body.includes("6 more problem lines not shown."));
t("body has the run url", body.includes("https://github.com/example/run/9"));
t("body has no em or en dash", !/[\u2013\u2014]/.test(body));

const noteBody = smokeIssueBody({ runUrl: "https://github.com/example/run/1", rows: [], note: "Workers Builds did not succeed for this commit. No page was checked." });
t("a deploy failure has no fake page line", noteBody.includes("No page was checked.") && !noteBody.includes("Page:") && !noteBody.includes("Problem lines:"));

const log = [
  "       note: no card photo upstream https://catchemtcg.com/api/card-img",
  "FAIL chromium-desktop-1280 /heatmap",
  "       empty section: .bv-cell has 0, needs at least 100",
  "retrying in 45s (attempt 2 of 3) in case the deploy is still rolling out",
  "ok   chromium-desktop-1280 /",
  "FAIL webkit-ipad-820 /releases",
  "       unexpected: .rel img has 2, needs at most 0",
].join("\n");
const parsed = parseSmokeLog(log);
t("parser keeps the last attempt only", parsed.length === 1 && parsed[0].device === "webkit-ipad-820" && parsed[0].page === "/releases");
t("parser skips photo notes", parsed[0].problems.length === 1 && !parsed[0].problems[0].includes("note:"));

t("failure with no issue opens", smokeIssueAction({ failed: true, openNumber: null }) === "open");
t("failure with an issue updates", smokeIssueAction({ failed: true, openNumber: 12 }) === "update");
t("a green run closes the open issue", smokeIssueAction({ failed: false, openNumber: 12 }) === "close");
t("a green run with no issue does nothing", smokeIssueAction({ failed: false, openNumber: null }) === "none");
t("the oldest exact title is the one issue", findOpenIssueNumber([{ number: 8, title: "Live smoke failing soon" }, { number: 4, title: ISSUE_TITLE }, { number: 9, title: ISSUE_TITLE }]) === 4);

const deploy = smokeIssuePlan({ deploy: "failure", browsers: "skipped", smoke: "skipped", logText: "FAIL chromium-desktop-1280 /feed\n       empty section", runUrl: "https://github.com/example/run/2" });
t("a workers failure does not invent page lines", deploy.failed === true && deploy.rows.length === 0 && deploy.body.includes("No page was checked.") && !deploy.body.includes("/feed"));
const green = smokeIssuePlan({ deploy: "skipped", browsers: "success", smoke: "success", logText: "" });
t("a green scheduled run is not a failure", green.failed === false && green.body === "");

const dir = mkdtempSync(join(tmpdir(), "smoke-issue-"));
const marker = join(dir, "gh-called");
writeFileSync(join(dir, "gh"), `#!/bin/sh\necho called >> "${marker}"\nexit 0\n`);
chmodSync(join(dir, "gh"), 0o755);
const dry = spawnSync(process.execPath, ["scripts/live-smoke-issue.mjs"], {
  cwd: new URL("..", import.meta.url),
  encoding: "utf8",
  env: { ...process.env, SMOKE_ISSUE_DRY_RUN: "1", PATH: `${dir}:${process.env.PATH}`, SMOKE_RUN_URL: "https://example.test/run/1" },
});
t("dry run exits 0", dry.status === 0, String(dry.status));
t("dry run prints the body", dry.stdout.includes("Live smoke failed.") && dry.stdout.includes("chromium-desktop-1280 /feed") && dry.stdout.includes("webkit-iphone13 /status"));
t("dry run does not call gh", !existsSync(marker) && !dry.stdout.includes("called"));

if (fail) { console.log(fail + " failed"); process.exit(1); }
console.log("live smoke issue ok");
