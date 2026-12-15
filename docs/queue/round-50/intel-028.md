SUPERSEDED Dec 15: use intel-028-v3.md in this folder (Re-issue v3). Do not paste this file.

FOR: Intel #028 (mobile chat: RD)
If this prompt was already received or started, ignore this copy and do not do the work a second time.
Re-issue, Dec 15: replaces the earlier Intel #028 text.

GOAL
The heatmap shows price movement. Colour shows the direction of the move. Tile size shows the size of the percent move in either direction. Every set (all 55) stays on the map with a minimum tappable tile of at least 44px. Grid stays a first-class view, and the default, beside Tiles and Chart. The direction control is All / Risers only / Fallers only; in a one-direction mode the other side quiets but stays visible and tappable.

SOURCE OF TRUTH
https://docs.google.com/document/d/1cozR5CES0FnMQ6nC-Nw3OFglZmuN_KZV43v8igjdorI
If the Google link asks you to sign in, read the repo copy instead: catchem-data-private/docs/SOURCE_OF_TRUTH.md (the Google Doc stays the master). If you can't open either, say so; never pretend you read it. Don't invent decisions, permissions or missing context. Current code and live evidence decide what's actually built. Surface conflicts.
Repo copy of this prompt: catchem-site/docs/queue/round-50/intel-028.md

MISSION
Perfect Catch'em's accurate all-Pokemon tracking and reads. Accuracy and safety outrank green badges. Build and ship working features to main (one clean PR per job, CI green, ready for Main to merge) rather than stopping at plans, audits, or summaries. Check current main and existing PRs first; continue existing work instead of duplicating it.

