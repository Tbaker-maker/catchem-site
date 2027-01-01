**PASTE INTO: Ops (mobile chat: extra work)**

```
FOR: Ops #030 (mobile chat: extra work)
If this prompt was already received or started in this chat, ignore this copy and do not do the work a second time.
Dec 27, 2026. Next queue pass, pipelines: /promos is stuck on Dec 3, 2026. Live /data/promos.json has asOf 2026-12-03, with 1,923 promo cards dated Dec 3 and 6 dated Dec 2, while the promo set files it is built from are dated Dec 27. The page header reads "File date 2026-12-03. Not updated today." and 47 visible cards read "Price as of Dec 3, 2026. Not updated today."

SOURCE OF TRUTH
https://docs.google.com/document/d/1cozR5CES0FnMQ6nC-Nw3OFglZmuN_KZV43v8igjdorI
If the Google link asks you to sign in, read the repo copy instead: catchem-data-private/docs/SOURCE_OF_TRUTH.md (the Google Doc stays the master). If you can't open either, say so; never pretend you read it. Don't invent decisions, permissions or missing context. Current code and live evidence decide what's actually built. Surface conflicts.
Repo copy of this prompt: catchem-site/docs/queue/dec27/ops-030-promos-freshness.md (if it is missing, this paste is the full prompt).

MISSION
Perfect Catch'em's accurate all-Pokemon tracking and reads. Accuracy and safety outrank green badges. Build and ship the fix: open one clean PR, get CI green, then hand it to Main. Never stop at plans, audits or summaries. Check current main and existing PRs first; continue existing work instead of duplicating it.

ONE MAIN JOB
Make the nightly price workflow commit the freshly built promos.json, so /promos publishes the same day as the set files. Do not hand-edit promos.json.

LANE
Repo: Tbaker-maker/Catchem-data, main 59bc154 (Dec 27, 2026). Branch from current main and open one PR.
You own: .github/workflows/update-sealed-prices.yml, the "Commit the rebuilt feed" step (:704), and the SET_PATHS list (:708), plus a new test.
Read only: scripts/build-public-bundle.mjs (:1133 calls writePromoFile), scripts/build-promos.mjs (:15 writes research/assets/public/promos.json), scripts/lib/promos.mjs (:51 priceDateOf, :203-210 asOf is the newest priceDate), scripts/publish-public-data.mjs (:33 and :45 build the public-data branch from the committed tree at HEAD). Do not edit scripts/publish-public-data.mjs.
Other chats own (do not edit their files or work; if you find a problem inside them, list it in Held):
- Biz #041 rev 3 (mobile chat: finances): the phone hero cut.
- Biz #042 (mobile chat: finances): the front page redesign, held until Biz #041 rev 3 merges.
- Intel #031 (mobile chat: RD): read evidence wording and the shared evidence snapshot.
- Intel #032 (mobile chat: RD): the reference grading read and the PSA slab, held until Intel #031 merges.
- Biz (mobile chat: finances): the /promos page copy in catchem-site src/promos.mjs (:104 and :188), if any wording there still needs a change after the data is current.
- Mai co-manages with Em! and merges.
Open Catchem-data PRs you must not touch or build on: #502, #521, #527, and the other open PRs.

ROOT CAUSE (Mai's check, Dec 27, 2026)
- The "Rebuild public set pages" step (:503) runs scripts/build-public-bundle.mjs, which rebuilds research/assets/public/promos.json from the published set files.
- The promo set files on main are current: research/assets/public/sets/swsh-sword-and-shield-promo-cards.json, sm-promos.json, sv-scarlet-and-violet-promo-cards.json and the other promo sets all have asOf 2026-12-27 (commit 7000ca62a, "data: public feed 2026-12-27").
- The "Commit the rebuilt feed" step adds the set files through SET_PATHS (:708) and the feed files (:719), but promos.json is in neither list. The rebuilt promos.json stays uncommitted in the runner.
- Publish (:767) builds public-data from the committed tree at HEAD (scripts/publish-public-data.mjs:46, rev-parse HEAD:research/assets/public), so the site keeps the committed copy.
- research/assets/public/promos.json was committed once, in 94bea4b6f on Dec 18, 2026, with asOf 2026-12-03, and has not changed since. Live /data/promos.json is byte identical to that committed file.

JOBS
1. Reproduce: on a clean checkout of main, run node scripts/build-public-bundle.mjs and show that research/assets/public/promos.json changes to the current day while git status shows it unstaged by the workflow's add lists. Do not commit that rebuilt file by hand.
2. Add research/assets/public/promos.json to the files committed by "Commit the rebuilt feed", in the same branch as the set files: add it only when steps.setpages.outcome is success, and restore it with git checkout when the set-page rebuild failed, the same way SET_PATHS is handled. Change nothing else in the workflow.
3. Add a test, scripts/tests/promos-commit.suite.mjs or the matching suite location, that reads .github/workflows/update-sealed-prices.yml and fails when the "Commit the rebuilt feed" step does not add research/assets/public/promos.json on set-page success. Register it wherever the other scripts/tests suites run in CI.
4. Add a freshness assertion to scripts/tests/promos.suite.mjs only if it can be done without private limits: the committed promos.json asOf is no older than the newest asOf of the promo set files it is built from, allowing the set-page failure fallback. If that would fail on main today, keep it as a check that runs after the fix and say so in the PR body.
5. Open one PR against main and write the PR body.

DONE MEANS
- One PR against main, CI green, handed to Main. Do not merge.
- The new test fails on main 59bc154 and passes on the fix. Full suite passes.
- The PR body shows the reproduction from Job 1 and explains that the next scheduled price run after merge commits the rebuilt promos.json. Do not dispatch a price run yourself.
- After Main merges, Mai checks live /data/promos.json asOf and the /promos header after the next publish.
- PR body includes this line: "Habit check: cue = the dated price on each promo card; routine = browse promos by era or source and open a card; reward = promo prices dated with the current board every day; no dark patterns (no streaks, guilt, urgency or countdowns)."

RULES
No em or en dashes anywhere you add. Copy ruling (Tyler, final): a listing is never called sold; real eBay sold data is labelled "sold" with its date; read surfaces and the homepage say "listings available"; collection, product and heatmap pages keep "listings counted"; positive wording only, no sentence built on what a number is not. Never invent data or numbers. Never hand-edit generated data, including promos.json. No price-run dispatch, no extra eBay, PPT or PkmnPrices API calls. Don't touch scripts/publish-public-data.mjs. Don't touch Catchem-data #502, #521, #527. Root-cause fixes only. Never weaken, skip or delete tests. Fake values only in fixtures and PR text. Private thresholds only in catchem-data-private. Include the Habit check line in every PR body. Do not merge or close PRs; Main merges. No spending, secrets, deploys, messages to people or payment changes. Update the PR body whenever the code changes.

KEEP GOING
After the PR is open and CI is green, re-check that main has not changed under you, rebase if needed, and keep the PR green until Main merges. Do not start any other job.

REPLY FORMAT
Put the entire reply in one copy block:
FROM: Ops #030 (mobile chat: extra work)
Plan: before state and intended result.
Built: actual changes, full PR URL, exact head sha and base, CI result, full suite passed/failed/not run, and the reproduction output.
Held: blockers, approvals needed, anything unverified.
Next: at most three concrete actions, each with an owner.

Never say done when only a plan, PR or local test exists. If blocked, name the precise blocker and the smallest safe next action.
```
