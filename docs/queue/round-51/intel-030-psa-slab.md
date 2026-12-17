**PASTE INTO: Intel #030 (mobile chat: RD)**
```
FOR: Intel #030 (mobile chat: RD)
If this prompt was already received or started, ignore this copy and do not do the work a second time.
Round 51, Dec 16, 2026. Grading reads: PSA slab visual, plus the grading copy fixes from the Gate 10 sweep of the Dec 16 board.

SOURCE OF TRUTH
https://docs.google.com/document/d/1cozR5CES0FnMQ6nC-Nw3OFglZmuN_KZV43v8igjdorI
If the Google link asks you to sign in, read the repo copy instead: catchem-data-private/docs/SOURCE_OF_TRUTH.md (the Google Doc stays the master). If you can't open either, say so; never pretend you read it. Don't invent decisions, permissions or missing context. Current code and live evidence decide what's actually built. Surface conflicts.
Repo copy of this prompt: catchem-site/docs/queue/round-51/intel-030-psa-slab.md

MISSION
Perfect Catch'em's accurate all-Pokemon tracking and reads. Accuracy and safety outrank green badges. Build and ship working features to main: one clean PR per step, CI green, merged once CI is green, then the next step. Never stop at plans, audits or summaries. Check current main and existing PRs first; continue existing work instead of duplicating it.

ONE MAIN JOB
On grading reads, wherever the card visual shows, place the catalogue card image inside our own drawn slab graphic so the page reads as graded, not raw (Tyler's standing rule, Dec 16). In the same job, fix the grading copy the Gate 10 sweep found on the same 26 grading reads. Most urgent first: the wording that mislabels real eBay sold comps, then the slab, then the quiz.

COPY RULING (Tyler, final)
- A listing is never called sold. Real eBay sold data is labelled "sold" with its date.
- Read surfaces (read pages, Feed cards, the homepage) say "listings available" with a date. Collection, product and heatmap pages keep "listings counted".
- Positive wording only: every sentence says what the number is. No sentence is built on what a number is not. No guard sentences.
- Banned everywhere, in every variant: "A listing is not a sale.", "Listings are not sales.", "A listing is not a completed trade.", "Counts are active eBay listings, not sales.", "The heatmap is showing listings available, not sold listings.", "a count of listings for sale, not sales", and any other "not sales" or "not sold" contrast.

LANE
Repo: Tbaker-maker/catchem-site (live at catchemtcg.com), main ea6289670385cf2cecc614637d8cb64497648d65 (Dec 16, 2026, 8:11 PM PT). Catchem-data main 6fbb09fe0683ac1cb7734ad1a121a3b742139b29. Line numbers below are from those mains; re-grep when you start, because Round 50 merges will move them.
Start order: start only after Intel #029 (mobile chat: RD) has merged its last job (Job 5, src/clean-text.mjs). Intel #029 edits src/read-shape.mjs (Job 2), soldSafeText in src/ui.mjs (Job 3) and src/clean-text.mjs (Job 5). If Intel #029 is still open, wait for its last merge, then rebase on current main. If Intel #029 was never pasted into this chat, say so in your reply and start.
You own: grading read rendering and grading read copy.
- src/read-shape.mjs: gradingOf (:102-119), listingsOf (:227-249), numbersFor grading branch (:299-302), meaningFor grading branch (:404-409), recallFor grading question (:486), recallChoicesFor grading answer (:548), numbersPanel cells (:680-684), face (:731-740), renderReadShape (:913-952), learningListCard (:965-985), SHAPE_CSS (:745 onward).
- src/feed-views.mjs: readCard (:296-308), the Feed card on the Reads tab.
- src/ui.mjs, only these grading touch points: the client Feed card photo photoEl (:6060-6100) if a grading read ever draws there, and read-only checks of soldSafeText (:257-260) and BOARD_V3_KINDS (:793). Do not edit soldSafeText or listingsWording unless Job 1 finds the wording still wrong after Intel #029 Job 3 (see Job 1).
- src/share-card.mjs: only if Job 2 finds grading reads get their own share image.
- New files: src/grading-slab.mjs (the slab wrapper, shared by the read page and the Feed card) and new tests.
Other chats own (do not edit their files or lines; if you find banned copy inside them, list it in your reply for that chat):
- Intel #029 (mobile chat: RD): src/read-shape.mjs guard sentences, soldSafeText in src/ui.mjs, src/clean-text.mjs, /rip.
- Intel #028 (mobile chat: RD): /heatmap and the landing mini heatmap, src/brand-visuals.mjs, src/home-pulse.mjs.
- Biz #039 (mobile chat: finances): src/ui.mjs copy lines, palette tokens in src/design.mjs, listing count copy.
- Biz #040 (mobile chat: finances, Round 51 landing): index.html home blocks, src/home-wall.mjs, src/home-finder.mjs, src/home-landing.mjs.
- Ops #029 (mobile chat: extra work): the Pack Destruction Gate 9 page.
- Muse (Em!) owns the publish gate files in Catchem-data and verifies at Gate 10. Do not edit Catchem-data or catchem-data-private.
src/ui.mjs and .github/workflows/test.yml are shared: rebase on main before each PR, keep every other chat's lines, and resolve conflicts by keeping both sides.
Open site PRs you must not touch or build on: #325, #436, #437, #438, #546, #549 (never-touch list), plus #524, #526, #528, #544, #545, #621, #622, #623, #624.

BEFORE STATE (Mai's live check, Dec 16, about 8:20 PM PT, board asOf 2026-12-16, 26 grading reads)
- https://catchemtcg.com/feed/r/grading-giratina-vstar-crown-zenith-galarian-gallery-gg69-gg70 shows the raw catalogue card as a plain <img class="rs-face"> (src/read-shape.mjs:733). No slab anywhere (zero "slab" in the page).
- The data headline is truthful: reads.json grading-tcgcsv-478100 headline "Giratina VSTAR (Secret) GG69/GG70: raw $227.50, PSA 9 $244.97, PSA 10 $425.00 in eBay sold comps", built in Catchem-data scripts/lib/grading-reads.mjs:125. All 26 grading headlines in reads.json say "in eBay sold comps". The figures are eBay sold comps (grading.source "eBay sold comps via PkmnPrices, 90 day window").
- The live page headline (h1, src/ui.mjs:5493, from readPlainSentence) and "In plain words" both read "... in eBay listings counted comps." Cause: the read pool is passed through soldSafeText (src/ui.mjs:5474-5476), which runs listingsWording (src/feed-rank.mjs:116 onward) and swaps "sold" for "listings counted" even on real eBay sold comps. This is Intel #029 Job 3.
- The Reads tab Feed card (/feed?v=reads) shows the same swap in its title and body: "Raw: median $227.50 across 20 eBay listings counted comps, first Dec 6, last Dec 13." Its thumbnail is a plain <img class="fv-thumb"> (src/feed-views.mjs:307).
- The numbers panel shows "Listings available" over "Not on file" on the Giratina read, although the read carries thin.listingsCounted 41 and thin.listingsDate 2026-12-16 (all 26 grading reads carry both). listingsOf (src/read-shape.mjs:227-249) reads receipt, listings, tiles.listings and the item, and never row.thin.
- Advanced quiz on all 26: "Which <name> prices are on the read, and which grade figures were left off because they were not on file?" with the right answer "The raw, PSA 9, and PSA 10 prices are on the read. Figures that were not on file were left off."
- Share image: the grading read pages serve og:image https://catchemtcg.com/og.png, the generic site image with no card on it.
- Feed Top tab: /feed/lead.json holds 298 reads and zero grading reads. The 40 reads missing from it are all 26 grading, 6 rarity-band, 4 mixed and 4 artist-band. BOARD_V3_KINDS (src/ui.mjs:793) does not list "grading", "rarity-band", "mixed" or "artist-band", so isBoardV3Row (:796) fails them and keepFeedRead (:803-816) drops them from the Top feed.

STEPS (exact order; merge each step's PR once CI is green before starting the next; KEEP GOING through step 4)

1. Real eBay sold comps stay labelled "sold" on grading reads (most urgent)
- First check whether Intel #029 Job 3 already fixed this: open the Giratina read and /feed?v=reads with ?v=<timestamp>. If the headline, "In plain words" and the Feed card already say "eBay sold comps", record that in Built and go to step 2.
- If "listings counted comps" is still on any grading read or grading Feed card, fix it at the source of the swap: soldSafeText (src/ui.mjs:257-260) and listingsWording (src/feed-rank.mjs:116 onward) keep "eBay sold comps" and other real sold figures, while a listing count is still never called sold. Change only that behaviour; do not change Biz #039's listing count copy.
- Dates: the sold figures carry their dates in the read's lines ("last Dec 13"). Keep those dates. If you add a date to the headline, use only the sold dates on that read.
- Listing counts on grading reads say "listings available" with a date. The panel cell "Listings available" reads the read's own thin.listingsCounted and thin.listingsDate for grading reads, for example "41 on Dec 16". When a grading read has no dated listings figure, leave the cell out instead of printing "Not on file". Never fill it from sold.
- DONE MEANS: new test scripts/grading-sold-label.test.mjs, registered in .github/workflows/test.yml, renders every grading read in a reads.json fixture and proves the headline, "In plain words" and the Reads tab card say "sold" and never "listings counted"; the listings cell shows the dated "listings available" figure from thin; a listing count is still never called sold. If Intel #029 already added scripts/sold-comps-label.test.mjs, keep it and extend coverage instead of duplicating it. CI green, merged.

2. The slab: grading reads show the card in a slab (Tyler's rule, Dec 16)
- Build src/grading-slab.mjs exporting slabHtml(imgHtml, row) and SLAB_CSS. It wraps the existing card <img> in a drawn slab: a rounded clear case frame with a label strip across the top. Pure CSS or inline SVG only.
- The image stays the same catalogue image the page already uses (row.image, or /api/card-img where that is the source). Do not swap, crop or regenerate it. Keep the existing onerror fallback working.
- Label strip: a generic word such as "Graded" plus the grade figures that are on that read, from row.grading: "PSA 9" and "PSA 10" when those figures exist. Never print a grade the read does not carry, and never invent a grade, cert number, barcode or serial. Raw stays labelled "Raw" in the numbers panel, as today.
- Not PSA's product: no PSA logo, no copied PSA label design, colours, fonts or trademark artwork, no cert-style barcode. The slab must read as Catch'em's own illustration of a graded card. Add no "official" wording.
- Palette: case frame ink #161616, label strip paper #F7F5F0 or brand #FFD23F with ink text, no blue (scripts/palette-guard.test.mjs must stay green). Use src/design.mjs tokens.
- Where: wrap the card wherever a grading read shows it.
  - Read page: face() in src/read-shape.mjs:731-740, only when learningType(row) === "grading".
  - Feed card on the Reads tab: readCard in src/feed-views.mjs:296-308, only for grading rows.
  - learningListCard in src/read-shape.mjs:965-985, if a grading read renders there.
  - The client Feed card photo photoEl in src/ui.mjs:6060-6100, if grading reads draw there once they reach Top.
  - Share/OG image: grading read pages serve the generic /og.png today, so there is nothing to wrap. If you find a per-read share image that shows the card for a grading read, put the card in the slab there too and say so. Do not build a new share image.
- Non-grading reads keep their current visual exactly.
- Works at 390px and 1280px: the slab keeps the card's aspect ratio, never overflows, and the label strip text stays readable on a phone.
- DONE MEANS: new test scripts/grading-slab.test.mjs, registered in .github/workflows/test.yml. It renders a fixture grading read (fake values only) through renderReadShape and readCard and asserts: the card <img> sits inside the slab wrapper (for example class "gr-slab") on the read page and on the Feed card; the label strip text matches the grade figures on that fixture read and carries no grade the fixture lacks; the img src is unchanged from the fixture image; a fixture non-grading read renders with no slab wrapper. scripts/read-shape.test.mjs and scripts/feed-views.test.mjs stay green and unchanged in intent. Palette guard green. CI green, merged.

3. Advanced grading quiz asks only about figures on the read
- recallFor (src/read-shape.mjs:486): replace "Which <name> prices are on the read, and which grade figures were left off because they were not on file?" with a positive question about the figures on the read, for example "Which <name> prices are on the read, and what does each one count?"
- recallChoicesFor (src/read-shape.mjs:548): replace "The raw, PSA 9, and PSA 10 prices are on the read. Figures that were not on file were left off." with a positive answer built from the grade figures on that read, for example "Raw is the copy before grading, PSA 9 is the PSA 9 copy, and PSA 10 is the PSA 10 copy." Name only figures on that read.
- Also rewrite the grading fallbacks in meaningFor (:408-409), "Gem rate, pop, and fee are not on this read, so they are left off.", "Gem rate, pop, and fee are not on this read." and "No grade source is on this read.": when a figure is missing, leave that line out instead of describing what is missing.
- DONE MEANS: the step 2 test (or a new scripts/grading-quiz.test.mjs, registered) renders all grading reads in the fixture at all three levels and asserts zero "not on file", zero "left off" and zero "not on this read" in the quiz and "What this means"; the question and right answer name only figures on the read. CI green, merged.

4. Feed Top tab finding, then live QA
- Do not change Top tab eligibility in this job. Confirm the diagnosis above on current main (/feed/lead.json with ?v=<timestamp>, BOARD_V3_KINDS at src/ui.mjs:793) and report in Held: how many grading reads are missing from Top, the cause, and whether the same cause drops the rarity-band, mixed and artist-band reads.
- After the last merge, open with ?v=<timestamp> at 390px and 1280px: three grading reads, for example /feed/r/grading-giratina-vstar-crown-zenith-galarian-gallery-gg69-gg70, /feed/r/grading-espeon-vmax-fusion-strike-270-264-swsh08-fusion-strike and /feed/r/grading-charizard-gx-hidden-fates-shiny-vault-sv49-sv94, plus /feed?v=reads. Check: the card sits in the slab on the read page and the Reads tab card; the label matches the grades on that read; zero "listings counted" on those reads; real sold comps say "sold" with their dates; "listings available" shows with its date; zero "not on file" in the quiz and panel; no blue; no console or fetch errors; the rest of the read page and Feed still loads. Report what you saw, with the board date.

RULES
No em or en dashes anywhere you add. Palette: ink #161616, paper #F7F5F0, brand #FFD23F, no blue. No advice phrases ("not advice" only on /terms and /faq). Follow the COPY RULING above. No "No data", "hidden gem", streak, urgency, guilt, scare or gambling-style copy, and no dark patterns. Never name Collectr or creators. No condition labels on sealed products. Nothing gated, no plan pricing. Never invent data or numbers. Never hand-edit generated data. Don't touch scripts/publish-public-data.mjs. Don't touch Catchem-data #499, #502, #507, #521, #527, #560, #568, #605, #611, #616, #619 to #622, or catchem-site #325, #436, #437, #438, #546, #549. Root-cause fixes only. Never weaken, skip or delete tests. Register every new test file in .github/workflows/test.yml. Fake values only in fixtures and PR text. Include this line in every PR body: "Habit check: cue = the Grading chip and slab on the daily grading read; routine = compare raw, PSA 9 and PSA 10 sold medians against break-even; reward = a clear graded view with every figure dated; no dark patterns (no streaks, guilt, urgency or countdowns)." Designs work at 390px and 1280px. Merge each step's PR yourself once CI is green and the full suite passes, with gh pr merge --squash --match-head-commit <full sha>; never use --auto or --delete-branch. If CI is red or anything looks off, hold the PR and say why. No spending, secrets, deploy-setting changes, messages to people or payment changes. Update the PR body whenever the code changes. KEEP GOING through all four steps, merging each once CI is green.

REPLY FORMAT
Put the entire reply in one copy block:
FROM: Intel #030 (mobile chat: RD)
Plan: before state and intended result.
Built: actual changes, full PR URL(s), exact head sha, merge sha, CI result, full suite passed/failed/not run, and the live check of the three grading reads.
Held: blockers, approvals needed, anything unverified, and the Feed Top tab finding.
Next: at most three concrete actions, each with an owner.

Never say done when only a plan, PR or local test exists. If blocked, name the precise blocker and the smallest safe next action.
```