LANE
Repo: Tbaker-maker/catchem-site (site, live at catchemtcg.com), main e73cef61d3235940da6f6cbd0bed3d2f2a6c0229 (Dec 15, 2026). The heatmap lives in the site repo, not in Catchem-data. Line numbers below are from that main; re-check them when you start.
You own: the /heatmap page (src/brand-visuals.mjs, served by sealedPulseResponse at src/brand-visuals.mjs:1434 through src/site-entry.mjs:29) and the landing mini heatmap (src/home-pulse.mjs, painted by src/index.mjs:1893 and :1922).
Other chats own: Biz #039 (mobile chat: finances) owns site copy stamps, "Paid link", the blue palette cleanup (src/design.mjs TOKENS, index.html, scripts/palette-guard.test.mjs), /status and the delayed banner. Ops #029 (mobile chat: extra work) owns the /pack-destruction tool page and the one-repo cleanup. Do not edit their files. If you need a token colour changed in src/design.mjs, add new heatmap colours inside src/brand-visuals.mjs or src/home-pulse.mjs instead, and say so in your reply.
Muse (Em!) finishes, in the Catchem-data tree only: Fix Batch 1, Fork A (publish gate, open PR Catchem-data #718: scripts/lib/publish-gate.mjs, scripts/publish-gate.mjs, scripts/tests/publish-gate.suite.mjs), and Fork B (supply/sold join into reads and Feed cards). Those files are off-limits. Do not edit Catchem-data or catchem-data-private; read their published files only. If a job truly needs one of those files, stop and report it; Mai settles collisions.
Do not touch open site PRs #325, #436, #437, #438, #546, #549, or #621 to #624. #549 edits src/brand-visuals.mjs and src/design.mjs; do not build on it.

CURRENT STATE (checked on live, cache-busted, Dec 15, 2026)
- /heatmap shows 55 rows, one per set, from /data/sealed-market-pulse.json (live asOf 2026-12-15, 55 rows, 55 sets). Each row has setId, set, logo and a catalogue cutout (/data/cutouts/<id>.webp).
- The view switch (src/brand-visuals.mjs:578) has only Grid and Chart. There is no Tiles view and no direction control.
- Grid rows already show the catalogue cutout: all 55 live rows have a /data/cutouts/ image (stage() at src/brand-visuals.mjs:455, row name at :526). Chart rows have no cutout (chart name at :575).
- Grid colour is a continuous wash already (src/brand-visuals.mjs:542, colours :723-724). The stepped ramp with the 0.05% / 5% / 15% steps is heatStep in src/home-pulse.mjs:42-49.
- The legend (src/brand-visuals.mjs:629-639) shows Down / Flat / Up / No reading swatches, with no tick values. The counter (:626) reads "Showing 55 products".
- Grid cell tooltips print "listings counted" (src/brand-visuals.mjs:551-554). The heatmap is not a read surface, so that wording stays.
- The landing mini heatmap is not on the live home page: index.html has no <div id="home-pulse"></div> slot, so paintHomePulse (src/home-pulse.mjs:177-187) never inserts it. The slot was removed by "Home: replace the below-fold product walls with a short feature sequence (#506)" on Dec 2. miniHeatmap (src/home-pulse.mjs:126-175) picks the first 8 rows on file, not the biggest movers, and has no cutouts.
- Set logos: the site serves /img/<setId>/logo.png from src/open-set-logos.mjs (bytes in that file, sources in src/open-set-logos/SOURCE.txt). All 55 heatmap setIds returned 200 image on Dec 15. The pulse rows' own logo field points at images.pokemontcg.io, which returns 404 for me2pt5, me3, me4 and me5, so use the site route, not that field.

JOBS (work in this exact priority order; finish and open a green PR for Job 1 before moving to Job 2, and KEEP GOING through Job 3). This is Tyler's Dec 12 heatmap spec as restated Dec 15, which supersedes earlier heatmap specs.

1. Tiles view beside Grid and Chart, all 55 sets, direction control (highest priority)
- Files: src/brand-visuals.mjs:514-653 (heatmapHtml), :578 (view switch), :626 (counter), :1057-1064 and :1283-1288 (view switch script), :655 onward (BRAND_CSS).
- Build (Job 1):
  - Add a Tiles view as a third button beside Grid and Chart. Grid stays a first-class view and stays the default.
  - Tile size equals the size of the percent move, either direction: the biggest movers get the biggest tiles, and colour tells direction. Never size a tile by price.
  - All 55 sets are always on the map, each with a guaranteed minimum tappable tile (at least 44px tap target), even when flat or with no reading. A bigger move earns a bigger tile; no set is ever dropped from the map.
  - Direction control: All / Risers only / Fallers only. In a one-direction mode, that side keeps full colour and earned size; the other side quiets to small neutral tiles that stay visible and tappable, never hidden.
  - In Tiles view the counter reads "55 of 55 sets on the map". Make sure the "Hide empty rows" switch (:605) and the filters never remove a set from the Tiles map.
  - Every tile shows the set's real set visual from /img/<setId>/logo.png, easy to recognise on a phone, plus the set name and signed % for the latest month on file. 51 sets have official logos. Ascended Heroes (me2pt5), Perfect Order (me3), Chaos Rising (me4) and Pitch Black (me5) use the stand-ins on file from TCGdex (src/open-set-logos/SOURCE.txt), flagged in the PR body as pending Tyler's eye. No set-code tiles, no placeholder tiles, no designed name tiles. If any set visual fails to load, report it; sourcing a missing visual is part of the job.
  - Tapping a tile opens that set's product page (/p/<row id>) if the Grid already links there; otherwise it shows the same dated detail the Grid cell shows in its title and aria-label (price, signed %, source, read date). Do not invent a new detail panel.
  - Direction colours: the palette has no blue. Use the existing up green and down red of the Grid cells (.bv-up and .bv-down, :723-724) with the neutral flat (#EEEBE4 family), defined in src/brand-visuals.mjs.
  - Month shown: the latest month on file in sealed-market-pulse.json, labelled "so far" while that month is still running (monthInProgress, :407).
- DONE MEANS: new test scripts/heatmap-tiles.test.mjs, registered in .github/workflows/test.yml, proves: three view buttons with Grid default; 55 tiles rendered from a 55 row fixture, including flat and no reading rows; tile size grows with absolute % and is equal for +x and -x; counter text "55 of 55 sets on the map"; each direction mode keeps all 55 tiles present and tappable; every tile has an /img/<setId>/logo.png image and none shows a set code as its visual. Existing heatmap tests stay green and unchanged in intent. CI green. Works at 390px and 1280px.

2. One continuous colour ramp, cutouts, legend ticks
- Files: src/brand-visuals.mjs:542 (grid wash), :723-724 (grid up/down colours), :484-512 (chartSlot bars), :629-639 (legend); src/home-pulse.mjs:42-49 (heatStep, the stepped ramp) and its stepped classes .hp-u1 to .hp-d3 at src/home-pulse.mjs:110-115.
- Build (Job 2):
  - One continuous colour ramp with no dead zone: colour strength grows smoothly with the absolute %, with no 0.05% / 5% / 15% steps. Put it in one shared function used by mini, Grid, Tiles, Chart and the legend.
  - Delete the second old ramp (heatStep and its stepped classes) once the mini uses the shared ramp.
  - Legend becomes a continuous bar ticked -10 / -5 / 0 / +5 / +10.
  - Catalogue cutout stays in every Grid row (it is there today; keep it), and add it to every Chart row name.
  - Keep "No reading" for a month with no price of its own, and keep pre-release blanks.
- DONE MEANS: new test scripts/heatmap-ramp.test.mjs, registered in .github/workflows/test.yml, proves: the same % gives the same colour in Grid, Tiles, Chart and mini; strength is strictly increasing with absolute % between 0 and 10; legend ticks -10, -5, 0, +5, +10 are present; heatStep is gone; every Grid row and every Chart row has its cutout when one passed. CI green, both widths checked.

3. Landing mini heatmap
- Files: src/home-pulse.mjs:126-175 (miniHeatmap), :177-187 (paintHomePulse), index.html (home page; add the <div id="home-pulse"></div> slot back in the landing flow, near the heatmap feature section, without moving other sections), src/index.mjs:1893 and :1922 (already call paintHomePulse). scripts/home-pulse.test.mjs holds the current behaviour.
- Build (Job 3):
  - Show the 8 biggest absolute movers for the latest month on file, risers on top to fallers at the bottom, each with its catalogue cutout, set name and signed %.
  - Median headline from the same file's marketMedian for that month, plus a pace line that says how the month compares using only numbers on file (for example the month so far against the prior month), with the source and date.
  - Tease link "8 of 55, see all 55" to /heatmap.
  - Same data as the full page (sealed-market-pulse.json) and the same shared ramp from Job 2.
  - Open PR #624 (Biz #038 job 5, homepage tools) also edits index.html. Do not build on it; keep your index.html change to adding the slot, and note the overlap in the PR body.
- DONE MEANS: scripts/home-pulse.test.mjs updated (not weakened) plus new checks, registered in .github/workflows/test.yml, proving: the slot is in index.html; 8 rows chosen by absolute latest % move; order risers top to fallers bottom; cutouts present; median headline and pace line present; tease "8 of 55, see all 55" present. CI green, phone and desktop.
- Acceptance for the whole job, after Main merges: live re-QA of /heatmap and / at 390px and 1280px, cache-busted (?v=), board date checked, all 55 sets on the map, every set visual loading, banned-copy search zero.

RULES
No em or en dashes anywhere you add. Palette: ink #161616, paper #F7F5F0, brand #FFD23F, no blue. No advice phrases. A listing is never called sold. Real eBay sold data is labelled "sold" with its date. On read surfaces (Feed, read pages, home read card, reads JSON copy) the count is phrased "listings available" with a date. Collection, product and heatmap pages keep "listings counted". No creator names, Collectr, "No data", "hidden gem", streak/urgency/guilt copy, or internal jargon. No condition labels on sealed products. Nothing gated, no plan pricing. Never invent data or numbers. Never hand-edit generated data. Don't touch scripts/publish-public-data.mjs. Don't touch Catchem-data #499, #502, #507, #521, #527, #560, #568, #605, #611, #616, #619-#622, or catchem-site #325, #436, #437, #438, #546, #549. Don't touch Muse (Em!)'s files: scripts/lib/publish-gate.mjs, scripts/publish-gate.mjs, scripts/tests/publish-gate.suite.mjs, and the Fix Batch 1 and Fork B files in Catchem-data. Root-cause fixes only. Never weaken, skip or delete tests. Register every new test file in .github/workflows/test.yml. Include a "Habit check:" line (cue, routine, honest reward, no dark patterns) in every PR body. Designs work at 390px and 1280px. Don't merge or close PRs; Main merges. No spending, secrets, deploy-setting changes, messages to people or payment changes. Update the PR body whenever the code changes. KEEP GOING through the list once each PR is clean and CI is green.

REPLY FORMAT
Put the entire reply in one copy block:
FROM: Intel #028 (mobile chat: RD)
Plan: before state and intended result.
Built: actual changes, full PR URL(s), exact head sha and base, CI result, full suite passed/failed/not run.
Held: blockers, approvals needed, anything unverified.
Next: at most three concrete actions, each with an owner.

Never say done when only a plan, PR or local test exists. If blocked, name the precise blocker and the smallest safe next action.
