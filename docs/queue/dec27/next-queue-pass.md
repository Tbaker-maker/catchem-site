# Catch'em next queue pass (Dec 27, 2026)

Prepared by Mai. Nothing here is merged. Draft PR #639 and docs/queue/round-52/intel-031-reads-evidence.md are untouched.

## Order
1. Biz #041 rev 3 (mobile chat: finances): phone hero cut. Send now. Biz #042 stays held until rev 3 merges and Mai verifies it live.
2. Intel #031 (mobile chat: RD): read evidence wording, routed verbatim by Em! from draft PR #639. This owns the read-copy fixes.
3. Intel #032 (mobile chat: RD): reference grading read and PSA slab. Starts only after Intel #031 merges.
4. Ops #030 (mobile chat: extra work): /promos stuck on Dec 3. Can run in parallel with any of the above, because it touches only Catchem-data workflow files.
5. Biz #042 (mobile chat: finances): front page redesign, after Biz #041 rev 3 is merged and verified. It also owns the homepage featured read image in src/home-landing.mjs.

## Read-copy root cause (Intel #031)
- "listings counted comps": catchem-site src/feed-rank.mjs:135, the blanket swap /\bsold\b/gi to "listings counted" inside listingsWording (:116). It is applied by soldSafeText (src/ui.mjs:257-259) to the Feed pool (src/ui.mjs:5135-5137), Feed views (:5174-5178), the read page pool (:5474-5476), /feed/all (:8649) and the client copy (:5839, called at :6641). The published reads.json says "in eBay sold comps" correctly, and the homepage featured read says "in eBay sold comps" because src/home-landing.mjs does not run that swap.
- Live Dec 27, rendered: 83 "listings counted comps" on /feed?v=reads (130 on Dec 26), and 36 across the 18 grading read pages.
- "A price figure is not on this read.": catchem-site src/read-shape.mjs:361, the fallback in numbersFor (:297) when money(row.price) is empty (:356). Live Dec 27 it shows on 190 of 341 read pages, 839 times, including inside recall questions. Group reads such as deep, set, rotation and newsline carry their prices in lines, headline and chart, not in row.price. No grading read has a price field, but grading reads use the grading branch (:299-302).
- Why the homepage shows the price: src/home-landing.mjs:306 renderFeatured prints "TCGplayer market" from the catalogue item price (item.price), which the read page never reads.

## PSA slab root cause (Intel #032)
- No slab code exists in catchem-site. src/grading-slab.mjs was planned in Intel #030 and never built; only the prompt merged (#636).
- Read page: src/read-shape.mjs:733 face() returns a plain <img class="rs-face">.
- Reads tab card: src/feed-views.mjs:205 returns a plain <img class="fv-thumb">.
- Homepage featured read: src/home-landing.mjs:306 uses a plain <img class="home-read-img">.
- Live Dec 27: zero slab markup on the grading read pages scanned.

## /promos root cause (Ops #030)
- Catchem-data .github/workflows/update-sealed-prices.yml:708 SET_PATHS and :719 feed add list both leave out research/assets/public/promos.json, although scripts/build-public-bundle.mjs:1133 rebuilds it every run.
- scripts/publish-public-data.mjs:46 publishes the committed tree at HEAD, so the committed Dec 3 file stays live.
