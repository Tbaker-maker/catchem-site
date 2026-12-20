**PASTE INTO: Biz #042 (mobile chat: finances)**

```
FOR: Biz #042 (mobile chat: finances)
If this prompt was already received or started, ignore this copy and do not do the work a second time.
Dec 20, 2026. Tyler approved the front page redesign (Version A): four sections only. Start order: the P0 hero fix, Biz #041 (mobile chat: finances), merges to main first. Build on a branch from current main, and rebase onto main after Biz #041 merges, before you hand the PR to Main.

SOURCE OF TRUTH
https://docs.google.com/document/d/1cozR5CES0FnMQ6nC-Nw3OFglZmuN_KZV43v8igjdorI
If the Google link asks you to sign in, read the repo copy instead: catchem-data-private/docs/SOURCE_OF_TRUTH.md (the Google Doc stays the master). If you can't open either, say so; never pretend you read it. Don't invent decisions, permissions or missing context. Current code and live evidence decide what's actually built. Surface conflicts.
Repo copy of this prompt: catchem-site/docs/queue/dec20/biz-042-front-page-redesign.md (Main saves it there; if it is missing, this paste is the full prompt).
Approved front page redesign (GPT, Dec 20, clean copy): https://docs.google.com/document/d/1yd4RlQ0rp7BEKsYAdrjBclgqVaR0zRqNstPeE-USrMU/edit
Mobile UI/UX specification (GPT, Dec 20), its acceptance checklist gates publication: https://docs.google.com/document/d/1eYkxVuzHAY8gK_PMwAbJJt5vPjbolOtO9OAV4u5D31c/edit
If you can't open the Drive docs, build from this prompt: it carries every approved decision. Use only the clean front page copy linked above.

MISSION
Perfect Catch'em's accurate all-Pokemon tracking and reads. Accuracy and safety outrank green badges. Build and ship the approved front page: open one clean PR, get CI green, then hand it to Main. Never stop at plans, audits or summaries. Check current main and existing PRs first; continue existing work instead of duplicating it.

ONE MAIN JOB
Rebuild the homepage into four sections, in this order, phone first:
1. Identity and search: wordmark catch'em. with the conventional apostrophe (homepage only), "The Pokédex of prices." with its yellow highlight, the line "Look up about 31,000 cards and sealed products, free, no account." (the number stays painted from counts.json, never hard-coded), and the real search typeahead.
2. Today's movers: the compact three-card fan, all three cards visible together on phones, no scroll-grow, with a stationary evidence block directly under it. Evidence text is never rotated, product names are never hidden, and evidence is never hidden behind a tap. Each mover keeps its dated TCGplayer market price, dated "listings available" count and dated eBay sold median with its sample and sale dates. If three evidence columns cannot stay readable at 320px, the evidence block extends vertically under the fan; the fan never becomes a carousel. Keep the eligibility fallbacks: three eligible movers show the three-card fan, two show a balanced two-card fan, fewer than two leaves the fan out. Never manufacture a card. Em! stays exactly once, on the number-one mover.
3. The eight tools, directly under the fan and its evidence: Collection assistance, Heatmap, Explore, Feed, Rip Value, Pack Destruction, Grade Worth It, Ask Em!, in that approved order. Each tile is a catalogue-art miniature of the tool itself, built from real image components with approved catalogue artwork, never one flattened image and never a generic icon. One shared tile size for all eight. The whole tile is the tap and the only destination: no inner buttons, no Open or Share buttons, no nested or repeated tiles, one descriptive sentence per tool. Two columns on phones (390 and 320), four columns and two rows on desktop.
4. One featured Read under the tools (Version A, approved by Tyler). It uses the read's own published headline and its dated figures, and it never repeats a mover from the fan. If no verified read qualifies, leave the block out.
Footer: keep the existing footer links.
Cuts: the quick-links section (index.html:388-392: "More market reads", "Open it or keep it sealed?", "Compare sealed prices") goes. The Pack Destruction strip (index.html:393, p.pack-tease) is merged into the Pack Destruction tile, which keeps the "Research preview" status and shows no number. Feed counts go: the homepage shows no article, unread or database totals anywhere, including on the Feed tile.

LANE
Repo: Tbaker-maker/catchem-site (live at catchemtcg.com), main 497fa7e29a (merge of #638, Dec 20, 2026, 9:04 AM PT) when this prompt was written; branch from current main and re-grep line numbers.
You own: the homepage layout and its blocks. Files: index.html (hero, quick links, pack strip, featured slot, tools, homepage CSS), src/home-wall.mjs (fan rendering), src/home-landing.mjs (picks and the featured read, renderFeatured at about :295-307), the homepage paint in src/index.mjs, a new homepage tile module if useful, and homepage tests.
Other chats own (do not edit their files or work; if you find a problem inside them, list it in Held):
- Biz #041 (mobile chat: finances): the P0 hero black bar fix. Keep its fix exactly as merged.
- Intel #031 (mobile chat: RD): read evidence wording ("listings counted comps" on 33 reads) and the shared evidence snapshot.
- Intel #032 (mobile chat: RD): the reference grading read, the PSA slab and the evidence graphic, built as shared helpers the homepage can call.
- Ops (mobile chat: extra work): pipelines, price runs, the Pack Destruction data and workflows.
- Mai co-manages with Em! and merges. Do not edit Catchem-data or catchem-data-private.
Open site PRs you must not touch or build on: #325, #436, #437, #438, #524, #526, #528, #544, #545, #546, #549, #621, #622, #623, #624.

CURRENT LIVE HOMEPAGE (Mai, Dec 20, about 10:00 AM PT, data date Dec 18)
Top to bottom on phones: header with the wordmark and Menu; hero copy with the heading, lede, search, the "Updated Dec 18" pill, the three quick links and the Pack Destruction strip; the three-card fan (Latias, Gengar ex with Em!, Espeon ex) with evidence on each card; the featured read "One market read, Dec 18, 2026" for Team Rocket's Mewtwo ex #231/182, which sits above the tools today; six tool sections, one column on phones: Collection assistance, Heatmap, Explore, Feed (with an inner Feed preview box that has a Next button), Rip Value, Pack Destruction (Research preview); then Discord, Post Office Closed Beta, the email signup and the footer. Tool sections still carry separate "Open ..." buttons. No Grade Worth It or Ask Em! tile is on the homepage.
Tool routes checked live: /collection 200, /heatmap 200, /explore 200, /feed 200, /rip 200, /pack-destruction 200. /grade-worth-it 404 and /ask-em 404 (also /ask, /grade, /grading, /em, /chat 404). No Grade Worth It or Ask Em! page exists in the site source.

TOOLS WITH NO PAGE
Do not link a 404, and do not invent a destination or build new tool pages in this job. For Grade Worth It and Ask Em!, check the route again when you start. If it still returns 404, leave that tile out of the grid, keep the approved order of the tiles that ship, and list the missing page in Held for Main and Tyler. Never point Ask Em! at a second homepage chat input, and never add an Em! image to the Ask Em! tile.

BUILD ORDER (Tyler: contradictory numbers first, banned copy second, visuals third)
Step 1, numbers. On the live homepage today the visible figures agree: the fan and featured read use "listings available" with dates and "eBay sold median" with comps and sale dates, and the featured headline says "in eBay sold comps". One contradiction crosses surfaces: the featured read's own page /feed/r/grading-tcgcsv-633031 and the Feed reads list still say "in eBay listings counted comps" for the same read. That wording is Intel #031's job; do not edit read pages or Feed code. Keep the homepage headline as published, and report in Held whether the mismatch is still live after Intel #031 merges.
Step 2, copy. The live homepage has no banned phrase, no "listings counted" in visible text and no em or en dashes today. Keep it that way in every new string. Homepage counts say "listings available" with a date.
Step 3, visuals. Then do the layout: four sections, stationary evidence block, eight tool tiles, featured read moved under the tools.
Also in step 3: the featured read is a grading read and shows the raw catalogue card (img.home-read-img) with no PSA slab. Standing rule: on grading reads, wherever the card visual shows, the catalogue card sits inside a PSA slab graphic. If Intel #032's shared slab helper is on main when you reach this step, call it. If it is not, build the homepage slab as a CSS frame around the same catalogue image, with no invented certification number, grade label or slab photo, and name it in the PR body so Intel #032 can share it.

TILE VISUALS (from the approved doc)
- Collection assistance: related catalogue cards arranged as a miniature binder. For guests, clearly illustrative catalogue art; never imply it belongs to the visitor. No collection value or progress figure.
- Heatmap: a miniature mosaic of identifiable catalogue products. Decorative shades never stand for measured movement; no percentages on the tile.
- Explore: products from different collecting eras, like a small museum.
- Feed: a black editorial cover within the standard tile with one recognisable catalogue product, optionally the latest published read subject. No counts, and no inner Next button.
- Rip Value: a sealed product beside its verified contents. No jackpot imagery or gambling-style visuals.
- Pack Destruction: pack, corresponding card and graded representation, with the small "Research preview" status in the visual area. /pack-destruction still prints no estimate, so the status stays. No estimate or supply figure.
- Grade Worth It: the same exact card shown raw and as a graded representation. The graded side is a slab representation, never a raw card posing as a slab. No projected outcome.
- Ask Em!: one identifiable card beside a short sample question. The sample is not a live answer. No mascot image.
Asset rules: keep artwork proportions and colours, reserve image space before loading, prioritise the fan and first visible tiles, and if a tile image fails, swap in another verified catalogue image so no tile stays blank. Do not use the old /img/home/*.jpg screenshots.
Sections below the tools that the approved doc does not mention (Discord, Post Office Closed Beta, email signup) stay as they are, below the featured read.
The doc's mockups show an "All tools" header action. The live phone header shows Menu, and the dock stays Feed, Explore, Rip value, Heatmap, Collection. Leave the header and dock as they are in this job and list "All tools" in Held for Tyler.

TESTS THAT PIN THE OLD HOMEPAGE
These assert the old layout and must be updated to the approved design, never loosened elsewhere or deleted: scripts/home-landing-copy.test.mjs (six tools, the two placeholders stay off, three quick links present, dock has no All tools), scripts/home-below-fold.test.mjs (tool links and the single Feed preview, no Grade Worth It or Ask Em), scripts/home-feat-preview.test.mjs, scripts/home-feed-preview-link.test.mjs, scripts/home-stable-scroll.test.mjs, scripts/home-assets.test.mjs, scripts/biz-036.test.mjs, and the fan tests scripts/home-hero.test.mjs, scripts/home-fan-fit.test.mjs, scripts/home-wall.test.mjs, scripts/home-landing-picks.test.mjs (keep the compact three-card phone fan and the date rules from #638). Register every new test in .github/workflows/test.yml.

DONE MEANS (approved front page checklist plus the mobile acceptance items that gate publication)
Front page checklist:
- Approved eight-tool order is preserved (minus any tile held for a missing page, reported in Held).
- Every tool contains identifiable catalogue artwork.
- Every tool has one descriptive sentence.
- Every tile has one primary destination, and every destination returns 200.
- No duplicated descriptions or nested promotional tiles, no inner buttons.
- Three eligible movers remain visible together at 390px.
- Three eligible movers remain visible together at 320px.
- Homepage fan never uses scroll-grow.
- Complete mover evidence remains readable, in the stationary block under the fan, at 320px and 390px.
- Original Em! appears exactly once, on the number-one mover.
- Pack Destruction status matches actual publication availability (Research preview while no estimate is published).
- Raw and graded artwork matches its product identity.
- Search remains immediately usable.
- Menu and dock navigation still work.
- No unintended horizontal overflow at 320, 375, 390, 430 and 1280.
- No public plan pricing or forced registration.
- Artwork loads without persistent blank rectangles.
- Desktop uses the four-column tool grid.
- Phone uses the two-column tool grid.
- Featured Read does not repeat another homepage finding.
- Quick links, the Pack Destruction strip and any Feed counts are gone from the homepage.
- Section order is identity and search, fan with evidence, tools, one featured Read.
- A grading featured read shows its card inside a PSA slab graphic.
Mobile acceptance register, homepage items:
- M01 Homepage displays all three eligible fan cards together.
- M02 Homepage fan has no scroll-grow interaction.
- M03 Homepage handles two, one and zero eligible movers.
- M04 Fan evidence is complete and readable at 320px.
- M18 Search autocomplete closes after submission.
- M19 First Search result is immediately actionable.
- M26 Back navigation restores scroll position.
- M27 Image failures resolve to honest fallback states.
- M28 Every card has one clear primary destination.
- M29 No unintended page-level horizontal overflow.
- M30 Touch targets (44 x 44px minimum), safe areas and enlarged text (200 percent) pass.
- M31 Guest access remains unrestricted for public research.
- M35 Approved mobile branding remains unchanged: wordmark, "The Pokédex of prices.", yellow highlight, black #161616, yellow #FFD23F, cream #F7F5F0.
- The hero heading fix from Biz #041 still holds after the redesign, at scroll 0 and scrolled.
Evidence: screenshots of the full homepage at 320, 390 and 1280, before and after, attached to the PR, plus a checklist table in the PR body marking each item pass, fail or held with its evidence. Full suite passes and CI is green. PR open against main, rebased onto main after Biz #041 merges, handed to Main. Do not merge.

RULES
No em or en dashes anywhere you add. Copy ruling (Tyler, final): a listing is never called sold; real eBay sold data is labelled "sold" with its date; the homepage and read surfaces say "listings available" with a date; collection, product and heatmap pages keep "listings counted"; positive wording only, no sentence built on what a number is not (banned examples: "A listing is not a sale.", "Counts are active eBay listings, not sales."). Grading reads show the catalogue card inside a PSA slab graphic wherever the card visual shows. Asking prices are a legitimate secondary signal; sold prices stay the core of every read. The homepage featured fan stays compact with all three cards visible together. The homepage wordmark uses the conventional apostrophe catch'em. only on the homepage; keep "The Pokédex of prices." Em! appears exactly once, on the number-one mover. No advice phrases, no creator names or Collectr in public copy, no condition labels on sealed products, nothing gated, no plan pricing, no account promotion. Never invent data or numbers; mockup numbers and products are illustrative only. Never hand-edit generated data. No price-run dispatch, no extra eBay, PPT or PkmnPrices API calls. Don't touch scripts/publish-public-data.mjs. Don't touch catchem-site #325, #436, #437, #438, #546, #549. Root-cause fixes only. Never weaken, skip or delete tests. Fake values only in fixtures and PR text. Designs work at 320px, 390px and 1280px. Include this line in every PR body: "Habit check: cue = the daily board date on the homepage fan; routine = check today's movers and their dated evidence, then open a tool or the featured read; reward = new real picks and one new read from that day's board, every figure dated; no dark patterns (no streaks, guilt, urgency or countdowns)." Do not merge or close PRs; Main merges. No spending, secrets, deploys, messages to people or payment changes. Update the PR body whenever the code changes.

KEEP GOING
Work through steps 1, 2 and 3 in this one PR. If Biz #041 is not merged when you finish, keep the PR rebased and green and say so in Held; do not hand it over as ready until it sits on top of the merged hero fix. Never stop at a plan, mockup or audit.

REPLY FORMAT
Put the entire reply in one copy block:
FROM: Biz #042 (mobile chat: finances)
Plan: before state and intended result.
Built: actual changes, full PR URL, exact head sha and base, whether it is rebased on the Biz #041 merge, CI result, full suite passed/failed/not run, and the checklist results.
Held: blockers, approvals needed, anything unverified, tiles left out for missing pages, and the All tools header question.
Next: at most three concrete actions, each with an owner.

Never say done when only a plan, PR or local test exists. If blocked, name the precise blocker and the smallest safe next action.
```
