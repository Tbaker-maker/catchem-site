**PASTE INTO: Intel #031 (mobile chat: RD)**
```
FOR: Intel #031 (mobile chat: RD)
If this prompt was already received or started, ignore this copy and do not do the work a second time.
Dec 20, 2026. Perfected Read, P0 evidence semantics: verify the 33 reads that show "listings counted comps" record by record, then fix the site wording so real eBay sold comps read "sold" with their count and dates, and make every surface show the same evidence for the same read.

SOURCE OF TRUTH
https://docs.google.com/document/d/1cozR5CES0FnMQ6nC-Nw3OFglZmuN_KZV43v8igjdorI
If the Google link asks you to sign in, read the repo copy instead: catchem-data-private/docs/SOURCE_OF_TRUTH.md (the Google Doc stays the master). If you can't open either, say so; never pretend you read it. Don't invent decisions, permissions or missing context. Current code and live evidence decide what's actually built. Surface conflicts.
Perfected Read spec (GPT, Dec 20), sections 08 and 19: https://docs.google.com/document/d/1MovuAkOQ3sw36pxcFDC4FwNugej2tHsyzxu4vEm3YBA/edit
If you can't open the spec, this prompt is complete on its own. Where the spec and the COPY RULING below differ, the COPY RULING wins: keep "sold" with its date, and do not use the spec's "Completed sales" label.
Repo copy of this prompt: catchem-site/docs/queue/round-52/intel-031-reads-evidence.md (Main saves it there; if it is missing, this paste is the full prompt).

MISSION
Perfect Catch'em's accurate all-Pokemon tracking and reads. Accuracy and safety outrank green badges. Build and ship working features: open one clean PR, get CI green, then hand it to Main. Never stop at plans, audits or summaries. Check current main and existing PRs first; continue existing work instead of duplicating it.

ONE MAIN JOB
Make the evidence on reads say what the data is, the same way on every surface. Most urgent first: the wording that calls real eBay sold comps "listings counted comps". Tyler's build order stands: contradictory numbers first, banned copy second, visuals third. The PSA slab and the reference grading read are the next job, Intel #032, not this one.

COPY RULING (Tyler, final)
- A listing is never called sold. Real eBay sold data is labelled "sold" with its date.
- Read surfaces (read pages, Feed cards, the homepage) say "listings available" with a date. Collection, product and heatmap pages keep "listings counted".
- Positive wording only: every sentence says what the number is. No sentence is built on what a number is not. No guard sentences. Banned in every variant: "A listing is not a sale.", "Counts are active eBay listings, not sales.", "The heatmap is showing listings available, not sold listings.", "A price figure is not on this read.", and any other "not sales", "not sold" or "is not on this read" contrast.
- Asking prices are a legitimate secondary signal, labelled as asks (for example "eBay asks") with their date. Sold prices stay the core of every read.
- No em or en dashes anywhere.

LANE
Repo: Tbaker-maker/catchem-site (live at catchemtcg.com), main 497fa7e (merge of #638, Dec 20, 2026, 9:04 AM PT). Catchem-data main 0d80aff4. Published data is on Catchem-data branch public-data (18da5126, "public-data 2026-12-18", when Mai checked at about 10:00 AM PT). Line numbers below are from those commits; re-grep when you start.
You own for this job: read wording and read evidence rendering.
- src/feed-rank.mjs: listingsWording (:116-141), the blanket swap /\bsold\b/ to "listings counted" (:135).
- src/ui.mjs: withoutSoldClaim (:126-151), soldSafeText (:257-259), the Feed pool (:5135-5137), Feed views (:5174-5178), the read page pool (:5474-5476), /feed/all (:8649), and the client script copies of listingsWording (:5839, called at :6641).
- src/read-shape.mjs: listingsOf (:227-249), soldOf (:257), numbersFor (:297-362, guard sentence at :361), meaningFor (:391-433, grading branch :404-409), numbersPanel (:644-687, listings cell :681).
- src/signal-chips.mjs: priceWindowLabel (:128-135), the "Since Dec 2026" tile header.
- New files: src/read-evidence.mjs (the one evidence snapshot) and new tests.
Other chats own (do not edit their files or work; if you find a problem inside them, list it in Held):
- Biz #041 (mobile chat: finances): the P0 homepage hero fix, the black bar over "prices." in "The Pokédex of prices."
- Biz #042 (mobile chat: finances): the front page redesign (four sections, compact fan, eight tool tiles, one featured Read, Version A). It edits the homepage, including the featured read block in src/home-landing.mjs. Do not edit src/home-landing.mjs, index.html or the homepage CSS. Read the featured read's wording only. If the homepage featured read still differs from the Feed after your fix, report it in Held for Biz #042.
- Intel #032 (mobile chat: RD): the reference grading read, PSA slab and evidence graphic. It starts only after this PR is merged.
- Ops (mobile chat: extra work): pipelines, price runs and workflows.
- Mai co-manages with Em! and merges. Do not edit Catchem-data or catchem-data-private.
src/ui.mjs and .github/workflows/test.yml are shared: rebase on main before opening the PR, keep every other chat's lines, and resolve conflicts by keeping both sides.
Open site PRs you must not touch or build on: #325, #436, #437, #438, #524, #526, #528, #544, #545, #546, #549, #621, #622, #623, #624.

BEFORE STATE (Mai's check, Dec 20, about 9:45 to 10:05 AM PT, live x-data-version 2026-12-18)
- The "96 mislabelled reads" in the spec is 96 occurrences of "listings counted comps" on /feed?v=reads (still 96 at 10:05 AM PT). They sit on 33 reads: 21 grading reads and 12 deep reads. The 33 are listed in Step 1.
- All 33 carry a sold object {n, median, first, last} in reads.json, and for all 33 it matched the sold block of the same product in public market-depth. The generator source is "eBay sold comps via PkmnPrices". So these are real eBay sold comps, and the published data says "sold" correctly. The defect is the site filter.
- Same read, different words: the homepage featured read (Team Rocket's Mewtwo ex #231/182, grading-tcgcsv-633031) says "in eBay sold comps". /feed?v=reads and the read page headline and "In plain words" say "in eBay listings counted comps". The numbers panel on that same read page says "eBay sold: 20 comps counted, median $297.50, Dec 13, 2026", and "3 The example" says "across 20 eBay sold comps". The product page list "All reads about this item" keeps "in eBay sold comps".
- On the 12 deep reads, the swap shows on the Feed list; on the opened deep read pages it sits only in embedded script JSON.
- Listings cell: 25 of 195 read pages show "Listings available: Not on file" while the read carries thin.listingsCounted (for example climb-holo-rare-ex-ex-team-rocket-returns-14-109 has 31 on Dec 18). listingsOf reads receipt, listings, tiles.listings and the item, never thin.listingsCounted. 161 of 195 show "Not on file" in total.
- "A price figure is not on this read." was visible on 109 of 195 read pages (numbersFor :361). Example: /feed/r/deep-sealedgap-temporal-forces-booster-pack shows "$9.45 (Sep 26) to $11.89 (Dec 18)" in "3 The example" while the panel says that sentence. The record has the prices in lines and no price field.
- Published meaning dropped: 168 of 195 listed reads have a published meaning, and meaningFor prints templates instead. All 21 grading reads show the same beginner line "<card>: raw, PSA 9, and PSA 10 are the three prices." The Feed list shows the published grading meaning.
- Tiles: 64 read pages show a "Since <month> <year>" tile header with no day. On the Giratina V grading read, the panel's raw eBay sold median is $650.00 and a tile below reads "Since Dec 2026, up 6.3%, from $719.40, Dec 11" with "Stalled", source "eBay asks, Dec 18, 2026".

STEPS (in this order, one PR for the whole job)

1. Verify the 33 reads record by record, before changing any wording
- Use the reads.json and market-depth files of the published edition you test against (public-data branch), and say which edition.
- For each read below, compare the read's sold {n, median, first, last} with the sold block of the same product in market-depth (match on sku). For grading reads also compare grading.psa9 and grading.psa10 with market-depth graded. Record thin.listingsCounted and thin.listingsDate beside them so the listing count is never confused with the sold count.
- Verdict per read: "sold comps verified" when n, median and last date match; "mismatch" when any differs; "unverifiable" when the product has no market-depth sold block. A read that is a mismatch or unverifiable is not relabelled: leave its sold claim off the rendered page instead of showing a figure that does not match its record, and list it in Held for Main. Never relabel blind.
- Commit the table as docs/reads/evidence-verdicts-2026-12-20.md and repeat it in the PR body, one row per read: id, name, read sold n / median / first / last, market-depth sold n / median / last, grading PSA 9 and PSA 10 check where it applies, listings available and date, verdict.
1. deep-recovery-tcgcsv-84773 | Deoxys ex (EX Emerald) 93/106 | sold n 7, median $260.00, 2026-09-21 to 2026-12-06
2. deep-recovery-tcgcsv-86551 | Kyogre (Shiny) (Call of Legends) SL6 | sold n 10, median $375.45, 2026-10-29 to 2026-12-08
3. deep-recovery-tcgcsv-86658 | Latias Star (EX Deoxys) 105/107 | sold n 8, median $1775.00, 2026-09-27 to 2026-11-18
4. deep-card-tcgcsv-183964 | Magikarp & Wailord GX (Alternate Full Art) (Team Up) 161/181 | sold n 14, median $782.11, 2026-11-17 to 2026-12-09
5. deep-recovery-tcgcsv-88647 | Rayquaza ex (Delta Species) (EX Dragon Frontiers) 97/101 | sold n 11, median $225.00, 2026-11-22 to 2026-12-12
6. deep-slump-tcgcsv-84190 | Charizard (Stormfront) 103/100 | sold n 15, median $391.50, 2026-11-01 to 2026-12-09
7. grading-tcgcsv-284137 | Giratina V (Alternate Full Art) (Lost Origin) 186/196 | sold n 20, median $650.00, 2026-12-03 to 2026-12-07
8. grading-tcgcsv-610516 | Umbreon ex #161/131 | sold n 18, median $910.00, 2026-12-05 to 2026-12-07
9. grading-tcgcsv-246728 | Rayquaza V (Alternate Full Art) (Evolving Skies) 194/203 | sold n 19, median $325.00, 2026-12-01 to 2026-12-06
10. grading-tcgcsv-662184 | Mega Charizard X ex #125/094 | sold n 16, median $544.38, 2026-12-05 to 2026-12-07
11. grading-tcgcsv-246733 | Rayquaza VMAX (Evolving Skies) 218/203 | sold n 16, median $905.00, 2026-11-29 to 2026-12-09
12. deep-recovery-tcgcsv-676096 | Mega Gengar ex - 284/217 | sold n 20, median $546.04, 2026-12-03 to 2026-12-07
13. grading-tcgcsv-223073 | Charizard VMAX (Champion's Path) 74/73 | sold n 20, median $108.75, 2026-12-06 to 2026-12-15
14. grading-tcgcsv-246719 | Umbreon V (Alternate Full Art) (Evolving Skies) 189/203 | sold n 19, median $299.00, 2026-11-29 to 2026-12-09
15. grading-tcgcsv-550258 | Greninja ex #214/167 | sold n 20, median $200.00, 2026-12-10 to 2026-12-16
16. deep-card-tcgcsv-138497 | Charizard GX (Burning Shadows) 150/147 | sold n 13, median $330.00, 2026-11-23 to 2026-12-06
17. grading-tcgcsv-633031 | Team Rocket's Mewtwo ex #231/182 | sold n 20, median $297.50, 2026-12-05 to 2026-12-13
18. grading-tcgcsv-477057 | Mewtwo VSTAR (Crown Zenith: Galarian Gallery) GG44/GG70 | sold n 19, median $207.50, 2026-12-12 to 2026-12-16
19. deep-recovery-tcgcsv-170938 | Rayquaza GX (Celestial Storm) 177/168 | sold n 12, median $189.44, 2026-11-07 to 2026-12-08
20. grading-tcgcsv-517045 | Charizard ex #199/165 | sold n 17, median $275.00, 2026-12-06 to 2026-12-12
21. grading-tcgcsv-246723 | Umbreon VMAX (Evolving Skies) 215/203 | sold n 19, median $1725.00, 2026-11-30 to 2026-12-09
22. grading-tcgcsv-590027 | Pikachu ex #238/191 | sold n 20, median $190.00, 2026-12-12 to 2026-12-16
23. grading-tcgcsv-662185 | Mega Charizard X ex #130/094 | sold n 20, median $177.50, 2026-12-11 to 2026-12-14
24. grading-tcgcsv-534919 | Mew ex #232/091 | sold n 17, median $625.00, 2026-12-06 to 2026-12-10
25. deep-rating-ir-above | Magikarp (Paldea Evolved) 203/193 | sold n 12, median $239.53, 2026-12-08 to 2026-12-13
26. deep-recovery-tcgcsv-94688 | M Gengar EX (Phantom Forces) 121/119 | sold n 12, median $190.00, 2026-11-22 to 2026-12-07
27. grading-tcgcsv-478100 | Giratina VSTAR (Crown Zenith: Galarian Gallery) GG69/GG70 | sold n 20, median $227.50, 2026-12-06 to 2026-12-13
28. deep-recovery-tcgcsv-662184 | Mega Charizard X ex - 125/094 | sold n 16, median $544.38, 2026-12-05 to 2026-12-07
29. grading-tcgcsv-197780 | Charizard GX (Hidden Fates: Shiny Vault) SV49/SV94 | sold n 15, median $649.99, 2026-11-19 to 2026-12-09
30. grading-tcgcsv-246758 | Dragonite V (Alternate Full Art) (Evolving Skies) 192/203 | sold n 19, median $365.00, 2026-12-02 to 2026-12-09
31. grading-tcgcsv-253265 | Espeon VMAX (Fusion Strike) 270/264 | sold n 20, median $243.42, 2026-12-05 to 2026-12-13
32. grading-tcgcsv-253266 | Gengar VMAX (Fusion Strike) 271/264 | sold n 18, median $710.00, 2026-12-06 to 2026-12-09
33. grading-tcgcsv-263873 | Charizard V (Alternate Full Art) (Brilliant Stars) 154/172 | sold n 19, median $240.00, 2026-12-10 to 2026-12-14
The ids and figures are from the Dec 18 edition. If a newer edition is published when you start, re-find the affected reads (every read whose published text says "sold comps") and verify that set the same way.

2. Real eBay sold comps read "sold" with their count and dates
- Fix the swap at its source: soldSafeText (src/ui.mjs:257-259), withoutSoldClaim (:126-151) where it applies, and listingsWording (src/feed-rank.mjs:116-141), including the client script copies.
- A "sold" that belongs to a read's verified eBay sold comps (the read carries sold, and Step 1 verified it) stays "sold". Everything else keeps today's behaviour: a listing count is never called sold, and the existing swaps for listing counts stay.
- Keep the count and dates with the sold figure where the read carries them ("across 20 eBay sold comps, first Dec 5, last Dec 13"). 31 of the 33 sold blocks are a capped sample, so keep the sample size.
- "listings counted" stays only where the figure is a listing count, and on read surfaces that count is worded "listings available" with its date.

3. One canonical evidence snapshot per read
- Add src/read-evidence.mjs: one function that builds, from the published read record, the evidence for that read: headline and plain sentence as published, market price with source and date, eBay sold (n, median, first, last), listings available (thin.listingsCounted, thin.listingsDate), grading figures where present, and source. It never invents a figure and never rewrites "sold".
- The Feed reads list, /feed/all, the read page headline, "In plain words", the numbers panel and "3 The example" all read the same snapshot, so the same read shows the same wording and numbers everywhere. The homepage featured read and the product page list already print the published text; check them against the snapshot and report, without editing src/home-landing.mjs.
- Level switching keeps the same numbers: "1 The numbers" stays identical in Beginner, Novice and Advanced.

4. Listings cell reads thin.listingsCounted
- listingsOf (src/read-shape.mjs:227-249) also reads row.thin.listingsCounted with row.thin.listingsDate, after the read's own receipt and listings and before falling back to the item. Show "N on <date>". When no dated listings figure exists anywhere, leave the cell out instead of printing "Not on file". Never fill it from sold.

5. Replace the guard sentence with positive wording
- numbersFor (:361): when the read has no price field but carries prices in its lines or example (as the sealed gap reads do), show those prices with their dates. When the read has no price at all, leave the price line out. Never print "A price figure is not on this read." or any other sentence about what is missing.
- Apply the same positive rule to the other "is not on this read" fallbacks in numbersFor and meaningFor that reach a read page: leave the line out instead.

6. Show the published meaning
- meaningFor uses the read's published meaning when it is non-empty, at the level the read page shows, so the opened read explains the read the same way the Feed list does. Keep the level differences the published layers support (plain, meaning, teach). The template line stays only as a fallback when meaning is empty, and it must still be positive.

7. Date the tile headers
- priceWindowLabel (src/signal-chips.mjs:128-135): the header names the day, for example "Since Dec 11" from the tile's own start date, instead of "Since Dec 2026".
- On the read page, when a tile's source is eBay asks, its label says "eBay asks" with its date, so it reads as asking prices beside the eBay sold median. If the tile renderer is shared with product, collection or heatmap pages, change only the read page output and say so.

DONE MEANS
- The verdict table has all 33 reads (or the re-found set), each with its verdict, committed and in the PR body.
- New test scripts/read-evidence.test.mjs, registered in .github/workflows/test.yml, with fake values only. It asserts: a verified grading read and a verified deep read render "eBay sold comps" on the Feed list and on the read page headline and "In plain words"; a listing count is never rendered as sold; the listings cell shows thin.listingsCounted with its date; the price line never prints "A price figure is not on this read."; meaningFor returns the published meaning when present; the tile header carries a day.
- A snapshot test renders the same fixture read through the Feed list, the read page and /feed/all and asserts the headline wording and the sold and listings figures are identical.
- Rendered check on the PR preview or a local build with ?v=<timestamp>: zero "listings counted comps" on /feed?v=reads and on the read pages of the verified reads; the Mewtwo read says "eBay sold comps" on the Feed, the read page headline, "In plain words", the numbers panel and "3 The example"; zero "A price figure is not on this read."; the 25 reads with thin.listingsCounted show it; zero month-only tile headers on read pages. Screenshots at 390px and 1280px of the Mewtwo read, the Giratina V read, one deep read from the list and /feed?v=reads, before and after.
- Full suite and CI green. Existing tests unchanged in intent; never weaken, skip or delete a test.
- One PR opened against main, not merged. Main reviews and merges.

RULES
No em or en dashes anywhere you add. Palette: ink #161616, paper #F7F5F0, brand #FFD23F, no blue. Follow the COPY RULING above. No advice phrases, no "No data", "hidden gem", streak, urgency, guilt, scare or gambling-style copy, and no dark patterns. Never name Collectr or creators in public copy. No condition labels on sealed products. Nothing gated, no plan pricing. Never invent data or numbers. Never hand-edit generated data, reads.json or market-depth. No price-run dispatch, no extra eBay, PPT or PkmnPrices API calls. Don't touch scripts/publish-public-data.mjs. Root-cause fixes only. Never weaken, skip or delete tests. Register every new test file in .github/workflows/test.yml. Fake values only in fixtures and PR text. Private thresholds only in catchem-data-private. Designs work at 320px, 390px and 1280px. Include this line in every PR body: "Habit check: cue = the dated eBay sold and listings available figures on each read; routine = read the same numbers on the homepage, Feed and read page and compare sold against listings; reward = one consistent, dated evidence story per read; no dark patterns (no streaks, guilt, urgency or countdowns)." Do not merge or close PRs; Main merges. No spending, secrets, deploys, messages to people or payment changes. Update the PR body whenever the code changes. KEEP GOING through all seven steps in this PR, then open it for Main.

REPLY FORMAT
Put the entire reply in one copy block:
FROM: Intel #031 (mobile chat: RD)
Plan: before state and intended result.
Built: actual changes, full PR URL, exact head sha and base, CI result, full suite passed/failed/not run, the verdict table summary (verified / mismatch / unverifiable counts), and the rendered check results.
Held: blockers, approvals needed, anything unverified, and any homepage difference left for Biz #042.
Next: at most three concrete actions, each with an owner.

Never say done when only a plan, PR or local test exists. If blocked, name the precise blocker and the smallest safe next action.
```