**PASTE INTO: Intel #029 (mobile chat: RD)**
FOR: Intel #029 (mobile chat: RD)
If this prompt was already received or started, ignore this copy and do not do the work a second time.

SOURCE OF TRUTH
https://docs.google.com/document/d/1cozR5CES0FnMQ6nC-Nw3OFglZmuN_KZV43v8igjdorI
If the Google link asks you to sign in, read the repo copy instead: catchem-data-private/docs/SOURCE_OF_TRUTH.md (the Google Doc stays the master). If you can't open either, say so; never pretend you read it. Don't invent decisions, permissions or missing context. Current code and live evidence decide what's actually built. Surface conflicts.
Repo copy of this prompt: catchem-site/docs/queue/round-50/intel-029.md

MISSION
Perfect Catch'em's accurate all-Pokemon tracking and reads. Accuracy and safety outrank green badges. Build and ship working features to main: one clean PR per job, CI green, merged once CI is green, then the next job. Never stop at plans, audits or summaries. Check current main and existing PRs first; continue existing work instead of duplicating it.

ONE MAIN JOB
Fix five live site render and copy bugs, in the order below, most urgent first. Each fix is its own PR and merges before the next starts.

LANE
Repo: Tbaker-maker/catchem-site (site, live at catchemtcg.com), main d44c7599ca67ae6c81f2006c52c0c2c6b9c9e296 (Dec 15, 2026). Line numbers below are from that main; re-grep when you start.
You own: Jobs 1 to 5 below.
Other chats own: Biz #039 (mobile chat: finances) owns site listing count copy, take-line stamps, "Paid link", the blue palette, /status and the delayed banner, and edits src/ui.mjs copy lines (around :1272, :1451, :4830, :6191). Intel #028 (mobile chat: RD) owns the Heatmap page and landing mini heatmap (src/brand-visuals.mjs, src/home-pulse.mjs). Ops #029 (mobile chat: extra work) keeps its own separate page job. Do not edit their files or lines.
Order on src/ui.mjs: Biz #039 goes first. Before you edit src/ui.mjs (Job 3 touches soldSafeText callers around :5474), check whether Biz #039 Job 1 has merged. If it has not, do Jobs 1 and 2 first (they do not need src/ui.mjs), then rebase onto current main after Biz #039 Job 1 merges. Never revert a Biz #039 copy change.
Do not edit Catchem-data or catchem-data-private. Muse (Em!) owns the publish gate files there. If Job 1 turns out to need a data repo change, fix what the site can fix at render time, and list the data side in Held for Mai.
Do not touch open site PRs #325, #436, #437, #438, #546, #549, #524, #526, #528, #544, #545, or #621 to #624.

JOBS (exact order; merge each once CI is green before starting the next; KEEP GOING through Job 5)

1. $0.01 no-price placeholder showing as a price crash (highest priority)
- The problem: a $0.01 value that stands in for "no price" is treated as a real price, so a page or read shows a crash or drop that never happened.
- Mai's check on Dec 15: live reads.json (338 reads), all 338 /feed/r/<id> pages, search-lite.json and the Dec 15 daily price file held no $0.01 market price. The collection import code says price columns from an import file are never read (src/collectr-import.mjs:8-10 and :165), and holdings are priced from search-lite (price only when > 0, :260). So first reproduce the bug: find every place a 0.01 value can enter as a price (collection rows and totals, "Value over time", "Top movers", "Move in percent", product and card pages, read builders' inputs, price history points) and write a failing test that shows the crash.
- Build: treat a 0.01 no-price placeholder as no price everywhere it is read: show "No price on file" (never "No data"), leave it out of totals, moves and charts, and never build a drop or crash read from it. Real prices of a few cents (0.03 to 0.05 exist on file) stay real prices; only the placeholder is treated as no price. Fix the root cause where the value is read, not by hiding the output.
- DONE MEANS: a reproducing test that failed before the fix and passes after, registered in .github/workflows/test.yml, proving a 0.01 placeholder renders as no price and creates no drop, crash or move figure, while a real $0.05 price still shows. If you cannot reproduce it anywhere, do not guess a fix: report exactly where you looked, with evidence, in Held. CI green, merged.

