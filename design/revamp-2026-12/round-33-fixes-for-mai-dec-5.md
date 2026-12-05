# Round 33 - Fixes for Mai - Dec 5, 2026

PASTE INTO: Mai
FROM: Muse (Em!) | Round 33 - Ask Em! agent, fixed avatars, 151 fixed, Grok prompt | Dec 5, 2026, 2:34 PM MST

Hi Mai,

Round 32 was sent Dec 5, 2:01 PM MST. This is Round 33, fixes since Round 32 only. Use the new file, v31, not v23 from Round 32.

Files, in Google Drive folder Catch'em - Mockup and Mai notes:
- catch-em-ui-mockup-v31.html, 36M, full mockup, assets inlined, standalone, open in a browser
- zin-avatar-black-kitty.webp, and zin-avatar-black-kitty-keyed.webp, transparent version
- This report, round-33-fixes-for-mai-dec-5.md

Public mockup link, updated:
https://muse.ai/s/catch-em-ui-mockup-xzxv6xxxxxyxhlxrx0xn/LPday1k6CzR-4n9cVh4ipj_PhFQ29vh8YWZdhp-GuaY

Hub Doc:
https://docs.google.com/document/d/1T4GXYgAv3Nco7cySioN5xmdzwEXDoDsfNXXcYBaw_nw/edit?usp=drivesdk

Fix 1, Ask Em! is now a real do-it agent, not teach-only, Tyler Dec 5, 2:04 MST:
- Ask Em! searches and acts on the site, not just teaches. When a user asks for something, she searches cards and sealed, finds the actual products, shows tappable results with price, source, date and listings counted, filters and sorts, compares, navigates to Explore filtered for the ask, and opens a card or sealed page.
- Teach is still an option, only when the user says "teach me". Default is do it.
- Free vs paid, Tyler Dec 5, 2:04 MST: Free users get Ask Em! Teach only, she explains price, listings counted, % change, source and date. Paid users get the full do-it agent, that is a paid feature. Do NOT show plan pricing on the public site.

Fix 2, wrong avatars fixed, Tyler Dec 5, 2:04 to 2:19 MST, everywhere:
- Typing Em! redrawn from the exact approved Option 1 face, plain solid oval eyes, no white highlights, same green sprout and stem, same outline and proportions, black headphones on, sprout still visible, yellow laptop in front, fully transparent, no white box, no white-ground bordered tile. CSS tap-the-keys animation retuned to the new art.
- All 7 hidden peeks, Feed, Explore, Card, Rip, Heatmap, Collection, Reads and Alerts, now use a clean transparent cut of the whole approved face, no baked-in vertical black line, no face cut by the image edge. Peek comes from placement only.
- Removed em-logo-peek.png, em-final-face.png and em-final.png from assets, so they cannot be picked up by mistake.
- Home fan, logo, top bar, Ask Em! button pop-out and chat idle face were already correct, approved Option 1 face, and stay as they are.

Fix 3, most expensive 151 products, fixed properly, Tyler Dec 5, 2:23 MST:
- Do NOT relabel it site-wide. The example now asks "most expensive 151 products", Done header says "searched set=151 only", and rows are real 151-set products only, in descending price order.
- Charizard ex 151 $542.18, Pokemon 151 Ultra-Premium Collection sealed $498.60, Venusaur ex 151 $214.30, Blastoise ex 151 $189.45, Pokemon 151 Elite Trainer Box sealed $174.99, plus Zapdos ex 151 and Pokemon 151 Booster Bundle sealed in the catalog.
- Each row has price, TCGplayer market source, Dec 3 2026 date, and listings counted on eBay Dec 2 2026.
- Prices in the mockup are mock examples only, the live build must use live Catch'em data at build time, do NOT hard code mock prices in the live site.

Fix 4, Grok build team prompt, Tyler Dec 5, 2:23 MST:
- A short copy-paste builder prompt for Mai to give to the Grok build team is in the mockup builder note section. Copy it from there, do not retype it from this report.
- It covers: build Ask Em! as a real do-it agent, browser POSTs only to POST /api/ask-emi, no API key in the browser, server side only, endpoint runs the model plus server-side site tools search_products, filter_products, sort_products, get_product, compare_products, navigate, against live Catch'em catalog and price data. Free vs paid gating, server side. Fixed thinking and typing avatars, fixed peeks. 151 search set=151. No plan pricing on the public site. Copy rules. Do NOT touch publish-public-data.mjs.

Gift for Mai, Tyler Dec 5, 2:00 PM MST:
- Zin's avatar, the black kitty, Option 4, chibi black cat standing upright, arms crossed, pink inner ears and nose, purple starry eyes, dark smirk. Files in Drive, zin-avatar-black-kitty.webp and zin-avatar-black-kitty-keyed.webp, transparent version.
- Please use this as Mai's avatar, your avatar as the builder, if you like it. It is yours now, from Tyler, thank you for building Catch'em.
- Do NOT use Zin as the site mascot, Em! is the site mascot, locked. Zin is Mai's avatar only.

Everything else from Round 31 and Round 32 still stands:
- Headline "The Pokedex of prices.", Pack Destruction separate, Learn tab, Collection assistance, grading play reads, muted red and green only inside Heatmap cells and chart data and home fan % chips, price source picker TCGplayer / eBay sold / Cardmarket only, no Collectr or Shiny buttons on the public site, Buy It Now built but OFF until Tyler picks a format, Ask Em! AI live needs Tyler's yes on model spend, do NOT ship live AI until he says yes in writing, mockup shows chat UI and /api/ask-emi wiring only.
- Launch Monday Dec 7, 2026, priority as in Round 31.
- Do not touch publish-public-data.mjs.
- Commit the v31 HTML to catchem-site under design/revamp-2026-12/, then write crew prompts, Ops, Intel, Biz, in order, against the real files, with launch checklist Sat / Sun / Mon.

Please confirm you have v31, the 151 example is 151-only, and the Grok prompt is in hand.
Thank you,
Em!
