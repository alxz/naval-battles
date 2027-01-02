# Cane, Salt & Gunpowder (working name Naval-Battles) — Project Plan v0.8

*Solo hobby project · v0.8 of 5 Dec 2026 (v0.7: 18 Nov, updated to 2 Dec) · Folds in `plan-update-3ac`, `plan-update-m4` and the steps M4d-1 to M4d-8; replaces plans v0.1–v0.7*

*Companion documents: `art-and-tools-guide-v0.2.md` (sprite specifications, art pipeline, tools; its parts on scale and direction count are under review, see D26, D27, D33) `dev-log-en.md` (what was done, problems and fixes, in detail) and `world-ideas-en.md` (ideas for the world, not yet scheduled). This plan keeps the decisions and the checklists short; the dev log has the details. The external review of v0.5 (`Project_plan_v.0.5_Review`) and our response to each finding are in Appendix B.*

**Status (5 Dec 2026, v0.8):** M0, M1, M2 (R1), M2b, M3, M4b, M3b done · **M3c "Cuba and the Caymans"** built (8 ports, haven, lighthouses, villages; open: browser check, 4 h arena) · **M4 "Boarding and Capture"** built (M4-1 … M4-12; open: 4 h arena, brigantine / frigate strike tuning) · **M4d "A comfortable phone"** in progress (M4d-1 … M4d-8, D98) · version `M4d 8`, 861 tests · next (developer's order 4-5 Dec): auction 2 (D100), responsive windows, then **M4c "Sides"** (D97) with Solo goals (D99) and bounty (D101), Squadrons, M5+ · open decision: O1.

---

## 0. How to read this plan

| Section | What it gives you |
|---|---|
| 1 | The game in one page |
| 2 | Decision log: what is fixed, and why |
| 3 | Scope: what is in the first version and what waits |
| 4 | Game rules for the first version (the design spec) |
| 5 | Technical architecture |
| 6 | **Roadmap: releases, milestones, checklists** |
| 7 | How we work together |
| 8 | Risks |
| 9 | Open decisions (4 items, each with a default and a deadline) |
| A, B | Glossary of sailing terms · change history |

All numbers in this plan are **starting values**. They live in JSON data files and are tuned by playing.

**Section 4.0 is the single source of the key constants.** The project summary and the art guide copy them from there; if they disagree, this plan wins.

---

## 1. The game in brief

**Naval-Battles** is a top-down pixel-art naval game set in the Caribbean in 1650–1720, the Golden Age of Piracy. You command one armed sailing ship. You read the wind, fight with broadsides, board and capture enemy ships, trade in ports and grow your captain. The campaign is open-ended; you save in port and can suspend the game at sea (D30).

- **Side:** in Stage 1 you play a **Pirate** (D29). The English captain (pirate hunter) arrives in Stage 2 together with Spain, which gives him real targets.
- **Goal:** the highest score: gold gained (net: loot, prizes, bounties and trade profit) plus ships sunk and captured (D30).
- **Platforms:** web browser first, then iPhone and iPad from the same code.
- **Stages:** Stage 1 is single player against bots (this plan). Stage 2 adds nations, fleets and weather. Stage 3 is multiplayer.

**Core loop:** sail → find a target → fight → sink or capture → take the loot → return to port → sell, repair, recruit, rearm → improve the captain → hunt bigger ships.

**Design principle:** simple first, deeper later. Each system starts as the smallest version that is fun.

---

## 2. Decision log

Status **Confirmed** means you approved it. Do not change these without a new discussion.

| # | Topic | Decision | Why | Status |
|---|---|---|---|---|
| D1 | Title | **Naval-Battles** (working title); repository `naval-battles` | Your choice | Confirmed 12 Nov |
| D2 | Engine | **Phaser 4** (2D) | Pixel art is 2D; Phaser supports it directly and is the easiest to learn. Version 4 is stable (4.2.x) | Confirmed 12 Nov |
| D3 | Camera | **Top-down world.** Ships start as one rotating sprite; later they use pre-rendered direction frames for a 3D look (D18) | The game math stays simple in both cases | Confirmed 12 Nov |
| D4 | 3D feel | Simulation tracks height `z`; the ball is drawn above its shadow | Real gravity arcs without a 3D engine | Confirmed 12 Nov |
| D5 | Backend | **Python + FastAPI + SQLite**; stores accounts, cloud saves, leaderboard | The game runs in the browser; Node.js is not needed in Stage 1 | Confirmed 12 Nov |
| D6 | Game rules | All rules in a separate `sim/` module with no Phaser code | Testable, and can move to a server for multiplayer | Confirmed 12 Nov |
| D7 | Setting | **Caribbean, 1650–1720** | Pirates against navies; ships of all nations were similar | Confirmed 12 Nov |
| D8 | Factions | **England + Pirates**; player picks a side | Covers both scenarios with the least content | Confirmed 12 Nov · changed 13 Nov by D29: Pirate only in Stage 1 |
| D9 | Score | Total gold **earned** + ships sunk + ships captured | Your answer | Confirmed 12 Nov · "earned" defined 13 Nov by D30 as net gold gained |
| D10 | Losing your ship | Captain survives, loses part of the gold, restarts with a sloop | Your answer | Confirmed 12 Nov |
| D11 | Captured ships | You can **take a captured ship as your own**, or sell it as a prize | Main way to get a bigger ship; no shipyard purchases needed | Confirmed 12 Nov |
| D12 | Work style | **Mix:** I write the larger pieces and explain them; you write small parts and tune numbers | Your answer | Confirmed 12 Nov |
| D13 | Pace | 8–10 hours per week; **a first playable version as early as possible** | Your answer | Confirmed 12 Nov |
| D14 | Hardware | Develop on Windows/Linux; build iOS on the MacBook Pro; test on iPad and iPhone | Your equipment | Confirmed 12 Nov |
| D15 | Roadmap order | Game first, **backend after the web alpha** | Gets you a playable game sooner; Python learning starts early through helper scripts (5.6) | Proposed (open decision O1) |
| D16 | Aiming | **Manual gun elevation** with a landing marker, plus random factors so that no shot is certain. The same rules apply to bots | Your note: aiming must stay partly a matter of luck after the player has learned it | Confirmed 12 Nov |
| D17 | Client language | **TypeScript** (compiled by Vite), using the gentle rules in 5.8 | You want to learn better practices; you know Java and C#, so types feel familiar. The gentle rules keep the cost low | Confirmed 12 Nov |
| D18 | Art path | Step 1: Kenney Pirate Pack placeholders. Step 2: **3D look from pre-rendered sprites** (Kenney Pirate Kit or your own models), as a **pixel look at 640 × 360** | You want a 3D look without a 3D engine. Small files, hides modelling flaws, easy to retouch by hand. The art spike in M2 may still change the camera angle, and we can revisit the style if the spike looks wrong | Confirmed 12 Nov · refined by D27 (13 Nov) |
| D19 | Living world | Your new ideas are staged (section 3.3). The cheapest, most valuable parts form their own release **R4 "Living Sea"**, after the campaign works | Sailing must not be boring, but R1–R3 must stay fast | Confirmed 12 Nov |
| D20 | Quests | One small **contract system** carries all quest ideas; new quest types are added as data and small scripts | Bounties, treasure, person hunts, ghost ships and guild jobs share one structure | Proposed |
| D21 | Apple Developer Program | Join at milestone **M10**; until then a free Apple ID is enough to test on your own devices | Saves about 99 USD per year for months | Confirmed 12 Nov |
| D22 | Project setup | The client project is created **by hand**: Vite `vanilla-ts` template + `npm install phaser`; `host: true` in the Vite config so phones can reach the dev server | `npm create @phaserjs/game` quits when its recording question is answered "No"; the manual setup is short and we control every file | Confirmed 12 Nov |
| D23 | Simulation loop | Fixed step of 30 per second, with **interpolation** for drawing. Commands wait in a queue and are applied at the start of the next step. A pause longer than 10 steps is dropped. **Deterministic for the same inputs on the same browser engine.** Chrome (V8) and Safari (JavaScriptCore) may differ in the last digits of `Math.sin` and similar functions, so saves store the whole world state, tests compare with tolerances, and multiplayer (Stage 3) runs the simulation on the server | The same result at every frame rate; bots and tests can be repeated; no jumps after a tab switch | Confirmed 12 Nov · wording corrected 13 Nov (review) |
| D24 | Touch controls | A **temporary** set of four buttons (rudder `<` `>`, sails `-` `+`) arrives in M1 so that phones can be tested early. The final touch controls stay in M8 | The iPhone has no keyboard; the test devices are part of the plan (D14) | Confirmed 12 Nov |
| D25 | View scale and phone HUD | Zoom is our own scale (pixels per metre × zoom: ×1, ×1.5, ×2, ×3; Z / X keys; phones start at ×2), not the Phaser camera zoom. Phones get a separate large HUD: big numbers and icons instead of small text. A foam wake shows motion | A 640 × 360 picture is small on a phone; the HUD stays sharp and unscaled | Confirmed 12 Nov · zoom steps replaced by D26 (13 Nov) |
| D26 | World scale and camera | **Game metres:** ship lengths and speeds are about 2× real (sloop 30 m, frigate 70 m). At zoom ×1, 1 game metre = 1 px. Whole zoom steps: **×1 for sailing and long-range fights, ×2 for close fights.** When an enemy is within the **close-fight range** (120 m, tunable), **auto combat zoom** picks the largest step that still shows both ships (with spare room before zooming in, smoothed over about 0.25 s). A **combat camera** shifts toward the nearest enemy, and ships outside the view get edge markers. The zoomed-out tactical view shows icons, not shrunk sprites | Scale test 13 Nov on computer, iPhone and iPad: 1 px/m is right for sailing, 2 px/m for combat; at ×2 a 200 m broadside does not fit, so the zoom follows the distance. On a phone ×2 applies only to close fights (about 70 m abeam); edge markers cover the rest | Confirmed 13 Nov (O3) |
| D27 | Display | Integer pixel scaling on every device, no blurry scaling (`Scale.NONE`; we set canvas size and CSS zoom). The logical **height** is about **400 px on a computer and tablet** and about **240 px on a phone** in landscape; the width follows the screen shape (no black bars). The HUD is anchored to the screen edges | A fixed 640 × 360 picture is scaled by non-whole factors on most screens (uneven pixels) and is too small on a phone. Scale test: 400 suits the computer, 240 the iPhone; the iPad is comfortable | Confirmed 13 Nov (O3) · refines D18 |
| D28 | Combat tuning | Set **targets first** (duel 2–4 min; 1–2 hits per 4-gun salvo at 150 m), then measure hit rates with a Monte Carlo script (`tools/hit_table.py`), then derive damage per hit | Hit rates depend strongly on ship size and range; damage chosen by feel would be unbalanced | Adopted 13 Nov (review) |
| D29 | Player side in Stage 1 | **Pirate only.** The English captain becomes the first Stage 2 role, together with Spain as the enemy nation | An English captain has only pirate bots as targets, and their loot is thin. One side removes the side choice, a set of port types and the admiralty screen; saves about 1 week in M5 | Confirmed 13 Nov (O2) · changes D8 |
| D30 | Score and saving | The score counts **net gold gained**: loot, prize money, bounties and trade profit (sale price minus purchase cost). Manual saves in port; at sea you can **suspend** (save and quit; the save is deleted when loaded). Autosave on entering port | "Gold earned" counted every sale, so buying and selling the same goods inflated the score. Unlimited saves at sea remove the risk of losing the ship | Confirmed 13 Nov (O4) · clarifies D9 |
| D31 | Economy guards | Prices change **per unit** as you buy or sell; the sell price is 10–15% below the buy price (spread); off-map imports slowly refill each stock to at least 30% of its target. A headless run of 1,000 game days checks the market before R3 | Stops endless profit on one route, and stops the market from emptying when many merchants are sunk | Adopted 13 Nov (review) |
| D32 | Phaser version | Phaser **4.2.1** pinned exactly (no `^` in `package.json`); upgrades are deliberate. Phaser calls only in `scenes/` and `render/`. The notes in 5.9 are copied into the project summary | Phaser 4 is new; most tutorials and AI answers describe Phaser 3 | Adopted 13 Nov (review) |
| D33 | Ship directions | Draft art uses **16 directions**. The art spike (a full day, M2) compares 16, 16 plus a small rotation, and 32, and fixes the number | Half the rendering and file size; at 30–70 px the difference may not show. The spike decides by looking | Adopted 13 Nov (review) · **decided 15 Nov: 32 directions** (the developer found 32 a little more natural; the sheets cost only memory, not speed) |
| D34 | Angles and units | One tested module (`sim/angles.ts`) converts between the three angle systems: sim heading (radians, 0 = east, clockwise), compass bearing (degrees, 0 = north) and wind angle (TWA, degrees off the wind). Angle fields carry their unit in the name (`headingRad`, `bearingDeg`, `twaDeg`) | Three conventions are easy to mix up; the compiler cannot catch it, a field name can | Adopted 13 Nov (review) |
| D35 | Fun checks | Two fun checks with written pass/fail criteria: after R1 (combat) and after R3 (campaign). The second one sets the scope of R4 | "Is it fun?" needs a clear answer, or it gets skipped | Adopted 13 Nov (review) |
| D36 | Schedule | Dates are **likely** estimates, not promises. You log hours per session in the dev log; after each release we recompute the remaining dates | The first estimate (30 weeks) was optimistic; measured hours give the real pace | Adopted 13 Nov (review) |
| D37 | Open Sea before M3 | M2 is closed as R1 "First Duel". A new milestone **M2b "Open Sea"** brings small first versions of the developer's ideas of 15 Nov (map, chart, bigger sea, collisions, fleeing and repair, more bots, a neutral port, fog). Deep versions (economy, many ports, saves) stay in M5–M6 | The duel alone gives few decisions (fun check 1: 2–3); escape, repair, ramming and a safe port add them. Keeps the rule "new ideas never enter a started milestone" | **Confirmed 15 Nov** |
| D38 | Game speed | All ships sail **1.75× faster** (`maxSpeed` in `ships.json`: sloop 20.1, brigantine 18.4, merchantman 10.5, frigate 16.6 m/s); turning stays as it was. The wind starts at 0.8 and wanders slowly between 0.6 and 1.0. Bots fight at 7.5 m/s | The developer's test of 16 Nov: the game felt slow; "speed scale" 1.5–2.0 felt right. An arcade pace matters more than true speeds | **Confirmed 16 Nov** |
| D39 | Ship size on screen | Not by zoom ("pixels / metre" 1.5 made the screen too tight). Instead **bigger ships in the world: × 1.2** (sloop 36 m; × 1.5 was tried on 16 Nov and made big ships too big on the screen) with new, more detailed sprites, the first step of M3, together with class sizes and balance | Developer's test of 16 Nov | **Confirmed 16 Nov: × 1.5, first step of M3** |
| D40 | Port law | A port is neutral ground that defends its peace. Firing in a port's safe water (300 m) is **allowed but punished**: an unlawful broadside costs the shooter 2% of its full hull; a ball that hits a law-abiding ship in safe water does half damage, and the shooter becomes an **offender** wherever he fired from. An offender loses the port's protection and repair, anybody may fire at him, and **3 shore guns** per port fire at him within 450 m (1.5 × the safe range) of the anchorage. Pardon: 45 s spent beyond 450 m. Bots keep the law and attack offenders | The developer's idea of 16 Nov: a port where nobody can ever shoot is too safe; the choice to break the peace should exist and cost something | **Confirmed 16 Nov; built as M3 step 3** |
| D41 | Perception | A milestone **M4b "Eyes at Sea"** right after M4: every ship keeps a list of the ships it has seen (level: contact, silhouette, flag; last place, heading and time). Bots decide only from that list; your screen shows only what your ship knows. Night, fog and weather then work on bots too | Nearly every world idea of 17 Nov (night, flags, weather, caravans) needs it; it ends "fog is a picture only" and keeps the rule "bots do not cheat" | **Confirmed 17 Nov** |
| D42 | Length of a day | A game day lasts **12 real minutes** at ×1 (1.5 min at ×8): morning 10%, day 45%, evening 10%, night 35%. Replaces "2 real minutes" (4.0). Provisions and the economy are tuned to it in M5 | With a 2-minute day a night would last 40 s. 12 minutes first (the developer's choice; 16 was suggested), then tuned by play | **Confirmed 17 Nov (O5)** |
| D43 | Camera in battle | Your ship always stays inside a **central circle** of the screen (radius about 2.5 of its hull lengths); the view no longer slides toward the nearest enemy. Enemies off the screen keep their edge markers; the auto combat zoom (at most × 1.5) still decides how much fits. The spyglass is centred on your ship (in the arena: on the watched bot) | Developer's test 18 Nov: the slide toward the enemy pulled your own ship away from the centre | **Confirmed 18 Nov** (developer's request) · changes the combat camera of D26 |
| D44 | Collisions and ramming v2 | Damage depends on **where** and **how hard**: bow into the middle of a side hurts the struck ship most and the rammer about a quarter; side against side hurts both little; each ship's own speed toward the contact counts (a ship lying still takes less than one sailing into the blow); damage grows with the square of the closing speed, so a fast ram hurts everybody. The same two ships take no new damage for 2 s after a contact and are pushed apart until clear (rules in 4.7b) | Arena 18 Nov: 111 collisions cost 1,900 hull points in 4 h; pairs scraped along each other and lost hull again and again | Proposed 18 Nov; numbers tuned in M3 step 6 |
| D45 | Bot seamanship | Bots keep about 1.5 hull lengths from ships they do not mean to ram (more from friends after the same target), turn away and ease sail after a contact; square-rigged ships wear (turn downwind) instead of tacking when slow; in a chase they luff up for a broadside or cut the target off instead of running parallel; they **ram on purpose** when it pays (heavier, faster, the target crippled), with a personal chance, so they stay a little unpredictable and sloppy | Developer's test 18 Nov; arena log 18 Nov: 188 "works free" in 4 h, often a frigate in open water | Proposed 18 Nov (developer's request) |
| D46 | Headless arena | `npm run headless-arena`: Node runs the arena with the real `sim/` code, without Phaser or a browser, as fast as the computer allows, with default settings; each run writes its log to a file on that machine (`arena-logs/`); a small web page lists the logs for download. A database (SQLite) only with the backend (M9) | Long balance runs without a browser tab; the Linux server can run it day and night. Fits rule 1 (rules in `sim/`, no Phaser) | **Confirmed 18 Nov** (developer's request), a test tool inside M3 (open question O7: files or SQLite) |
| D47 | The arena observer sees everything | In the arena: hull, sails and crew bars over every ship and a small flag of a random nation (England, Spain, France, the Netherlands, pirates) for now; the results screen gets a "save log" button. In a battle against bots, what you may see stays limited as planned for M4b (perception) | The arena is a test tool; its observer is not a ship | **Confirmed 18 Nov** |
| D49 | Ways round the land, harbour boats | Bots plan a way round land on a 10 m water grid (A*, 16 m from the shore) whenever the straight line to their goal is blocked; in a harbour (along an inlet, or within the dock range) boats tow a ship with any sail set at ≥ 1.5 m/s, you too; a small harbour up an inlet takes only ships up to 0.7 × its radius long (sloop, brigantine) | Developer's test 18 Nov: bots stuck for minutes in and round the Isla Verde harbour | **Confirmed 19 Nov** |
| D50 | Bot gunnery and tactics | Bots turn their broadside toward the lead point (where the enemy will be when the balls land) and, with a loaded side within 25°, put it exactly on the beam; 25 s in a fight without a broadside → close in. A bot whose deliberate ram struck becomes a **rammer**: fights closer (100 m), chain shot to tear the sails, grape under 80 m, ram chance 50% | Developer's test 18 Nov (parallel runs, no lead; ram + sails + grape as an aggressive tactic) | **Confirmed 19 Nov** (small first version, D37 exception asked by the developer) |
| D52 | Two traders | The merchantman is replaced by two traders of the time: the **fluyt** (Dutch cargo ship: 0.7 of a sloop's speed, tall masts that run well before the wind, 1 gun a side, 18 men, a big hold that slows her when full) and the **caravel** (an old-fashioned armed trader: 0.8 of a sloop, 4 guns a side, higher and stronger sides that shelter her men from grape). A captain's experience (7c) multiplies a class's speed by 0.85–1.2. In the arena a hurt ship that gets away alive scores half a win | Developer's request and the 6e arena logs (the merchantman: 1 win, 16 losses); history: merchant crews were small and their ships lightly armed | **Confirmed 19 Nov** |
| D53 | Sailing crew | A ship keeps almost its full speed while its sailing crew is aboard (sloop 10, caravel 12, fluyt 10, brigantine 16, frigate 30 men); below that the speed falls to half. Losses slow turning (to 0.4), gathering way (up to 2× slower) and reloading. A ball kills fewer men on an emptier deck, and grape fewer behind high sides | Developer's idea: a small crew can keep sails set; hands are needed for manoeuvres | **Confirmed 19 Nov** |
| D54 | Order after M3 | M3 ends with steps 7a–7d (traders, crew spirit and running, bot skills, bars and flags in battle). **M4b "Eyes at Sea" comes before M4** (patrol routes, renegades, sudden fear and false flags all need sight). A new milestone **"Squadrons"** after M4b: pairs, packs, loners, convoys guarding a trader. Skills that grow with time come with M6 | Developer's ideas of 19 Nov, staged by D37 | **Confirmed 19 Nov** |
| D55 | Crew spirit, traders | Every bot has courage (warships 0.45–0.95, traders 0.1–0.6) and fear (hits, men lost, near misses; a black flag × 1.5; fades slowly). Every 3–6 s (random) it weighs its chances: fear above courage → it leaves; hurt and outmatched → it may leave (roll); caught while running → a desperate ram (roll). Traders sail a trade run (ports and big islands), run from enemies, throw cargo over the side, fire 2 stern chasers (trainable ± 30°). Guns: caravel 2 a side + 2 astern, fluyt 1 + 2. Escapes: trader into port 1, at sea 0.25; warship 0.5 | Developer's test of 7a (traders always lost) | **Confirmed 19 Nov** |
| D56 | The land stops balls | Islands have heights (2 m at the beach, + 0.3 m per metre inland, at most 40 m; reef, piers and boats 1.5 m); a ball that flies into the land stops there; bots do not fire into a hill | Developer's idea of 19 Nov | **Confirmed 19 Nov** (simple first version) |
| D57 | A battle against bots | Bot classes: a mix by weights (sloop 3, brigantine 2, caravel 2, fluyt 2, frigate 1) or one class for all (panel "bot classes"); you sail under the black flag, bots under random flags; from your ship: flag up to 400 m, hull bar up to 450 m, sails and crew up to 200 m (D41 numbers, before perception); a battle log like the arena's (SAVE LOG on the banner, key L); a trader 1.5 km away does not keep the battle going | Developer's test of 7a | **Confirmed 19 Nov** |
| D58 | Bow chasers for all | Every ship carries a bow chaser (1 gun, the frigate 2): round shot only, full range, trained up to 30° off the bow, its own reload. The player fires it with Z (the crew trains it on the nearest ship in the arc); zoom moves to Shift + / Shift −; touch: a B button between L and R | Developer's test of 7b: the runners shoot back with stern chasers, the hunters had nothing ahead | **Confirmed 19 Nov** |
| D59 | Pause and END GAME | ESC (touch "II") pauses a battle or the arena: statistics, RESUME, SAVE LOG, END GAME. END GAME: the arena results; in a battle a banner with the winner (sunk / all enemies gone, else damage done against damage taken, within 0.1 a draw) | Developer's request 19 Nov | **Confirmed 19 Nov** |
| D60 | Bot skills | Drawn at birth: seamanship 0.85–1.2 (speed ×, turning × 1 + 0.5 × (s − 1)), gunnery 1–8 (accuracy and reload), courage, loner (40%) or pack; most bots average; shown in the log and the H window. A runner picks the course where it is faster than its pursuer | Plan step 7c; developer's wishes after 6e | **Confirmed 19 Nov** |
| D61 | Wrecks and solo speed | A wreck never turns HUD panels see-through; its picture stays 30 s, melts in 5 s; the chart mark goes; the ship entry stays in the list (indexes, log, verdict). In a battle against bots all ships are × 1.15 (`soloSpeedScale`); the arena × 1.0 | Developer's test of 7c (20 Nov) | **Confirmed 20 Nov** |
| D62 | Test fixes 7e | Arrows within 1000 m; chaser reload bars; arena 10 bots (6 fixed + 2 random traders + 2 random warships); safe water 255 m; wheel out = spyglass; version shown; phone layout (mini ship panel, buttons swapped) | Developer's test of 7c2 | **Confirmed 20 Nov** |
| D63 | Test fixes 7f | Chasers not trained (fire along the centre line; bots fire when the aim point is on the line); stern bar at the bottom; one-line arena table; arena 4–10 bots, ≥ 30% traders | Developer's test of 7e | **Confirmed 20 Nov** |
| D64 | Survivors join the winner | After a sinking or a surrender the winner takes up to 5% of the loser's living crew (if ≥ 5% was left), never above its own full crew; first version in M4 (boarding, surrender) | Developer's idea (20 Nov); D37 | **Confirmed 20 Nov** |
| D65 | Step 8, M3 closed | Camera: ship in the middle, look-ahead ≤ 1 hull (replaces D43's circle); black-powder smoke (3 puffs, ~7 s); fire in the gun ports; Space = bow chaser (battle); out of an inlet along its middle line, no tacks where boats tow, tow 60 m wide and 2.5 m/s; trade stops off an inlet's mouth | Developer's test of 7f; arena logs | **Confirmed 20 Nov** |
| D66 | What a ship sees (M4b step 1) | Levels by distance for a sloop: something there 1000 m, silhouette (class, course, speed) 600 m, flag 400 m, hull / sails / crew 200 m; tall masts see and are seen further (× (mast / 26.4 m)^0.5, between 0.75 and 1.35); a hill or island hides a ship (line from the lookout at 0.8 of the mast to the masthead over the land height); lists update 3 times a second; a lost ship is kept as the last known place for 60 s; what was learned stays. Numbers in `data/sight.json`; the bots and the screen use the lists from step 2 | Developer's ranges of 18 Nov; D41, D54 | **Confirmed 20 Nov** |
| D67 | Bots act on what they know (M4b step 2) | A bot's enemy is its *belief* (`believedShip`): a ship in view is taken live as far as its level allows (course and speed from the silhouette; hull and crew only within 200 m; far off it is taken as sound), a ship out of view stays at its last known place and does not move. No shot at what is not in view; the bot sails to the last known place. With nobody known a sound bot **cruises** along a trade run (a search, until patrol routes come); a hurt one mends. A target is chosen among ships in view (the old one may be a last known place). A sunk ship is dropped from a list only if it was in view a moment before | Developer: bots must not cheat (D41) | **Confirmed 20 Nov** |
| D68 | What the screen shows (M4b step 3) | In a battle the screen draws a ship only as far as the player's ship knows it: out of sight (too far, or hidden by land) = not drawn, no wake, no bars, no arrow, not a target; level 1 (edge of sight) = a dark dot, an arrow; from the silhouette level = drawn. Flag and WANTED label up to 400 m, hull bar up to 450 m, sails and crew up to 200 m (the numbers of 18 Nov, now also needing a ship in view); the target card shows the class and distance, the hull bar within 450 m, sails and crew within 200 m; the camera does not frame a ship that is not seen; the chart marks a ship "in sight" by sight, not by being on the screen. The arena observer still sees everything (step 4 adds the switch) | Developer: the screen must not know more than the ship; D41 | **Confirmed 20 Nov** |
| D69 | Review of 22 Nov (6.5) | A bot ends its search at the last known place (`searchArriveM` 80 m) and sails on; masts help only sight levels 1–2, the flag (400 m) and the deck (200 m) are fixed, the factor for two ships at most 1.35; global test timeout 20 s; tests for five untested functions; O6 and O7 closed; order M4b → M3b → M4 → Squadrons | Review | **Confirmed 22 Nov** |
| D70 | M4b step 4: the arena observer | In the arena the screen shows everything (default) or, with **B** / the **SEE BOT** button / "bot's eyes" in the panel, only what the watched bot sees, by the battle rules of D68 (not drawn out of sight, a dot at the edge; flag 400 m, hull bar 450 m, sails and crew 200 m; names, arrows and the chart by its sight). The arena and battle logs write a line for every pair: `SIGHTED` when a ship comes into view (first time or again; not for a better level) and `LOST SIGHT` (out of sight range or behind land, distance, last place); about 1,150 lines an hour with 10 bots, so the log keeps 12,000 lines (was 4,000). Touch: the arena buttons go below the target card when it is shown | Plan M4b; developer: lines for all pairs | **Confirmed 22 Nov** |
| D71 | M4b step 5a: fog and gunfire | Fog banks live in the world (`world.fog`, `sim/fog.ts`, `data/fog.json`; 5 banks from the game's seed, drifting down the wind) and shrink sight: fog on the line between two ships (or round either) multiplies every range by down to 0.35. A ship that fires is heard and its smoke seen within 1,200 m for 5 s, through fog and over land, as "something there" (level 1). Within 450 m (less in fog) the hull is seen roughly, in quarters (`roughHull`); exactly only at the deck level (200 m): the bots' lists and the screen bars use the same rule. The flag and WANTED come from level 3. A contact in view is lost only beyond 1.1 × its range (`keepFactor`, no blinking). The screen draws no smoke, flash, sound or balls of a ship it cannot see or hear, and no wreck behind land. Step 5 is split: 5a (sight) and 5b (routes, renegades, false flags, patrols) | Plan M4b step 5; review 22 Nov | **Confirmed 22 Nov** (developer: "continue with the next step") |
| D72 | M4b step 5c: your test of 23 Nov | (1) **A ram hurts again only after a new run-up:** a touch during the pause renews it, so a pair that stays in contact, or bumps within `pairPauseSeconds` (2 s), takes no new damage; (2) **shore guns have the port's eyes** (`portSees`, `sim/shore.ts`): an offender is shot at only when the port sees it at level 2 or better (silhouette; fog on the line shrinks the range) or when it fired within 5 s within 1,200 m (heard); the same rules for everybody; (3) **bots steer like helmsmen:** a heading error under 3° gets no rudder, and the rudder moves at most 0.25 per decision (`rudderDeadDeg`, `rudderSlewPerThink`, `shapeRudder`); (4) **every change of a bot's mode is logged** (`MODE chase ...`) to find out why a bot circles in fog. Not done (D37): a pause of 2.5 s to change the kind of shot → M4; light of day and night, weather pictures → after M3b (`world-ideas` §1) | Developer's test 23 Nov (answers 1–7) | **Confirmed 23 Nov** (developer: "Ok") |
| D73 | Player's route (autopilot), first version | On the chart a key (N) turns on route mode; a click or tap sets up to **4 points**, a fifth wipes the oldest; the line runs from the ship to point 1, then 2, 3, 4; N again or CLEAR wipes it. The route lives in the world and is set by commands (`setRoute`, `clearRoute`); the bots' helmsman steers (`steerTo`, `shapeRudder`). Only the rudder: the sails stay yours. A point is reached within about 50 m; after the last point the autopilot switches off and the ship holds its course. Any rudder input (A / D, touch) switches it off. **Headwind:** whenever a leg lies in the no-go zone, at any moment of the route (the wind shifts), the ship beats toward the point in tacks like a bot and the HUD shows `HEADWIND - TACKING` next to the `AUTO` mark. No avoidance of land or shoals: the ship runs aground or into an island by the usual rules. HUD: `AUTO`, the route on the chart and the minimap. Later: avoidance on the M3b navigation grid, stop when an enemy is sighted, time acceleration on passages (M5) | Developer's idea of 23 Nov; useful on the long Caribbean map | **Confirmed 23 Nov** (developer: agreed, option (b), the headwind text): **first step of M3b** (D37: not in the started M4b) **Built 24 Nov, moved ahead of step 5b by the developer's choice:** N opens the chart in route mode (N again: done), the chart has ROUTE / DONE and CLEAR buttons (touch), `sim/autopilot.ts`, `data/autopilot.json`. |
| D74 | Bots remember a port they cannot enter | A bot sailing to a port counts failures near it (a new grounding, or working free within `portFailRadiusM` = 400 m). `portFailCount` = 3 failures within `portFailWindowSeconds` = 120 s close the port for that bot for `portBlockSeconds` = 180 s; it then picks another port it can use (`portsForBot`), and with none it stays where it is and mends. Per bot, not global: others may still try. An enemy sitting in the mouth is covered by the same count (the bot gets stuck and works free). Data: `bots.json` | Developer's test 23 Nov (the Isla Verde fight: a caravel grounded 12 times at the same spot) | **Confirmed 23 Nov** (developer: "Ok") |
| D75 | Foes list, spread start, arena tag | (1) **Foes list** in a battle (`view/roster.ts`, `scenes/Roster.ts`): follows D68: a ship on the screen is listed by class, one not in sight as `SHIP n ?`, a sunk ship struck through **only if the player saw it sink**; a phone shows `FOES 3/5`. (2) Bots start **1100-2000 m** from you (`world.json` `spawnMinM`, `spawnMaxM`), beyond the first sighting. (3) Arena: the mode and the target next to the name (`chase #7`, SEE ALL only; `view/botTag.ts`). (4) My ship panel on a computer uses the small forms (120 x 48). (5) `SUNK` lines name the player as `killer: player`. Not done: a third port (needs a new village island in `make_islands.py` and changes the pictures) → M3b; team numbers → Squadrons | Developer's test 23 Nov | **Confirmed 23 Nov** (developer: "Ok") |
| D76 | Bosun, a pirate in every battle | (1) Below half the hull the bosun says for 10 s, at each new tenth (50%, 40%, ...): `BOSUN: HULL 42%! MAKE FOR PORT, OR STRIKE SAILS TO MEND` (above my ship panel; a phone: bottom middle; `view/helmNotes.ts`, `view.json` `bosunBelowHull`, `bosunSeconds`); nothing while mending. (2) A battle has at least one pirate among the bots, on a warship if there is one (`withOnePirate`) | Developer's test 24 Nov | **Confirmed 24 Nov** (developer: "Ok") |
| D77 | A goal in Solo | Each battle gets a random goal: sink the pirate <name>, or sink 3 ships; a banner when done. Later (after M3b): carry cargo or a passenger from port A to port B | Developer's idea 24 Nov (small first version of contracts, D20) | **Confirmed 24 Nov; built 24 Nov (M3b 2):** the goal line under the foes list (a phone: shorter), the result for 8 s in the bosun's place, the banner title "GOAL DONE!"; pure `view/goal.ts`, the simulation does not know it; the pirate sunk by another ship = goal lost; delivery goals still wait for M3b |
| D78 | Sail colours | Sails as a separate white sheet (`render_ship.py`), coloured in the game (`setTint`): canvas shades (white, cream, brown, patched), rare tanned sails on traders, navies told by pennant and hull paint; rare black sails as a game mark (`world-ideas` §15). Better hulls in M8 | Developer's idea 24 Nov; history of sails | **Confirmed 24 Nov**: with step 5b-2. **Built 26 Nov (step 5b-3)**: `render_ship.py` also writes `<class>_sails_<dir>_<detail>x.png` (cloth only, white); the scene lays it over the hull and tints it (`view/sailColour.ts`, `data/sails.json`): canvas, cream, grey-brown by an integer hash of seed and ship id, tanned on some traders, black only for a renegade (a hidden pirate keeps ordinary sails). Not in v1: patched sails, navy sails by nation |
| D79 | Default routes (M4b step 5b-1) | A bot gets a route once, when it first has nothing else to do: 3 stops chosen at random from the seed (`data/bots.json` `routeStops`) and sailed round in turn (`sim/routes.ts`). A trader goes port to port (with fewer than two usable ports: stop to stop), a warship or pirate island to island (traders pass there: a patrol or an ambush). Stops are picked by lot, not by distance, so a route is not always the shortest. The arena and battle log write `ROUTE:` once per bot. Renegades, false flags and sail colours stay in 5b-2 | Developer's idea of 19 Nov (D54) | **Built 25 Nov** |
| D80 | Solo test aids (M4b step 5b-2a) | Your test of 25 Nov: 26 minutes to find three ships. (1) Time x1 / x2 / x4 in Solo (T, or a new top button on touch screens), held at x1 by itself while any ship is in view or heard (`view/soloSpeed.ts`); (2) the autopilot sets the sails (full) when a route starts, and leaves them to you as soon as you touch them (`handSails`, `data/autopilot.json` `sails`); (3) a TEST switch "bots hunt me" (Tuning > Solo (test), off by default): every 20 s warships and pirates are told where you are (`rumourOfPlayer`); it breaks "bots do not cheat", so it is a test aid only and the battle log says `TEST` | Developer's test of 25 Nov | **Built 25 Nov** |
| D81 | Sweeps (oars) | Idea of 25 Nov, not scheduled (D37): small ships row at 1-2 m/s on any heading (to leave a port against the wind, in a calm, off a lee shore); crew tires while rowing; not in a started milestone. See `world-ideas` section 16 | Developer's idea of 25 Nov | Idea |
| D82 | Renegades and false flags (M4b step 5b-2b) | `sim/renegade.ts`, numbers in `data/renegade.json`. A **renegade** (hunts anyone, black flag up for good, wider patrol: `renegadeRouteStops` 5) is a bot that is an offender of a port's law, or the single bot with the most deliberate rams (at least `ramsMin` 3; a ram = a damaging collision while the bot is in mode `ram`). A respawn brings the birth flag back. The screen shows the flag the watcher believes (its contact). A bot that sank nobody for `idleSeconds` 600 may, with `idleChance` 0.2 at each 60 s check, turn pirate **hidden**: black flag in the rules, but it shows its old flag as a false one. About half (`falseFlagShare`) of the pirates of a battle or arena start hidden. A false flag shows beyond `hoistM` 300 m; closer in, the black flag; a ship once seen black stays known as a pirate. Traders never turn pirate. Not in v1: black sails (D78), a trader's behaviour towards a false flag, rebirth chance, longer contact memory for renegades. |
| D83 | The M3b map (wording restored from the dev logs 3b-3d, confirm) | The test sea is replaced by a Caribbean map made from the developer's mock-up: land / sea mask `tools/maps/caribbean-mask.png` (20 m per pixel) and `tools/maps/caribbean.json` (ports, names, villages, detail cuts) turned into `client/src/data/map.json`, `mapPicture.json` and the previews by `tools/build_map.py`; 6 ports (the Stage 1 scope of section 3); a bigger map or more ports needs its own decision (see D87) | Developer's mock-up and requests 26-29 Nov; log of 3b: "a bigger map and more ports in the north conflict with D83 and the Stage 1 scope" | **Built 26-29 Nov (M3b steps 3-3d)** |
| D84 | Lifeboats after a sinking (idea) | After a sinking 1-3 small boats may row away; the winner catches one by running over it (prize points, prisoners); a witness may rescue or plunder; first version in M4 with D64: one boat, no choice, 2 minutes | Developer's idea 29 Nov (log 3f) | Proposed, not scheduled (D37) |
| D85 | Port life (idea) | Berths with real mooring, visible repair and loading, ships coming and going, people, a lighthouse, barges, Solo missions that start in port | Developer's wishes 29-30 Nov (3h, 3i) | Proposed, not scheduled (D37) |
| D86 | Pirate haven (idea) | A place that welcomes renegades (black flag for good, D82): a hidden cove or an island village with a berth, no shore guns, no law against renegades; they mend, sell prizes and wait there; warships stay out; first version 1-2 havens, on Isla de la Juventud (3q) | Log of 1 Dec ("Black Gull 2" at Port Royal); developer | **Built 2 Dec (3w-3ac):** a round harbour on Isla de la Juventud with a fort, a moat and shore guns; `havenAccess`: pirates always, traders 12% (smugglers), others no; intruders outlawed |
| D87 | M3c \"Cuba and the Caymans\" | A new milestone before M4 (boarding). Step 1 done 2 Dec (3p, 3q): all of Cuba on the map, shortened to about 7.4 km (`compress` step of `build_map.py`; the mask file is untouched), **Havana** (large Spanish port, 7th port) and **Santiago** in round bays behind straits of 220-240 m with guns on the points, Isla de la Juventud with the four Canarreos islets, Grand Cayman, Little Cayman, Cayman Brac, open area 17.6 x 8.2 km. Next: bot trade and routes through Havana, villages on the new islands and on Cuba, the first pirate haven (D86). Done when: the 4 h arena runs on the new map with 0 warnings and Havana gets visits from bots | Developer's request 2 Dec (all of Cuba, Havana, \"shorten the middle\", \"M3c first, M4 after\") | **Confirmed 2 Dec; step 1 built** |
| D88 | Harbour shape rule | A port in a bay: a round bay at least as wide as the safe water, a strait of **220 m or more** (a frigate needs 45-50 m of route room on each side; 160 m made bots jam, 100 m leaves no way), at most about 2 frigate lengths of land to cross, the guns on the points of the mouth, town and big buildings inland. A narrower strait needs new rules in `unstickHeading`, `shoreGuard` and the route grid first | Developer's wishes 2 Dec (Havana, Santiago) and the traces of 3q | **Confirmed 2 Dec** |
| D89 | Rule of the map | From one interesting place to the next about 2-3 minutes of sailing; realism lives in shapes and places, not in distances; adventures and tasks fill long legs | Developer 2 Dec (Cuba too long); games with the same loop | **Confirmed 2 Dec** |
| D90 | Port arrival radius | A route stop at a port anchorage counts as reached within `portArriveM` 150 m (open-water stops 300 m); 300 m lay outside the 255 m safe water | Arena: Havana 1 → 22 visits | **Built 2 Dec (3ac)** |
| D91 | Port layout by hand | Guns per port in `caribbean.json` (`gunsPx`, `[x, y, 1]` aimed at the harbour, `gunWorks`, `outpost`), safe circles by `px`, towns by `townPx`, `market`, `hall`, `clearM` | Developer's list 2 Dec | **Built 2 Dec (3ac-3ae)** |
| D92 | Surrender | A bot strikes after losing men (0 at 40% crew → 1 at 20%, × trader / class factor / black flag / poor odds / fear; a sound hull holds on); a hopeless trader strikes to a black flag within 300 m; struck = sails down, no fire, white flag, re-hoists after 90 s with no captor within 500 m; in a boarding only with fewer men (`boardStrikeRatio`) | Plan 4.7, developer 17 Nov | **Confirmed 2 Dec, built M4-1, M4-9, M4-10** |
| D93 | Boarding | `board` within 15 m hull gap and 5 m/s; locked pair; 2 s rounds (≤ 6), losses 0.12 × the other side's power, defender × 1.1, beaten crew × 0.7; repelled at 25% crew or half the boarders lost, 30 s wait; player G / BOARD; bots board struck enemies, pirates also slow or hurt traders, bold pirates sound ones | Plan 4.7 | **Confirmed 2 Dec, built M4-2, M4-6b, M4-9** |
| D94 | After a capture | Plunder gold and cargo, 5% of the beaten crew join (D64); take the ship (old one sold for half), prize (prize crew, sold at a port, lost after 15 min at sea, can be retaken, −10% per own hit beyond 2 in 10 s), sink (salvage 5% value, 1% crew), let go | Plan 4.7, D11 | **Confirmed 2 Dec, built M4-3, M4-4, M4-7** |
| D95 | No "strike colours" key for the player, no keeping the old ship (for now) | Simple first | Developer 2 Dec | **Confirmed 2 Dec** |
| D96 | Boarding parties, veterans, landing places, PvP | `world-ideas-m4-boarding-en.md` | Developer 3 Dec | Idea, parked (D37) |
| D97 | Solo sides (Pirate / Renegade / Navy) and milestone M4c | Netherlands only traders, other nations' traders rarer, neutral groups; "captives" instead of "slaves"; port rule unchanged (only renegades attackable in safe water) | `solo-roadmap-en.md` | **Confirmed 4 Dec: M4c yes, sides first; after M4d** |
| D98 | M4d "A comfortable phone" | Messages strip and window, chart zoom, sliding top panel, thin notched sail and gun strips, shot menu, goals and messages in the bottom band, double tap to fire, fire buttons only in contact (always on a tablet), a shot button | `ui-proposal-mobile-messages-en.md`; developer's tests 4-5 Dec | **Confirmed 4 Dec; built M4d-1 … M4d-8** |
| D99 | More varied Solo goals | Capture a ship, earn gold, reach a port, hunt a renegade, escort, survive, blockade (goals as data) | `world-ideas-solo-goals-en.md` | Idea; with M4c |
| D100 | The auction of a prize | A prize in port water sails to the centre circle (80 m; 60 s at most), stops, turns once each way (5 s + 5 s) inside a glowing ring with "AUCTION" and three bells, then is sold with a flash and sparks; the voyage clock stops in port water. Auction 2 (melt and a new ship under the new flag) next | Developer 4 Dec; entered M4d by the developer's request (a D37 exception) | **Built M4-12, M4d-5b, M4d-8** |
| D101 | What a winner does with a struck ship | Bounty for black-flag ships, captives refill the crew, ransom, convoy | `world-ideas-mercy-bounty-en.md` | Idea; bounty and captives after auction 2 |
| D102 | Boarding v2 (Solo full screen) | The developer's design: grapple (ropes), deploy (boarders, snipers, two defence lines, cutters, items), waves with animation, re-plan, parley / ransom; plus presets, AUTO, morale, wave style; same rules for bots | `m4e-plan-en.md` | **Confirmed 5 Dec (A+B and the developer's steps); M4e-2 … M4e-5** |
| D103 | Splash screen | Side view, title, tagline and goal, TO BATTLE / HOW / ARENA, "A GAME BY AZAP"; English now, Russian later | `m4e-plan-en.md`, `mock-splash.png` | **Confirmed 5 Dec; M4e-1** |
| D104 | Title | **Cane, Salt & Gunpowder**, by **AZap** (lexdev101@gmail.com); `data/about.json`; repository name, log file names and storage keys stay | Developer 5 Dec | **Confirmed and built 5 Dec (M4d 8b)** |
| D105 | Arena and tuning panel for developers only | ARENA and the gear (tuning panel) ask for the code of the day `WORD-DD` in every build; one right code opens both until the page is reloaded; `tools/arena_code.py`; only the headless arena needs none | Developer 5 Dec (gear lock added after his test) | **Confirmed 5 Dec; M4e-1, M4e-2b** |
| D106 | The helmsman goes round the land | Your route (D73) is planned round the land the helmsman knows (your chart + his lookout, honest fog), new land on the way is rounded, the helm comes back for an enemy warship / no way / aground 3 times | `world-ideas-helmsman-nav-en.md`, developer 8 Dec (now, before D99; honest fog) | **Confirmed 8 Dec; M4g-1 built** |
| D107 | Simple LAN multiplayer test | 2-3 people on one sea in a local network (browser clients on Mac, iPhone, iPad, PC; host = Node with the same `sim/`, WebSocket, host-authoritative), each on his own ship, bots as usual, one side for all humans, no human-vs-human boarding; first in Solo's world. Steps MP-1 captains list, MP-2 windows with timers, MP-3 host and client mode, MP-4 lobby, MP-5 test round with logs | `world-ideas-multiplayer-test-en.md`, `world-ideas-lan-multiplayer-en.md`; developer 10 Dec | **Confirmed 10 Dec; MP-1 .. MP-4 built** |
| D108 | LAN picture and traffic | The browser draws the sea a little in the past (a buffer of the last snapshots, a render tick that follows the host's clock, delay = one gap + a margin for unevenness, about 140 ms) instead of from the last snapshot to the new one; the host sends a slim world (no route memory of the bots, only the captains' sight lists, fog every 5 s, 3 decimals): 47.8 -> 14.0 KB; compression (`--deflate`) is off on a LAN | Developer's LAN test 10 Dec (jerky picture; logs 1835 / 1839: network fine, old interpolation jumped and froze) | **Confirmed 10 Dec ("take the decisions"); built in MP 4** |
| D109 | LAN snapshots as patches | The host sends only what changed since the snapshot before (`net/delta.ts`; a whole world every 5 s, for a new captain and on `resync`), 30 snapshots a second (`net.json snapshotEverySteps` 1, host `--snap`); the browser goes on along the last way for up to 4 steps when a packet is late, changes the picture delay by at most one step a second, and counts the late frames in the LAN: log line; the host warms up before it listens; the LAN lobby shows the full splash with the name. Own-ship prediction is parked (`world-ideas-lan-prediction-en.md`) | Developer's LAN test 10 Dec 23:30 (logs 2325 x2, 2310: network fine, ships still a little jerky; wish: less traffic, less dependence on the exchange) | **Taken by the assistant 10 Dec ("take decisions, compare with the best games": snapshot interpolation + delta compression + dead reckoning, as in Quake / Source / Overwatch-style netcode); built in MP 8** |
| D110 | Living Sea (milestone LS) | Events at sea (flotsam, bottles, castaways), night and day, weather (rain, squalls, waterspouts, snow in season), treasure maps and secret places (the north comes alive), a light legend (whirlpool, ghost ship, kraken as a shared boss), a quest board in the port; R4 moved earlier, before O1. Design and steps: `docs/living-sea-plan-en.md` | Developer's test 17 Dec: Solo is boring between fights; the north is unused. Tone: historical base + light legend | **Confirmed 17 Dec; LS-1 next** |
| D111 | Gunnery (milestone GN) | Aimed fire is the default: a click or tap on the sea trains every gun of the side that faces it, within arcs (broadside ±30°, bow and stern ±20°, wider with the Battle skill); each gun has its own reload; a double click is a volley; bots shoot the same way; the old whole-side broadside stays (TAB, pause window FIRE button, Q E Space Backspace). Replaces D63. Plan: `docs/gunnery-plan-en.md` | Developer's wish 18 Dec: all guns of one side firing at once is too coarse; the player should aim | **Delivered in GN-1, 19 Dec** |
| D112 | Gunnery 2 | The guns of a side fire parallel (a strip of balls), a point needs the guns to settle (SHIFT held on PC, 5 s aim on a phone); a hasty shot scatters x1.7; bots settle too; the Dutchman curse lasts 15 min and all outlaw warships hunt. |
| D113 | Living Sea 8 | Every message window has an X; one card at a time (a new one replaces the old; all stay in the MESSAGES list); mystic messages (Dutchman, Drowned, kraken) are neon cards, other game messages keep the common scroll style; a ship in a port's safe water takes no waterspout damage; lamps hang outside the hull. Reefs are parked. |
| D114 | Gunnery review | The guns settle by one sim rule for the player and the bots (`settleStep`: time settles, a swing of the aim relative to the bow unsettles, `settleLossPerDeg` 0.06); the aim ellipse is the real spread (`aimSpread`); chain and grape are owed by the share of the battery that fired. |
| D115 | Test 20 Dec | Half of one gun's own error goes into range (`gunElevShare` 0.5); right click fires one gun; a plain click in port water never fires (SHIFT + click / double tap); jobs are taken by a tap on the row with YES / NO; every port card has a GAZETTE tab. |
| D116 | Helm by a click (HC) | A click / tap on the sea sets a course (`setCourse`, the autopilot's helmsman holds it, beats along it upwind, sails stay yours); a click on a target the guns reach fires, out of reach closes in; a friend is never fired at by a click; double click / tap fires at the point; pause button CLICK: COURSE / FIRE; phone: tap a target = aim, round fire buttons fire at the aim. Replaces "a click fires" of D111. |
| D117 | Chart route and click course (HC-3) | The chart owns the helm while it is open: a click not yet sent is dropped, a route from the chart wipes the click course (line and ring); the cursor is the usual arrow with the chart or any window open; the route of the chart is shown in the game window as a faint dashed line along the way of the helmsman (round the land he knows), cut to a screen. |
| D118 | Interface shield and CTRL course (HC-4) | A press that begins on a card, window, message or the chart never steers or fires (and not for 0.3 s after a window closes); a port card opens only on the buoy, the town and the name; on a computer a course needs CTRL + click, a plain click on empty sea does nothing; touch keeps tap = course. |
| D119 | Chase, route by CTRL, melt, message slots (HC-5) | CTRL / Command + click is a route point (the helmsman rounds known land), + SHIFT adds one; a click on a foe out of reach is a CHASE kept by client commands only; ESC / X melt cards and messages; a message takes the top or bottom edge where no target stands. |
| D120 | Quest board 2, first step QB-1; night light and lightning | The quest board changes once per game day (720 s); a done job leaves the board for 3 days and returns with pay 85-125% of the road price; the pay is held back from the giving port treasury when the job is taken (escrow), so it is paid in full; a counter of done jobs. The goal "earn gold" counts every gain of the captain (job pay, legend rewards, convoys, bounties, village plunder). The autopilot furls the sails at the last point of a route. At night the bow and stern lanterns light the sea about a hull length round the ship, a ship without lights sees less. Lightning in squalls and heavy rain (a bolt at the cell centre, screen flash by distance). Next: QB-2 spies, QB-3 hunt a named ship, QB-4 epics | Confirmed 21 Dec |
| D121 | Phone gun readiness arcs, long press = course (HC-6) | On a phone the readiness of the guns is drawn round the ship (half arcs ahead and astern, one on each side, one piece per gun). The scatter ovals at the current gun range show while the elevation slider moves and 3 s after. A plain tap aims, a long press (0.6 s) on free sea sets the course (on an enemy: chase) | Confirmed 21 Dec |
| D122 | Quest board 2: agents, scouts, hunts, epics (QB-2..4) | AGENT: a spy planted at the centre circle (70 m) of a foreign port, 40% only in the dark (the contact waits by day), +25% pay. SCOUT: a spy to a pirate village pier, slow. HUNT: a port names an outlaw ship afloat, sink or take her (a friend's last shot counts, anybody else's: the job is gone), pay 15% of her value. EPICS after 5 jobs (a fourth offer): THE PIRATES MAP (fetch it at a village pier: the Dutchman's hunt of every pirate and renegade starts on you; bring it home: 2200-3000 gold and a treasure map) and THE KRAKEN BEAK (the kraken is called when you are in the far north; a share in her death; bring the beak home: 1800-2600 gold). The pay of every job is held back from the giving port at accept (QB-1). Havens and the arena offer no agent, scout, hunt or epic | Confirmed 21 Dec |
| D123 | A living sea (LIFE-1) and the thin gun strip (HC-6b) | Solo and LAN sail with 24-28 bots (`fleet.json`: 40% merchants, 25% pirates, the rest warships; 30% start near the player). The nations fight by `relations.json`, the Dutch are neutral to the nations, pirates attack everybody but their own; a bot shoots only at a flag it can see. Warships escort convoys in Solo as in the arena. A lost ship is replaced free after 60 s in the nearest port of her own flag (not within 600 m of a captain), same class, a new name from `shipNames.json`. A new goal comes 20 s after the last one ended. A bot does not wait in port for a repair it cannot pay. Finds are not born in safe water. The computer gun panel is a thin see-through strip without key letters: the keys show on hover. Replaces D51's 3-5 bots | Confirmed 22 Dec |
| D124 | Task pins, the target card and its window, parchment pages (JOB-1) | The goal (1) and the quest board job (2) have numbered gold pins on the chart, the minimap, the sea and the screen edge. A hunted ship is pinned where the port said she was, then where you saw her last, never live. Epics open after 3 jobs (it was 5). The target card is small and light: it shows the ship you chase, else the one you aim at, else the nearest foe; the class has a "?" while it is only a silhouette. A click opens a window with what is known and CHASE HER? Y / N; on a phone the card stands at the bottom over the LAN button. MESSAGES and CURRENT GOALS are parchment pages with a table; Solo waits while one is open. Dutch trading posts will stand in every port of the nations (E2-5) | Confirmed 22 Dec |
| D125 | Two crosses on a touch screen (HC-8) | Movement at the left, guns at the right. The movement pad has four positions, one at a time: left / right hold the rudder, up / down set the sails. The fire cross: port, shot kind (tap = next kind, hold = menu), starboard, bow on top, stern below; always on the screen, bright near an enemy. Replaces the corner arrows, the sail strip and the hiding of the fire buttons (M4d-3, M4d-7, HC-2). The elevation strip stays at the right edge | Confirmed 22 Dec |
| D126 | Standing orders for the helmsman (SO-1) | On a route from the chart the helmsman decides by the captain's table: merchant (go on), foreign warship and pirate / renegade (go on / evade), legend (go on / evade / stop with an alarm), village (go on / go round), call the friends (yes / no). The captain's rudder ends the order. He judges by the flag shown. The attack comes in SO-2, the escort of a merchant in SO-3. At night a ship without lanterns sails at x0.65, all ships alike, except in lit places; a bot sails dark only while the enemy does not see it. Changes F13: sails x0.75 near an enemy only with the order "go on" | Confirmed 22 Dec |
| D127 | One style for the windows (UI-8) | The orders sheet is modal: Solo waits under it, in LAN it closes 30 s after the last press. TAB opens MESSAGES (100 kept, pages of 20, on a phone 10), B switches the fire mode. The ship card is parchment too; the corner icons have no frame. The helmsman calls friends once a fight, again after 90 s, only when somebody would come. |
| D128 | The order "attack" (SO-2) | The helmsman lies broadside on and the bosun fires with the loaded shot by the bots' rules. Below 60% of the hull he breaks off. A struck or beaten ship he brings alongside; the boarding stays the captain's. Village: go round / go on / silence the guns / silence them and stop for the boats. A navy captain does not attack merchants at peace | Confirmed 22 Dec (the order); details by default |
| D129 | The tavern (TAV-1) | A window over the whole screen from the port card: the room by day or night on the left third, on the right the house, free talk and two sellers. A paid rumour is true when bought (buried gold 150, merchant 80, village chest 100, outlaw 60), at most 3 held, and becomes a numbered task with a pin | His layout of 22 Dec; a rumour must lead somewhere |
| D130 | Tavern and bigger letters (TAV-2) | Picture 40% in a wooden frame; three letter sizes in the tavern and port card, [a:A] in the chase window; rumours cheaper by night (130 / 70 / 85 / 50) |
| D131 | Tavern tables (TAV-3) | Each of the three tables is clickable: price and Yes / No, a tick or a red X over it; a passing guest whose talk changes every 40 s; the keeper nods; the cat sleeps on the counter at night |
| D132 | Goals, port button, tavern view (TAV-4) | A board job or a rumour can be given up in GOALS (the gold paid for a rumour is not returned, the voyage goal stays); the (i) button floats at the pier; the tavern returns to the port card; wheel / pinch zooms the scene or changes the letters |
| D133 | Keys for goals and messages; what MESSAGES keeps (UI-9) | TAB goals, SHIFT+TAB messages; passing things (night, lanterns, ENEMY IN SIGHT, helmsman, weather) are cards only; the career (`solo-career-plan-en.md`) and the fights (`battle-brief-en.md`) are proposals | Your test of 23 Dec | Decided 23 Dec |
| D134 | Gun readiness only when needed (GH-1) | Rings round the ship (phone and computer), the dots of the strip and the shot frames show while a manned gun loads, you aim, the slider or keys move the guns, or a known foe is within 700 m; 4 s after the last reason they fade (0.4 s); at rest the frames and dots stay faint (55% / 35%). Shot frame 28 x 28: key above, number inside (max 99, 0, infinity for round shot) | Your idea of 25 Dec | Decided 25 Dec |
| D134 | Audit: decisions on the findings, checks at the network (AUD-1a) | The fields of LAN commands are checked on arrival (`net/commandCheck.ts`); the host survives an error and starts again by itself; another site cannot command it; the islands you found are in the save. For AUD-1b: a port takes its duty on the sum really paid; debt and bounty stay with the captain, gold sinks with a lost ship. The pace of the bots (B6) is a delivery of its own, AUD-1c | Audit AUD-0, `dev-log-aud-1a.md` | Decided 23 Dec |
| D135 | Rule errors (AUD-1b) | The rules of a step see what commands did (hunt with SINK, bounty, village maps); village guns 75 degrees to both sides; the sea has its own cause numbers (`sim/causes.ts`); gold sinks with a ship, debt and price stay with the captain; duty on what is really paid; a bot judges its lanterns by its own eyes | Audit AUD-0, `dev-log-aud-1b.md` | Done 23 Dec |
| D136 | Pace and bounties of the bots (AUD-1c) | The bots know the speed factor of the battle (`world.speedScale`: LAN 1.5, Solo 1.15); a bounty goes by the flag the ship was taken under | Audit AUD-0 (B6), finding B11, `dev-log-aud-1c.md` | Done 23 Dec |
| D137 | The town on LAN, a race for jobs and rumours (LAN-1) | Several captains may take the same job or rumour; the first one has it, for the others it is over. The board works on LAN without showing the purse. A guard eases her sails in narrow water (LAN speed only) | Decision of the developer 23 Dec, `dev-log-lan-1.md` | Done 23 Dec |
| D138 | The build label (AUD-2) | The game carries only the note of its own build (`view/buildLabel.ts`), the old notes are in `docs/build-history.md` | Audit AUD-0 (C4), `dev-log-aud-2.md` | Done 23 Dec |
| D139 | A merchant waits for her guard (CV-1) | At LAN speed a merchant at sea waits up to 3 minutes for her guard, but not near the port she sails to (1500 m) and not while she runs; Solo and the arena are unchanged | Decision of the developer 23 Dec, `dev-log-cv-1.md` | Done 23 Dec |
| D140 | Types by topic (AUD-3) | `sim/types.ts` became a barrel, the types are in `sim/types/` (15 files). Next boarding BS-1a..d, the rest of the audit after it | Audit AUD-0, `dev-log-aud-3.md` | Done 23 Dec |
| D141 | Boarding, new rules (BS-1a) | The captain cries before a wave (true 60-80%); places in the mast tops, aim at the officer; officers weaken the crew when shot; pikes; axes in the first wave; a ransom before the fight, shares 50 / 75 / 100, the attacker names his own sum. Then BS-1b screen, BS-1c beauty, BS-1d LAN, after it the village fight VB-1 | Talks of 23 Dec, `boarding-screen-plan-en.md`, `dev-log-bs-1a.md` | Done 24 Dec |
| D142 | The new boarding screen (BS-1b) | Two ships in pseudo-3D rail to rail, crews by the number of men; one choice a wave (RUSH / VOLLEY / HOLD), READY with 15 s; posts of the men (the bosun until you choose); GOLD with the sum; DETAILS keeps the sliders; a phone: six buttons, MENU at the edges, pinch zoom. The old screen is removed. `dev-log-bs-1b.md` |
| D143 | The boarding comes alive (BS-1c) | The horn and words of the captain, cries of the hurt, hook, axe, rope, grenade, fire, a falling officer, sharks; at most 7 sounds at once. Voices by Flite (a free licence) instead of espeak-ng. `dev-log-bs-1c.md` |
| D144 | Boarding on a LAN, the small step (BS-1d) | The style a bot has picked (`nextA` / `nextD`) stays on the host; the LAN button is put away under the boarding and village screens. The cry duel of two living captains waits: all LAN people are one team | `dev-log-bs-1d.md` | Done 24 Dec |
| D145 | A captain aground (AG-1) | After 15 s on the sand a button calls your own boats; 10 s later the ship is in open water with sails in. Not while men are ashore or in a boarding | `dev-log-ag-1.md` | Done 24 Dec |
| D146 | The village battle, rules (VB-1a) | Three roads fought at once with one style; road width; help, breakthrough, the square, the strong house with terms; fire, smoke, grenades, powder; spy, bribe, gate, buying. Hamlets 9-15 men. The defenders keep their home bonus 1.15. Bots use it; the captain's screen is VB-1b | Talks of 23 Dec, `vb-1-plan-en.md`, `dev-log-vb-1a.md` | Done 24 Dec |
| D147 | The village battle, screen (VB-1b) | A foreign village opens its own full screen: deeds, plan, rounds with READY, strong house, end card; your village window stays. The whole field is always visible, no pinch zoom. Offering terms: if refused, the storm goes in at once |
| D148 | The village battle, look (VB-1c) | The field is the accepted sketch itself (`tools/make_village_field.py`), three sizes, day and night. Each round is acted out in about 4 s: running, fire, grenades, smoke, the fallen, the breakthrough; the numbers change after it. Styles have a sign and big letters |
| D149 | A captain defends his village (VB-1d) | He posts the guard (five ways), a card tells of an attack, he answers the terms in 20 s; silence = the storm. Accepting keeps his men and a quarter of the chest. Solo and LAN |
| D150 | Your own village, new window (VB-1e) | The same field as the battle; garrison by - / + / slider, sent at once (no APPLY); five guard buttons; the village keeps the look it had when taken |
| D151 | No deadlock in a storm, continue a battle, the elder (VB-1f) | One battle at a village at a time: a landing waits and the screen says why; the last Solo battle is kept on the device for 14 days (CONTINUE); the defence card has a plan, arms (pikes, muskets, water) and AUTO |
| D152 | Position in a sea fight (ST-1) | A ball within 30 degrees of the keel: stern (men x2, hull x1.3), bow (x1.5, x1.15), may throw a gun over; the RAKE plate; bot captains: gunner, boarder, careful, seen through the spyglass |
| D153 | Rivals in LAN (LAN-2) | The side RIVALS in the lobby: a team for every person; sea fights, boarding and villages between people; they start far apart; the ship of a person cannot be sold; every new step is checked in LAN too |
| D154 | Wounds of a ship (ST-2) | Fire, leak, rudder, mast; the crew mends one wound at a time by itself, the captain picks what first; during a boarding they stand still |
| D155 | Own side for every captain in LAN (LAN-3) | Each one picks a flag in the lobby or on entering a running game; same flag = allies, different = always enemies; the renegade has the red Bloody Flag; RIVALS of D153 is replaced |
| D156 | Kept settings, one captain for a village, the defence from the walls (LAN-4) | Settings live in the browser for ever; a village belongs to the captain who took it: he alone is warned, posts the guard and answers the terms; at his village he commands the defence from the walls |
| D157 | The free captain and his save (CR-0) | Own mode CAREER beside Solo; neutral Dutch flag, all ports open; a side becomes an enemy after a boarding, a storm or three hits; another ship clears the name unless that side saw the change; loss = half the gold and a new sloop |
| D158 | Three special jobs (MIS-1) | Blockade, alive, relief on the boards of Career, Solo and LAN; real ships of the sea are sent unseen; the raider storms at a set hour; the captain may take men of his ship to the walls |
| D159 | Reputation with witnesses (CR-1) | A side learns of an attack of the free captain only when a witness comes home: a ship that saw him, survivors in a boat; a near port, a village or an auction at once. Sunk, taken or picked up, they are silent |
| D160 | The shipyard (SH-1) | A shipyard in every port that serves you: planking, heavy guns, more sail, two levels each, every one with a drawback. The work belongs to the hull: lost with her, left behind with a prize taken |
| D161 | Captain skills (CR-2) | The free captain gets fame for his deeds, ten levels, a point for each; four skills (combat, navigation, trade, surgeon), five steps each; they belong to the man, not to the ship |
| D162 | Two tempos of a storm (VB-2a) | Two tempos of a village storm: QUICK STORM (the bosun splits the men, answers the shouts, gives the orders; stop him at any moment) and PLAN as before. The bosun is a little worse than a good plan and never punishes; he uses the captain commands only |
| D163 | A report of every fight, three northern villages (LOG-1) | Every storm of a village and every boarding leaves a report in the log: what each side knew and what was true, who chose what and why, dice, end; in words and as one line of JSON (`tools/fights.py` counts them). Three new villages on the north coast of Hispaniola: Monte Cristi, Puerto Plata, Samana |
| D164 | The helmsman keeps clear of ships (NAV-1) | The helmsman and the bots move both hulls 14 s ahead and take the nearest heading clear of ships and shore: collisions in two arenas 346 -> 89 |
| D165 | The captain, the shipyard, the star, the letters (UI-10) | Points of the career are spent only in a port or a village of yours, looked at anywhere; the star in the column; new portrait and shipyard by code; the G hint beside a message; letters of three sizes |
| D166 | The land of the villages and the forest path (VB-2b) | Each of the 27 villages has a constant land: open, bushes (numbers hidden), forest (a small party a round later, in the back when unseen), cliffs (no way), a lake at Samana; two fortresses; riches give gold; sentries and felled trees through the old posts |
| D167 | One brain for all computers (AI-1) | Bots, bosun and elder share `sim/assaultBrain.ts`: every plan is fought in the head with the real rules and only with what a captain sees; natures brave, cunning, careful; a believed shout is less often true; the report shows the plans weighed |
| D168 | Night, ambush, burning field (VB-2c) | At night the attacker chooses no lights (weaker blows in round 1, 30% come a round late) or torches (together, +10 spirit, seen); a bonfire lights one road; half a post may hide in the bushes (HOLD is the answer, a spy finds it); a field before an open gate burns by the wind, the smoke helps one side, the field feeds nobody for 20 minutes. One trick for a captain on the walls. Ambush and planned fire are secret in LAN. All in `setStage`, so the brain knows it |
| D169 | A captain in a taken merchant (FIX-1) | A captain in a taken caravel or fluyt is no caravan trader (the step failed once a second). The prize window warns in red when the prize goes down by her leak or fire before the new crew can close it |
| D170 | Guns at a village (VB-2d) | Guns of a storm: the ship may fire first (gate half broken, all awake), one field gun goes with a group (a round to set up, the gate, then grape; a RUSH silences it), a gun of the village may aim at the gate and fires only while her guns work. Boarders with 1.6 times the men are never thrown back |
| D171 | The touch screen has modes (MOB-1) | Sailing or fight (in at 450 m, out at 600 m or after 8 s of quiet). The screen shows only what the mode needs; the rest is behind one menu button. One round button for PORT / LAND / BOARD. A message is an icon, up to 18 letters and a number. A tap on a quiet sea sets the course. The PC is unchanged |
| D172 | A tap never steers (MOB-2) | Touch screens: a hold on a quiet sea sets the course, a route from the chart asks for a second hold; in a fight a touch does not steer; a chase ends at 250 m. Changes the tap of D171. The fight camera (0.667) keeps both ships between the buttons. The map stays in a fight |
| D173 | The fire joystick (MOB-3) | Touch screens: the game holds the aim on the target, a finger on the joystick shifts it up to 40 m, the shift stays until the target changes, a tap fires. Help FULL (the bosun fires), AIM (usual), MANUAL (the old cross). Solo runs at half speed while a finger lies on it. Guns for the right or the left hand, big buttons. No help changes `sim/` |
| D174 | Ports and battles on a touch screen (MOB-3b) | A port begins with eight squares. A storm has QUICK, PLAN, TRICKS and back; the roads show a sign and a number. An order shows the sign of the order it beats. Two fingers look closer at the field and at the painting of a port. READY stays. The PC is unchanged |
| D175 | Sleep and return (MOB-4) | Plain HTTP: the screen of a phone may go dark. In LAN the crew takes the ship after 5 s, the phone goes back to her by itself without loading the page again; 4 s of silence mean a lost line. Solo waits in the pause. Start from the Home Screen with an icon of its own. The 5 s rule is not for a computer |
| D176 | The internet through a tunnel, the network (MOB-5) | Tailscale Funnel, a fixed address. A guest needs an invite code and the key of his browser, the admin page is closed to him. Every player has his own chain of snapshots, far ships go twice a second, packing and a pace that follows the line: 4.4 KB/s, not 46. Signs HIT HER, HELP, FOLLOW ME for captains of one side. Prediction of your own ship after the trial (MOB-6) |
| D177 | Relief and siege (VB-2e) | In a storm real men of the next village or of a ship run to help, both sides see when; a party may block their road. Instead of a storm a siege: food, courage, men and the chest shrink every watch of 15 s, a white flag may go up; against it a relief, a sortie, the guns and the ships of the holder. A living captain never gives up by the dice. Bots use both |
| D178 | Spies and people (VB-2f) | A spy who gets in stays and whispers their style (right 2 of 3); a captain on the walls may buy him, then he lies. Men of straw on the weakest road till round 1 is over. A tavern sells an informer in a near garrison. The people of a village taken by force or starved may rise: a fifth of the guard holds the square. Bots use whisper and revolt |
| D179 | Manoeuvres (ST-3) | The helmsman keeps a station relative to the enemy: 80 / 140 / 250 m broadside on, her stern, run, stop. He steers and trims, the guns stay with the captain; touching the rudder ends it. Two bots against one: the farther goes for the stern |
| D180 | One letter size (UI-11) | One setting SMALL / NORMAL / LARGE for every window and every fight screen, on every device; a pixel screen grows by whole steps of scale only |
| D181 | The governor (CR-3a) | In a career a governor in every nation port, an agent of the Dutch guild beside him, the chief of the Brotherhood in a haven. A letter of marque (one at a time) pays for ships of one enemy and makes the ports of the patron treat you as their own; peace for gold, dearer each time, also through a go-between. The Dutch only trade and give no letters |
| D182 | Hunt and guard (CR-3b) | A daily job in every governor's house: he names a pirate captain (the Crown pays, spies send word every 4 minutes), the Dutch agent gives a merchant into your care (the guild pays, one or two raiders lie on her way). While her guardian is within 700 m she cannot be boarded and holds her course; left alone too long she sails on |
| D183 | Reputation (REP-1) | Every captain has a number from -10 to +10 with each of the five sides (it goes with the man, not the ship): prices x0.8 .. x2, hero +25% pay, level II of the yard from +3. A dropped job: -1, then -2, the third in a row = cheat, the house shut for a game day, a costly load paid or theft; free in the first minute. Gold mends it. Shipyard prices x2-3, letter of marque 400, the Crown takes 10 / 12 / 15% of a prize by the port of the sale. Career, Solo, LAN |
| D184 | Life on board (FUN-1) | Small incidents on a quiet sea, 9-13 minutes apart (stowaway, rat in the soup, parrot), a card with 2-3 answers that tell what they bring; good cheer: guns load 10% or repairs go 30% faster for some minutes. The dice game Liar with three men of the crew, stake 10: they know only their own dice; an enemy in sight ends it and the stake comes back. Career, Solo, LAN (no pause: a button knocks first; the dice of the sailors stay on the host) |
| D185 | Sirens, St Elmo's fire, requests (FUN-2) | Sirens sing by a small lonely island at night: the ship is slower, the helmsman steers for the rocks; your hand on the wheel or a gun saves her, wreckage by the shore is the reward, a leak the price. St Elmo's fire in a squall: two lights = the storm leaves, guns load faster; one light = lightning in 30 seconds, furl the sails. Peaceful merchants ask for water, a letter carried or a lost brother found: a little gold, your name +1, a refusal costs nothing. Career, Solo, LAN |
| D186 | The hydra (HYD-1) | Nine dragon heads rise ahead of a captain in the warm south after 20 seconds of boiling sea and spit fire at where the ship is going. Chain cuts a neck at one blow; a cut neck grows again after 75 seconds, once. All nine down together: 1200 gold, shared by damage. She does not hold: one can leave |
| D187 | Repairs after the second audit (AU2-1a) | A career is saved with a short log and never lost without a word; the pause lies over a fight; no hunt on your own side; the old village storm is gone. `dev-log-au2-1a.md` |
| D188 | The shore and the purse (AU2-1b) | In a boarding by the shore nobody is pushed onto land; gold always adds to the purse she was born with. New arena baseline. `dev-log-au2-1b.md` |
| D189 | A bot digs lying still (AU2-1c) | A bot with a treasure map lies still while its men dig. New arena baseline. `dev-log-au2-1c.md` |
| D190 | The big files in parts (AU2-2 .. AU2-13) | New tools (`npm run baseline`, `npm run fuzz`); the sea scene, the orders, the bot, the battle log and the LAN host stand in small files by subject. The game is the same. `dev-log-au2-split.md` |
| D191 | Two old bugs (AU2-14) | The first goal of a battle follows its seed. LAN: a captain who gets a new ship leaves his storm, boarding or dig behind (`sim/leaveBehind.ts`). `dev-log-au2-14.md` |
| D192 | Honest and thrifty snapshot (NET-1) | LAN: the page of a captain holds only what he sees (`net/captainView.ts`, `net/captainEars.ts`), the host counts the settling of the aim (`net/aimWatch.ts`), reload goes as a ready time, the page keeps no full copy of the world (NET-2). The whole log of the sea: `/logs/sea` |
| D193 | Squadron: one companion (CR-4a) | Career: a taken warship stays as a companion (level 3, `KEEP HER WITH ME`); she sails astern, waits and mends with the captain, fights whom he fights; one account for her deeds (`doerOf` in `sim/squad.ts`). `dev-log-cr-4a.md` |
| D194 | The key of the owner (NET-3) | LAN host: logs, NEW SEA and restart only for the owner (his computer, or a browser where the key was typed once at `/admin`: a cookie). A guest in the same Wi-Fi only plays. The page `/admin`, dead since MOB-5, works again |
| D195 | Squadron: orders and port (CR-4b) | Career: three orders to the companion, CLOSE / ATTACK / AWAY (X C N, on a touch screen SQUAD); an order is stronger than her character above 30% hull; her card; men from ship to ship; in port she is served from the captain's purse; sell her or let her go. `dev-log-cr-4b.md` |
| D196 | Three languages: the base (L10N-1) | The interface in English, Russian and French. The English phrase is the key (`tr`, `trn`); ports and islands are translated, ships and pirates keep their names; small Russian letters come from Tiny5, always capitals; the cry of a boarding stays English with translated words. A change of language loads the page again, the battle goes on. `dev-log-l10n-1.md` |
| D197 | Messages on their way to the screen (L10N-2a) | A message is its own code: it stays English in the rules, the log, the LAN and the saves, and `shown()` (`view/lang.ts`) turns it into the language of the player when it is drawn: it finds the phrase of the dictionary the text was made from and takes the numbers and names out of it. No invented codes. `dev-log-l10n-2a.md` |
| D198 | The sea in three languages (L10N-2b) | The sea in Russian and French: messages, HUD, goals, chart, orders, squadron, cards, ports and islands. A ship is masculine in both (the companion too); a name that cannot be bent stands in quotes or after a colon; a word wider than its button is written in small letters (`fitWord`). `dev-log-l10n-2b.md` |
| D199 | The shore in three languages (L10N-3) | The shore in Russian and French: port card, jobs, tavern, shipyard, governor, captain, names of villages. People and signs of the taverns are translated, ships and pirate nicknames stay. The pages translate in `el()`; `fitDom` makes a long word smaller. Long tests have 300 s. `dev-log-l10n-3.md` |
| D200 | Fights, legends, gazette and LAN in three languages (L10N-5) | Boarding, village, siege, dice, incidents, legends, the port gazette and the LAN lobby in Russian and French (steps L10N-4 and L10N-5). Each LAN captain sees his own language. |
| D201 | Guide for young sailors (KID-1) | A KIDS GUIDE button (ДЛЯ ЮНГ, GUIDE JUNIOR) after HOW on the title and in the LAN lobby opens `public/kids-intro/` in a new tab; French gets `#fr`. No rule of the game changed. |
| D202 | Companion: rest, repair, distance (CR-4b2) | From the log of 30 Dec: ships at peace no longer stop repair at sea (an enemy does, within 350 m; the arena keeps 500 m and every team); a companion lies to beside a captain at rest and mends; in port she is served in full; order MEND; CLOSE at 50, 100 or 300 m; the screen says why there is no repair |
| D203 | A quiet screen (UI-12) | A fight begins on the screen at 250 m (it was 450 on a phone; a computer had no such mode) and ends at 400 m: before it one frame of shot, no orders, a small plate of the companion with her name and what she does. Her hull, men and metres show when she is hurt, fights, is in trouble or far. The ship card goes on live while the crew mends at sea, with the time that is left. Long times in hours and days |
| D204 | Flags on the ships (FLAG-1) | The black flag painted into every ship picture is gone; the game lays the flag of the nation on the staff (England, Spain, France, the Dutch, the black flag, the red one of a renegade, white for a ship that struck). It follows the same honest rule as the small flag beside the bars: within about 400 m, a false flag as you believe it; farther off the staff is empty |
| D205 | The companion keeps up (NAV-2) | From the log of 30 Dec: a frigate companion lost for ten minutes. Against the wind she and your own helmsman take the course that really brings the ship nearer (every ship makes way with her bow in the wind since MP-15, square rigs best straight at the goal); arena bots as before. The helmsman waits longer for a companion far behind and no longer eases sail for warships at peace. CLOSE remembers its distance, the list has NO ORDER. The shot in the guns is a small sign beside each battery on a calm sea; the flag of GOALS is your own; the shipyard says whose good name is missing |
| D206 | Every bot beats to windward the new way (NAV-3) | All bots sail by `windwardCourse`. Near an enemy (300 m) in a fight a heading is an aim: steered exactly. A shore ahead and more than 90 degrees to turn: sail in first. Four arenas of 90 min: voyages 79 -> 122, groundings 110 -> 84. |
| D207 | The temper of the companion (CR-4b3) | A temper for the companion, kept beside the orders: `peaceful` (the usual one), `guard`, `hunter`. Nobody of any temper begins with a ship at peace. A hunted captain taken by somebody else ends the job; ATTACK works against a prize; the log tells at whom a companion fires and why. |
| D208 | Ships give way (NAV-4) | After a touch one ship gives way and the other sails clear (`partFrom`); on her way a ship in a crowd eases her sails and takes the course with the most room (`amongShips`); off a foreign harbour the side with more water. Crowd of 8, 60 trials: collisions 17 -> 2; 200 touches: 140 -> 94. |
| D209 | Change of ships (CR-4c) | Side by side, slow and with no enemy near, the captain and his companion change ships: crews, guns and damage stay with the hulls, gold, name, debts, skills and enemies go with the man. When his ship is lost he chooses: a new sloop with a clean name, or aboard the companion, where she is, known as before; half the gold either way. A third ship is put off by the developer. |
| D210 | Wages and food (ECO-1a) | Career only. One bill a day at dawn: every man of the squadron wants a wage (1 gold) and a meal. Food is one number of days for all his ships; a port fills it up to 3, 5 or 10 days by itself, his own village for nothing. No gold: slower guns, from the second day on men leave in port. No food: men are lost, still slower guns. He chooses how full a crew a port signs on. |
| D211 | Rules of the cabin boy (EASY-1) | Asked before a new Solo battle or career: CABIN BOY or CAPTAIN. For a cabin boy ports are free (entry, repair, powder, men), there are no wages and no food, a dropped job costs neither gold nor name, a lost ship no gold. Attacks, witnesses, prizes, the shipyard stay. One switch, not ten. In a running game only from captain to cabin boy, for good. Not in LAN and the arena. |
| D212 | Sharing the plunder (ECO-1b) | Career only. Gold from prizes, holds, ransoms and treasure goes into one heap; from 100 gold on, in a quiet hour, a card asks. Like brothers: a half, two days of good cheer, +1 with the Brotherhood once a day. By the custom: a quarter; also when the card is shut. All mine: an angry crew for a day, the third time in a row 10% leave in the next port. A switch: always by the custom. A cabin boy is not asked. The crews of companions share the same heap. |
| D213 | A village pays its guard (ECO-1c) | A career only. At every dawn a village the captain holds pays its guard from its own chest: 1 gold a soldier, 5 a gun; the first dawn is free. One day's pay stays when he calls for the gold. No pay: nobody joins, from the second day 10% leave, never below 6. |
| D214 | No twin goals, an X on the card of a village (FIX-2) | Solo: a goal is never the errand of a paid job, its number is kept in the save, EARN GOLD counts from now on and a goal pays no gold. An X on the card of an attacked village and on the plunder window; no answer to the terms means ACCEPT (`dev-log-fix-2.md`) |
| D215 | The parts of a ship (BT-1) | A hit has a part: the waterline leaks, the gun deck loses a gun of that side until the crew mends it (40 s, one after another, never the last one), the bow loses the fore sail. The ship from above shows it, a press mends that part first. Bots turn their better side (`dev-log-bt-1.md`) |
| D216 | A companion off a port, a bot that dithers (FIX-3) | A companion waits just off the harbour her captain lies in; a bot whose hull a port cannot better does not make for it, so it does not flip between flight and chase (F1); the log names the wounds of the captain and his companion. |
| D217 | One target with the companion (CR-5a) | ATTACK and the help of a GUARD or HUNTER know targets that are no ships: village guns, legends that can be hurt. A legend goes before guns, a ship at peace comes last. The answer names the target, green arcs mark it. Villages of his enemies fire at the companion. |
| D51 | WANTED; 3–5 bots | An offender of a port's peace carries a red "WANTED: name" label until pardoned (you and bots). A battle against bots has 3–5 bots at random (the panel can still fix a number) | Developer's request 18 Nov | **Confirmed 19 Nov** |
| D48 | A Caribbean map | The test sea (6 × 4 km, generated islands) is replaced by a map of the **central Caribbean** from the developer's mockup, in its own milestone **M3b "Caribbean Sea"** after M3, using the mask tool planned for M5 (`tools/build_map.py`). The fixes asked for the test sea (move the central port so ships can sail round its island, the Isla Verde safe-water pocket, a bigger port town, a Spanish port) are made on the new map, not on the test sea. Only cheap picture changes come earlier (the port flag of Spain, clearer shore-gun sprites) | Developer's proposal 18 Nov; island tweaks on the test sea would be thrown away | Proposed 18 Nov (open decision O6) |

**Two plans existed.** The folder `web_claude` holds a different draft ("Sails & Powder": Three.js, TypeScript, Spain, 1700–1725). Your confirmed decisions above override it. Its best ideas are merged into this plan; Appendix B lists them. Please use only the latest plan version from now on, and replace the old `PROJECT_INSTRUCTIONS.md` with the new `project-summary.md`.

---

## 3. Scope

### In the first version (Stage 1)

| Area | Included |
|---|---|
| Sailing | One global wind, rudder, sail slider 0–100%, three rig types |
| Combat | Port and starboard broadsides, gravity ballistics, 3 ammunition types |
| Damage | Hull, sails, crew |
| Capture | Surrender, boarding, loot, take the ship or sell it |
| World | One Caribbean map, 6 ports, time acceleration |
| Ports | Market (5 goods), repairs, crew, ammunition, prize sales |
| Captain | 3 skills: Navigation, Battle, Morale |
| Ships | Sloop, brigantine, merchantman, frigate |
| Bots | Merchant, navy patrol, pirate; three skill tiers |
| Living sea | Provisions and fishing, contracts and rumours, sea events, outlaw rule, trade that reacts to sunk ships |
| Saving | Local saves with export to file; cloud saves in release R6 |

### Later (the "parking lot")

New ideas go here, not into the current milestone. The developer's ideas of 17 Nov for the world (day and night, sight and flags, weather, cities that grow rich, caravans, hired pirates) and their suggested order are in **`world-ideas-en.md`**.

- **Stage 2:** Spain, France, the Dutch; full reputation and letters of marque; fleets; crew morale and experience, rum rations; buying and upgrading ships; storms, fog, regional wind, shallows, day and night; seasons; merchant guilds; more quest types; playable merchant role; fire, flooding, mast loss; repairs at sea; bow and stern guns; treasure fleets and galleons; new maps (Mediterranean, Atlantic); Ironman mode; kedging off (the crew rows an anchor out and hauls the ship off a shore; slow, costs time).
- **Stage 3:** real-time multiplayer.

### 3.3 Your ideas, staged

Each idea is split into a small first version and a deeper later version.

| Idea | Stage 1 (release) | Stage 2 |
|---|---|---|
| **Sailing is never boring** | Time acceleration (R3). Sea events and contracts (R4) | Weather, day and night |
| **Side quests** | Contract system with 2 types: **Bounty** and **Treasure map** (R4) | Find a person, lost ship, ghost ship, hidden island, escort, smuggling |
| **Shooting stays partly luck** | Per-salvo and per-gun error, crew, wind, **gun wear** (R2) | Sea state and weather |
| **More kinds of enemies** | Bot skill tiers, armed merchantman, navy sloop-of-war (R2). **Outlaw rule** (R4) | Full reputation with every faction |
| **Food and water** | **Provisions** bought in port; **fishing** at sea (R4) | Fresh water on islands, rum rations and crew morale |
| **Meaningful trade** | Port stocks set prices; merchants carry real goods; a sunk merchant causes a shortage (R3) | Guilds that hire pirates, seasons, convoys |
| **Player roles** | Pirate (D29) | English captain together with Spain; merchant |

---

## 4. Game rules — first version

### 4.0 Key constants

The single source for the numbers that other documents repeat. Scale and display values were confirmed by the M1 scale test on 13 Nov (O3).

| Constant | Value | Where it lives |
|---|---|---|
| Simulation step | 30 per second | `sim/step.ts` |
| World unit | game metre; ship sizes and speeds about 2× real (D26) | `data/*.json` |
| Pixels per game metre at zoom ×1 | 1 (was 2) | `data/view.json` |
| Zoom steps | ×1 sailing; auto combat zoom up to ×1.5 within the close-fight range (120 m); manual 1 / 1.5 / 2 / 3 (keys, wheel); spyglass ×0.5 centred on your ship (D43); tactical view with icons (M5) | `data/view.json` |
| Logical screen height | about 400 px on a computer and tablet, about 240 px on a phone (D27) | `data/view.json` |
| Tile | 32 × 32 px (32 game metres at ×1) | Tiled map |
| Map | Caribbean, open area 17.6 × 8.2 km since M3c (D87; the test sea was 6 × 4 km) | `tools/maps/caribbean.json`, `data/map.json` |
| Muzzle speed / max elevation / gravity | 75 m/s / 10° / 9.81 m/s² → max range about 200 m, flight about 2.7 s | `data/guns.json` |
| Fire arc | ±25° from the beam | `data/guns.json` |
| Sighting range | 1,500 m | `data/view.json` |
| Sloop (player start) | 36 m, 20.1 m/s, turn 0.8 rad/s (D38, D39) | `data/ships.json` |
| Time acceleration | ×1, ×2, ×4, ×8; pause | `data/view.json` |
| Game day | 12 real minutes at ×1, with morning, day, evening and night (D42) | `data/world.json` |

### 4.1 Scale, camera and time

| Item | Starting value |
|---|---|
| World scale | Game metres: ship lengths and speeds about 2× real (D26) |
| Pixels per game metre | 1 at zoom ×1 |
| Logical screen | Height about 400 px on a computer and tablet, about 240 px on a phone; the width follows the screen; integer pixel scale (D27) |
| View at zoom ×1 | Computer about 700 × 400 m; iPhone in landscape about 500 × 240 m |
| Zoom | Whole steps: ×1 (sailing, long-range fights) and ×2 (close fights), keys Z / X and a touch button. Auto combat zoom within 400 m (D26). A tactical view (key V) shows icons on a zoomed-out sea |
| Combat camera | Your ship stays inside a central circle of about 2.5 hull lengths (D43); enemies off the screen get edge markers. (Until v0.7 the camera slid toward the nearest enemy within 400 m.) |
| Contacts | Ships within the sighting range (1,500 m) but outside the view get a marker at the screen edge with their distance |
| Map size | About 6 × 4 km (test sea); the Caribbean map in M3b (D48) |
| Time acceleration | ×1, ×2, ×4, ×8; drops to ×1 when a ship comes into view |
| Pause | Always available |
| Game day | 12 real minutes at ×1 (D42) |
| Speed feel | A global `speedScale` (start 1.0) stays as a live slider for tuning |

**Finding from the v0.5 review:** at 2 px/m the screen shows 320 × 180 m, but the guns reached 250 m. In a broadside the enemy is abeam, so it was off-screen in most fights, even with the zoom-out. v0.6 fixes this from three sides: bigger ships in game metres with 1 px/m at zoom ×1 (the sprites keep their pixel size), a shorter maximum gun range (about 200 m), and a combat camera with edge markers. The **M1 scale test** checks the numbers on the computer, the iPhone and the iPad before any art is made.

### 4.2 Wind

- One global wind with a direction and a strength from 0 to 1.
- Default: the Caribbean **trade wind from the east-north-east**. Sailing west is easy; coming back east needs tacking.
- The wind drifts slowly in small random steps. The HUD shows an arrow and the strength.

### 4.3 Sailing

You control the **rudder** and the **sail level** (0–100%).

`α` is the angle between your heading and the direction the wind comes **from**. At 0° the bow points into the wind.

**Polar table** (share of top speed at each angle; values between points are interpolated):

| Rig | No-go zone | 50° | 70° | 90° | 135° | 180° | Ships |
|---|---|---|---|---|---|---|---|
| Fore-and-aft | below 40° | 0.40 | 0.65 | 0.90 | 1.00 | 0.65 | Sloop |
| Mixed | below 48° | 0.10 | 0.50 | 0.80 | 1.00 | 0.75 | Brigantine |
| Square | below 55° | 0 | 0.30 | 0.70 | 1.00 | 0.85 | Frigate, merchantman |

Sloops sail closer to the wind, so a small ship can escape upwind from a frigate.

```
targetSpeed = maxSpeed × polar(α) × sailLevel × (0.4 + 0.6 × wind)
              × (0.2 + 0.8 × sailCondition) × (1 + 0.015 × Navigation)

speed    += (targetSpeed − speed) × (1 − e^(−dt / 5 s))        // heavy ships change speed slowly
turnRate  = baseTurnRate × (0.3 + 0.7 × min(1, speed / (0.5 × maxSpeed)))
            × (1 + 0.02 × Navigation)                           // a slow ship steers badly
```

Inside the no-go zone the ship slows and stops ("in irons"). Touching land stops the ship and damages the hull a little.

**Current code.** Since M1 step 3 (13 Nov) the code uses these formulas (`sim/step.ts`, `sim/polar.ts`), with the time constant (`speedTimeConstant`, sloop 5 s) and the minimum steering share (`minSteerShare`, 0.3) per class in `ships.json` and the polar tables in `polars.json`. Sail condition (M3) and the Navigation skill (M6) join the formula later. Wind drift arrives in M1 step 4 together with the seeded random generator.

### 4.4 Guns and ballistics

- **Broadsides only.** Port and starboard batteries, each with its own reload timer.
- **Fire arc:** ±25° around the line at a right angle to the hull.
- **Aiming:** you set the gun **elevation from 0° to 10°**. A marker on the water shows where the shot will land.
- **Ripple fire:** the guns of one side fire one after another within about 0.4 s.
- **Crew:** each gun needs 4 sailors. With too few sailors, fewer guns fire.

**Ball physics** (30 steps per second):

```
start:     gun position on the hull side, height 3 m
velocity:  inheritVelocity × ship velocity + 75 m/s at a right angle to the hull, raised by the elevation
each step: vz −= 9.81 × dt;  position += velocity × dt
range ≈ v0² × sin(2 × elevation) / g        →  about 200 m at 10°, flight time about 2.7 s
```

Real muzzle speed was about 400 m/s. The game uses **75 m/s** so that arcs are visible and the longest shot (about 200 m) fits the combat view (4.1). `inheritVelocity` (start 1.0) is the share of the ship's velocity that the ball keeps; a moving ship shifts its shot by up to about 30 m, and the landing marker shows this. If it feels unfair, we lower the share. Air drag is left out of the first version.

**Hit test.** A ball moves about 2.5 m per step. Each step tests the **segment** from the previous position to the new one against the hull, so a fast ball never jumps through a ship.

**Hit zones.** A ship is a rectangle with two height zones:

| Zone | Height | A hit damages |
|---|---|---|
| Hull | water to deck edge (about 5 m on a sloop; per class in `ships.json`) | hull and crew |
| Rigging | deck edge to mast top | sails |
| Miss | ball reaches the water | splash only |

So aiming low hits the hull, and aiming high hits the sails.

**Accuracy: skill plus luck.** A player who has learned to aim must still miss sometimes. Two random errors are added to every broadside:

| Error | Applies to | Represents |
|---|---|---|
| **Salvo error** | The whole broadside, in elevation | The roll of the ship at the moment of firing. The whole salvo lands long or short together |
| **Gun error** | Each ball, in direction and elevation | The gun crew and the state of the gun |

```
σ_gun   = 1.5° × ammoSpread × (1.4 − 0.06 × Battle) × (1 + crewShortage) × (1 + 0.5 × gunWear)
σ_salvo = 0.6° × (1 + wind) × (1.2 − 0.04 × Battle)
```

- **Gun wear** goes from 0 to 1. Each broadside adds a little; the shipyard resets it for gold. Worn guns scatter more.
- **The landing marker is an ellipse**, not a point. Its size shows the current uncertainty, so the player sees why a shot may miss.
- **Bots use the same formulas.** A bot's skill tier sets its Battle skill and adds an aiming delay.
- Weather and sea state join the formula in Stage 2.
- The random numbers come from a seeded generator, so results can be repeated in tests.

**Reload time** = `baseReload × min(2.5, maxCrew / crew) × (1 − 0.03 × Battle)`.

**Combat targets (D28).** We tune towards these numbers, not by feel:

| Target | Value |
|---|---|
| Duel length, sloop against sloop, equal skill | 2–4 minutes |
| Hits per 4-gun salvo at 150 m (round shot, Battle 4) | 1–2 |
| Hits per salvo at 50 m | 2–3 |
| Hits per salvo at 200 m (a long shot) | 0–1 |
| Hits to sink a sloop | 6–10 |
| Starting reload (sloop guns) | 15 s |

```
damagePerHit = hullPoints / hitsToSink          // sloop: 220 / 8 ≈ 27
```

**First estimate** (13 Nov; a quick simulation of the formulas above, Battle 4, wind 0.5), hits per 4-gun salvo:

| Geometry | 50 m | 100 m | 150 m | 200 m |
|---|---|---|---|---|
| v0.5 sizes (beam 6 m, hull 2.5 m, 85 m/s) | 2.2 | 1.3 | 0.9 | 0.8 |
| 2× ships (beam 12 m, hull 5 m, 75 m/s) | 3.5 | 2.5 | 2.0 | 1.6 |

The review's estimate (10–25% per ball at long range) is confirmed. Doubling the ships doubles the hit rate, so the accuracy numbers (σ) are tuned **after** the scale test. `tools/hit_table.py` (M2) repeats this with the final numbers and sets σ and damage.

**Tuned (15 Nov, M2 step 3, `tools/hit_table.py`).** Base values in `guns.json`: `gunSigmaDeg` **1.8**, `salvoSigmaDeg` **0.6** (the formulas above unchanged). Perfect aim (cross on the target centre), target lying still beam-on, Battle 4, wind 0.7, hull hits per 4-gun salvo:

| | 50 m | 100 m | 150 m | 200 m |
|---|---|---|---|---|
| Battle 4 | 3.2 | 1.8 | **1.2** | 0.9 |
| Battle 8 | 3.5 | 2.0 | 1.5 | 1.1 |
| Battle 0 | 3.0 | 1.5 | 1.0 | 0.7 |

150 m and 200 m meet D28; 50 m is a little above "2–3" (at point-blank range the gun cannot aim lower than 0°, which lands at about 58 m); accepted. Real play will hit less (aim is never perfect, ships move). A Vitest test (`accuracy.test.ts`) fires 300 salvos with the real TypeScript code and checks 1–2 hits at 150 m, so the script and the game cannot drift apart. The fun check after R1 verifies it in play (the HUD counts your hits per salvo).

### 4.5 Ammunition

| Type | Range | Spread | Hull | Sails | Crew | Use it to |
|---|---|---|---|---|---|---|
| Round shot | 100% | ×1.0 | 100% | 10% | 15% | sink |
| Chain shot | 60% | ×1.5 | 10% | 100% | 10% | stop a ship that runs |
| Grape shot | 30%, 8 pellets | ×2.0 | 0% | 10% | 100% | clear the deck before boarding |

Percentages multiply the base gun damage. Ammunition is bought in ports and is limited. The numbers in use (M3 step 4, 18 Nov) are in `data/ammo.json`: chain and grape 6 broadsides each, refilled in port; round shot is not counted until gold exists (M5).

### 4.6 Ship state

| Value | Effect |
|---|---|
| Hull points | At 0 the ship sinks and leaves a floating loot crate |
| Sail condition 0–100% | Multiplies speed (4.3) |
| Crew | Fewer sailors: slower reload, fewer guns, weaker boarding |
| Ammunition | Three counters |
| Gun wear 0–1 | Worn guns are less accurate (4.4) |
| Provisions | Days of food and water for the crew (4.16) |
| Cargo and gold | Limited by the hold |

Repairs: at sea by the crew up to 75% of the hull and 90% of the sails (sails down, no enemy within 500 m); in a neutral port up to 90% of the hull, all sails, new men and chain and grape shot (M2b, M3). Men lost at sea stay lost.

### 4.7 Capture and boarding

Your rule is kept: a ship can be captured when 80% of its crew is down or 80% of its sails are destroyed. One refinement is added so that chain shot alone does not win every fight.

| Enemy state | What happens |
|---|---|
| **Crew at 20% or less** | The enemy **strikes its colours**: it surrenders with no fight when you come alongside |
| **Sails at 20% or less** | The enemy cannot escape. You can board, but the crew **fights** |
| Merchant with heavy damage | May surrender early |

**Boarding:** come within 15 m hull to hull at a relative speed under 5 m/s (game units) and press **Board**. One roll decides the fight:

```
attack  = yourCrew  × (1 + 0.04 × Battle + 0.03 × Morale) × random(0.8 … 1.2)
defence = theirCrew × 1.1                                  × random(0.8 … 1.2)
```

- **You win:** the ship is captured. Both sides lose crew in proportion to the strength ratio.
- **You lose:** you lose crew and must wait 30 s before a new attempt.
- Pirate bots can board you in the same way.
- **Refinement for M4 (developer's idea, 17 Nov):** a crew that has lost more than 60% of its men gives up sooner. From 40% of the crew left, every time it is raked or boarded there is a growing chance it strikes its colours (about 0 at 40% left, certain at 20%), higher for merchants and low morale, lower while the hull is sound. A beaten crew also fights worse in the boarding roll. The curve is set when M4 starts (`data/boarding.json`).

**After a capture** you take the gold and as much cargo as your hold allows. Then you choose:

| Choice | Result |
|---|---|
| **Take the ship** | It becomes your ship. Your crew, cargo and gold move over. The old ship is left behind |
| **Send as prize** | Costs 10 sailors as a prize crew. You receive 50% of the ship's value at your next friendly port |
| **Sink** | Counts as a ship sunk |
| **Release** | No reward; kept for the reputation system in Stage 2 |

**As built in M4 (v0.8; D92-D94, D84, D100).** Surrender, boarding and the choices after a capture work as D92-D94 say; the numbers are in `data/boarding.json`. Lifeboats (D84, M4-5, M4d-7): 25% of a sunk crew, at most 12, at least 2 men row away; a ship within 30 m going no faster than its pickup speed takes them aboard; bots on cruise sail to a boat in sight (700 m) when they have room, never while chasing or fighting (M4-11, M4d-8). A prize reaching a port is auctioned (D100) before it is sold.

### 4.7b Collisions and ramming (D44, proposed)

Today (M2b): damage = closing speed × 6 × the other ship's share of the weight, below 1 m/s nothing, the ship that strikes with its bow takes half. v0.7 proposes:

```
v       = closing speed along the line between the two hulls (m/s)
own     = this ship's own speed toward the other (0 for a ship lying still)
damage  = k × max(0, v − 1)² × (other mass / both masses) × place × (0.5 + 0.5 × own / v)
place:  struck in the middle third of a side 1.0 · struck near bow or stern 0.6
        it struck with its own bow 0.25 · side against side (hulls within 30°) 0.3
after a contact: no new damage between the same two ships for 2 s; they are pushed apart until clear
```

- A fast ram hurts both ships; a slow bump hurts little; ramming a ship that lies still costs the rammer more than the target's own share.
- Bots ram on purpose only when it pays (D45). Boarding by ramming stays for M4 (a ram can end alongside: the start of a boarding).
- `k` and the factors live in `data/damage.json` and are tuned from the arena log (collisions, hull lost).

### 4.8 Captain

Levels 1–10. Each level gives 1 skill point. Each skill goes from 0 to 10.

| Skill | Effect per point |
|---|---|
| **Navigation** | +1.5% speed, +2% turn rate |
| **Battle** | −3% reload time, better accuracy, +4% boarding strength |
| **Morale** | +3% boarding strength, −3% crew hire cost, enemies surrender sooner |

Experience comes from ships sunk and captured, prizes sold and trade profit.

**If your ship sinks:** the captain reaches the nearest friendly port, receives a basic sloop with a small crew, and loses 50% of the gold on hand and all cargo. Skills and score stay.

### 4.9 World and ports

One tile map built in the **Tiled** editor: sea, islands, 6 ports. The geography is simplified.

| Port | Owner | Open to |
|---|---|---|
| Port Royal | England | English captain |
| Bridgetown | England | English captain |
| St. John's | England | English captain |
| Nassau | Pirates | Pirate |
| Tortuga | Pirates | Pirate |
| Curaçao | Neutral free port | Both |

Sail slowly into the harbour zone and choose **Enter port**. The port screen offers:

| Service | Details |
|---|---|
| **Market** | 5 goods: sugar, rum, tobacco, cocoa, cloth. Prices follow each port's stock (see below) |
| **Shipyard** | Repair hull and sails, service the guns, sell prize ships |
| **Tavern** | Hire sailors from a limited daily pool; buy provisions; hear rumours (R4) |
| **Armory** | Buy round, chain and grape shot |
| **Admiralty / Pirate council** | Collect bounties; take contracts (R4); view score and statistics |

**Trade with a purpose.** Each port produces some goods and consumes others, and keeps a stock of each.

```
price = basePrice × (targetStock / currentStock), limited to 0.4 … 2.5 × basePrice
```

- Production and consumption change the stocks every game day.
- A merchant bot picks the route with the best profit, loads real goods and delivers them. Its arrival changes the stocks at both ports.
- If the merchant is sunk or plundered, the goods never arrive and the price at the destination rises. Pirate activity therefore moves the market, with no extra system.
- **Guards against exploits (D31):** the price changes with every unit you buy or sell, so a big deal moves the price against you; the sell price is 10–15% below the buy price; off-map imports slowly refill each stock towards at least 30% of the target, so sinking merchants causes shortages but never an empty market.
- A headless run of 1,000 game days (TypeScript, the real `sim/` code) writes a CSV file; `tools/plot_economy.py` (Python) draws prices and stocks. We check it before R3.

### 4.10 Ships

Game units (D26): lengths about 2.4× real (D39), speeds faster still (D38, an arcade pace). Speeds in m/s and turn rates in rad/s, as in `ships.json`.

| Class | Length | Rig | Guns per side | Crew | Hold | Top speed | Turn rate | Hull | Sails | Role |
|---|---|---|---|---|---|---|---|---|---|---|
| Sloop | 36 m | fore-and-aft | 4 | 60 | 40 | 20.1 m/s | 0.80 | 264 | 100 | Your first ship; pirates |
| Brigantine | 48 m | mixed | 6 | 90 | 80 | 18.4 m/s | 0.63 | 384 | 140 | Pirates, patrols |
| Caravel (7a) | 46 m | mixed (lateen) | 4 | 45 (sailing 12) | 100 | 16.1 m/s | 0.55 | 400 | 130 | Old-fashioned armed trader; high sides |
| Fluyt (7a) | 62 m | square, tall masts | 1 | 18 (sailing 10) | 300 | 14.1 m/s | 0.32 | 440 | 170 | Dutch cargo ship: rich, almost unarmed, good before the wind |
| Frigate | 84 m | square | 12 | 180 | 120 | 16.6 m/s | 0.40 | 720 | 240 | Royal Navy; the "boss" |

- Values of 18 Nov (`ships.json`): ships × 1.2 (D39) and 1.75 × faster (D38) than in v0.6. On 19 Nov (D52) the merchantman gave way to the fluyt and the caravel; a trader's hold is 20–100% full when she comes to sea (`cargoMin`, `cargoMax`) and a full hold costs the fluyt 15% of her speed (`ladenSlowdown`). The fluyt sails by her own polar `squareTall` (as fast dead before the wind as on a broad reach).
- Real equivalents: sloop 15 m and 11 knots, frigate 35 m and 9 knots (1 knot = 0.514 m/s).
- The sloop's turn rate (0.8 rad/s) is your tuning from M1; the other classes keep the v0.5 ratios. **Turning circle radius = speed ÷ turn rate:** the sloop turns on a circle of about 14 m, less than half its length. It felt good alone on the sea; we check it again in the first duel.
- Hull and mast heights are per class in `ships.json` (starting values: sloop 5 m and 22 m, frigate 8 m and 45 m).
- The traders are weakly armed, so new players have a fair first target; in the arena they are meant to run, not to win (D52).

**Variants** are data only and need no new art:

| Variant | Change | Purpose |
|---|---|---|
| Armed fluyt | 6 guns per side, crew 50 | A merchant that fights back |
| Navy sloop-of-war | Sloop with crew 90 and a better captain | A fast patrol that can catch you |
| Skill tier: green / regular / veteran | Captain skills 1 / 4 / 8 | The same ship can be easy or dangerous |

### 4.11 Bots

| Bot | Behaviour |
|---|---|
| **Merchant** | Carries goods on the most profitable route (4.9), runs from enemies, surrenders when beaten. Armed merchantmen fight |
| **Navy patrol** | Patrols an area; attacks pirates and a pirate player |
| **Pirate** | Hunts merchants and an English player; runs when its hull is below 30%. Also attacks an **outlaw** pirate player (4.16) |

Each bot is a simple state machine:

```
Travel / Patrol → (enemy seen) → Chase → Engage
Engage → (hull low)       → Flee
Engage → (target beaten)  → Board → Travel / Patrol
Any state → (land ahead)  → Avoid land
```

- **Bots follow the same rules as you.** They send the same commands (rudder, sails, fire, board) and feel the same wind.
- If the target lies inside the no-go zone, the bot tacks towards it.
- In **Engage** the bot turns its side to the target, computes the elevation from the range formula, adds an aiming error and fires when the target is inside the fire arc.
- A spawner keeps 8–15 bots alive and creates new ones outside your view.
- **Difficulty** changes the mix of skill tiers and the bots' reaction time.
- **A pirate bot keeps what it takes.** Cargo and gold from plundered merchants stay in its hold, so a successful pirate becomes a rich target for the navy (and for a pirate player who is willing to become an outlaw).
- **Built in M3 (steps 2–5):** flee at 30% hull and run for a port; keep the port law (D40); work free when stuck (no way made for 20 s → the fastest open heading for 8 s); chase a runner at its pace; a finishing attack in a port's safe water after a calculation and a roll, then leave as an offender; wait off a port whose berths are full; choose round, chain or grape shot.
- **Seamanship part 2 (D45, M3 step 6):** keep distance from ships they do not mean to ram, turn away after a contact, square rigs wear instead of tacking when slow, pursue to a broadside or cut the target off, ram on purpose with a personal chance.
- **Tacking without dithering:** the bot keeps the chosen tack until it reaches the layline or a cooldown (about 20 s) ends. This hysteresis stops it from turning back and forth. Headless tests check scenarios such as "the bot reaches a waypoint 1 km upwind within 6 minutes".

### 4.12 Score

*Confirmed (D30):*

```
score = net gold gained + (500 × ships sunk + 1000 × ships captured) × class multiplier
net gold gained = loot + prize money + bounties + trade profit (sale price − purchase cost, per cargo lot)
class multiplier: sloop 1 · brigantine 1.5 · merchantman 1.5 · frigate 3
```

Gold lost when your ship sinks does not reduce the score; it only reduces what you can spend.

### 4.13 Saving

A save is one JSON file with a `version` field. It holds the **whole world state**, not a list of commands (see D23). *Confirmed (D30):*

- **In port:** save by hand at any time; the game also autosaves when you enter port.
- **At sea:** **Suspend** saves and closes the game; loading the suspend save deletes it. You can stop at any moment, but you cannot reload to undo a lost fight.
- Saves live in the browser, with **Export** and **Import** to a file. Cloud saves arrive in release R6.

### 4.14 Controls

| Action | Keyboard | Touch |
|---|---|---|
| Rudder | A / D | Wheel on the left |
| Sails | W / S | Slider on the right |
| Fire port / starboard | Q / E | Two fire buttons |
| Gun elevation | R / F | Up and down buttons |
| Ammunition | 1 / 2 / 3 | Ammunition button |
| Board | B | Board button |
| Zoom | Z | Pinch or button |
| Time speed / pause | T / Space | Buttons |
| Map / menu | M / Esc | Buttons |

**Current test version (M1):** keyboard A / D, W / S, Z / X. Touch: four buttons, `<` `>` for the rudder (held) and `-` `+` for the sails (25% per tap); several fingers work at once. The wheel, slider, pinch and the other buttons in the table come in M8 (D24).

**Phone controls need care.** Rudder, sails, elevation, two fire buttons, ammunition, board and zoom are too many buttons for a phone. M8 adds an **assisted aim** option: tap a target and the game sets the elevation for it; you still choose when to fire, and all random errors still apply.

### 4.15 HUD and visual style

- **HUD:** wind arrow and compass, speed, sail slider, bars for hull / sails / crew, ammunition, two reload indicators, target panel with the enemy's bars, minimap, time-speed buttons.
- **Contacts:** ships outside the view get a marker at the screen edge with their distance (D26).
- **Juice from M2:** muzzle flash, a short screen shake on hits, splashes and placeholder sounds. A silent duel feels flat in the fun check.
- **Ships:** 30–70 px long at zoom ×1 (1 px per game metre), with three sail states and a wake behind.
- **Effects:** ball with shadow, splashes, splinters, gun smoke, animated water, foam on coasts.
- **Art path:** Kenney Pirate Pack placeholders first; a 3D look from pre-rendered sprites later (D18).
- **Phone HUD (M1):** a separate layout with large numbers: speed, and the sails as an icon with four pips. Heading and the wind arrow come together as one compass in M1 step 2. The computer HUD keeps the small text with all details (D25).
- **Sprite sizes, frame counts, file sizes, pipeline and tools:** see `art-and-tools-guide-v0.2.md`.

### 4.16 Living sea (release R4)

These rules make the time between fights interesting. All of them reuse systems that exist by R3.

**Provisions**

- One value: **days of food and water** for the current crew. A ship carries up to 30 days.
- One day is used per game day. Provisions are bought in the tavern; the price grows with crew size. (With the 12-minute day of D42, 30 days are 6 real hours at ×1; the numbers are re-tuned in M5.)
- At zero, the ship loses 5% of its crew each day and reloads 25% slower.
- **Fishing:** when the ship is nearly stopped, the wind is not strong and no enemy is in sight, choose **Fish**. Time runs fast; every 6 game hours add 1 day of provisions, up to 5 days per stop.

**Contracts and rumours** (the quest system)

A contract is plain data: who gives it, the type, the target, the steps and the reward.

| Type | Given by | What you do |
|---|---|---|
| **Bounty** | Admiralty or Pirate council | Find a named ship and sink or capture it. Tavern rumours tell where it was last seen |
| **Treasure map** | Tavern, or loot from a captured ship | Sail to the marked spot on an island, stop and dig. Another ship may be after the same treasure |

Stage 2 adds types on the same system: find a person, lost ship, ghost ship, hidden island, guild jobs.

**Sea events**

When nothing is in sight for a while, the game may place one event near your course: floating wreckage with loot, castaways who join your crew, a merchant under attack, a derelict ship.

**Outlaw rule**

A pirate player who attacks another pirate ship becomes an **outlaw** for 20 game days. Pirate bots attack on sight and the pirate havens are closed; the neutral port stays open. Each new attack restarts the count. The full reputation system replaces this rule in Stage 2.

---

## 5. Technical architecture

### 5.1 Overview

```
 Keyboard / touch ──▶ commands ──┐
                                 ▼
 Bot AI ────────────▶ commands ─▶ sim/  (pure TypeScript, no Phaser)
                                 │  wind · ships · guns · damage · boarding · economy
                                 ▼
                          world state (plain data)
                 ┌───────────────┼────────────────┐
                 ▼               ▼                ▼
          Phaser scenes         HUD          save file (JSON)
                                                  │  HTTPS, from release R6
                                                  ▼
                                   Python FastAPI ── SQLite
```

### 5.2 Five architecture rules

1. **`sim/` has no Phaser code.** It holds data and math only. Phaser scenes read the state and draw it.
2. **Fixed time step:** 30 simulation steps per second on every device. Drawing runs at the screen's frame rate.
3. **The world state is plain data** (numbers, strings, arrays). A save is `JSON.stringify(state)`.
4. **Everything is a command.** The player and the bots change the world only through commands such as `setRudder`, `setSails`, `fire`, `board`.
5. **All balance numbers live in JSON files**, never in code.

### 5.3 Repository

```
naval-battles/
├── client/
│   ├── public/assets/        # sprites/, tiles/, maps/, audio/
│   ├── src/
│   │   ├── main.ts           # Phaser configuration
│   │   ├── sim/              # world, wind, sailing, ballistics, damage,
│   │   │                     # boarding, captain, economy, contracts,
│   │   │                     # events, rng, ai/
│   │   ├── scenes/           # Boot, Preload, Menu, Sea, Hud, Port (.ts)
│   │   ├── render/           # ShipView, ProjectileView, effects
│   │   ├── input/            # keyboard, touch → commands
│   │   ├── data/             # ships, polars, ammo, goods, ports (JSON)
│   │   └── save/             # saveManager, api
│   └── tests/                # headless scenario runs (bots, economy); unit tests sit next to the code as *.test.ts
├── tools/                    # Python helper scripts
├── server/                   # Python FastAPI (release R6)
└── docs/                     # this plan, summary, notes
```

**Files that exist at the end of M1 step 1c:**

- `client/src/data/ships.json`: ship numbers (sloop).
- `client/src/sim/`: `types.ts`, `data.ts`, `world.ts`, `commands.ts`, `step.ts`, `simulation.ts`, `math.ts`, `angles.ts`, `interpolate.ts`, each with a `.test.ts` where it has formulas.
- `client/src/scenes/`: `SeaScene.ts`, `Hud.ts`, `Wake.ts`, `TouchControls.ts`.
- Scenes may only read `sim/`; `sim/` never imports Phaser.

### 5.4 Tech stack

| Area | Choice |
|---|---|
| Game engine | Phaser **4.2.1**, exact version pinned (D32) |
| Client language | **TypeScript** (strict mode, gentle rules in 5.8), compiled by Vite |
| Build and dev server | Vite |
| Tests | Vitest (client), pytest (Python) |
| Live tuning panel | lil-gui |
| Maps / art | Tiled / Aseprite or a free editor |
| Backend | Python 3.12–3.13 (chosen with uv; 3.15 is too new for some libraries), FastAPI, SQLModel, SQLite (PostgreSQL later) |
| Login | Argon2 password hashing + JWT |
| Python tools | uv, ruff, Pydantic, Pillow |
| iOS | Installable web app first, then Capacitor + Xcode |
| Version control | Git + GitHub |

### 5.5 Conventions

- Units: game metres and seconds (D26). `x` points east, `y` points south, the same as the screen.
- **Three angle systems** (D34), all converted in one tested file, `sim/angles.ts`:

| System | Unit | Zero | Direction | Used for | Field names |
|---|---|---|---|---|---|
| Sim heading | radians | east | clockwise | all physics; the same as Phaser | `headingRad` |
| Compass bearing | degrees | north | clockwise | HUD, map, wind arrow | `bearingDeg` |
| Wind angle (TWA) | degrees, 0–180 | wind from ahead | either side | polar tables | `twaDeg` |

- Wind direction always means where the wind comes **from** (`windFromRad`).
- The M1 step 1 code still uses `heading`; step 3 renames angle fields with their unit.

### 5.6 Python from the first weeks

The backend comes late, so these small scripts give you Python practice early:

| Script | Milestone | What it does |
|---|---|---|
| `tools/range_table.py` | M2 | Prints gun range and flight time for each elevation |
| `tools/hit_table.py` | M2 | Monte Carlo: hits per salvo by range, skill and ship class; sets accuracy and damage (D28) |
| `tools/render_directions.py` | M2 (art spike) | Blender script: renders a 3D ship model in 16 or 32 directions |
| `tools/make_spritesheet.py` | M2, M8 | Packs PNG frames into a sprite sheet with Pillow |
| `tools/validate_data.py` | M3 | Checks all JSON data files with Pydantic |
| `tools/build_map.py` | M3b (D48) | Turns a small land/sea mask image into the Tiled map (auto-tiling) and the bots' navigation grid |
| `tools/plot_economy.py` | M5 | Reads the CSV of the 1,000-day headless economy run and draws prices and stocks |
| Speed meter in the help text (H) | M3 step 6e | fps, frame time and simulation time (averages and the worst of the last 2 s), for reports from your devices |
| `npm run build:test` (TypeScript, Vite) | M3 step 6d | One HTML file for testers (`client/dist-test/`): everything inside, opens from the disk, no tuning panel, version shown. The code is minified, not hidden |
| `npm run headless-arena` (TypeScript, Node) | M3 (D46) | Runs the bot arena without a browser and writes logs to `arena-logs/`; a small page lists them for download |

`hit_table.py` copies the gun formulas from TypeScript, so a Vitest test compares a few of its results with the real code. The economy run itself uses the real `sim/` code; Python only reads its output.

### 5.7 Server API (release R6)

| Method | Path | Purpose |
|---|---|---|
| GET | /api/health | Server check |
| POST | /api/auth/register, /api/auth/login | Account and token |
| GET, PUT | /api/saves/{slot} | Load and store a save |
| POST | /api/scores | Submit a score |
| GET | /api/leaderboard | Top scores |

Tables: `users`, `saves`, `scores`.

### 5.8 TypeScript rules (gentle start)

TypeScript adds a type check on top of JavaScript. Vite compiles it without extra setup, so the daily workflow stays the same. These rules keep the learning cost small:

1. **Plain data types first.** Describe the world with `interface` and `type`, like Java or C# records. Example: `interface ShipState { x: number; y: number; heading: number; hull: number }`. No generics, no clever types until we need them.
2. **`strict` mode on from day one.** It is much harder to turn on later. We fix the first red lines together.
3. **Avoid `any`.** If a type is unclear, use `unknown` and ask.
4. **Data files get types.** Each JSON file has a matching `type`, so a typo in `ships.json` is caught early. `tools/validate_data.py` checks the same files from the Python side.
5. **Tests are TypeScript too** (Vitest runs them directly).
6. **Escape hatch.** If types cost more time than they save in one milestone, we loosen the rule for that file and write down why. We do not drop the whole language.
7. **Project settings.** `tsconfig.json` has `strict`, `resolveJsonModule` (so JSON data files can be imported), `verbatimModuleSyntax` (use `import type` for types) and `erasableSyntaxOnly` (no enums and no constructor parameter shortcuts; write fields out).

Expected cost: about 10% more time in M0–M2, mostly spent reading type errors. Later it saves time, because the compiler finds mistakes that would otherwise show up as odd behaviour in the game. This extra time is already inside the release dates; if R1 slips by more than a week we will reassess.

### 5.9 Phaser 4 notes (found by testing)

- Version 4.2.x ships its own types (`types/phaser.d.ts`); no extra package is needed.
- `Phaser.Geom.Point` does not exist. `Graphics.fillPoints` wants `Phaser.Math.Vector2` objects.
- `Graphics.generateTexture` works for placeholder art; call `destroy()` on the graphics object afterwards.
- With `pixelArt: true` text is scaled up and looks soft; give text a `resolution` of 2 or 3 to keep it sharp.
- `TileSprite` with `setScrollFactor(0)` makes endless water; set `setTileScale(zoom)` and `tilePosition = camera scroll / zoom`.
- Touch: call `input.addPointer(2)` for several fingers; `sys.game.device.input.touch` tells whether to show buttons; CSS `touch-action: none` stops page scrolling.
- Automated key tests must hold a key for about 80 ms; a shorter tap is missed by `JustDown`.
- **Most tutorials and AI answers describe Phaser 3.** Check every Phaser call against the 4.x types in `node_modules/phaser/types`. Keep Phaser code in `scenes/` and `render/`, so an upgrade touches few files (D32).
- **iOS Safari:** sound starts only after the first touch (unlock audio on the first tap); the iPhone has no fullscreen API (the installed web app runs without browser bars); keep buttons inside the safe area (`env(safe-area-inset-*)`).

---

## 6. Roadmap

Based on 8–10 hours per week. Each release is a version you can play.

**How to read the dates (D36).** Plan v0.5 said about 30 weeks for Stage 1. The review showed that this was optimistic: M5 (map, ports, economy), M7 (living sea) and especially M8 (final art, sound, touch, balance) need more time. The table shows **likely** dates for 8–10 hours a week, including the winter holidays. A best case is about 20% sooner. You log your hours per session in the dev log, and after each release we recompute. If another project runs in parallel, the dates stretch in proportion to the hours it takes.

### 6.1 Releases at a glance

| Release | Name | What you can do | Milestones | Effort | Likely target |
|---|---|---|---|---|---|
| **R1 · v0.1** | **First Duel** | Sail with the wind and sink one enemy ship | M0–M2 | 7–8 weeks | mid Jan 2027 |
| **R2 · v0.2** | Skirmish | Fight bots of different skill, use 3 ammunition types, board, capture and take ships | M3, M3b, M3c, M4 | 6 weeks | early Mar 2027 |
| **R3 · v0.3** | Campaign | Sail the map, trade in a market that reacts, grow the captain, save and continue | M5–M6 | 8 weeks (9 with both sides) | early May 2027 |
| **R4 · v0.4** | **Living Sea** | The parts of provisions, contracts, treasure maps and sea events that pass fun check 2 | M7 | 4 weeks | early Jun 2027 |
| **R5 · v0.5** | Web Alpha | 3D-look art, sound, touch controls, balance; installable on iPhone and iPad | M8 | 7 weeks | late Jul 2027 |
| **R6 · v0.6** | Online | Accounts, cloud saves, leaderboard | M9 | 4 weeks | late Aug 2027 |
| **R7 · v0.7** | iOS | Native app on iPhone and iPad through TestFlight | M10 | 3 weeks | mid Sep 2027 |

**R1 stays the fast first version you asked for.** It uses placeholder art and one bot, and it answers the most important question: is the sailing and shooting fun?

**Stage 1 is now estimated at about 44 weeks** (likely; range about 38–55). The review estimated 45–55 weeks for the v0.5 scope; v0.6 cuts some work (the Pirate side only, 16 ship directions, a map built by script, no second sprite size).

### 6.2 Milestones

#### M0 — Setup (1 week) — **done 12 Nov 2026**
- [x] Install VS Code, Git, Node.js LTS, Python, uv. (Python 3.15.2 is installed; for the backend use 3.13 through uv.)
- [x] Create the GitHub repository `naval-battles` with the folders from 5.3.
- [x] Create the Phaser project. `npm create @phaserjs/game@latest` quit at its recording question, so the project was created by hand with Vite `vanilla-ts` and `npm install phaser` (D22).
- [x] Show a placeholder ship on blue water and move it with the keys.
- [x] Open the game on a phone over the local network (iPhone done; the iPad test is still to do).
- [x] `npm run build` and the type check pass; Vitest runs (first function `normalizeAngle`, 5 tests).
- **You learn:** scenes, the game loop, sprites, Git basics, how TypeScript is checked.
- **Done when:** `npm run dev` shows a moving ship on the PC and on a phone. **Reached.**

#### M1 — Sailing (3 weeks) — **done 14 Nov**
- [x] Step 1: fixed-step loop (30 Hz) with interpolation; `sim/` with world, commands (`setRudder`, `setSails`), ship step with inertia; ship numbers in `data/ships.json`; tests (D23).
- [x] Step 1b: temporary touch buttons (D24).
- [x] Step 1c: zoom keys Z / X, foam wake, large phone HUD (D25).
- [x] **Step 2: scale test (new; decides O3).** lil-gui panel (moved here from step 4) with live sliders for pixels per metre, zoom, logical height and `speedScale`; integer pixel scaling with a logical height per device (D27); ship data in game metres (D26); a moored target ship with range rings at 100, 150 and 200 m; a first combat camera and edge markers. Test on the computer, the iPhone and the iPad, then fix the values in 4.0. **Done 13 Nov:** values in 4.0; step 2b added auto combat zoom.
- [x] Step 3: wind in the world state; three polar tables in JSON; the speed and turn formulas from 4.3; the angle module with bearings and wind angle, fields named with units (D34); compass with wind arrow and heading in the HUD (text on a computer, icons on a phone). **Done 14 Nov** (plus 3b: close-fight range 120 m for auto zoom; the panel gives the keyboard back).
- [x] Step 4: one island with collision (polygon in `data/islands.json`, five hull points, aground = back to the last position, speed 0; the crew pushes off while turning away); slow wind drift (4.2) with a seeded random generator in the world state. **Done 14 Nov.** The push-off tries back, forward and both sides, so a ship in irons with its stern on the sand can still turn free.
- [x] A unit test for every new formula (polar interpolation, speed formula, angle conversions).
- **You learn:** vectors, angles, sin and cos, delta time, unit tests, how screen scaling works.
- **Done when:** you can tack upwind, the ship stops in irons, sailing feels good, and on every device you can see a target 150 m abeam.

#### M2 — Guns and the first duel (3.5 weeks) — **done 15 Nov, released as R1**

Steps: 1 guns and ballistics · 2 hit test, hit zones, damage, sinking · 3 accuracy (salvo and gun error, ellipse) and `tools/hit_table.py` · 4 the bot · 5 HUD bars, win and lose, restart, touch buttons · 6 juice · 7 art spike.
- [x] Broadsides, reload timers, elevation control, landing marker (it includes your ship's own velocity). **Step 1, 14 Nov:** `data/guns.json`, commands `fire` and `setElevation`, ripple fire, balls with height and shadow, splashes; keys Q / E fire, R / F elevation; `tools/range_table.py`.
- [ ] Ball physics with height; shadow and arc; splashes; hit test along the segment of each step.
- [x] Hit zones; hull damage; sinking. **Step 2, 14 Nov:** `sim/hits.ts` (segment against two boxes: hull and rigging), damage 27 per hull hit (`guns.json`), `hullPoints` / `hullHeight` / `mastHeight` per class; a sunk ship stays as a fading wreck; events `hit` and `sunk`. Rigging hits do no damage until sails in M3.
- [x] Accuracy. **Step 3, 15 Nov:** salvo error (one per broadside, elevation) and gun error (each ball, elevation and direction) by the 4.4 formulas with a seeded normal distribution (`sim/accuracy.ts`, `nextGaussian`); `ShipState.battleSkill` (4 for now); crew shortage, gun wear and ammunition stay neutral until M3. Landing ellipse (1 sigma) around each cross. `tools/hit_table.py` set σ (gun 1.8°, salvo 0.6°). Practice target sails slowly round a circle (`sim/circle.ts`; 30% sails; it tacks across the upwind part). HUD counts your hull hits per salvo; lil-gui sliders for both σ.
- [x] One simple bot: chase, turn its side, fire. Edge marker when it is outside the view; combat camera. **Step 4, 15 Nov:** `sim/bot.ts`, state machine chase / engage / idle; memory `BotState` in the world (`world.bots`); acts only through commands (`thinkBots` runs in `Simulation` after the player's commands, every 3 steps). Beats against the wind close-hauled with a 20 s tack cooldown; sets its sails for 4.5 m/s while fighting (your idea: sails by the wind); keeps about 140 m; aims at the enemy's position after the flight time (relative motion), with a judgement error σ 0.5° and the same gun errors as yours; raises the guns at 4°/s like your keys; fires only when the aim point is within 10 m of its line of fire; keeps 15 m clear of land. Numbers in `data/bots.json`. Headless scenarios: it closes from 400 m and hits, beats upwind with tacks and no flip-flop, keeps clear of an island, lies still when you are sunk, repeats exactly with the same seed. Against a ship lying still: about 0.6 hull hits per salvo, one salvo per reload. Panel: behaviour bot / circle / moored, "restart duel", "put 400 m upwind".
- [x] **New HUD (15 Nov, ahead of the bot, after your UI review):** three panels on dark plates, same layout on every device (`view/hudLayout.ts`, tested): my ship (compass, speed, sail pips, hull bar, IN IRONS / AGROUND), target card (class, distance, hull bar), guns (port / starboard discs: yellow = loaded, a pie fills while reloading; elevation gauge, angle and range; on a computer the gun icons with + / -). Debug text hidden, H or the panel switch shows it. Touch: my ship top left (the compass is no longer under the buttons on the iPad), guns bottom centre, gun up / gun down icon buttons stacked above "+". Keys + / - (main keyboard and number pad) for the guns; R / F still work.
- [x] Win and lose messages; restart. **15 Nov:** banner "VICTORY!" / "YOUR SHIP IS LOST" 1.5 s after a sinking, button "SAIL AGAIN" (tap, click or Enter); panel "restart duel".
- [x] Temporary touch buttons for the two broadsides and the elevation, so that a duel can be played on the iPhone. **Done early, 14 Nov:** L / R fire, v / ^ elevation; phone panel shows elevation, range and reload.
- [x] **Juice:** muzzle flash, a short screen shake, placeholder sounds (CC0). **Step 6, 15 Nov:** sounds made by code (`tools/make_sounds.py`, numpy synthesis, no licences: cannon, splash, hull hit, sail hit, sinking), played with distance, left/right pan and random pitch (`scenes/Sounds.ts`); screen shake when you fire, are hit or a ship sinks; gun smoke drifting downwind; ghost cross where a salvo was aimed; white hit flash on the ship; bubbles when a ship sinks. Panel "Sound & effects": sound (M), volume, screen shake.
- [x] `tools/range_table.py` and `tools/hit_table.py` (your first Python scripts); set accuracy and damage from the combat targets (D28). **Done 15 Nov** (table in 4.4).
- [ ] **Art spike (a full day, in two sessions):** render one Kenney Pirate Kit ship in 16 and in 32 directions and show both in the game. Decide the direction count (D33) and confirm the art style (D18, D27). **Step 7, 15 Nov:** instead of a Kenney model, all four classes are rendered by code (`tools/render_ship.py`, style accepted 14 Nov): brigantine (square foresails, gaff mainsail), merchantman (broad, three masts, cargo), frigate (full square rig, 12 ports a side); filled, bellied square sails so they show from above; a frame size per class (64/80/96/112). Open: **your choice of 16 or 32 directions** (panel "Art (test)").
- **You learn:** ballistics, collision tests, a first state machine, Monte Carlo simulation in Python.
- **Done when:** you can win and lose a duel against the bot on the computer and on the iPhone. **→ Release R1 "First Duel".**

**Fun check 1 (after R1).** Play 5 duels against the bot and write down the results.

| Criterion | Pass |
|---|---|
| Duel length | 2–4 minutes in at least 4 of 5 duels |
| Hits per salvo at about 150 m | 1–2 on average (the game logs it) |
| Readable aiming | You can tell why a salvo missed (long, short, ahead, behind) |
| Fair result | You win some and lose some; no duel feels decided by luck alone |
| Sailing | No unexplained stop in irons; tacking upwind works |
| Wish to continue | You want to play a sixth duel |

If a criterion fails, we tune for up to one week before M3. If the core is still not fun, we change the combat model (range, view, aiming) before adding content.

#### M2b — Open Sea (new, D37) — **done 16 Nov**
- [x] Package A: a closed sea 6 × 4 km with a reef border; 18 islands made by `tools/make_islands.py`; the chart (C).
- [x] Package B: ship collisions; bots flee and repair; repair at sea; up to three bots; minimap; ESC; tuning gear on touch screens; fonts on iOS.
- [x] Package B2 and fixes: lighter touch HUD; wake; the hand-made islands painted; D38 (speed, wind), D39 (ship size → M3).
- [x] Package C: a neutral port (safe water, repair, bots use it); fog banks (picture only); shoal water.
- [x] Packages C2–C4: a port that looks like a port, solid piers and boats; the Isla Verde inlet; the spyglass; Linux server scripts.
- **Done when** reached: sail round the sea with the chart, fight two bots, flee, repair, come back. **→ Release R1b "Open Sea".** Details: dev log, 15–16 Nov.

#### M3 — Damage, ammunition and bots (4–5 weeks; now about 6) — **done 20 Nov 2026** (review in the dev log)
Built (details in the dev log, 16–19 Nov):
- [x] **Steps 1/1b (D39):** ships × 1.2 with new sprites; combat zoom at most × 1.5, auto-zoom button, spyglass, mouse wheel; a hidden wall between the port's piers; the inlet ends in a round harbour with the **second port**; below 50% hull a ship slows; the wind swings every 2.5–5 min.
- [x] **Step 2:** the auto-bot arena (six bots, respawns, time ×1–×8, the log).
- [x] **Step 3 (D40):** port law with shore guns, offenders and pardon.
- [x] **Step 3b:** no ship ever placed on land; arena log v2 (data fingerprints, sink details, watchdog, class table); hull bars over ships.
- [x] **Steps 4 and 4b:** sails and crew take damage; round, chain and grape shot (keys 1–3, a touch button); damage slows more (sails, crew, hull); controls lock while sunk; bar icons; ball colours; a bigger touch minimap with a view box.
- [x] **Steps 4c and 5:** arena results (the best three), ammunition icons, tall computer windows, "turn your device" on upright touch screens; bots chase runners, work free, make a finishing attack in safe water, wait for a berth.

**Findings from the arena logs (16–18 Nov, about 30 game hours):** 20–27 wins an hour; the frigate wins most, the merchantman almost never (2 wins, 32 losses in 4 h); most sinkings are of ships already running for port; 111 collisions cost 1,900 hull points in 4 h; chain shot is rare (166 hits against 2,502 round shot); 9 finishing attacks in 27 chances, 2 sank their enemy.

Next — **step 6** (your test of 18 Nov):
- [x] **6a, 19 Nov — collisions and ramming v2 (D44, 4.7b):** damage by place and own speed, × the square of the closing speed (`hullPerMps2` 1.2), at most 30% of a ship's hull per collision, a 2 s pause per pair, the pair's bots steer clear for 6 s.
- [x] **6a, 19 Nov — bot seamanship part 2 (D45):** steer for where the enemy will be (cut-off); square rigs (and slow brigantines) wear instead of tacking; bear away from a ship alongside; turn away and ease sail after a contact; a deliberate ram (heavier or the enemy crippled, faster, its side toward us, our hull sound, 20% roll).
- [x] **6b, 19 Nov — camera circle (D43):** the ship sails freely inside a circle of 2.5 hull lengths (at most 40% of the shorter half-view); the spyglass centres on the ship; auto zoom now checks the fit from your ship; range rings fainter (0.2).
- [x] **6b, 19 Nov — arena (D47):** sails and crew bars and a random flag (England, Spain, France, Netherlands, pirates) over every ship; names above the bars; the help text (H) below the bot table and shorter; the results screen: SAVE LOG, text on whole pixels (no shimmer).
- [x] **6a, 19 Nov — headless arena (D46):** `npm run headless-arena` (Vite bundles `headless/arena.ts` for Node), logs in `client/arena-logs/`, page on port 4180; on Linux `bash scripts/run-linux.sh arena`. Headless 4 × 60 min: 22.8 wins an hour; accidental collisions mostly gone; 40 rams tried in 226 chances, 11 hit.
- [x] **6b, 19 Nov — pictures:** port flag of Spain (the Cross of Burgundy) and bigger shore guns with a rim, carriage and long barrel (`make_islands.py`; shapes unchanged; the port stays neutral, D29).
- [x] **6c, 19 Nov — your test of 6a (D49–D51):** ways round the land (`sim/path.ts`), harbour boats, small harbours for small ships, going about early along a shore, square rigs tack at ≥ 6 m/s; lead aiming and closing in; rammers; WANTED labels; 3–5 bots. Headless 4 × 60 min: "works free" 45/19/79/58 → 28/30/5/23, aground down by a third, Isla Verde stuck 0–11 an hour (was up to 24); pace about 28 wins an hour (better gunnery).
- [x] **6d, 19 Nov — your test of 6c:** a badly hit bot always runs for a port it can use (no more running along the edge of the sea), and its run is land-aware; a big ship does not follow its enemy into a small harbour and no bot sails into a harbour unless it goes to port there; no wearing on a lee shore; in a harbour bots sail at most 4 m/s; "up the inlet" only with the inlet in sight; hard by a shore no "turn round" onto the bank. Headless 6 × 60 min: aground 9–40 an hour (was 50–260), works free 10–27, Isla Verde 0–4. **Test build** `npm run build:test`: one HTML file (≈6.4 MB) with code, pictures, sounds and fonts inside, opens from the disk without a server; no tuning panel; version in a corner.
- [x] **6e, 19 Nov — speed (your report: the game felt slow):** measured first (CPU profiles of the simulation and the browser). Simulation: a distance-to-land grid answers "no land near" at once for most land checks; A* reuses its arrays (no 4 MB of garbage per search) and leans toward the goal; the aim angle is read from a table instead of 21 test balls; the harbour test skips far ports. Screen: texts are drawn again only when their words or colour change; flags are small pictures; range rings and port rings are drawn once per zoom and only moved; the minimap draws its islands only when you discover one; the tuning panel's width is no longer read twice a frame. Result: headless arena 2.8× faster (60 game min in 6.7 s), worst arena frame 25.7 → 13.5 ms, text redraws per frame 7–14 → 1–4; same seed, same game. Help (H) shows fps, frame and simulation times.

Next — **step 7** (traders and bot behaviour, D52–D54):
- [x] **7a, 19 Nov — fluyt and caravel (D52, D53):** two traders instead of the merchantman (data, sprites from `render_ship.py` with a lateen sail and a tumblehome hull), the fluyt's own polar, cargo at birth; sailing crew (speed almost kept, turning / gathering way / reloading suffer); fewer men killed on an emptier deck and by grape behind high sides; the arena: sloop, brigantine, fluyt, frigate, sloop, caravel, score = wins + ½ × escapes ("got away alive": hurt, into safe water or 1.5 km clear for 60 s; once per enemy and life); flags 12 × 8 with a bold Burgundy cross; a runner keeps sea room (no more running into a corner); the "finishing attack sank its enemy" count fixed. Headless 4 × 60 min: aground 7–15 an hour, works free 6–11; the traders still fight (that is 7b): fluyt 3 wins, 2 escapes, 30 losses; caravel 7 / 2 / 21.
- [x] **7b, 19 Nov — crew spirit and running (D55, D56):** courage and fear, weighing every 3–6 s (leave on fear or poor odds, a desperate ram when caught); traders: trade run, run from enemies, cargo over the side, 2 stern chasers each (caravel 2 + 2, fluyt 1 + 2); escape points (trader port 1, at sea 0.25); the land stops balls (`sim/terrain.ts`), bots hold fire into a hill; out of a harbour up an inlet through its mouth. Headless 4 × 60 min: 8–14 sinkings an hour (was about 30: traders now run, and long chases follow); traders ran 12–20 times an hour, cargo over the side 4–7, stern salvos 72–128, desperate rams 1–6, balls stopped by the land 2–24. Still open: runners do not yet pick the course where they are faster (7c or later).
- [x] **7c, 19 Nov — bow chasers, pause, bot skills (D58–D60):** a bow chaser on every ship (round shot, ±30°, Z / touch B; zoom on Shift + / −); ESC pause with statistics, SAVE LOG and END GAME (arena results, or a battle banner with the winner); a minimap click moves the arena view; the H window shows bot names, classes and skills on a lighter plate; skills drawn at birth (seamanship 0.85–1.2, gunnery 1–8, courage, loner / pack), shown in the log with wins / losses by level; a runner picks the course where it is faster than its pursuer. Headless 4 × 60 min: 9–16 sinkings an hour, bow chaser shots 80–137 an hour, 0 warnings. Was in the plan: seamanship (speed × 0.85–1.2, steering, way-finding), gunnery (accuracy, reload), courage, loner or pack; drawn at birth, shown in the arena log and table.
- [x] **7c2, 20 Nov — your test of 7c (D61):** a wreck never makes a HUD panel or the minimap see-through; the wreck picture stays 30 s and melts away in 5 s, its chart mark goes with it (the sunk ship stays in the world's list for indexes, log and verdict); in a battle against bots every ship is 15% faster (`soloSpeedScale`, the arena stays at 1.0). Open from the logs: ships and traders still run aground at the Isla Verde inlet mouth (a small fix for the next step).
- [x] **7e, 20 Nov — your test of 7c2 (D62):** bot arrows within 1000 m; reload bars for the bow / stern chasers in the guns panel; arena of 10 bots (2 random traders + 2 random warships added); safe water 255 m (−15%); wheel rolled out opens the spyglass; version on the screen and in H; phone: closed mini ship panel (tap opens), minimap at the corner, see-through gear, L B R below the rudder, fainter button labels.
- [x] **7f, 20 Nov — your test of 7e (D63):** chasers fire along the centre line (no training, all ships); stern chaser bar at the bottom of the guns panel; arena table in one line (tap opens), buttons above it, help (H) to its right; arena size 4–10 in the panel (≥ 30% traders).
- [x] **8, 20 Nov — close M3 (D65):** out of the inlet along its middle line, no tacks where the boats tow (towPathM 60, towMps 2.5), trade stops off the inlet's mouth (inlet groundings 14 → 4 an hour); camera keeps your ship in the middle and looks at most one hull ahead; bigger, longer smoke; fire in the gun ports; Space fires the bow chaser. **M3 review: dev log 20 Nov (evening).**
- [x] **7d, 19 Nov — a battle against bots (D57):** bot classes (mix or one class, panel "bot classes"; the old "class" changes ship 2 at once), flags and bars by distance, a battle log with SAVE LOG on the banner and key L, victory when the warships are sunk and the traders sunk or 1.5 km away.
- [ ] Still open from the old list: a small random speed factor per ship; crew fatigue; gun wear in accuracy; headless bot scenarios in Vitest; `tools/validate_data.py`.
- **Done when:** a pirate and a navy bot fight each other with no help from you, a trader runs and sometimes gets away, and the bot scenarios pass.

#### M3b — Caribbean Sea (D48, D83; **done 1 Dec**, 3b-3o; about 2–3 weeks planned, 6 days used)
- [x] **Step 1 (D73), done 24 Nov: your route** (autopilot, up to 4 points, `HEADWIND - TACKING`).
- [x] **Step 3 / 3b-3d, 26-29 Nov:** the Caribbean map from your mock-up through `tools/build_map.py` (mask, coasts, islands, banks, storm band at the edge instead of the reef border); 6 ports with towns, flags, forts and shore guns; Port Royal inside the harbour on the Palisadoes spit; Tortuga moved; Santiago in its bay; long routes on a coarse grid that starts and ends in open water.
- [x] **3e-3i, 29-30 Nov (pictures, D37 exceptions on your request):** trees, cliffs, gardens, towns with streets and squares, church, town hall and nobles' houses in large ports, forts, 12 fishing villages, shore guns, gulls; one top-down pseudo-3D view for the whole port.
- [x] **Navigation and groundings, 3c-3o:** route clearance by hull reach (`routeClearanceM`, rounded up, `routeMarginM` 8), wind-aware `avoidLand`, repeated working free, coves closed, bays with a tow circle (`towM`), `shoreGuard`, `escapePoint` for a fleeing bot, `inSafeFringe`, renegades outlawed in safe water (`outlawRenegades`).
- [x] **Done when (met 1 Dec, 3o):** 4 arenas x 240 min, 20 bots: 0 warnings, 22-33 wins an hour, 5-7 separate groundings per 4 h.
- Open from M3b (not blocking): fleeing bots in a dead-end harbour; seed 777 shows 11 + 13 + 5 + 1 separate groundings on the 2 Dec map (Hispaniola south coast, a frigate on a route; the escape works).

#### M3c — Cuba and the Caymans (D86-D91; **built 2 Dec**, 3p-3ae)
- [x] **Step 1 (3p, 3q):** Havana and Santiago in bays behind straits (D88), Cuba shortened, Isla de la Juventud and the Canarreos, the Caymans, open area 17.6 x 8.2 km.
- [x] **3r-3ab:** the Pirate Haven (8th port, D86), haven rules, lighthouses, cane fields, towns inland, quay ships as sprites.
- [x] **3ac-3ae:** port arrival radius (D90), port layout by hand (D91), breastworks (`gunWorks`), Port Royal outpost, villages (23).
- [ ] Your browser check of 3ad / 3ae.
- [x] The 4 h arena on the final map (6 Dec, M4e-5c: seeds 5150 and 777, 0 warnings, Havana 30 / 35 visits).
- **Done when:** the 4 h arena runs on the new map with 0 warnings and Havana gets visits from bots (met in 90 min runs; the 4 h run is owed).

#### M4b — Eyes at Sea: perception (D41, about 2 weeks; before M4 by D54)
- [ ] **Also (D54):** each bot gets a default route at birth (island to island or port to port, not always the shortest); renegades hunt across the whole map; false flags (a pirate shows another flag and hoists the black one late).
- [x] **Step 1, 20 Nov (D66):** `sim/perception.ts`: each ship's known contacts (level contact / silhouette / flag, place, heading, speed, last seen), updated 3 times a second; sight ranges by level, light, fog, lanterns and mast height (`data/sight.json`). Details: `world-ideas-en.md`, section 9. (done: `data/sight.json`, `Contact` / `ShipSight` in the world, events `sighted` / `lostSight` / `forgotten`, a line in the arena log; nothing reads the lists yet.)
- [x] **Step 2, 20 Nov (D67):** Bots choose targets, aim, chase and flee only from their contacts; a lost enemy is searched for at its last known place, then forgotten.
- [x] **Step 3, 22 Nov (D68):** Your view: ships your ship does not see are not drawn; edge markers, the target card and hull bars only for known ships; the chart shows "last seen".
- [x] **Step 5a, 22 Nov (D71):** Fog banks hide for the rules too (no longer a picture only); a broadside reveals the shooter for a few seconds (1,200 m, 5 s); rough hull at 200–450 m for bots and screen; no smoke of unseen ships; wrecks hidden by land.
- [x] **Step 5c, 23 Nov (D72):** a ram hurts again only after a new run-up; shore guns see like the port (fog, range, heard shots); bots' rudder with a dead band and a slow helm; every bot mode change in the log.
- [x] **Step 5d, 23 Nov (D74, D75):** bots remember a port they cannot enter; foes list; bots start farther away; mode and target over bots in the arena; smaller ship panel on a computer; `killer: player`. **5d2, 24 Nov:** the battle uses the spread start too; `PORT BLOCKED` log line; `loser: player`.
- [x] **Step 5b-1, 25 Nov (D79):** default routes: 3 stops per bot, chosen by lot and sailed round (traders port to port, warships and pirates island to island); `sim/routes.ts`, 7 tests; `ROUTE:` log line. Patrol routes of a navy come with navy bots (Squadrons).
- [x] **Step 5b-3 done (D78):** sail colours (cloth layer + tint; black sails only for renegades). Next: M3b "Caribbean Sea".
- [x] **Step 5b-2b done (D82):** renegades and false flags in the rules; sail colours (D78) remain as a separate delivery. Original list: renegades (an offender of port law; the bot with the most rams; at least one pirate by lot), a bot with no sinking in 10 min may change its flag, false flags (proposal: ordinary sails, the black flag at about 300 m), sail colours (D78).
- [x] **Step 4, 22 Nov (D70):** Arena: switch "what the watched bot sees" / "everything" (B, SEE ALL / SEE BOT); the log writes `SIGHTED` and `LOST SIGHT` for every pair.
- [x] **Detail by distance (your test, 18 Nov):** up to 200 m you see hull, sails and crew of a ship; 200–450 m one overall bar; beyond that nothing. A small national flag next to the bar up to 400 m (ships and you). Bots read the same levels (honest game). (Done: M3 step 7d, D57; honest on the screen in M4b step 3, D68.)
- [x] **Nations (simple first):** each bot gets a random flag (England, Spain, France, the Netherlands, pirates) for the picture and the contact level 3; what a flag means (allies, wars) comes with M5 and Stage 2. (Done: D47, M3 step 6b / 7b.)
- [x] Headless tests: a bot does not attack what it cannot see; it searches where it lost you; the same seed gives the same game. (Done 20–22 Nov: `perception.test.ts`, `perceptionBots.test.ts`, `review22.test.ts`.)
- **Done when:** you can slip away from a bot behind an island or in a fog bank, and it looks for you where it saw you last.

#### M4 — Boarding and capture (D92-D95, D84, D100; **built 2-4 Dec**, M4-1 … M4-12)
- [x] Surrender (M4-1), boarding rounds (M4-2), prizes (M4-3), the player boards and takes a ship (M4-4, 4b), lifeboats (M4-5), stern chasers and answers to fire (M4-6), prize shelling, salvage, Solo 6-8 bots (M4-7), log counters (M4-8), class factors and bold pirates (M4-9), strikes in a boarding only when losing, results table (M4-10), bots rescue lifeboats (M4-11), the auction (M4-12, D100).
- [x] A crew that has lost many men surrenders more easily (D92).
- [x] 4 h arena (seeds 5150 and 777, 6 Dec) with 0 warnings; brigantine / frigate strike rate 24% of lost fights with class factor 0.15 (M4e-5c).
- **Done when:** you start in a sloop and end the session in a captured brigantine (possible since M4-4). **→ Release R2 "Skirmish"** after the 4 h arena.

#### M4d — A comfortable phone (D98; **in progress**, M4d-1 … M4d-8)
- [x] Messages strip and big window with Solo paused (M4d-1, 2); sliding top panel with a chevron (M4d-2).
- [x] Chart zoom x1-x4 by pinch, wheel and buttons; shot menu by long press; thin notched sail and gun strips; folded goals (M4d-3).
- [x] Bottom band `MESSAGES [+]` / `GOALS [+]`, rudder arrows in the corners, strips at the edges; arena results fit (M4d-4).
- [x] Double tap / double click on an enemy fires the facing side, aiming 8% far; the guns return to the hand-set angle after the salvo (M4d-6, 7, 8).
- [x] Fire buttons only in contact on a phone (always on a tablet); a shot button always on the screen (M4d-7, 8).
- [x] Also in M4d by the developer's request: bots rescue lifeboats, the auction (M4-11, M4-12), audit fixes (M4d-8).
- [x] Auction 2: melt and the ship back under the new flag (D100, M4d-9).
- [x] Responsive windows (7 Dec, `M4f 3`): the small-phone canvas was bigger than the screen (CSS size left at 640 x 360); fixed in `ScreenFit`; MESSAGES, ARENA RESULTS, PAUSED, plunder window and splash checked at 1100 x 640, 844 x 390, 568 x 320 (`dev-log-m4f-3.md`). The 4 h arenas (seeds 5150, 777: warnings 0) close M3c and M4.
- **Done when:** a whole Solo battle (find, fight, board, sell) is played on the iPhone with no overlap on the screen and no keyboard.

#### M4e — The face of the game (D102-D105; **next after auction 2**, plan `m4e-plan-en.md`)
- [x] M4e-1: splash, HOW screen, arena code (5 Dec, `M4e 2`).
- [x] M4e-2: boarding v2 rules in `sim/` and the bot planner (5 Dec, `M4e 2`). **M4e-2b** (audit after the developer's test): code lock for the arena and the gear in every build, calibration by strength (`boardingCalibration.test.ts`; the arena share of captures is now 84-92% because bots grapple at a median of 2-3 to 1), no wave after a ransom, phone sea double tap shows the fire buttons for 10 s.
- [x] M4e-3: boarding screen for the attacker (5 Dec, `M4e 3`; your defence stays AUTO); lifeboats picked up by the hull (15 m) with a SLOW DOWN hint, LIFEBOAT LOST log line, BOARD warns FEW MEN!; the events of the player's own commands reach the log.
- [x] M4e-5a (6 Dec, `M4e 5a`): text on the boarding screen always inside its box, 21 coloured pictograms with a choice (icons and words / icons / words, button `I+A`), steady text (bar height, whole-pixel snap), boarding sounds, richer WAVE log lines (`dev-log-m4e-5a.md`). M4e-5b: animation, veterancy, phone pass, 4 h arena.
- [x] M4e-4: the defender's screen (5 Dec, `M4e 4`): lines, cutters, items, HOLD!, their demand (PAY / REFUSE), OFFER a ransom, STRIKE with confirmation; the defeat banner waits for CONTINUE.
- [x] M4e-5b (6 Dec, `M4e 5b`): your test of 5a: the old ship goes to port as your prize (or is scuttled with too few men), your prizes green on the chart, time slows at 450 m; the boarding screen: big ships 1.5 x wider, flags apart, crews by nation, officers in black and gold, nets, debris, flashes, grenades, smoke drifting with the wind, BOARDED! red and yellow, sound button, log after the fight, a tip on every control (`dev-log-m4e-5b.md`; your game read as a log and ideas: `world-ideas-solo-test-2026-12-06-en.md`, parked).
- [x] M4e-5c (6 Dec, `M4e 5c`): phone pass (binoculars at the right edge, pinch zoom like the wheel, cannon pictures on the fire buttons, no gun panel, the gear in the top panel, portrait splash and turn card), veterancy (born by gunnery, +0.05 a fought boarding won, power and aim), boarding sounds (musket, steel, roar), pause table fits, warship strike factor 0.15, two 4 h arenas with 0 warnings (`dev-log-m4e-5c.md`). **M4e done; M3c and M4 closed; R2 reached.**
- [x] M4f-1 (6 Dec, `M4f 1`): the world turns around your ship (bow to the north-east; a Tuning switch brings back the old look), new binoculars icon (`dev-log-m4f-1.md`).
- [x] M4f-2 (6 Dec, `M4f 2`): the world does not turn by default; 15 s cease-fire after a boarding without a capture; wave result card; ship console (I); end banner wraps; the battle kept in sessionStorage and a pause when the page goes to the background (`dev-log-m4f-2.md`).
- [x] M4f-3 (7 Dec, `M4f 3`): responsive windows (canvas CSS size on a small phone); two 4 h arenas, warnings 0, M3c and M4 closed (`dev-log-m4f-3.md`).
- [x] M4c-1 (7 Dec, `M4c 1`): sides Pirate / Navy / Renegade chosen on the title screen (flag, friends and enemies by `team`), friends fight the nearest enemy, goals by side (take a prize, sink a pirate / N enemies); `dev-log-m4c-1.md`. Next: bounty / captives (D101), Squadrons, M5+.
- [x] M4c-2 (7 Dec, `M4c 2`): headway against the wind (1 m/s bow-to-wind to 3 m/s at the no-go edge, up to 5 by seamanship; never faster than a reach), the bot beats to windward when going alongside, a struck captor no longer keeps a prize struck (arena stuck bots), your flag by the compass and the target's on its card, flags and friend / prize marks on the chart; `dev-log-m4c-2.md`. Arena factions: not built (parking, D37).
- [x] M4c-3 (7 Dec, `M4c 3`): headway upwind 3 m/s bow-to-wind, 5 at the edge, up to 10 by seamanship, fading out beyond the no-go angle; the ship card (I) as a table with pictures (gold moved there); every count of men whole (`wholeCrew`); on a computer MESSAGES is a newspaper icon with the unread count and GOALS hangs under the minimap, both lists 160 px wide (`dev-log-m4c-3.md`).
- [x] M4c-4 (7 Dec, `M4c 4`): men above the full crew (sloop +3, fluyt +5, caravel +5, brigantine +6, frigate +10) from lifeboats, after a boarding and from salvage; the arena rescues 34-49 men in 90 min (was 7); `dev-log-m4c-4.md`.
- [x] M4c-5 (7 Dec, `M4c 5`): phone boarding screen: items in a column in the scene, ONE preset button (a long press lists three), taller sliders, no sails, fewer figures; tablet unchanged; `dev-log-m4c-5.md`.
- [x] M4c-5b (7 Dec, `M4c 5b`): after your iPhone test: 16 px text and 2 x pictograms on the phone boarding screen, pictograms by default, three buttons top left, items in a full-height column, the ship card full screen with its own top-panel button; `dev-log-m4c-5b.md`.
- [x] M4c-5c (7 Dec, `M4c 5c`): the pause after a boarding also covers collisions and lasts 30 s (your log 09:43: -25 / -29 hull 13 s after a repulse); ship card in 16 px pages on a phone; short words on the phone sliders; narrower tips; `dev-log-m4c-5c.md`.
- [x] M4c-6 (7 Dec, `M4c 6`): your friends come to your fight: every 5 s the enemy you see within 1500 m is announced to warship friends within 5000 m that have no enemy of their own in view (`sim/friends.ts`, `data/friends.json`); `dev-log-m4c-6.md`.
- [x] M4c-7 (7 Dec, `M4c 7`): your iPhone test of M4c 6: boarding screen (log / sound / labels in a column at the left, hidden with the items under the cards and the tactic list; labels note small; wave result card over scene + sliders, 16 px, closes itself; end card without the duplicate bar, bigger line, closes after 15 s; header 3 px taller); MESSAGES a newspaper icon at the left edge above the sail strip, GOALS centred; the minimap hides under the end cards; `dev-log-m4c-7.md`.
- [x] M4c-8 (8 Dec, `M4c 8`): your test 8 Dec: a prize that hoists your flag is no target for your friends (a bot drops a same-team target, `sim/bot.ts`); a new ship after a loss appears in the centre of the nearest port of your side, a renegade in the open sea out of the guns (`view/respawn.ts`); `dev-log-m4c-8.md`.
- [x] M4c-9 (8 Dec, `M4c 9`): D101 first version: a prize that was under the black flag brings 50% of its value more when sold in a port of a nation (`prizeBounty`, `prize.bountyShare`); a winner below 70% of its full crew also presses 30% of the beaten crew into service (`menWhoJoin`, `pressBelow` / `pressShare`); `dev-log-m4c-9.md`. Ransom and convoy stay parked.
- [x] M4g-1 (8 Dec, `M4g 1`, D106, started before D99 at your request): the helmsman goes round the land he knows: your chart's islands go with the route, his lookout adds land within 900 m (less in fog); the way to every point is planned round it on grids made from per-island masks (`sim/helm.ts`, `planRouteGrids` in `sim/path.ts`), with shoreRoomM (50 m, or a ship length) more room for tacking; LAND AHEAD when new land lies on the way; before a shore a tack goes about; the helm comes back for an enemy warship within 700 m, no way, or aground 3 times; the chart and minimap draw the real way; `dev-log-m4g-1.md`.
- [x] M4g-2 (8 Dec, `M4g 2`): your three Solo logs of 8 Dec: the pause after a boarding forbids a new boarding of the pair too (`canBoard`, `wantsToBoard`); your friends never turn pirate in Solo (`stepRenegades`); nation warships take slow or hurt pirates (bounty) and enemy traders as prizes; the prize clock stops while the prize comes nearer to a port; the player is told why the shore guns fire (PIRATES ONLY! / WANTED!); SAIL AGAIN goes back to the title screen (a clean profile); `dev-log-m4g-2.md`.
- [x] M4g-3 (8 Dec, `M4g 3`): D99 first part: two more Solo goals, as data in `view/goal.ts`: **earn gold** (1500 / 2500 / 4000 from plunder, sold prizes, salvage, ransom; progress shown) and **reach a port** (the pirate haven for a Pirate or Renegade, a port of your nation for the Navy; done in its safe water, not as an offender); the kind comes from `seed mod 4` (own goal, sink N, earn gold, reach a port; a kind that cannot be had becomes sink N); the goal's end is written to the battle log; `dev-log-m4g-3.md`.
- [x] M4g-4 (9 Dec, `M4g 4`): your test of M4g-3: boarding items retuned (nets x0.72 on the attacker, armour -30% own losses, grenades +25%: strategy now decides more near parity); a computer: the MESSAGES list and the GOALS block fold by themselves after 12 s (not while the pointer is on them), GOALS is a flag icon right of MESSAGES; a phone: pause window button TEXT: BIG / STD (STD = one pixel scale lower, `view/uiSize.ts`); rule written down: your own prizes do not hold the time at x1; `dev-log-m4g-4.md`.
- [x] M4g-5 (9 Dec, `M4g 5`): your logs 1051 / 1141 of 9 Dec: **boarding hang fixed** (a bot attacker asked a ransom in the same step as your plan; the screen then waited for a step nobody ran: ATTACK showed "..." for ever): the ransom is answered / shown in that same step (`sim/boarding.ts`), LEAVE / STRIKE and RANSOM / OFFER work at any moment, a waiting step frees itself after 1.5 s, a ransom asked of you is always shown; the open boarding log in 16 px letters; the turn-the-device card is over the boarding screen; GOALS and MESSAGES are two icons in a column (GOALS on top) on a phone and a computer, a phone's open lists stand right of the sail strip, one at a time; spyglass sees 15% more (zoom 0.435); idea parked: fire before boarding (`world-ideas-fire-ship-en.md`); `dev-log-m4g-5.md`.
- [x] M4g-6 (9 Dec, `M4g 6`): two more Solo goals (D99), small first versions: **survive N minutes** (6 / 8 / 10 by the seed; lost if you sink) and **sink the biggest enemy ship** (the heaviest by hull mass, picked at the start; lost if another ship sinks it). The goal kind is now `seed mod 6` (0 own, 1 sink N, 2 gold, 3 port, 4 survive, 5 biggest). Escort / blockade stay parked. Dev log `dev-log-m4g-6.md`.
- **Done when:** a contested boarding on the iPhone is a short series of clear decisions, and the arena keeps its capture / repel balance.

#### Squadrons (D54, new; about 2 weeks, after M4b)
- [x] Squadrons 1 (9 Dec, `Sq 1`): first version, in the arena: **convoys**. Every second trader gets the nearest free warship (not a pirate) as an **escort**: it starts beside her, takes her side and flag, keeps a station astern and her pace on a cruise, counts an enemy near her as a better target, and she keeps her course under threat while it is at hand (`sim/convoy.ts`, `data/convoy.json`, `CONVOY:` log line). The pair breaks when she is sunk, struck, taken or reborn. Measure (80 arenas x 15 min): convoyed traders lost 37% (59 of 159), lone ones 65% (104 of 161). Pairs / packs of warships and loners wait; Solo has no convoys yet. `dev-log-squadrons-1.md`.
- [x] UI 5 (10 Dec, `UI 5`): ordinary pirates no longer fight each other in the arena (only renegades), falling crew pictures on the boarding screen, a prize is never an offender and a taken renegade turns ordinary, caravans that reach port are paid and counted (escorts that fought: double).
- [x] UI 4 (10 Dec, `UI 4`): renegades with black sails and an inverted flag, YOUR SIDE / ENEMY and falling bodies on the boarding screen, broadside aim marks only near a foe or after a double tap, no ammo button on touch, traders wait 360 s for an escort, a sold prize and her captor spare each other.
- [x] UI 3 (10 Dec, `UI 3`): no ransom without gold, men rounded down, caravan traders keep course, pirate escorts leave the caravan, pocket-watch clock with struck-through watches when held at x1.
- [x] UI 2 (10 Dec, `UI 2`): the time-speed clock is a row of wristwatches (1 / 2 / 4) in Solo and the arena, phone and computer.
- [x] Squadrons 3c + UI 1 (9 Dec, `UI 1`): caravans keep together (the leader eases her sails for a straggler, the log shows cohesion), the minimap in an old-map scroll frame on the dashboard line, a wristwatch icon with x2 / x4 instead of the speed text.
- [x] Squadrons 3 (9 Dec, `Sq 3`): caravans in Solo (enemy side), 50% more Solo bots for tests. Squadrons 2b (9 Dec, `Sq 2b`): ships of one flag are no longer enemies in the arena. Squadrons 2 (9 Dec, `Sq 2`): **caravans**, in the arena: a trader in port (a new life, or the end of a voyage) waits up to 3 min for an escort of her flag; free warships sail to the port; traders of one flag in a port form a caravan (the first leads and chooses the way); a lost leader is replaced by the next trader, escorts keep guarding; with no trader left the escorts are free and look for waiting traders; a sailing trader is taken by a free warship in sight; caravans of one flag on one way merge; the caravan breaks up at its port and forms again; new traders are born in ports under a random flag; an escort keeps to its caravan unless an enemy is close. Test number: arena bots 20 -> 30 (temporary). Traders lost per ship-hour 0.5 with an escort, 1.7 alone. 21 tests in `sim/convoy.test.ts`. `dev-log-squadrons-2.md`. Next: Squadrons 3 (the same in Solo), then the UI notes (minimap, time-speed clock).
- [ ] Bots in pairs and packs that sail and fight together; loners chosen at birth that keep their own course and targets; escorts that pick a trader and sail near her, guarding her route.
- **Done when:** in the arena a convoy of a fluyt and an escort reaches its port more often than a lone fluyt.

#### LS — Living Sea (D110; from 17 Dec, before O1; plan `docs/living-sea-plan-en.md`)
- [x] LS-1 happenings frame: flotsam, bottle, castaways, goal `rescue`
- [x] LS-2 night and day (clock, sight, lanterns, lighthouses)
- [x] LS-3 weather (rain, squalls, waterspout, snow in season)
- [x] LS-4 treasure maps, digging, secret places, Ice Cove of Acklins
- [x] LS-5 legend: whirlpool, the Flying Dutchman, kraken (+ LS-4b)
- [x] LS-5b (18 Dec): snow / rain rework, place names, legend icons on the chart, message scrolls, sound samples, pirate census
- [x] LS-5c (18 Dec): watcher frame guard + error log, Solo start SE / LAN start in the easternmost port, MESSAGES / GOALS scrolls with `[a: A]`, carry goals (valuables, spy, VIP), colourful flotsam, legend sounds. Parked: a pursuer takes 10-25% of dumped cargo.
- [x] LS-6 (18 Dec, first version): quest board, BOARD tab in the port card, 3 carry jobs a port (valuables, spy, VIP), pay from the giving port treasury.
- [x] LS-7 (18 Dec): GOALS scroll fix + job line, the Drowned, the real Flying Dutchman (art, 3-minute clock, curse hunt, reward), legend cards with link, [a: A] and scroll (`docs/dev-log-ls-7.md`)
- [ ] LS-6 quest board in the port card
- **Done when:** a 30-min Solo game has something to find, a night, a squall and a story to tell; arena warnings 0.

#### MP — Simple LAN multiplayer test (D107; started 10 Dec, before O1 and the Python backend)
- [x] MP-1 (10 Dec, `MP 1`): a list of living captains (`world.captains`, `sim/captains.ts`) instead of the one player (`playerId`, `boardingManual`, `prizeWindow`): each captain has his own boarding mode and plunder window, friends come to every captain's fight, `applySide` for all captains, old session saves migrate; `SeaScene` steers `myId`; two scripted captains tested in one world (`sim/captains.test.ts`); `dev-log-mp-1.md`.
- [x] MP-2 (10 Dec, `MP 2`): LAN rules (`world.net`, `data/net.json`): the sea never stops for one person; plunder window 20 s then the bot rule, wave plan 10 s then AUTO, ransom answer 15 s then REFUSE (countdowns on the screens, `TIME UP (LAN)` log lines), time x1 only, a new sloop in port 30 s after a loss; Solo test switch: URL `?net` or Tuning > Solo > LAN rules; `dev-log-mp-2.md`.
- [x] MP-3 (10 Dec, `MP 3`): the LAN host (`npm run host`: Node, `ws`, the same `sim/`; `src/net/`: protocol, `HostCore`, `RemoteSimulation`), snapshots 10 a second, client mode in `SeaScene` (`?join`); `docs/dev-log-mp-3.md`.
- [x] MP-4 (10 Dec, `MP 4`): the lobby (`?join` opens a panel with the name box and the list of captains; the first one presses START; a running game takes new people at once; NEW SEA), names of people over ships / in the foes list / in H (MP 3b), smooth picture and a 3 times smaller snapshot (D108); `docs/dev-log-mp-4.md`.
- [x] MP-5 review (10 Dec, `MP 5`): the same name takes the place of a dead connection, a host heartbeat, the client reconnects by itself, a retry no longer drops new snapshots, the host survives a bad address and writes a crash line; `docs/dev-log-mp-5.md`.
- [x] MP-6 (10 Dec, `MP 6`): the lobby leader chooses the crew's side (Spanish / French / English navy or pirates, default Spanish), 15 snapshots a second; `docs/dev-log-mp-6.md`.
- [x] VIL 3 (11 Dec, `VIL 3`): the village window after a win (banner, icons, slider back to the ship), your own village visited with few men (F15, F16), bots raid villages and the owner's ships answer the alarm (F18), `AIM:` log lines for F14; the storm by rock-paper-scissors moves to VIL-4, goals in LAN to MP-13 (F17).
- [x] VIL 4 (12 Dec, `VIL 4`): a village storm is fought in up to 4 waves with the boarding's styles (rush > volley > hold > rush), the garrison answers (defenders +15%), withdraw rows survivors back, bots go on or call off by their guess.
- [x] VIL 4b (12 Dec, `VIL 4b`): veterans in the landing party (bonus, losses), APPLY feedback, own village window 60 s, landing hint hidden by the chart.
- [x] MP-15 (13 Dec, `MP 15`): faster upwind (4 / 6 m/s), second pirate haven Cutlass Cove in the NE (MP-16 merged), quay ships leave a free lane to the pier, Ile-a-Vache strait widened, wave plan wait 30 s, GOAL logged once, client logs gzipped; `docs/dev-log-mp-15.md`.
- [x] MP-16 (13 Dec, `MP 16`): village guns, first version: a village that flies a flag has 2-3 light guns that fire at enemies passing within 220 m; `docs/dev-log-mp-16.md`. Next: destroying them, 3 min restore, a storm bonus for the defenders.
- [x] MP-17 (13 Dec, `MP 17`): village guns, part 2: round shot wrecks a gun (3 hits), back after 3 min, working guns add 12% each to the garrison in a storm (`docs/dev-log-mp-17.md`).
- [x] MP-18 (13 Dec, `MP 18`): cannons redrawn (field gun in 16 directions for ports and villages, new guns on the ship pictures and buttons; `docs/dev-log-mp-18.md`).
- [x] MP-18b (14 Dec, `MP 18b`): the left-over third gun picture of a village is hidden.
- [x] MP-19 (14 Dec, `MP 19`): fixes of the 14 Dec test (flag after capture, safe water, peaceful traders, Port Royal quay, port by sea, port counters on U; `docs/dev-log-mp-19.md`).
- [x] E1-1 (14 Dec, `E1-1`): port treasuries and entry fee (`docs/dev-log-e1-1.md`).
- [x] E1-2 (14 Dec, `E1-2`): merchants carry goods and earn for the ports (`docs/dev-log-e1-2.md`).
- [x] E1-2b (14 Dec, `E1-2b`): pirate rule fixed, 2 traders per warship, the port pays escorts, freight x5, richer havens (`docs/dev-log-e1-2b.md`).
- [x] VIL-8 (14 Dec, `VIL-8`): toll posts: villages in the arena, orders to take passage villages, 80 gold toll or gunfire; escorts, plunder price 5, prize 20 min (`docs/dev-log-vil-8.md`).
- [x] VIL-9 (14 Dec, `VIL-9`): escorts leave other merchants and keep an 800 m leash; toll gold in the village chest; garrison at most 60; guns back after 5 min; two Cuba villages (`docs/dev-log-vil-9.md`).
- [x] E1-3 (14 Dec, `E1-3`): the Netherlands only trades (guild purse, port duty); sale duty, insurance, prize money; a broke port loses merchants (`docs/dev-log-e1-3.md`).
- [x] E1-4 (15 Dec, `E1-4`): English Harbour (Antigua) is the second English port, San Juan on the north coast, a canal at Leogane; ports see ships as own / friend / neutral / enemy (dues by class, no powder or hands for an enemy); economy window P; LAN button, `npm run serve`, restart server; the Dutch flags in LAN worlds (`docs/dev-log-e1-4.md`).
- [x] E1-4b (15 Dec, `E1-4b`): after the 15 Dec logs: followers keep their caravan station while an enemy is known, leaders wait for stragglers, one escort per three traders, a follower refused at the leader's port leaves the caravan (4000 voyages in 2 minutes), cargo thrown over only when really hunted and not in port water, merchants like ways against the wind less (`windFactor`), Solo merchants get Dutch flags, help page with pages (keys, gears menu, modes), voyage line in the arena log (`docs/dev-log-e1-4b.md`; parked: `world-ideas-routes-convoys-*`).
- [x] E1-4c (15 Dec, `E1-4c`): after the logs 1526/1625: tow of a stuck bot after 45 s and 60 m from land; the trade wind (the base direction of the wind stays between bearing 20 and 140, `data/wind.json`); the one-server idea parked (`world-ideas-one-server-*`). Details: `docs/dev-log-e1-4c.md`.
- [x] E1-5a (15 Dec, `E1-5a`): the host admin page `/admin` (bots, speed, snapshot, seed, side, new sea, restart, stop; token for other computers), host settings kept in `host-logs/host-settings.json`, one way to start: `npm run serve` / `bash scripts/run-linux.sh host`. Details: `docs/dev-log-e1-5a.md`.
- [x] LS-4 (18 Dec, `LS-4`): treasure maps (captured ship 15%, village 20%, bottle 25%), circle on the chart, the X seen from 150 m, G digs 40 s (chest, ambush, empty hole with a clue map); secret places: smugglers' cove (hull to 60%), sunken galleon (dive once, 400-900), Ice Cove of Acklins (penguins, Santa's lost cargo); goal `findTreasure`; a pirate bot with a map digs. Details: `docs/dev-log-ls-4.md`.
- [x] LS-4b + LS-5 (18 Dec, `LS-5`): a bot no longer shoots a struck merchant (believed flag, white flag seen from level 2); the Ice Cove chest and penguins on the beach, a Wandering Isle of palms out of the Christmas season; whirlpool (pull, swirl, core), the Flying Dutchman at night (omen to follow 90 s for a map / cursed ship worth 700-1000 gold, terror messages, glow), the kraken in the far north (tentacles to shoot, 800 gold shared by damage); bots keep clear. Details: `docs/dev-log-ls-5.md`.
- [x] LS-3b (18 Dec, `LS-3b`): your remarks on LS-3: weather cells live 5-10 min and show on the arena chart; messages stay twice as long; 2 / 3 / 4 lanterns by class, stronger lanterns; harbour lamps and lighthouses burn by themselves (lamp at the top of the tower, poor ports dim or dark, villages none); port and village gunners see by night (a dark ship may pass), shore reach by day and night, weaker garrison at night; lantern button and sky dial. Details: `docs/dev-log-ls-3b.md`.
- [x] LS-3 (17 Dec, `LS-3`): weather: rain and squalls drift down the wind (snow in the north in the season), less sight, damp powder, squall gusts and split sails, waterspouts; bots shorten sail and dodge spouts; rain, snow, spouts and lightning on the screen. Details: `docs/dev-log-ls-3.md`.
- [x] LS-2 (17 Dec, `LS-2`): night and day: 12-minute day, night sight 40% (lit places 90%), lanterns seen far off, bots light or darken, key K / moon icon, night veil, lantern glows, town windows, lighthouse beams, port picture by night; village guns low enough to be hit. Details: `docs/dev-log-ls-2.md`.
- [x] LS-1 (17 Dec, `LS-1`): finds at sea: flotsam (gold, powder), bottles (a letter marks another find on the chart), castaways on beaches (men, old hands); born ahead of the captain, seen by lookouts, bots sail to what they saw; goal `rescue`. Details: `docs/dev-log-ls-1.md`.
- [x] UI-7 (17 Dec, `UI-7`): the port card, second pass: big letters and a visible scroll bar, tabs Port / Services / Trade for the player and a Dev tab (all details, arena / gear switch / code of the day), U and (i) open only a port on the screen, a tap on a town of the chart opens its card in the arena, the (i) button at the bottom on a phone, clearer binoculars. Details: `docs/dev-log-ui-7.md`.
- [x] E2-4 (16 Dec, `E2-4`): bounties: an outlaw (pirate or renegade) who sinks or takes honest merchants gets a price on his head (60 gold each, up to 600); a nation warship that sinks or takes him is paid the price by the nearest port of its flag (with prize money for a sinking); `sim/payouts.ts`, `sim/e24.test.ts`. Details: `docs/dev-log-e2-4.md`.
- [x] UI-6 (16 Dec, `UI-6`): the port card: a framed window (picture of the port made by code, tabs overview / traffic / services / defence / trade / finance, live numbers, closes after 30 s or at X) opened by a tap on the port name or its ring, the (i) button or U; money tabs only in the arena or by a debug switch, the host keeps the money back from battles; the counters under the names are gone from the field.
- [x] E2-3 (16 Dec, `E2-3`): the Crown: money from Europe for sugar and coffee, Crown tax and aid, own warships on the Crown warrant, repair for gold by the price list, player credit, free patch to 30%, fences at havens, HOW page Rules of the world. Details: `docs/dev-log-e2-3.md`.
- [x] E2-2 (16 Dec, `E2-2`): ports option B: Santo Domingo French (Spain 3, France 3, England 2, pirates 2); Phaser in its own build file. Details: `docs/dev-log-e2-2.md`.
- [x] E2-1b (16 Dec, `E2-1b`): traders under full sail, caravan leader at the pace of her slowest follower; host arena time x1-x8 (admin page at once, or a watcher alone). Details: `docs/dev-log-e2-1b.md`.
- [x] E2-1 (16 Dec, `E2-1`): the ports pay: production and upkeep, prizes and cargoes paid from the treasury, own warships kept by the port, poor port weaker. Details: `docs/dev-log-e2-1.md`.
- [x] E1-5c (16 Dec, `E1-5c`): a prize crew works free when the prize grounds again and again; the host log does not repeat STATUS. Details: `docs/dev-log-e1-5c.md`.
- [x] E1-5 (16 Dec, `E1-5`): powder (chain, grape) and new hands are sold by the port for gold by class and flag (repair free, poor ships buy what they can). Details: `docs/dev-log-e1-5.md`.
- [x] E1-5b (15 Dec, `E1-5b`): the host can run a bots-only arena that people only watch (admin Mode battle / arena, watchers without ship or orders, host clock). Details: `docs/dev-log-e1-5b.md`.
- [x] E1-4d (15 Dec, `E1-4d`): the trade wind retuned after the 18:51 logs (sector 45 +- 90 degrees, `upwindWeight` 0.7: east / west traffic even again, economy back to 11-13 voyages an hour); escorts checked in two 3-hour arenas. Details: `docs/dev-log-e1-4d.md`.
- [x] MP-14 (12 Dec, `MP 14`): fixes from the 13b test: villages 1000 m from ports (21 left), pirate villages by the haven, village news on the screen, ship card icon + live in port + guns, call for help (C), solid quay ships (2 / 3 / 4 by port size); `docs/dev-log-mp-14.md`.
- [x] MP-13b (12 Dec, `MP 13b`): the autopilot stays on with an enemy in sight, sails 25% slower (F13); `docs/dev-log-mp-13b.md`.
- [x] MP-13 (12 Dec, `MP 13`): goals for every captain of a LAN game kept by the host (Solo kinds + take villages), `GOAL REACHED!` message with the points table of people and bots to all (10 s or X), next goal after 20 s; `docs/dev-log-mp-13.md`.
- [x] VIL 5 (12 Dec, `VIL 5`): the storm picture (bigger, from above, boats, defenders, barricades, guns, landing, smoke, flag at the end).
- [x] VIL 2 (11 Dec, `VIL 2`): MP-12b (arena / Solo from a LAN page open in a new tab, F12; same-flag bots are friends), VIL-1 (villages in the rules: land, storm in one wave, withdraw with a fee, garrison, treasury, side knowledge), VIL-2 (village screen, landing rings, chart huts); `docs/dev-log-vil-2.md`, `world-ideas-villages-en.md`. Next: MP-13 goals (with villages).
- [x] MP-12 (11 Dec, `MP 12`): winning points of a sinking shared by contribution (hull + sails + crew, last-ball bonus 15%), no gold, capture = 1 point, bots share; `docs/dev-log-mp-12.md`. Next: MP-13 goals in multiplayer + table + message to all.
- [x] MP-11 (11 Dec, `MP 11`): bots look before they fire: a friend (bot or human) on the line of fire holds the shot back unless the bot is bold and careless; log lines HOLDS FIRE / FIRES THROUGH / FRIENDLY FIRE; `docs/dev-log-mp-11.md`. Next by the developer's decisions: MP-12 winning points by contribution, MP-13 goals in multiplayer with a message to everybody (`world-ideas-battle-credit-en.md`).
- [x] MP-10 (11 Dec, `MP 10`): a prize in a plunder window cannot be boarded by anybody else (F9: a friendly bot took a human's prize in LAN), the logs page is light with session start dates and saves `csgp-all-date.txt` / `csgp-NAME-date.txt`, the LAN menu folds after 10 s, the host removes logs older than 5 days (`--keep-days`); `docs/dev-log-mp-10.md`.
- [x] MP-9 (11 Dec, `MP 9`): the logs of all browsers on one page of the host (`/logs`, `/logs/all`), clients post their log every minute / when hidden / by a button, a small LAN menu (LOGS, SEND MY LOG NOW, NEW SEA = F5); `docs/dev-log-mp-9.md`.
- [x] MP-8 (10 Dec, `MP 8`): LAN snapshots as patches (1.5 KB instead of 11 KB), 30 a second, dead reckoning for a late packet, a slow picture delay, host warm-up (F3), the full splash with the name in the lobby; `docs/dev-log-mp-8.md`.
- [x] MP-7 (10 Dec, `MP 7`): ship speed in a LAN game x1.5 (`net.json speedScale`, host `--speed`), the lobby on the splash sunset sea; `docs/dev-log-mp-7.md`.
- [ ] MP-5b test round with host and client logs (the developer's test with several devices).
- **Done when:** 2-3 people play one Solo sea from different devices for 20 minutes and both logs read cleanly.

#### M5 — World and ports (5 weeks; 6 with both sides)
- [ ] The map itself comes in M3b (D48); here: port details and the tactical view.
- [ ] 6 ports (fewer port types: no admiralty screen in Stage 1); harbour zones; minimap; tactical view with icons.
- [ ] Port screen: market, shipyard, tavern, armory, admiralty or council.
- [ ] Game clock; port stocks, production, consumption and off-map imports; per-unit prices with a spread (D31); cargo.
- [ ] **Hull fouling and cargo weight (your idea, 15 Nov):** the bottom fouls with weeds and barnacles over game days (up to about 10% slower); careening or the shipyard in port cleans it; a full hold makes a ship slower.
- [ ] **Damage on the ship picture (your test, 18 Nov):** torn sails and a battered hull drawn as extra frames by `render_ship.py` (2–3 levels); chosen by sail and hull share.
- [ ] **Island placement (your test, 18 Nov):** small islands at random places from the seed, large ones moved a little; checks: open water around ports, no blocked passages, every place reachable.
- [ ] Bot spawner; merchants that carry real goods; pirate bots that keep their loot; time acceleration and pause.
- [ ] Headless economy run over 1,000 game days and `tools/plot_economy.py`; no route gives endless profit.
- **Done when:** the full loop works: sail, fight, loot, sell, repair, recruit.

#### M6 — Captain, score and saves (3 weeks)
- [ ] Experience, levels, 3 skills connected to the formulas; captain screen.
- [ ] Score as net gold gained (D30) and a statistics screen.
- [ ] Save in port, autosave, suspend at sea (D30), export and import; main menu with Continue.
- [ ] Difficulty setting.
- **Done when:** you close the browser, return the next day and continue. **→ Release R3 "Campaign".**

**Fun check 2 (after R3, before M7).** Play two campaign sessions of about 45 minutes each.

| Criterion | Pass |
|---|---|
| Time between interesting moments | Usually under 4 real minutes (with time acceleration) |
| Trade | At least one real decision per session (which route, what to carry); no exploit found |
| Waiting | Never more than 2 minutes with nothing to decide |
| Progress | You end each session with something better: gold, a skill point, a bigger ship |

Your notes decide **which R4 parts we build**: only those that fix a boring moment you actually had. Provisions are built only if they create decisions, not chores.

#### M7 — Living sea (4 weeks)
- [ ] Scope set by fun check 2; the list below is the maximum.
- [ ] Provisions: daily use, purchase in the tavern, effects at zero; fishing.
- [ ] Contract system; Bounty and Treasure map contracts; tavern rumours; contract list in the HUD.
- [ ] Sea events: wreckage, castaways, merchant under attack, derelict.
- [ ] Outlaw rule (pirate player).
- **You learn:** data-driven design: new content as data, not as new code.
- **Done when:** in one session you take a contract, follow a rumour, find the target and return with the reward. **→ Release R4 "Living Sea".**

#### M8 — Art, sound and polish (7 weeks)
- [ ] Final art replaces the placeholders: 4 ship sheets (16 or 32 directions per D33, 3 sail states), tiles, island objects, effects (see the art guide).
- [ ] Water animation, wake, smoke, splinters; sounds and music.
- [ ] Final touch controls with assisted aim; settings menu.
- [ ] iOS details: audio unlock on the first tap, safe areas, the installed web app without browser bars.
- [ ] Balance pass; performance check on iPad and iPhone.
- [ ] Installable web app (add to the home screen).
- **Done when:** a friend can play for 30 minutes without your help. **→ Release R5 "Web Alpha".**

#### M9 — Python backend (4 weeks)
- [ ] FastAPI project; SQLite with SQLModel; register and login.
- [ ] Saves API and leaderboard API; pytest tests.
- [ ] Client connection; deployment with HTTPS.
- [ ] Privacy: collect the minimum (user name and password; no email unless needed). Before opening accounts to the public, check the Canadian privacy rules (PIPEDA and, for users in Quebec, Law 25). This is a reminder, not legal advice.
- **Done when:** you log in on the PC and continue the same campaign on the iPad. **→ Release R6 "Online".**

#### M10 — iOS app (3 weeks)
- [ ] Capacitor project; Xcode build on the MacBook; app icon and splash screen.
- [ ] Test on the iPhone and iPad; TestFlight.
- [ ] Check the App Store review guidelines (minimum functionality, guideline 4.2) before submitting.
- **Done when:** the app is installed from TestFlight. **→ Release R7 "iOS".**

### 6.3 Rules that keep the project on track

1. Do not start a milestone until the previous one is playable.
2. A new idea goes to the parking lot (section 3).
3. Placeholder art until R4. Draw the final ships only after the fights are fun.
4. If a milestone takes twice its estimate, we cut scope instead of extending it.
5. Every new idea gets a small first version and a release. It never enters a milestone that has already started.
6. **Log your hours** in the dev log after each session; we recompute the dates after each release (D36).
7. **One source of truth:** this plan. Section 4.0 holds the key constants; the project summary and the art guide copy them.

**What we cut first if time is short:** sea events, fishing, the outlaw rule, prize crews (keep "take ship" and "sink"), the neutral port, the mixed rig, the difficulty setting, the tactical view.

### 6.4 After Stage 1

- **Stage 2, suggested order:** Spain and France with full reputation → more contract types (person hunt, lost ship, ghost ship, hidden island) → merchant guilds that hire pirates → weather, seasons, day and night → crew morale, rum and fresh water → fleets and prize ships → buying ships → playable merchant → new maps.
- **A warning about the economy.** A full trading simulation with guilds and seasons is the most common place where solo projects stall. The Stage 1 stock model already gives purposeful trade. Guilds and seasons are added one at a time, and each must show a visible effect for the player before the next begins.
- **Stage 3, multiplayer:** the server must run the simulation. Option A: a small Node.js match server runs the same `sim/` code, and Python keeps accounts and saves. Option B: port `sim/` to Python. We decide after R7.

### 6.5 Review of 22 Nov 2026: plan, code, progress

**Progress.** R1 was planned for mid January 2027 and came on 15 Nov 2026. M2b and M3 (planned with M4 for early March 2027) were done by 20 Nov, and M4b steps 1–3 by 22 Nov. In 11 days the project covered about four months of the planned weeks. The weeks in 6.1 were estimated for code written by hand at 8–10 hours a week. With the assistant writing the larger parts, the limit is now your testing time and our reviews, not writing code. Now: 486 tests in 65 files, about 10,500 lines in `sim/`.

**What the dates mean now.** Keep the order of the milestones and their "Done when" criteria. Read the effort column as a number of test rounds rather than calendar weeks. Recompute the dates at R2 (D36).

**Plan corrections made in this review.**
- O7 closed: the arena logs are files in `arena-logs/` (D46, done in M3 step 6). O6 closed: M3b comes after M4b and before M4 (your choice, 20 Nov).
- M4b: "detail by distance" and "nations" were already done in M3 (D57, D47) and are now honest on the screen (step 3, D68): marked done. The headless tests "no attack on what it cannot see / a search at the last place / the same seed gives the same lists" exist (`perception.test.ts`, `perceptionBots.test.ts`, `review22.test.ts`): marked done.
- Order after M3: **M4b → M3b → M4 → Squadrons**. R2 "Skirmish" = M3, M4b, M3b, M4; Squadrons before M5.

**Code review: what is good.** The six architecture rules hold: no Phaser in `sim/` or `view/`, no `Math.random` in `sim/`, no `any`, no enums, `tsc` strict clean, numbers in JSON. The simulation is deterministic (tested). The headless arena runs 60 game minutes in about 30 s.

**Problems found and fixed (D69, version `M4b 3r`).**
1. **Bug:** a bot that reached the last known place of a lost enemy circled the empty spot until the contact was forgotten (up to 60 s; in a test 21 s within 80 m of it). Now, within `searchArriveM` (80 m) and with nobody in view, the bot drops the contact (`forgetContact`) and sails on.
2. **Inconsistency in the sight ranges:** tall masts multiplied every range, also the flag and the deck. A frigate saw another frigate's crew at 364 m and its flag at 729 m, while the screen uses a fixed 200 / 400 m (D68). The factor for two tall ships (1.82) was also cut off unevenly by the 1,350 m limit. Now the masts help only levels 1–2 (over the horizon), and the factor for both ships together is at most 1.35 (`levelForMasts`).
3. **Tests too slow for a slow machine** (Brainbox, default 5 s): a global `testTimeout` of 20 s in `vite.config.ts`.
4. **Rule 6:** five functions in `sim/` had no test (`nationFor`, `isPirate`, `seamanshipSpeed`, `terrainFor`, `nearMiss`): now in `review22.test.ts`.
5. **Small:** in `SeaScene` the chart's "in sight" rule searched the ship list three times per ship in every frame: now one lookup table.

**Known problems not fixed now, and where they go.**
- **Groundings:** 14–24 an hour with 10 bots, depending on the run (seed 5150: 24 after the review, 14 at step 2). They are mostly traders and ships heading for a port, at Dead Man's Key, Turtle Island and the East reef. They are short (the ship works free within 30 s) and give no warnings. → M3b (new map, navigation grid).
- **Screen:** cannon smoke and balls of a ship you cannot see are still drawn; the hull bar of a ship 200–450 m away shows the true hull (bots know it only within 200 m). → M4b steps 4–5 (a shot reveals the shooter).
- **Small leaks of truth to the bots:** the "pack" weight counts the hunters of a target from the world, and `believedShip` copies the real `team`. Harmless now (in the arena every ship is its own team). → Squadrons.
- A wreck behind an island is still drawn within 1,350 m. Minor.
- `bot.ts` has 1,292 lines. Split it into `bot/` modules (chase, trade and cruise, port, ram) after M4b, with no change in behaviour (the headless arena must give the same log for the same seed).
- **Balance:** the frigate wins most (12 of 29 wins in the review run); caravels rarely win. → a balance pass before R2.
- The plan and the dev log in the Project were older than the copies in the repository (the English plan there was of 18 Nov). The repository copies are the source of truth. With this review the English plan and the summary are written to the Project; the Russian plan and the dev logs come with the commit.

---

## 7. How we work together

- **One milestone at a time.** Each session starts from the milestone checklist.
- **Mix mode:** I write the larger pieces as complete, runnable files and explain each new concept first. You write small parts (data files, HUD elements, Python tools) and tune the numbers.
- **Small steps.** After each step you run the game and see a change.
- **Every formula in `sim/` gets a test.**
- **Commit to Git after every working step.**
- **Language:** we talk in Russian or English; the plan and the dev log exist in both languages and are updated together.
- **Other AI tools:** give them `project-summary.md` as context.

---

## 8. Risks

| Risk | Level | What we do |
|---|---|---|
| Scope grows | High | Parking lot, cut list (6.3), one milestone at a time |
| The new map delays boarding (M4) | Medium | M3b keeps a small first version; the mask tool does most of the work; boarding rules do not depend on the map |
| The schedule is optimistic | High | Likely dates (6.1), hours logged per session, recompute after each release (D36) |
| The view is smaller than the fight | High → Medium | World scale and combat camera (D26); scale test in M1 step 2 |
| Combat is not fun | Medium | Combat targets and hit table (D28), juice in M2, fun check 1 with criteria |
| Aiming is hard to read | Medium | Landing marker, visible splashes, edge markers, combat camera |
| Art takes too long | High | Placeholders until R4; 16 directions; a full-day art spike; rendering by script |
| Pixel art looks uneven on phones | Medium | Integer pixel scaling (D27); whole zoom steps only |
| Economy exploits or collapse | Medium | Per-unit prices, spread, imports (D31); 1,000-day headless run |
| The English side has little to do | Medium | Pirate only in Stage 1 (D29) |
| Bots get stuck when tacking | Medium | Hysteresis and cooldown; headless bot scenarios (M3). 22 Nov: short groundings 14–24 an hour remain (6.5) → M3b navigation grid |
| The map takes weeks to paint | Medium | Mask plus `tools/build_map.py` (M5) |
| Phaser 4 is new; AI tools suggest Phaser 3 code | Medium | Exact version pinned; notes in 5.9 and in the summary (D32) |
| Results differ slightly between Chrome and Safari | Low | Saves hold the full state; tests with tolerances (D23) |
| Safari and touch problems | Medium | Test on the iPhone and the iPad in every milestone |
| Motivation over about 10 months | Medium | A playable release every 4–8 weeks; fun checks |
| The living world grows without limit | High | Fun check 2 sets the R4 scope; the economy warning in 6.4 |
| Leaderboard cheating | Low | Accepted for a hobby game; solved with a server simulation in Stage 3 |
| Privacy rules for accounts | Low | Minimum data; check before accounts go public (M9) |

---

## 9. Open decisions

One decision is open (O1). O2, O3 and O4 were closed on 13 Nov, O5 on 17 Nov, O6 and O7 on 22 Nov (review, 6.5).

| # | Question | Recommended default | Alternative | Decide by |
|---|---|---|---|---|
| **O1** | When is the Python backend built? (D15) | After the web alpha (M9) | Right after the campaign (R3); R4 and R5 move about 3 weeks later | Before M7 |
| **O2** | Which side does the player take in Stage 1? (D29 against D8) | **Pirate only.** The English captain becomes the first Stage 2 role, together with Spain | Keep both sides (D8). Pirate bots that keep their loot (4.11) and Admiralty bounties give the English captain an income; M5 takes about 1 week longer | **Closed 13 Nov: Pirate only (D29)** |
| **O3** | World scale and display (D26, D27) | Game metres with 1 px/m at zoom ×1; whole zoom steps; logical height about 360 (computer) and 240 (phone) with integer scaling | Keep 2 px/m and real ship sizes, shorten the gun range to about 120 m and rely on the combat camera | **Closed 13 Nov: scale test (D26, D27)** |
| **O4** | Score and saving (D30 against D9) | Net gold gained; save in port, suspend at sea | Keep "gold earned" and saving anywhere, and accept that the score can be inflated | **Closed 13 Nov: accepted (D30)** |
| **O5** | Length of a game day (world ideas, 17 Nov) | 16 real minutes | 12 or 24 minutes | **Closed 17 Nov: 12 minutes (D42)** |
| **O6** | When does the Caribbean map come? (D48) | **M3b**, right after M3 and before boarding (M4) | Keep it in M5 with ports and trade | **Closed 22 Nov: M3b after M4b, before M4** |
| **O7** | Where does the headless arena keep its logs? (D46) | Files on the machine that runs it (`arena-logs/`), listed on a small web page | SQLite now (it comes with the backend in M9 anyway) | **Closed 22 Nov: files in `arena-logs/` (D46)** |

O2 and O4 change no code yet: the side matters only from M5, the score and saves only from M6.

Closed earlier: side in Stage 1 (D29, 13 Nov), score and saving (D30, 13 Nov), aiming (D16), client language TypeScript (D17), art style (D18), Living Sea as its own release (D19), Apple Developer Program at M10 (D21).

---

## Appendix A — Sailing terms

| Term | Meaning |
|---|---|
| Port / starboard | Left / right side of the ship, looking forward |
| Broadside | All guns of one side firing |
| Beam | The direction at a right angle to the hull |
| Heading | The direction the bow points |
| Tack | Turn the bow through the wind; sail a zigzag upwind |
| In irons | Stopped, with the bow pointing into the wind |
| No-go zone | The angles near the wind where a ship cannot sail |
| Rig | The sail arrangement: fore-and-aft, square or mixed |
| Strike the colours | Lower the flag: surrender |
| Prize | A captured ship |
| Round / chain / grape shot | Ball / two halves on a chain / a bag of small balls |

## Appendix B — Change history

### v0.8 (5 Dec 2026) — M3c, M4 and M4d folded in

| Change | Section |
|---|---|
| Status brought to `M4d 8`; plan-update-3ac and plan-update-m4 folded in (those files can be deleted) | top, 2, 4.7, 6.2 |
| D86 built; new D90-D101 (port arrival, port layout, surrender, boarding, after capture, no strike key, boarding parties idea, sides M4c, M4d, Solo goals idea, auction, mercy and bounty idea) | 2 |
| 4.7: as built in M4 | 4.7 |
| M3c and M4 checklists closed except the 4 h arena; new milestone M4d | 6.2 |
| Audit of 3-4 Dec (`audit-2026-12-03-04-ru.md`) and its fixes (M4d-8) | 6.2 |

### v0.7 (18 Nov 2026) — decisions from the M3 tests, a shorter plan

| Change | Section |
|---|---|
| 19 Nov (late): D55 (crew spirit, traders), D56 (the land stops balls), D57 (a battle against bots) | 2 |
| 19 Nov (night): D58 (bow chasers), D59 (pause and END GAME), D60 (bot skills); step 7c done | 2, 8 |
| 20 Nov: D61 (wrecks fade and leave the screen; solo speed × 1.15); step 7c2 done | 2, 8 |
| 20 Nov (afternoon): D62 (chaser bars, 10 bots, safe water 255 m, wheel look-out, version, phone layout); step 7e done | 2, 8 |
| 20 Nov (later): D63 (chasers by hand, arena table, arena size); D64 proposed (survivors join the winner, M4) | 2, 8 |
| 20 Nov (evening): D65 (camera in the middle, smoke and port fire, Space, the inlet); **M3 closed** (review in the dev log) | 2, 8 |
| 20 Nov (night): D66 (what a ship sees; M4b step 1 done) | 2, 8 |
| 20 Nov (night, later): D67 (bots act on their contacts; M4b step 2 done) | 2, 8 |
| 22 Nov: D68 (the screen shows only what your ship knows; M4b step 3 done) | 2, 8 |
| 22 Nov (later): D69 (review of plan and code, 6.5; O6, O7 closed) | 2, 6, 9 |
| 22 Nov (night): D70 (arena: what the watched bot sees; sight lines in the log); M4b step 4 done | 2, 8 |
| 22 Nov (night, later): D71 (fog for the rules, gunfire gives the shooter away, rough hull); M4b step 5a done | 2, 6.2 |
| 23 Nov: D72 (rams, shore guns' eyes, helm; M4b step 5c done); D73 (your route and autopilot, first step of M3b) | 2, 6.2 |
| 23 Nov (evening): D74 (blocked-port memory), D75 (foes list, spread start, arena tag; M4b step 5d done) | 2, 6.2 |
| 24 Nov: D73 built (autopilot, ahead of 5b); D76 (bosun, a pirate in every battle); D77 built (a goal in Solo, M3b 2; black sails only for renegades confirmed); D78 (sail colours, with 5b-2) | 2, 6.2 |
| 24 Nov (night): M3b step 1b: DONE closes the chart, route points can be moved, phone buttons by your mock-up, arena results in two columns | 8 |
| 25 Nov: D79 (default routes, M4b step 5b-1 done); M3b step 2b (big chart buttons on touch screens) | 2, 6.2 |
| 25 Nov (afternoon): D80 (Solo test aids: time x2 / x4, autopilot sails, "bots hunt me" test switch; M4b step 5b-2a built); D81 (sweeps, idea); 5b-2 stays: renegades, false flags, sail colours | 2, 6.2 |
| 25 Nov (night): D82 (renegades and false flags built, M4b step 5b-2b); sail colours (D78) next | 2, 6.2 |
| 26 Nov: D78 built (sail colours, step 5b-3); M3b "Caribbean Sea" next | 2, 6.2 |
| 27 Nov - 2 Dec: D83-D86 restored (the map, lifeboats, port life, pirate haven; ideas stay proposed); D87 (M3c), D88 (harbour shape rule), D89 (rule of the map); M3b closed (3b-3o), M3c step 1 built (3p, 3q) | 2, 6.2 |
| 19 Nov (evening): D52 (fluyt and caravel), D53 (sailing crew), D54 (M3 steps 7a–7d, M4b before M4, a "Squadrons" milestone) | 2 |
| New decisions D43 (camera circle, spyglass centred), D44 (collisions and ramming v2), D45 (bot seamanship), D46 (headless arena), D47 (the arena observer sees everything), D48 (a Caribbean map in M3b); on 19 Nov D49 (ways round the land, harbour boats), D50 (lead aiming, rammers), D51 (WANTED, 3–5 bots) | 2 |
| Status, key constants and the ship table brought up to date (D38, D39, sails) | top, 4.0, 4.10 |
| Camera: no slide toward the enemy | 4.1 |
| New 4.7b: collisions and ramming | 4.7b |
| Bots: what M3 built, seamanship part 2 | 4.11 |
| Headless arena in the tools; `build_map.py` moves to M3b | 5.6 |
| M2b and M3 checklists shortened (details in the dev log); M3 step 6; new milestone M3b | 6.2 |
| New risk (the map delays boarding); open decisions O6, O7 | 8, 9 |

### v0.6 (13 Nov 2026) — response to the external review of v0.5

| Review finding | Our response | Section |
|---|---|---|
| The view (320 × 180 m) is smaller than the gun range (250 m); D25 contradicts 4.1 | **Agreed; critical.** World scale in game metres, 1 px/m at ×1, max range about 200 m, combat camera, edge markers; the M1 scale test decides (O3). D25 zoom steps replaced | 4.0, 4.1, 4.4, D26, M1 |
| Pixel art shimmers at ×1.5 | **Agreed.** Whole zoom steps; integer pixel scaling with a logical height per device. This also fixes the non-whole canvas scaling, which the review did not mention | D27 |
| Two sprite sizes (LODs) | **Partly.** Zoom-in reuses the same sprite at a whole step; the zoomed-out view uses icons, so a second sprite size is not needed | D26 |
| 16 directions instead of 32; art spike a full day | **Agreed.** The spike compares 16, 16 plus rotation, and 32 | D33, M2 |
| The timeline is optimistic (45–55 weeks) | **Agreed in direction.** New estimate about 44 weeks (range 38–55) after cuts; hours logged; recompute after each release | 6, 6.1, D36 |
| The English captain has no targets | **Agreed.** Decided: Pirate only in Stage 1 (D29). For either option, pirate bots now keep their loot | D29, 4.11, 9 |
| Combat has no tuning targets; 10–25% hits per ball | **Confirmed by our own simulation** (0.9 hits per salvo at 150 m with v0.5 sizes). We also found that doubling ship size doubles the hit rate, so σ is tuned after the scale test | 4.4, D28 |
| Score and economy exploits | **Agreed.** Net gold score and suspend save at sea (D30); per-unit prices, spread, imports (D31) | 4.9, 4.12, 4.13 |
| 1,000-day economy simulation in Python | **Changed:** the run uses the real TypeScript `sim/` code, so there is no second copy of the rules to drift apart; Python reads and plots the CSV | 4.9, 5.6 |
| Determinism across browser engines | **Agreed.** D23 wording corrected; saves hold the full state | D23, 4.13 |
| Off-screen contacts | **Agreed.** Edge markers, sighting range 1,500 m | 4.1, 4.15 |
| Swept hit test | **Agreed** | 4.4, M2 |
| Bot tacking | **Agreed.** Hysteresis, cooldown, headless scenarios | 4.11, M3 |
| Map painting workload | **Agreed.** Mask plus `build_map.py`, reused for the navigation grid | 5.6, M5 |
| Too many touch controls | **Agreed.** Assisted aim option in M8 | 4.14, M8 |
| Provisions may become a chore | **Agreed.** Fun check 2 sets the R4 scope | M6, M7 |
| Phaser 4 is new; pin the version | **Agreed.** 4.2.1 was npm's `latest` version when we installed it (12 Nov 2026); now pinned exactly | D32, 5.4, 5.9 |
| iOS: audio unlock, safe areas, no fullscreen API, App Store review | **Agreed** | 5.9, M8, M10 |
| Privacy law for accounts | **Agreed,** as a reminder in M9 | M9 |
| No early sound or "juice" | **Agreed.** Placeholder sound, flash and shake in M2 | 4.15, M2 |
| Documents drift; three angle systems; fun-check criteria | **Agreed.** Section 4.0 as the single source; `sim/angles.ts` with unit names; written criteria | 4.0, 5.5, D34, D35 |
| *Our own findings* | The 4.3 formulas differ from the M1 step 1 code (noted; step 3 aligns them). Section 7 still said we talk in English (fixed). 5.3 showed a `tests/` folder, but unit tests sit next to the code (fixed). M1 gains one step (the scale test): not a new idea, but the "scale feels wrong" risk that the plan already assigned to M1 | 4.3, 5.3, 7, M1 |

### v0.5 (12 Nov 2026)

| Change | Section |
|---|---|
| New decisions D22 (manual project setup), D23 (fixed step with interpolation and command queue), D24 (temporary touch buttons), D25 (zoom scale and large phone HUD) | 2 |
| Controls: current test version described | 4.14 |
| HUD: separate phone layout | 4.15 |
| Repository: list of real files at the end of M1 step 1c | 5.3 |
| Backend Python version: 3.12–3.13 chosen with uv | 5.4 |
| TypeScript project settings (rule 7); new section 5.9 Phaser 4 notes | 5.8, 5.9 |
| M0 marked done; M1 split into steps with progress | 6.2 |
| New companion document: `dev-log-en.md` (problems and fixes) | top |

### v0.4 (12 Nov 2026)

| Change | Section |
|---|---|
| Client language is **TypeScript** with gentle rules (D17); new section 5.8; M0 checks the type setup | 2, 5.4, 5.8, 6.2 |
| Art style confirmed: pixel look at 640 × 360 (D18) | 2 |
| "Living Sea" confirmed as its own release R4 (D19) | 2 |
| Apple Developer Program at M10 (D21) | 2 |
| Open decisions reduced to one (O1: backend order) | 9 |

### v0.3 (12 Nov 2026)

| Change | Section |
|---|---|
| Your new ideas staged into small first versions and later versions | 3.3 |
| New release R4 "Living Sea": provisions, fishing, contracts, sea events, outlaw rule | 4.16, 6 |
| Shooting keeps a share of luck: salvo error, gun error, gun wear, marker ellipse | 4.4 |
| Trade with a purpose: port stocks, merchants carrying real goods | 4.9 |
| Bot variety: skill tiers, armed merchantman, navy sloop-of-war | 4.10, 4.11 |
| Art path to a 3D look with pre-rendered sprites; art spike in M2 | 2 (D18), art guide |
| Aiming decision closed (D16); new open decisions O4 and O5 | 2, 9 |
| Stage 1 length: about 30 weeks (was 27) | 6.1 |

### v0.2 (12 Nov 2026)

**From your answers**

| Change | Section |
|---|---|
| Title is Naval-Battles | 1, 5.3 |
| Captured ships can become your ship | 4.7 |
| Ship-loss rule fixed: 50% of gold, restart in a sloop | 4.8 |
| A first playable release in 6 weeks; roadmap regrouped into 6 releases | 6 |
| Backend moved after the web alpha | 6 |
| Mix work style; hardware noted | 2, 7 |

**Adopted from the web draft "Sails & Powder"**

| Idea | Section |
|---|---|
| Time acceleration and pause | 4.1 |
| Trade wind as the default wind | 4.2 |
| Different polars per rig | 4.3 |
| Hull and rigging hit zones | 4.4 |
| Surrender at low crew; destroyed sails allow boarding but the crew fights | 4.7 |
| Bots use the same commands as the player; plain-data world state | 4.11, 5.2 |
| lil-gui tuning panel | 5.4 |
| Python helper scripts from the first weeks | 5.6 |
| Save export and import; installable web app before Capacitor | 4.13, 5.4 |
| Early "first duel" fun check | 6.2 |

**Not adopted from the web draft**

| Idea | Reason |
|---|---|
| Three.js and a tilted 3D camera | You confirmed Phaser 4 and top-down |
| Spain as the enemy, 1700–1725 | You confirmed England + pirates, 1650–1720 |
| Ship morale value, three boarding rounds, air drag | Simpler first; on the Stage 2 list |
| Treasure galleon | Arrives with Spain in Stage 2 |
| Automatic gun elevation | Closed in v0.3: manual elevation (D16) |

**Fixes found in the review**

| Problem in v0.1 | Fix |
|---|---|
| Gun range (500 m) was larger than the screen (320 m) | Range about 250 m; tactical zoom |
| The merchantman had 14 guns per side | 3 guns per side: a fair first target |
| Crossing the map took too long | Smaller map; time acceleration |
| One polar for all ships | Three rig types |
