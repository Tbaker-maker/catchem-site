**PASTE INTO: Biz #041 (mobile chat: finances)**

```
FOR: Biz #041 (mobile chat: finances)
If this prompt was already received or started, ignore this copy and do not do the work a second time.
Dec 20, 2026. P0 defect: the live phone homepage hero shows a solid black bar covering the top half of "prices." in "The Pokédex of prices." Tyler confirmed it on a live phone visit on Dec 20, after #638 merged. Fix it now, before the front page redesign (Biz #042) starts.

SOURCE OF TRUTH
https://docs.google.com/document/d/1cozR5CES0FnMQ6nC-Nw3OFglZmuN_KZV43v8igjdorI
If the Google link asks you to sign in, read the repo copy instead: catchem-data-private/docs/SOURCE_OF_TRUTH.md (the Google Doc stays the master). If you can't open either, say so; never pretend you read it. Don't invent decisions, permissions or missing context. Current code and live evidence decide what's actually built. Surface conflicts.
Repo copy of this prompt: catchem-site/docs/queue/dec20/biz-041-hero-black-bar.md (Main saves it there; if it is missing, this paste is the full prompt).
Mobile UI/UX specification (GPT, Dec 20), phone is the primary design environment: https://docs.google.com/document/d/1eYkxVuzHAY8gK_PMwAbJJt5vPjbolOtO9OAV4u5D31c/edit

MISSION
Perfect Catch'em's accurate all-Pokemon tracking and reads. Accuracy and safety outrank green badges. Build and ship the fix: open one clean PR, get CI green, then hand it to Main. Never stop at plans, audits or summaries. Check current main and existing PRs first; continue existing work instead of duplicating it.

ONE MAIN JOB
Remove the black bar from the phone hero heading so "The Pokédex of prices." reads in full, with its yellow highlight under "prices." intact. Nothing else on the homepage changes in this job.

LANE
Repo: Tbaker-maker/catchem-site (live at catchemtcg.com), main 497fa7e29a (merge of #638, Dec 20, 2026, 9:04 AM PT). The live deploy serves this main: Workers Builds for 497fa7e succeeded at 9:06 AM PT, and the live HTML carries the #638 phone fan rules (index.html:136-137 rotate 3 degrees, index.html:143 .fan-date nowrap). Line numbers below are from 497fa7e; re-grep when you start.
You own: the homepage hero heading and its highlight, and the sticky header only as far as it covers that heading. Files: index.html (the .hl rule at :72, the h1 at :378, and the .site-bar rule at :43 and .logo rule at :26 only if your reproduction proves the header is the cause), plus a new test.
Other chats own (do not edit their files or work; if you find a problem inside them, list it in Held):
- Biz #042 (mobile chat: finances): the front page redesign. It starts only after this fix is merged to main.
- Intel #031 and Intel #032 (mobile chat: RD): read evidence wording, the reference grading read and the PSA slab.
- Ops (mobile chat: extra work): pipelines, price runs and workflows.
- Mai co-manages with Em! and merges. Do not edit Catchem-data or catchem-data-private.
Open site PRs you must not touch or build on: #325, #436, #437, #438, #524, #526, #528, #544, #545, #546, #549, #621, #622, #623, #624.

WHAT MAI FOUND (Dec 20, about 10:00 AM PT)
Code:
- index.html:378 markup: <h1>The Pokédex of <span class="hl">prices.</span></h1>
- index.html:72 highlight: .hero h1 .hl{background:linear-gradient(transparent 58%,var(--brand) 58%);color:inherit;padding:0 .2em 0 0;margin:0;-webkit-box-decoration-break:clone;box-decoration-break:clone}
- index.html:71 .hero h1: font 700 40px/1.02, letter-spacing -.04em, color var(--ink) #161616.
- index.html:43 .site-bar{...position:sticky;top:0;background:var(--bg);z-index:5}, height calc(56px + safe area top).
- index.html:26 .logo{...background:var(--brand);border:2.5px solid var(--ink);...box-shadow:3px 3px 0 var(--ink)}: the wordmark has a black border and a black hard shadow under its bottom edge.
- No script touches the h1 or .hl. No ::before or ::after on .hl (computed content is "none"). No ::selection rule, no prefers-color-scheme or forced-colors rule, no color-scheme meta, no service worker, no third-party script on the page. The highlight rule dates from #504 (Dec 2).
Rendered, at the top of the page (scroll 0): headless Chrome with an iPhone user agent and Playwright WebKit with iPhone 13 emulation, at 320 and 390, light and dark scheme, plus Chrome forced colors, 200 percent root text and text selection. In every one of these the heading shows clean, "prices." sits on the second line with the yellow highlight on its lower part, and element hit tests on the top quarter and centre of "prices." return SPAN.hl. No black bar. Earlier captures by Mai and the #638 PR body reported the same.
Rendered, scrolled down: this reproduces a black bar over the top half of "prices.". The header is sticky, so once the page scrolls about 60 to 70px the header sits over the heading. At scroll 70px, at 320 and at 390, the sticky header covers the top half of "prices." and the black bottom border and shadow of the catch'em. logo lie right across the cut, so the top of "prices." reads as covered by a solid black bar while the yellow highlight stays visible on the lower part. Hit tests on the top quarter of "prices." then return A.logo and HEADER.site-bar.
Candidate causes, most likely first:
1. Sticky header overlap while scrolled (reproduced, above). On a phone the page can be scrolled a little without the reader noticing: iOS Safari keeps a scroll offset when moving between the address bar states, restores scroll on reload or back navigation, or a tap nudges the page. Confirm on a real phone or WebKit with the page scrolled.
2. Text selection or an iOS text callout on "prices." draws a block over the top part of the word. In WebKit the selection block covers the top of "prices." and leaves the yellow highlight at the bottom, the same shape as the report, but it is light blue in emulation, so this only fits if the phone draws it dark.
3. A phone browser feature that repaints backgrounds or text (dark mode extensions, forced colors, reader or translation overlays). Not reproduced: dark scheme changed nothing, and forced colors removed the yellow highlight instead of adding a bar.
4. An iOS Safari painting bug with the inline gradient highlight. Not reproduced in WebKit at scroll 0.
Rule out 2 to 4 with evidence before choosing a fix, and say which cause you reproduced.

JOBS
1. Reproduce. Render the live homepage and your branch at 320x568 and 390x844 with a mobile user agent, in Chrome and in WebKit if you have it. Capture: scroll 0; scrolled 40px, 70px and 100px; dark scheme; text selected on "prices."; 200 percent text. Record for each the element stack at the top quarter of "prices." with document.elementsFromPoint. Save before screenshots.
2. Fix the root cause you reproduced.
   - If it is the sticky header: keep the heading readable while the header overlaps it, without changing the header or logo design, the wordmark or the heading text. Pick the smallest root-cause change that keeps the approved header and logo look exactly as it is at the top of the page. One acceptable direction is to let the heading scroll under the header without the logo's black border and shadow drawing across it only while the heading is covered; another is a scroll-aware rule scoped to the hero. Do not make the header see-through, and do not change where the header sits. Explain the choice in the PR body. Do not hide, move or restyle the logo.
   - If it is selection: make a selection on the heading readable, keeping the yellow highlight, without disabling text selection site wide.
   - If it is the highlight painting: replace the inline gradient with a highlight that paints behind the text in every engine (for example a background on an inline-block span, or a marker drawn behind the glyphs), keeping the same yellow #FFD23F band on the lower part of "prices.".
   - If you cannot reproduce any cause, do not ship a guess. Report every state you tested with screenshots and stop.
3. Keep everything else as is: "The Pokédex of prices.", the yellow highlight, the homepage wordmark catch'em. with its plain apostrophe, the compact three-card fan, Em! once on the number-one mover, search.
4. Add a regression test, registered in .github/workflows/test.yml, that renders the homepage at 320 and 390, scrolls so the heading passes under the header, and fails on main when the top of "prices." is covered (element at its top quarter is not the heading or its highlight). Keep every existing assertion in scripts/home-hero.test.mjs; never weaken, skip or delete tests.

DONE MEANS
- The cause is named with evidence (screenshots and element stacks), and the fix targets that cause.
- Before and after screenshots at 320 and 390, at scroll 0 and scrolled (40, 70 and 100px), attached to the PR.
- After the fix, "prices." is fully readable at 320 and 390 in every captured state, and the yellow highlight under "prices." is still there, same colour and position.
- The heading text, wordmark, search and fan are pixel-unchanged apart from the fix.
- No horizontal overflow at 320 or 390 (document scrollWidth equals the viewport width).
- No console errors on the homepage.
- New test fails before the fix and passes after; full suite passes.
- PR open against main with CI green, handed to Main. Do not merge.

RULES
No em or en dashes anywhere you add. Copy ruling (Tyler, final): a listing is never called sold; real eBay sold data is labelled "sold" with its date; the homepage and read surfaces say "listings available" with a date; collection, product and heatmap pages keep "listings counted"; positive wording only, no sentence built on what a number is not (banned examples: "A listing is not a sale.", "Counts are active eBay listings, not sales."). Grading reads show the catalogue card inside a PSA slab graphic wherever the card visual shows. Asking prices are a legitimate secondary signal; sold prices stay the core of every read. The homepage featured fan stays compact with all three cards visible together. Em! appears exactly once, on the number-one mover. No advice phrases, no creator names or Collectr in public copy, no condition labels on sealed products, nothing gated, no plan pricing. Never invent data or numbers. Never hand-edit generated data. No price-run dispatch, no extra eBay, PPT or PkmnPrices API calls. Don't touch scripts/publish-public-data.mjs. Don't touch catchem-site #325, #436, #437, #438, #546, #549. Root-cause fixes only. Fake values only in fixtures and PR text. Designs work at 320px, 390px and 1280px. Include this line in every PR body: "Habit check: cue = the homepage heading and search on opening the site; routine = read today's movers and search a card; reward = a clean, readable heading and dated picks every day; no dark patterns (no streaks, guilt, urgency or countdowns)." Do not merge or close PRs; Main merges. No spending, secrets, deploys, messages to people or payment changes. Update the PR body whenever the code changes.

KEEP GOING
After the PR is open and CI is green, re-check the live site has not changed under you (main sha), rebase if needed, and keep the PR green until Main merges. Do not start Biz #042 in this job.

REPLY FORMAT
Put the entire reply in one copy block:
FROM: Biz #041 (mobile chat: finances)
Plan: before state and intended result.
Built: actual changes, full PR URL, exact head sha and base, CI result, full suite passed/failed/not run, the cause reproduced, and the before and after screenshot list.
Held: blockers, approvals needed, anything unverified (including any cause you could not reproduce).
Next: at most three concrete actions, each with an owner.

Never say done when only a plan, PR or local test exists. If blocked, name the precise blocker and the smallest safe next action.
```
