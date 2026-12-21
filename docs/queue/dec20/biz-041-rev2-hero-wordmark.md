**PASTE INTO: Biz #041 rev 2 (mobile chat: finances)**

```
FOR: Biz #041 rev 2 (mobile chat: finances)
If this prompt was already received or started, ignore this copy and do not do the work a second time.
Dec 20, 2026. Follow-up on the P0 hero black bar. PR #640 stays held. Tyler wants "prices." readable under the header without painting over the wordmark, verified at 390 and 320, scrolled and at the top.

SOURCE OF TRUTH
https://docs.google.com/document/d/1cozR5CES0FnMQ6nC-Nw3OFglZmuN_KZV43v8igjdorI
If the Google link asks you to sign in, read the repo copy instead: catchem-data-private/docs/SOURCE_OF_TRUTH.md (the Google Doc stays the master). If you can't open either, say so; never pretend you read it. Don't invent decisions, permissions or missing context. Current code and live evidence decide what's actually built. Surface conflicts.
Repo copy of this prompt: catchem-site/docs/queue/dec20/biz-041-rev2-hero-wordmark.md (Main saves it there; if it is missing, this paste is the full prompt).
Original job: catchem-site/docs/queue/dec20/biz-041-hero-black-bar.md

MISSION
Perfect Catch'em's accurate all-Pokemon tracking and reads. Accuracy and safety outrank green badges. Build and ship the fix: update the held PR, get CI green, then hand it to Main. Never stop at plans, audits or summaries. Check current main and existing PRs first; continue existing work instead of duplicating it.

ONE MAIN JOB
Revise the held hero fix so that, at 320 and 390, at the top of the page and while scrolled, "prices." stays readable and never paints over the catch'em wordmark. Nothing else on the homepage changes.

LANE
Repo: Tbaker-maker/catchem-site (live at catchemtcg.com). Main is still 497fa7e29a (merge of #638). PR #640 is open, not merged, head 35dcbee, branch biz/041-hero-black-bar. Continue on that same PR. Do not open a second PR for this fix.
You own: the homepage hero heading and its highlight, and the sticky header only as far as it covers that heading. Files: index.html (the .hl rule, the h1, and the header or logo only if the revised fix needs it without changing their look), scripts/home-hero-bar.test.mjs, and the screenshots in docs/queue/dec20/biz-041-hero-bar/.
Other chats own (do not edit their files or work; if you find a problem inside them, list it in Held):
- Biz #042 (mobile chat: finances): the front page redesign. It starts only after this fix is merged to main.
- Intel #031 and Intel #032 (mobile chat: RD): read evidence wording, the reference grading read and the PSA slab.
- Ops (mobile chat: extra work): pipelines, price runs and workflows.
- Mai co-manages with Em! and merges. Do not edit Catchem-data or catchem-data-private.
Open site PRs you must not touch or build on: #325, #436, #437, #438, #524, #526, #528, #544, #545, #546, #549, #621, #622, #623, #624, and draft docs PR #639.

WHY #640 IS HELD
The cause on main is the sticky header. Once the page scrolls, the header sits over the heading, and the wordmark's black bottom border and shadow cut across the top of "prices.".
#640 sets .hero h1 .hl to position:relative; z-index:6, one level above .site-bar (z-index 5). That stops the black cut, and it also paints "prices." on top of the catch'em wordmark:
- At 390, scrolled 70px, "prices." covers the lower part of the wordmark.
- At 390, scrolled 100px, "prices." covers the wordmark almost completely.
- At 320, scrolled 70px and 100px, "prices." covers the lower part of the wordmark, and at 100px the wordmark letters are mostly hidden behind "prices.".
- At 390, scrolled 40px, "prices." is still below the header and the wordmark is clear. The first heading line is the one passing under the header there.
- At scroll 0, at 320 and 390, the heading and wordmark are clean.
The regression test in scripts/home-hero-bar.test.mjs passes on #640 because it only checks that the top quarter of "prices." is the heading or the highlight. It does not check whether "prices." covers the wordmark. Keep that test's existing assertions, and add the wordmark check below. Never weaken, skip or delete a test.

JOBS
1. Start from PR #640, head 35dcbee. Remove the stacking lift that puts "prices." above the header and the wordmark.
2. Fix the overlap so both are true while the heading passes under the sticky header:
   - The catch'em wordmark, including its black border and shadow, stays fully visible. "prices." never paints on top of it.
   - The part of "prices." that is still below the bottom edge of the header stays readable, with the yellow highlight on its lower part. The logo's black border and shadow do not draw across that visible part.
   The portion of the heading that has scrolled into the header may pass behind the opaque header. Do not raise the heading above the header to keep that hidden portion visible.
3. Keep the header sticky, opaque, and in the same place. Do not make it see-through. Do not hide, move or restyle the logo. Do not change the heading text, the yellow #FFD23F highlight, the homepage wordmark catch'em., search, or the fan.
4. Update scripts/home-hero-bar.test.mjs so it fails on #640 head 35dcbee, where "prices." covers the wordmark, and passes on the revised fix. At 320 and 390, at scroll 0 and at the scrolled positions where the heading meets the header (about 40, 70 and 100px), assert that a point on the wordmark hits the logo, not the heading or .hl, and that the visible part of "prices." below the header is the heading or its highlight. Keep the test registered in .github/workflows/test.yml.
5. Push the revision to the same branch and update the PR body to say the z-index lift is removed and why.

DONE MEANS
- PR #640 updated, not a new PR, CI green, handed to Main. Do not merge.
- Screenshots at 320 and 390, at scroll 0, 40, 70 and 100, before this revision (the current #640 shots) and after it, attached to the PR.
- In every after shot, the catch'em wordmark is fully visible and "prices." does not cover it.
- In every after shot, any part of "prices." below the header is readable, and the yellow highlight is still there, same colour and position.
- At scroll 0, the heading, wordmark, search and fan match main.
- No horizontal overflow at 320 or 390.
- No console errors on the homepage.
- The updated test fails on 35dcbee and passes on the revision. Full suite passes.

RULES
No em or en dashes anywhere you add. Copy ruling (Tyler, final): a listing is never called sold; real eBay sold data is labelled "sold" with its date; the homepage and read surfaces say "listings available" with a date; collection, product and heatmap pages keep "listings counted"; positive wording only, no sentence built on what a number is not (banned examples: "A listing is not a sale.", "Counts are active eBay listings, not sales."). Grading reads show the catalogue card inside a PSA slab graphic wherever the card visual shows. Asking prices are a legitimate secondary signal; sold prices stay the core of every read. The homepage featured fan stays compact with all three cards visible together. Em! appears exactly once, on the number-one mover. No advice phrases, no creator names or Collectr in public copy, no condition labels on sealed products, nothing gated, no plan pricing. Never invent data or numbers. Never hand-edit generated data. No price-run dispatch, no extra eBay, PPT or PkmnPrices API calls. Don't touch scripts/publish-public-data.mjs. Don't touch catchem-site #325, #436, #437, #438, #546, #549. Root-cause fixes only. Fake values only in fixtures and PR text. Designs work at 320px, 390px and 1280px. Include this line in every PR body: "Habit check: cue = the homepage heading and search on opening the site; routine = read today's movers and search a card; reward = a clean, readable heading and dated picks every day; no dark patterns (no streaks, guilt, urgency or countdowns)." Do not merge or close PRs; Main merges. No spending, secrets, deploys, messages to people or payment changes. Update the PR body whenever the code changes.

KEEP GOING
After the PR is updated and CI is green, re-check that main has not changed under you, rebase if needed, and keep the PR green until Main merges. Do not start Biz #042 in this job.

REPLY FORMAT
Put the entire reply in one copy block:
FROM: Biz #041 rev 2 (mobile chat: finances)
Plan: before state and intended result.
Built: actual changes, full PR URL, exact head sha and base, CI result, full suite passed/failed/not run, and the before and after screenshot list.
Held: blockers, approvals needed, anything unverified.
Next: at most three concrete actions, each with an owner.

Never say done when only a plan, PR or local test exists. If blocked, name the precise blocker and the smallest safe next action.
```
