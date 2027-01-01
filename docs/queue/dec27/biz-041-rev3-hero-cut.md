**PASTE INTO: Biz (mobile chat: finances)**

```
FOR: Biz #041 rev 3 (mobile chat: finances)
If this prompt was already received or started in this chat, ignore this copy and do not do the work a second time.
Dec 27, 2026. P0 hero follow-up. PR #640 (Biz #041 rev 2) merged on Dec 21 as 825753f, and it removed the z-index lift that painted "prices." over the wordmark. The original cut is still live: at 390px and 320px, scrolled about 70px, the sticky header covers the top 27px of the 51px "prices." line. Fix that cut without putting "prices." over the wordmark. Biz #042 stays held until this fix is merged and Mai verifies it live.

SOURCE OF TRUTH
https://docs.google.com/document/d/1cozR5CES0FnMQ6nC-Nw3OFglZmuN_KZV43v8igjdorI
If the Google link asks you to sign in, read the repo copy instead: catchem-data-private/docs/SOURCE_OF_TRUTH.md (the Google Doc stays the master). If you can't open either, say so; never pretend you read it. Don't invent decisions, permissions or missing context. Current code and live evidence decide what's actually built. Surface conflicts.
Repo copy of this prompt: catchem-site/docs/queue/dec27/biz-041-rev3-hero-cut.md (if it is missing, this paste is the full prompt).
Earlier prompts: catchem-site/docs/queue/dec20/biz-041-hero-black-bar.md and docs/queue/dec20/biz-041-rev2-hero-wordmark.md (draft PR #639).

MISSION
Perfect Catch'em's accurate all-Pokemon tracking and reads. Accuracy and safety outrank green badges. Build and ship the fix: open one clean PR, get CI green, then hand it to Main. Never stop at plans, audits or summaries. Check current main and existing PRs first; continue existing work instead of duplicating it.

ONE MAIN JOB
On phones, keep the whole "prices." line visible and uncut for as long as any part of it is on screen, while the catch'em wordmark stays fully visible. Nothing else on the homepage changes.

LANE
Repo: Tbaker-maker/catchem-site (live at catchemtcg.com). Main is 825753f (merge of #640, Dec 21, 2026, 12:22 AM PT). Branch from current main and open one new PR. Do not reopen or push to #640.
You own: the homepage hero heading and the sticky header only as far as it covers that heading. Files: index.html (the .hero h1 rule at :71, the .hl rule at :72, the h1 markup at :378, and .site-bar at :43 only if the fix needs it without changing its look), scripts/home-hero-bar.test.mjs, and before and after screenshots under docs/queue/dec27/biz-041-rev3-hero/.
Other chats own (do not edit their files or work; if you find a problem inside them, list it in Held):
- Biz #042 (mobile chat: finances): the front page redesign. Held until this fix is merged and verified live.
- Intel #031 (mobile chat: RD): read evidence wording ("listings counted comps") and the shared evidence snapshot.
- Intel #032 (mobile chat: RD): the reference grading read, the PSA slab and the evidence graphic. Held until Intel #031 merges.
- Ops #030 (mobile chat: extra work): /promos stuck on Dec 3, in Catchem-data.
- Mai co-manages with Em! and merges. Do not edit Catchem-data or catchem-data-private.
Open site PRs you must not touch or build on: #325, #436, #437, #438, #524, #526, #528, #544, #545, #546, #549, #621, #622, #623, #624, and draft docs PR #639.

ROOT CAUSE (Mai's live check, Dec 27, 2026, x-data-version 2026-12-27)
- index.html:43 .site-bar{...position:sticky;top:0;background:var(--bg);z-index:5}, height calc(56px + safe area top). It is opaque and stays at the top of the viewport while the page scrolls.
- index.html:72 .hero h1 .hl is in normal flow with z-index auto, so it paints under the header.
- index.html:378 <h1>The Pokédex of <span class="hl">prices.</span></h1>.
- Live at 390x844 and 320x568, scroll 0: header bottom 56, "prices." box top 98.8, bottom 149.8, height 51. Clean.
- Scroll 40: "prices." top 58.8, still below the header. Clean.
- Scroll 70: "prices." top 28.8, bottom 79.8. The header covers 56 - 28.8 = 27.2px of the 51px line. Points sampled down the middle of "prices." hit SPAN.logo-word, A.logo and HEADER.site-bar before SPAN.hl.
- Scroll 100: "prices." top -1.2, bottom 49.8, fully behind the header.
- 1280 wide: "prices." top is 270 at scroll 70 and 240 at scroll 100, so desktop is clean.
- Why rev 1 painted "prices." over the wordmark: commit 35dcbee added position:relative;z-index:6 to .hl, one level above the header's z-index 5, so the highlight painted over the header and the wordmark.
- Why rev 2 left the cut: commit 2278b21 removed that lift, and the squash merge 825753f changed no CSS or HTML at all (only .github/workflows/test.yml, scripts/home-hero-bar.test.mjs and screenshots). Main today has the same hero CSS as before #640.
- The test lets the cut through: scripts/home-hero-bar.test.mjs checks only the part of "prices." below the header ("visible prices below the header is the heading"), and at scroll 70 it asserts hit.hlTop < hit.barBottom, which requires the heading to be under the header.

JOBS
1. Reproduce on current main at 390x844 and 320x568, scroll 0, 40, 70 and 100, and at 1280x800. Save the before screenshots.
2. Apply the surgical fix on phones only (max-width 759px), in index.html:
   .hero h1{position:sticky;top:calc(56px + env(safe-area-inset-top, 0px));z-index:4;background:var(--bg)}
   The heading stops right under the sticky header instead of sliding beneath it, so "prices." stays whole. z-index 4 keeps it under the header (z-index 5), so it can never paint over the wordmark. The opaque background keeps the lede and later hero content from showing through the letters while they scroll behind the pinned heading. The heading releases when .hero ends and scrolls away with it.
   Mai prototyped this on the live page on Dec 27: at 390 and 320, scroll 40, 70, 100, 160 and 240, "prices." was fully below the header (covered 0) and the wordmark hit was the logo. At scroll 0 the layout matched live.
   Do not add position:relative or any z-index to .hl. Do not raise the heading or the highlight above the header. Do not make the header see-through, and do not hide, move or restyle the logo. Do not change the heading text, the yellow #FFD23F highlight, search, the fan or the featured read.
3. Update scripts/home-hero-bar.test.mjs:
   - Keep every existing wordmark assertion and the no sideways scroll and no console error checks.
   - Replace the scroll 70 assertion that requires hit.hlTop < hit.barBottom with the opposite check: while any part of "prices." is on screen, its top is at or below the header bottom (hlTop >= barBottom - 1).
   - At 320 and 390, at scroll 0, 40, 70, 100 and 160, sample five points down the middle of "prices." (5%, 25%, 50%, 75%, 95% of its height). Every point that is inside the viewport must hit SPAN.hl or H1, never the header, the logo or the wordmark.
   - At the same widths and scrolls, a point in the middle of the wordmark hits A.logo or SPAN.logo-word, never the heading or .hl.
   - Assert .hl has no z-index above the header.
   - Add 1280x800 at scroll 0 and 70: the heading, wordmark, search and fan match main, and "prices." is fully visible.
   - The updated test must fail on main 825753f at 320 and 390, scroll 70, and pass on your fix. Keep it registered in .github/workflows/test.yml (:44).
4. Open one PR against main with the screenshots, and write the PR body.

DONE MEANS
- One new PR against main, CI green, handed to Main. Do not merge.
- Screenshots at 320 and 390, scroll 0, 40, 70, 100 and 160, and at 1280, scroll 0 and 70, before and after, attached to the PR.
- In every after shot at 320 and 390, "prices." is whole whenever any part of it is on screen, and the catch'em wordmark, including its black border and shadow, is fully visible.
- At scroll 0, the heading, wordmark, search and fan match main at 320, 390 and 1280.
- No horizontal overflow at 320, 390 or 1280. No console errors on the homepage.
- The updated test fails on 825753f and passes on the fix. Full suite passes.
- PR body lists the root cause, the fix, the test change and this line: "Habit check: cue = the homepage heading and search on opening the site; routine = read today's movers and search a card; reward = a clean, readable heading and dated picks every day; no dark patterns (no streaks, guilt, urgency or countdowns)."

RULES
No em or en dashes anywhere you add. Copy ruling (Tyler, final): a listing is never called sold; real eBay sold data is labelled "sold" with its date; the homepage and read surfaces say "listings available" with a date; collection, product and heatmap pages keep "listings counted"; positive wording only, no sentence built on what a number is not (banned examples: "A listing is not a sale.", "Counts are active eBay listings, not sales.", "A price figure is not on this read."). Grading reads show the catalogue card inside a PSA slab graphic wherever the card visual shows. Asking prices are a legitimate secondary signal; sold prices stay the core of every read. The homepage featured fan stays compact with all three cards visible together. No advice phrases, no creator names or Collectr in public copy, no condition labels on sealed products, nothing gated, no plan pricing. Never invent data or numbers. Never hand-edit generated data. No price-run dispatch, no extra eBay, PPT or PkmnPrices API calls. Don't touch scripts/publish-public-data.mjs. Don't touch catchem-site #325, #436, #437, #438, #546, #549. Root-cause fixes only. Never weaken, skip or delete tests; the scroll 70 assertion above is replaced by a stricter one. Fake values only in fixtures and PR text. Designs work at 320px, 390px and 1280px. Include the Habit check line in every PR body. Do not merge or close PRs; Main merges. No spending, secrets, deploys, messages to people or payment changes. Update the PR body whenever the code changes.

KEEP GOING
After the PR is open and CI is green, re-check that main has not changed under you, rebase if needed, and keep the PR green until Main merges. Do not start Biz #042 in this job.

REPLY FORMAT
Put the entire reply in one copy block:
FROM: Biz #041 rev 3 (mobile chat: finances)
Plan: before state and intended result.
Built: actual changes, full PR URL, exact head sha and base, CI result, full suite passed/failed/not run, and the before and after screenshot list.
Held: blockers, approvals needed, anything unverified.
Next: at most three concrete actions, each with an owner.

Never say done when only a plan, PR or local test exists. If blocked, name the precise blocker and the smallest safe next action.
```
