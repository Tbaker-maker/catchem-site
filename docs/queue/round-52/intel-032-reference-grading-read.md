**PASTE INTO: Intel #032 (mobile chat: RD)**
```
FOR: Intel #032 (mobile chat: RD)
If this prompt was already received or started, ignore this copy and do not do the work a second time.
Dec 20, 2026. Perfected Read, P1 reference grading read: build ONE grading read, Team Rocket's Mewtwo ex #231/182, to the spec, with the PSA slab and a self-contained evidence graphic creators can reuse as is, and pass it against the acceptance register before anything rolls out library-wide.

SOURCE OF TRUTH
https://docs.google.com/document/d/1cozR5CES0FnMQ6nC-Nw3OFglZmuN_KZV43v8igjdorI
If the Google link asks you to sign in, read the repo copy instead: catchem-data-private/docs/SOURCE_OF_TRUTH.md (the Google Doc stays the master). If you can't open either, say so; never pretend you read it. Don't invent decisions, permissions or missing context. Current code and live evidence decide what's actually built. Surface conflicts.
Perfected Read spec (GPT, Dec 20), sections 07, 08, 09, 15 and 17: https://docs.google.com/document/d/1MovuAkOQ3sw36pxcFDC4FwNugej2tHsyzxu4vEm3YBA/edit
If you can't open the spec, the acceptance register in Step 4 below is copied from its section 17. Where the spec and the COPY RULING below differ, the COPY RULING wins.
Repo copy of this prompt: catchem-site/docs/queue/round-52/intel-032-reference-grading-read.md (Main saves it there; if it is missing, this paste is the full prompt).

MISSION
Perfect Catch'em's accurate all-Pokemon tracking and reads. Accuracy and safety outrank green badges. Build and ship working features: open one clean PR, get CI green, then hand it to Main. Never stop at plans, audits or summaries. Check current main and existing PRs first; continue existing work instead of duplicating it.

ONE MAIN JOB
Build one reference grading read that is accurate, visual, and friendly to collectors and content creators. Tyler's emphasis, in his words: "visuals, content creator and user friendly". It must pass every acceptance register item before any other read changes. Do not roll the new layout out to other reads in this job.

START ORDER
Start only after the Intel #031 (mobile chat: RD) P0 evidence semantics PR is merged to catchem-site main. If it is not merged yet, say so in your reply and wait. Then branch from current main.

COPY RULING (Tyler, final)
- A listing is never called sold. Real eBay sold data is labelled "sold" with its date. Do not use "Completed sales".
- Read surfaces (read pages, Feed cards, the homepage) say "listings available" with a date. Collection, product and heatmap pages keep "listings counted".
- Positive wording only: every sentence says what the number is. No sentence is built on what a number is not. No guard sentences, no "not on file", no "left off", no "is not on this read".
- On grading reads, wherever the card visual shows, the catalogue card image sits inside a PSA slab graphic so the page reads as graded, not raw (Tyler, standing rule, Dec 16).
- Reads vary wording and angle per card, using only facts from that card's real data. Similar reads are fine but never identical back to back.
- Asking prices are a legitimate secondary signal, labelled as asks with their date. Sold prices stay the core of every read.
- Gem rate keeps the published figure and its published denominator: grade 10 copies divided by all graded copies on file across PSA, BGS, CGC and SGC. Name that denominator beside the figure. Do not switch to PSA only.
- No em or en dashes anywhere.

LANE
Repo: Tbaker-maker/catchem-site (live at catchemtcg.com). Line numbers are from main 497fa7e; re-grep on the main you branch from, after Intel #031.
You own for this job: the read page of the one reference read, and its Feed card on the Reads tab.
- src/read-shape.mjs: gradingOf (:102-119), face (:731-740, plain <img class="rs-face">), numbersPanel (:644-687), meaningFor grading branch (:404-409), recallFor (:475) and recallChoicesFor (:531) grading quiz, renderReadShape (:913-952), SHAPE_CSS.
- src/feed-views.mjs: readCard (:296-308), only for this grading read's card if it shows there.
- src/read-evidence.mjs: the snapshot Intel #031 adds; read from it, and extend it only for grading fields.
- New files: src/grading-slab.mjs if no slab helper exists yet, src/read-evidence-graphic.mjs (the self-contained graphic), and new tests.
Other chats own (do not edit their files or work; list anything you find there in Held):
- Biz #041 (mobile chat: finances): the P0 homepage hero black bar fix.
- Biz #042 (mobile chat: finances): the front page redesign, including the featured read block in src/home-landing.mjs (renderFeatured, the <img class="home-read-img"> at about :306). Do not edit src/home-landing.mjs, index.html or homepage CSS. Build the slab and the graphic as shared helpers Biz #042 can call for the homepage featured read, and name the helper and how to call it in the PR body.
- Intel #031 (mobile chat: RD): P0 evidence semantics, which must merge first.
- Ops (mobile chat: extra work): pipelines, price runs and workflows.
- Mai co-manages with Em! and merges. Do not edit Catchem-data or catchem-data-private.
Open site PRs you must not touch or build on: #325, #436, #437, #438, #524, #526, #528, #544, #545, #546, #549, #621, #622, #623, #624.

REFERENCE READ
Team Rocket's Mewtwo ex #231/182, id grading-tcgcsv-633031, page /feed/r/grading-tcgcsv-633031. It is the homepage featured read today, so the reference is the read collectors meet first. Published figures on the Dec 18 edition, for checking only; use the edition live when you build:
- Raw: eBay sold median $297.50, 20 comps, first Dec 5, last Dec 13.
- PSA 9: eBay sold median $320.00, 5 comps, last Dec 8.
- PSA 10: eBay sold median $730.00, 11 comps, last Dec 8.
- Grading fee $39.99; break-even $337.49 before shipping and selling fees. PSA 10 median $392.51 above break-even; PSA 9 median $17.49 below it.
- Listings available on eBay: 67 on Dec 18.
- Population: 36,195 copies graded, 21,513 of them grade 10, gem rate 59.44%, pop dated Nov 29. Source: eBay sold comps via PkmnPrices; pop from PSA, BGS, CGC and SGC population reports via PkmnPrices (GemRate).
- Image: https://images.pokemontcg.io/sv10/231_hires.png

BEFORE STATE (Mai's check, Dec 20, live x-data-version 2026-12-18)
- All 21 grading read pages render the catalogue image as a plain <img class="rs-face">, and the homepage featured read uses a plain <img class="home-read-img">. No PSA slab anywhere.
- Beginner "What this means" on every grading read is the template "<card>: raw, PSA 9, and PSA 10 are the three prices." Intel #031 moves this to the published meaning; confirm.
- The Advanced quiz still asks "which grade figures were left off because they were not on file?" with the answer "Figures that were not on file were left off."
- Novice "What this means" prints "Gem rate 59.44." with no percent sign.
- The numbers panel sits beside a tile headed "Since Dec 2026" sourced "eBay asks".

STEPS (in this order, one PR)

1. PSA slab wherever the card visual shows on this read
- Draw our own slab in HTML and CSS (label strip on top, clear case, the catalogue image inside). Never use a photo of a real slab or another company's artwork.
- Label strip: card name, set and number, and "PSA" with no grade number, because the read compares raw, PSA 9 and PSA 10 and the pictured copy is the catalogue image. Never print a grade the read does not support.
- Wrap the card on the reference read page (face) and on its Reads tab Feed card if it draws there. Other reads keep their current visual in this job.
- Keep the card's aspect ratio. The slab never overflows at 320px, 390px or 1280px, and the strip text stays readable on a phone.
- Do not add an unslabbed raw comparison image. If the spec's side by side raw, PSA 9 and PSA 10 comparison is built, every card image in it sits in the slab until Tyler rules on the raw side.

2. Evidence block as a self-contained research graphic
Build the evidence block from the Intel #031 snapshot so it reads on its own as a screenshot or export, with no page chrome needed:
- Catch'em name and the dated edition (board date).
- Product identity: Team Rocket's Mewtwo ex, set SV10: Destined Rivals, #231/182, with the card in the PSA slab.
- Raw, PSA 9 and PSA 10 eBay sold medians, each with its comp count and sale dates.
- Listings available on eBay, with its date.
- Population and gem rate, with the pop date and the denominator named ("grade 10 copies of all graded copies on file, PSA, BGS, CGC and SGC"). Never present the gem rate as a chance of getting a PSA 10.
- Grading fee and break-even, labelled "before shipping and selling fees".
- Source line.
- Footer: "Research by Catch'em, catchemtcg.com" and the read's link.
Every figure comes from the published record. A figure the record lacks is left out, with no sentence about it. The graphic uses the black, yellow and cream palette, fits 320px wide, and stays legible when captured at phone width. If a download or copy image control is added, it exports this same graphic with the same figures.

3. Three levels, and copy for this read
- Beginner stays the default. "1 The numbers" and the evidence block stay visible and identical in Beginner, Novice and Advanced. Switching levels keeps the section and scroll position.
- Beginner explains in plain words; Novice adds relationships (sold medians against break-even); Advanced adds method (sample sizes, dates, population source). Each level uses only this card's real figures.
- "What this means" uses the published meaning for this read, worded for this card, never the shared template line.
- Rewrite the Advanced grading quiz on this read as a positive question about the figures on the read, with a positive answer.
- Gem rate shows with a percent sign.
- Any eBay asks tile on this read is labelled "eBay asks" with its day, beside the eBay sold figures.

4. Acceptance register (spec section 17), item by item
Put this table in the PR body, one row per item, with Pass, Fail or Not applicable, and the evidence (screenshot file, test name or quoted text). Not applicable needs a reason.
Visual and layout: exact catalogue subject is visually identifiable; artwork matches the product, variant and grade; grading reads use verified PSA slab imagery; visuals are directly associated with their evidence; 390px layout remains readable; 320px layout remains readable; no sideways overflow or clipped evidence; tap targets meet the 44px design target; black, yellow and cream interface is preserved.
Evidence integrity: one canonical evidence snapshot powers the edition; every market price has currency, source and date; every percentage has a verified comparison period; dated listings available accompany applicable price claims; dated eBay sold evidence accompanies applicable price claims; sold statistic type and sample are correctly identified; listings available and eBay sold remain distinct; unknown comparable record types are withheld; headline, body, charts and tables agree; missing observations and verified zeroes remain distinct; historical editions preserve their original observation dates; derived statistics use validated formulas and inputs.
Editorial and teaching: headline communicates a specific research subject and finding; plain words adds understanding beyond the headline; what this means is supported by the evidence; teach introduces a relevant transferable concept; recall tests understanding rather than product name recognition; recall answer includes a meaningful explanation; watch identifies relevant future evidence; no guard sentences or negative definition constructions; no circular explanations or repeated template filler; no buy or sell recommendations, take lines or hype; the read offers value beyond the product page.
Levels and interactions: Beginner is the default for new readers; all core numbers remain visible in Beginner; all core numbers remain visible in Novice; all core numbers remain visible in Advanced; switching levels preserves the evidence snapshot; switching levels preserves the current section; expanded evidence and recall state remain intact; related catalogue links resolve to the correct subject; guest readers retain access to all three levels.
Feed, index and sharing: Feed preview and opened read use the same edition; Feed preview has one primary destination; Feed preview contains the required evidence for its numerical claims; the evidence graphic uses the same validated evidence (Creator Kit item); saved reads preserve the correct dated edition; corrections propagate to affected hosted representations. The Reads index item is outside this job; mark it Not applicable with that reason.
Screenshots: the reference read page at 320px, 390px and 1280px, in Beginner, Novice and Advanced at 390px; the evidence graphic alone at 390px; the Reads tab card if it shows this read. Any Fail blocks the PR from being called ready.

DONE MEANS
- New test scripts/reference-grading-read.test.mjs, registered in .github/workflows/test.yml, fake values only. It renders a fixture grading read through renderReadShape and asserts: the card image sits inside the slab wrapper on the reference read; the strip carries no grade number the fixture lacks; the image src is unchanged; the evidence graphic contains identity, set and number, the three sold medians with counts and dates, listings available with date, population and gem rate with date and denominator, and the source; "1 The numbers" is identical across levels; zero "not on file", "left off" or "is not on this read"; a non-reference read renders unchanged.
- The acceptance register table is complete in the PR body, with the screenshots attached.
- Full suite and CI green. Existing tests unchanged in intent.
- One PR opened against main, not merged. No library-wide rollout.

RULES
No em or en dashes anywhere you add. Palette: ink #161616, paper #F7F5F0, brand #FFD23F, no blue. Follow the COPY RULING above. No advice phrases, no "No data", "hidden gem", streak, urgency, guilt, scare or gambling-style copy, and no dark patterns. Never name Collectr or creators in public copy. No condition labels on sealed products. Nothing gated, no plan pricing. Never invent data or numbers. Never hand-edit generated data, reads.json or market-depth. No price-run dispatch, no extra eBay, PPT or PkmnPrices API calls. Don't touch scripts/publish-public-data.mjs. Root-cause fixes only. Never weaken, skip or delete tests. Register every new test file in .github/workflows/test.yml. Fake values only in fixtures and PR text. Designs work at 320px, 390px and 1280px. Include this line in every PR body: "Habit check: cue = the PSA slab and dated evidence graphic on the reference grading read; routine = compare raw, PSA 9 and PSA 10 eBay sold medians against break-even; reward = a clear graded view a collector or creator can reuse as is, with every figure dated; no dark patterns (no streaks, guilt, urgency or countdowns)." Do not merge or close PRs; Main merges. No spending, secrets, deploys, messages to people or payment changes. Update the PR body whenever the code changes. KEEP GOING through all four steps in this PR, then open it for Main.

REPLY FORMAT
Put the entire reply in one copy block:
FROM: Intel #032 (mobile chat: RD)
Plan: before state and intended result.
Built: actual changes, full PR URL, exact head sha and base, CI result, full suite passed/failed/not run, acceptance register pass/fail counts, and the screenshot list.
Held: blockers, approvals needed, anything unverified, and the homepage featured read slab left for Biz #042.
Next: at most three concrete actions, each with an owner.

Never say done when only a plan, PR or local test exists. If blocked, name the precise blocker and the smallest safe next action.
```