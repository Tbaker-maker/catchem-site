**PASTE INTO: Biz #040 (mobile chat: finances)**

FOR: Biz #040 (mobile chat: finances)
If this prompt was already received or started, ignore this copy and do not do the work a second time.
Round 51, Dec 16, 2026. Tyler's call tonight: the new homepage goes live and this job jumps the Round 51 queue.

SOURCE OF TRUTH
https://docs.google.com/document/d/1cozR5CES0FnMQ6nC-Nw3OFglZmuN_KZV43v8igjdorI
If the Google link asks you to sign in, read the repo copy instead: catchem-data-private/docs/SOURCE_OF_TRUTH.md (the Google Doc stays the master). If you can't open either, say so; never pretend you read it. Don't invent decisions, permissions or missing context. Current code and live evidence decide what's actually built. Surface conflicts.
Repo copy of this prompt: catchem-site/docs/queue/round-51/biz-040-landing.md
Approved design: "Catch'Em Homepage Mockup & Build Notes" (Tyler's Drive, approved again Dec 16) and its HTML preview CatchEm-Homepage-Preview.html. If you cannot open them, build from this prompt: it carries every decision. The preview's Dec 15 numbers are illustrative only; never copy a number, name or link out of it.

MISSION
Perfect Catch'em's accurate all-Pokemon tracking and reads. Accuracy and safety outrank green badges. Build and ship the new homepage to main: one clean PR per step, CI green, merged once CI is green, then the next step. Never stop at plans, audits or summaries. Check current main and existing PRs first; continue existing work instead of duplicating it.

COPY RULING (Tyler, final)
- A listing is never called sold. Real eBay sold data is labelled "sold" with its date.
- The homepage is a read surface: listing counts say "listings available" with a date. Never "listings counted" on the homepage.
- Positive wording only: every sentence says what the number is. No sentence is built on what a number is not.
- Banned everywhere, in every variant: "A listing is not a sale.", "Listings are not sales.", "A listing is not a completed trade.", "Counts are active eBay listings, not sales.", and any other "not sales" or "not sold" contrast.
- Copy teaches. No asking-price framing (nothing like "before you set an asking price"). No jargon at Beginner level. No advice phrases.

LANE
Repo: Tbaker-maker/catchem-site (live at catchemtcg.com), main d47d1a23a5d1dd6066665575b1f3ce9486938e9b (Dec 15, 2026). Line numbers below are from that main; re-grep when you start, because Round 50 merges will move them.
Start order (Tyler, Dec 16: this homepage goes live tonight and jumps the queue): if a Biz #039 PR is open right now, finish only that one PR to merge, then start this job immediately, ahead of Biz #039's remaining jobs. Resume Biz #039 after step 4 here. If Biz #039 was never pasted into this chat, start this job now and say so in your reply.
You own: the homepage hero, fan, featured read, quick links, Pack Destruction strip and the home Discord card line. Files: index.html (hero, the new blocks, the pack line at :358 and the Discord card at :408-412 only), src/home-wall.mjs, src/home-finder.mjs, new src/home-landing.mjs (create it for the pick rule and the featured read), the home paint calls in src/index.mjs (around :1885-1894 and :1918-1924), and new tests.
Other chats own (do not edit their files or lines; if you find banned copy inside them, list it in your reply for that chat):
- Intel #028 (mobile chat: RD): /heatmap and the landing mini heatmap, src/brand-visuals.mjs and src/home-pulse.mjs. Intel #028 adds a <div id="home-pulse"></div> slot to index.html. Keep that slot exactly as Intel lands it; if it is not on main yet, leave room for it under the quick links and do not add it yourself.
- Intel #029 (mobile chat: RD): src/read-shape.mjs, the $0.01 no-price placeholder, soldSafeText in src/ui.mjs, /rip, src/clean-text.mjs.
- Ops #029 (mobile chat: extra work): the Pack Destruction Gate 9 page (/pack-destruction and data/pack-destruction.json). Its live heading still asks "How many packs are gone?"; list that in your reply for Ops, do not edit it.
- Biz #039 (this chat, Round 50): blue palette tokens in src/design.mjs and index.html:25, :220, :232, the delayed banner on the home page, src/ui.mjs copy lines. Rebase on its merges; never undo them.
- Muse (Em!) owns the publish gate files in Catchem-data and verifies this job at Gate 10. Do not edit anything in Catchem-data or catchem-data-private.
index.html and .github/workflows/test.yml are shared: rebase on main before each PR, keep every other chat's lines, and resolve conflicts by keeping both sides.
Open site PRs you must not touch or build on: #325, #436, #437, #438, #546, #549 (never-touch list), plus #524, #526, #528, #544, #545, #621, #622, #623, #624. #624 (Biz #038 job 5, "homepage tools under a quieter pack line") overlaps the pack line; leave it alone and note in your reply that this job replaces its pack line.

BEFORE STATE (live, cache-busted, Dec 16, 2026, 7:55 PM PT)
- Hero: "The Pokédex of prices." with search and a three-card fan. The fan shows Latias (Delta Species) ▲ 90.2% 30d, Sylveon VMAX ▲ 19.6% 30d, XY Evolutions Booster Box ▲ 8.5% 30d, captioned "TCGplayer market, Dec 16, 2026." All three are risers. The fan shows price and % only: no listings, no sold.
- Fan code: src/home-wall.mjs:115-130 pickWall takes a fixed order [rise0, box0, rise1, box1, fall0, rise2] from movers.json, so a faller appears only when five rows survive; :136 picks [0,1,4]; :129 draws no wall under three rows. :145 puts Em! (/img/em/em-cutout-face.png) on the card with the highest move; :149 caption.
- Lede: index.html:347 hard-codes "about 31,000"; the script at index.html:516-530 overwrites it from /data/counts.json (items, rounded to the nearest 1,000) only after load.
- Search: index.html:348-353 plus src/home-finder.mjs (typeahead with /api/card-img images and aliasExpand slang). It has no typo hint; the search page uses didYouMean (src/search-alias.mjs:74, used at src/ui.mjs:4489).
- Pack line: index.html:358 "How many packs are gone?" linking /pack-destruction (CSS :130-131). /pack-destruction prints no estimate yet.
- Discord card: index.html:408-412, heading "An inclusive community for collectors and investors alike." with "Join the Discord" linking the invite.
- No featured read block. The Feed preview at index.html:369 and its script at :531-568 cycle reads.json with a Next button.
- Data on hand: movers.json (asOf, singlesRising/Falling, sealedRising/Falling with price, changePct, windowDays, fromDate); reads.json (asOf, reads with id, href, headline, image); dated listings via src/listings-count.mjs:30 loadProductListings returning {n, day}; eBay sold comps via src/market-depth.mjs:41 marketDepthFor with soldStatsReady at :27 (n at least 5, median, first and last dates); raw-condition wording at src/market-depth.mjs:69 "eBay sold comps, raw copies in any condition".

KEEP FROM THE APPROVED MOCKUP
The hero with the real search and a fan of cards; one featured market read with real numbers; TCGplayer market price and eBay sold median as separate dated figures with the raw-condition caveat; three quick links: "More market reads" (/feed), "Open it or keep it sealed?" (/rip), "Compare sealed prices" (/heatmap); black and yellow on cream (ink #161616, paper #F7F5F0, brand #FFD23F); exactly one Em! from the site's own cutout file /img/em/em-cutout-face.png; Pack Destruction demoted to a small research-preview strip until the Gate 9 page is live. Keep #home-tools and everything below it as it is today, except the Discord card line in step 3.

CHANGE FROM THE MOCKUP (Tyler's Dec 16 list wins over the mockup)
- The featured card opens the read itself (/feed/r/<id>), not the product page.
- Drop "before you set an asking price" and any asking-price framing.
- Drop "The two prices aren't directly comparable." The caveat is one positive line: "eBay sold comps are raw copies in any condition."
- Drop "How many packs are gone?" and "Estimates aren't shown yet." Use the packs-opened framing below.
- No colour from the preview file beyond the site's own tokens: the preview carries #545A6E (a blue-grey) and other one-off hexes. Use src/design.mjs tokens only.

JOBS (one main job, the new homepage, in this exact order; merge each step once CI is green before starting the next, and KEEP GOING through step 4)

1. The daily pick rule and the fan (most urgent; merge first)
- Build src/home-landing.mjs with pure functions: qualify(board, depth, listings), pickFan(pool, {featuredId, yesterdayIds}), pickFeatured(reads, pool, {yesterdayId}). No network inside them; src/home-wall.mjs and src/index.mjs pass the data in.
- Pool (Mai's ruling, Dec 15): items on that day's board (movers.json, asOf = the board date) that pass the qualification floors below AND have BOTH a dated "listings available" figure (loadProductListings returns {n, day}) AND a dated eBay sold figure (marketDepthFor sold passing soldStatsReady). An item missing either is skipped, never shown with a gap.
- Qualification floors: a positive TCGplayer market price that still matches the live card row (keep the usable() checks at src/home-wall.mjs:34-56: price, finite changePct, windowDays above 0, /c/ or /p/ href, an image, not in price-hold.json). If Em!'s bait-read qualification spec is on file in docs/queue or the Source of Truth, apply its rules on top of these floors and cite the file in the PR body; if it is not on file, these floors are the rule and you say so in Held.
- Order: rank the pool by the absolute % move on the board's own window. Take the top three with at least one riser and at least one faller; the side with the bigger top mover gets two cards. Ties go to the item with more listings available, then to the lower id so the order is fixed.
- Variety: no two cards from the same set. No card is the featured read's product. A card shown yesterday does not run again today unless nothing else qualifies. Yesterday's picks come from the previous board's published file if one is on file; if none is, store today's pick ids in a Worker binding that already exists, keyed by board date. Add no new binding and change no deploy setting; if neither works, hold only this sub-rule, ship the rest, and say so in Held.
- Count (Tyler, Dec 16): the fan shows 3 cards every day. It shows 2 only when the board cannot honestly fill 3. With fewer than 2 qualifiers the fan is left out entirely: no placeholder, no invented mover, no padding from outside the pool. If one direction has no qualifier, fill from the other side.
- Each card shows: image, name, TCGplayer market price, the move chip with its own window (▲/▼ N% 30d), "N listings available, <date>" and "Sold median $X, <first> to <last>" (eBay sold, its own dates). The caption under the fan names the sources and the board date, for example "TCGplayer market, eBay listings available and eBay sold, as of Dec 16, 2026." Every figure carries its own date; never borrow the board date for a figure dated earlier.
- The fan rotates daily only because the board changes and the rule runs again. Nothing is hard-coded or pinned: no product id, name or number in source.
- Tests that pin the old fan (scripts/home-wall.test.mjs, scripts/home-hero.test.mjs, scripts/home-fan-fit.test.mjs) are updated to Tyler's new rule, never deleted or loosened elsewhere.
- DONE MEANS: new scripts/home-landing-picks.test.mjs, registered in .github/workflows/test.yml, green in CI. It pins the rule on a fixed board fixture with fake values: same input gives the same three picks every run; a board with both directions gives at least one riser and one faller; an item missing listings or sold is skipped; same-set and featured-product duplicates are skipped; yesterday's pick is skipped while another qualifier exists; 2 qualifiers draw 2 cards; 1 qualifier draws no fan; every card's HTML has a dated "listings available" and a dated "Sold median". Fan holds at 390px and 1280px. PR merged.

2. The featured read
- pickFeatured: from reads.json, reads whose asOf equals the board date, not stale, with an id, a headline, an image and a /c/ or /p/ product href whose product is in the qualified pool (dated listings available and dated sold). Rank by the product's absolute % move on the board window, ties by more listings available, then id. Yesterday's featured read does not run again today unless nothing else qualifies. The fan is picked after the featured read, so they never share a product.
- The block, under the hero: label "One market read · <board date>", the read's own headline as published (never rewritten or hard-coded), then two separate dated figures: "TCGplayer market $X, <date>" and "eBay sold median $Y, <n> comps, <first> to <last>", then "N listings available, <date>", then the caveat line "eBay sold comps are raw copies in any condition." The whole card is one link to /feed/r/<id> (follow the stretched-link pattern at index.html:531-568: one real link, keyboard focusable, 44px minimum target).
- If nothing qualifies, the block is left out and the page keeps the Feed preview. No placeholder text.
- Server-paint it in the Worker home chain (src/index.mjs around :1893 and :1922) so it is in the served HTML, not painted after load.
- DONE MEANS: new scripts/home-landing-featured.test.mjs, registered and green: fixed fixture gives the same featured read; the link target is /feed/r/<id>; market price and sold median render as two separate figures, each with its own date; the caveat line is present; no read qualifying draws no block; the featured product never appears in the fan. PR merged.

3. Hero copy, search, count, Em! and the Pack Destruction strip
- Count: remove "31,000" from index.html:347. The Worker paints the lede number from /data/counts.json items (rounded to the nearest 1,000, "about N") into the served HTML. If counts.json cannot be read, the lede reads "Look up cards and sealed products, free, no account." with no number. Keep the after-load refresh at :516-530 only if it reads the same file.
- Search: the hero search stays the real typeahead (src/home-finder.mjs): catalogue images, slang via aliasExpand, and add the typo hint the search page uses (didYouMean from src/search-alias.mjs, same wording as the search page). Keyboard: arrows, Enter, Escape. Submitting still goes to /search.
- Em!: exactly one Em! image on the page in every state (3-card fan, 2-card fan, no fan), always /img/em/em-cutout-face.png. When the fan is left out, Em! sits beside the featured read instead.
- Quick links: the three links from KEEP, 44px minimum targets.
- Pack Destruction strip, small and below the quick links, replacing index.html:358: "Research preview: Pack Destruction estimates how many packs were opened per set. Each estimate is labelled as an estimate on its page." linking /pack-destruction. No number on the homepage, not even after Ops #029's Gate 9 page goes live; the strip stays a link. Never "packs gone".
- The live pack line at index.html:358 ("How many packs are gone?") is replaced by the strip above; the phrase leaves the homepage entirely.
- Discord card (index.html:408-412): replace "An inclusive community for collectors and investors alike." with collector-first wording that does not frame everyone as investors, for example "A friendly place for Pokemon collectors to talk cards, sets and prices." Keep "Join the Discord" and the invite link as they are. The blurb stays generic: no channel names, roles or plans, because Discord plans wait on Tyler. Touch only this card's copy, not src/auth.mjs or the Post Office invite line.
- No blue: run the existing scripts/palette-guard.test.mjs and add your new markup to its scan if it is not already covered.
- DONE MEANS: new scripts/home-landing-copy.test.mjs, registered and green. It renders the served home HTML (inline scripts included) and asserts: no hard-coded catalogue count in index.html; the lede number equals the rounded counts.json fixture value; exactly one /img/em/ image in each of the three fan states; "listings available" present with a date and zero "listings counted"; zero banned variants or "not sales"/"not sold" contrasts; zero "packs gone" and zero "How many packs are gone", zero "investors" on the Discord card, zero "asking price", "not advice", "No data", "hidden gem", streak or urgency words; no em or en dashes; the typo hint appears for a misspelled fixture query. Palette guard green. PR merged.

4. Live QA after the last merge, then hand to Em! for Gate 10
- Open https://catchemtcg.com/?v=<timestamp> at 390px and 1280px. Check against that day's /data/movers.json and /data/reads.json asOf: the fan has 3 cards (or 2 with the reason), at least one riser and one faller when both qualify, every figure dated, the featured card opens its read, search shows images and the typo hint, one Em!, no blue, no console or fetch errors, and the rest of the home page (tools, Feed preview, mini heatmap slot, email form) still loads.
- Report the board date, the three fan picks with their moves, the featured read id, and the pool size, in your reply. Em! verifies at Gate 10 on phone and desktop, cache-busted against the board date. Do not mark this job done before your own live check passes.

RULES
No em or en dashes anywhere you add. Palette: ink #161616, paper #F7F5F0, brand #FFD23F, no blue. No advice phrases ("not advice" only on /terms and /faq). Follow the COPY RULING above. No creator names, Collectr, "No data", "hidden gem", streak, urgency, guilt or gambling-style copy, or internal jargon. No condition labels on sealed products. Nothing gated, no plan pricing. Never invent data or numbers. Never hand-edit generated data. Don't touch scripts/publish-public-data.mjs. Don't touch Catchem-data #499, #502, #507, #521, #527, #560, #568, #605, #611, #616, #619 to #622, or catchem-site #325, #436, #437, #438, #546, #549. Root-cause fixes only. Never weaken, skip or delete tests. Register every new test file in .github/workflows/test.yml. Fake values only in fixtures and PR text. Include this line in every PR body: "Habit check: cue = the daily board date on the homepage; routine = check today's three movers and the featured read; reward = new real picks from that day's board, every figure dated; no dark patterns (no streaks, guilt, urgency or countdowns)." Designs work at 390px and 1280px. Merge each step's PR yourself once CI is green and the full suite passes, with gh pr merge --squash --match-head-commit <full sha>; never use --auto or --delete-branch. If CI is red or anything looks off, hold the PR and say why. No spending, secrets, deploy-setting changes, messages to people or payment changes. Update the PR body whenever the code changes. KEEP GOING through all four steps, merging each once CI is green.

REPLY FORMAT
Put the entire reply in one copy block:
FROM: Biz #040 (mobile chat: finances)
Plan: before state and intended result.
Built: actual changes, full PR URL(s), exact head sha, merge sha, CI result, full suite passed/failed/not run, board date and today's picks.
Held: blockers, approvals needed, anything unverified (including the bait-read spec status and the yesterday-pick storage).
Next: at most three concrete actions, each with an owner.

Never say done when only a plan, PR or local test exists. If blocked, name the precise blocker and the smallest safe next action.