2. Read page renderer prints "A price figure is not on this read." (fix the class, not the page)
- Live check on Dec 15: the sentence shows on 188 of 338 read pages, and on each one it also reaches "What this means" and the quiz. On /feed/r/deep-set-shining-legends it sits beside the real figures ($1,534.78, up 60%), and "What this means" ends "A price figure is not on this read.." with a double period. Em!'s sweep found 145 reads with the exact exposure shape (104 deep, 41 breadth: no single price field, all five layers present) and zero reads with guard phrasing in their data. It is render time only.
- Cause: src/read-shape.mjs learningType (~:287-295) only knows five read types (grading, market, lesson, move and one more). numbersFor (~:297-361) then looks for a single price field and falls back to "A price figure is not on this read." (:361). meaningFor (~:391) and recallFor (~:475) build "What this means" and the quiz from that line.
- Build:
  - Aggregate reads (deep, breadth, set, rotation, news and any other kind without a single price field) render their numbers from their own receipt figures and lines on file (for example receipt.now, receipt.n, receipt.year, receipt.priced, up, down, flat, and the read's own dated lines). Use only figures on that read.
  - When a read has no numbers line at all, suppress "The numbers" panel and the quiz questions built from it. Never print a guard sentence or any "is not on this read" filler in the panel, "What this means" or the quiz.
  - Trim double periods ("..") wherever these lines are joined.
  - Remove the fallback strings "A price figure is not on this read." and the other guard style fillers in numbersFor where they can reach a page; a missing figure means the line or panel is left out.
- DONE MEANS: new test scripts/read-shape-aggregate.test.mjs, registered in .github/workflows/test.yml, with regression checks on deep-set-shining-legends and one breadth read (for example breadth-set-me-30th-celebration-classic-collection) proving the numbers come from their own receipt figures; plus a check that renders every read in the published reads.json at all three levels and fails if "A price figure is not on this read" or ".." appears anywhere in the panel, "What this means" or the quiz. Existing read-shape tests stay green and unchanged in intent. CI green, merged.

3. Grading read pages relabel real eBay sold comps as listings
- Live check on Dec 15: 20 grading read pages show headlines like "raw $243.42, PSA 9 $253.75, PSA 10 $581.00 in eBay listings counted comps." while the data says "in eBay sold comps".
- Cause: soldSafeText in src/ui.mjs (:257-260, called around :5474-5476 and elsewhere) runs listingsWording from src/feed-rank.mjs (:116 onward), which swaps "sold" for "listings counted" even on real eBay sold comps.
- Build: real eBay sold data stays labelled "sold" with its date. Make soldSafeText and listingsWording keep "eBay sold comps" (and other real sold figures that carry their date) while still keeping listings from being called sold. Do not change Biz #039's listing count copy.
- DONE MEANS: new test scripts/sold-comps-label.test.mjs, registered in .github/workflows/test.yml, renders every grading read in reads.json and proves real sold comps read "sold" with their date and never "listings counted comps"; a listing count is still never called sold. CI green, merged.

4. /rip says "Not advice."
- Live check on Dec 15: /rip serves "Not advice." 4 times: meta description, og:description and twitter:description (src/seo.mjs:99) and the visible intro "History-based estimates from dated pull rates and our singles prices. Not advice." The visible intro comes from the note field of published data/derived/rip-roi.json (src/rip.mjs:133 reads doc.note, :213 prints it). src/read-sheet.mjs:356 ends the rip card source line with "Not advice".
- Build: remove "Not advice." from the /rip intro, the /rip meta, og and twitter descriptions, and the rip card source line. For the visible intro, strip only the trailing "Not advice." at render time in src/rip.mjs; do not edit generated data. A "not advice" note lives only on /terms and /faq; leave those alone. Do not edit terms or privacy text. Update scripts/rip.test.mjs so it asserts the note is absent.
- DONE MEANS: served /rip HTML has zero "Not advice", including meta tags; /faq keeps its section. CI green, merged.

5. Broken "; ;" source lines
- Live check on Dec 15: 25 read pages show a source line like "TCGplayer market, Dec 15, 2025 to Dec 15; ; Aug 24".
- Cause: src/clean-text.mjs (:37) strips data file names such as sets.json and rotation-status.json and leaves the "; " separators behind.
- Build: when cleanText removes a file name, also remove the separator it leaves, and collapse any "; ;", leading or trailing ";" and doubled spaces, keeping the real source names and dates.
- DONE MEANS: new test scripts/clean-text-separators.test.mjs, registered in .github/workflows/test.yml, proves the Shining Legends source string renders with no "; ;" and keeps its dates, and that rendering every read in reads.json leaves zero "; ;" on any page. CI green, merged.
- After the last merge: live re-QA at 390px and 1280px, cache-busted (?v=), of /feed, a read page of each kind, /rip, /collection and /status: every data section loads, zero guard sentences, zero "; ;", zero "listings counted comps" on grading reads, zero "Not advice." on /rip.

RULES
No em or en dashes anywhere you add. Palette: ink #161616, paper #F7F5F0, brand #FFD23F, no blue. No advice phrases (no "not advice" outside /terms and /faq). A listing is never called sold. Real eBay sold data is labelled "sold" with its date. Read surfaces say "listings available" with a date. Collection, product and heatmap pages keep "listings counted". Positive wording only: no sentence built on what a number is not, and no guard sentences. No creator names, Collectr, "No data", "hidden gem", streak, urgency or guilt copy, or internal jargon in public copy. No condition labels on sealed products. Nothing gated, no plan pricing. Never invent data or numbers. Never hand-edit generated data. Don't touch scripts/publish-public-data.mjs. Don't touch Catchem-data #499, #502, #507, #521, #527, #560, #568, #605, #611, #616, #619 to #622, or catchem-site #325, #436, #437, #438, #546, #549. Root-cause fixes only. Never weaken, skip or delete tests. Register every new test file in .github/workflows/test.yml. Include a "Habit check:" line (cue, routine, honest reward, no dark patterns) in every PR body. Designs work at 390px and 1280px. Merge each job's PR yourself once CI is green and the full suite passes, with gh pr merge --squash --match-head-commit <full sha>; never use --auto or --delete-branch. If CI is red or anything looks off, hold the PR and say why. No spending, secrets, deploy-setting changes, messages to people or payment changes. Update the PR body whenever the code changes. KEEP GOING through the list, merging each job once CI is green.

REPLY FORMAT
Put the entire reply in one copy block:
FROM: Intel #029 (mobile chat: RD)
Plan: before state and intended result.
Built: actual changes, full PR URL(s), exact head sha, merge sha, CI result, full suite passed/failed/not run.
Held: blockers, approvals needed, anything unverified.
Next: at most three concrete actions, each with an owner.

Never say done when only a plan, PR or local test exists. If blocked, name the precise blocker and the smallest safe next action.
