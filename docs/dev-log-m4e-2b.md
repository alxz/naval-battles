# Dev log — M4e-2b: audit after the developer's test (5 Dec 2026, version `M4e 2b`)

## What the developer found (test of `M4e 2`, log `naval-battle-log-2026-12-05-1701.txt`)
1. ARENA started without asking for the code.
2. The gear (tuning panel) is open in Solo; it must ask for the code of the day too, and stay open until the page is reloaded.
3. A boarding in Solo looks the same as before: no new screen, everything on AUTO.
4. On a phone the fire buttons are hidden while no enemy is near, and a tap on the sea does not fire either: shooting at will must be possible.

## Causes and fixes
1. **Arena code.** By my own rule the dev build (`npm run dev`) needed no code, and the developer tests in the dev build. Now every build asks (only the headless arena never comes to the title). The unlock lives in memory (`view/devUnlock.ts`), not in `localStorage` per day: a reload asks again.
2. **Gear lock.** While locked, the panel starts closed on every device (the PC too) and a click on the gear opens a small page dialog `CODE OF THE DAY` (`scenes/CodeDialog.ts`, three tries); Solo stands still while it is open. One right code (here or on the title's ARENA) opens both until the page is reloaded. The test build for testers still has no panel at all.
3. **No new boarding screen.** As planned, the screen is the next step, M4e-3; until then the player's boardings run on AUTO with the new rules. The log shows them: `WAVE 1 ... ropes cut 2`, `PARTED`. The bar still said `1/6` (the old rounds): now `WAVE n/4`.
   **The audit of the rules found three real faults**, measured with 400 boardings per pair of crews:
   - A sloop with 60 men never took a caravel with 45 (0 of 400); equal crews were always thrown back; a frigate with 180 men against a brigantine with 90 was thrown back 9 times in 10. The arena shares looked right only because most arena grapples are lopsided.
   - Causes: after a breakthrough the boarders fought the whole crew, reserve included; even with the decks taken a capture needed a surrender roll (a caravel almost never strikes, class factor 0.35); "half the boarders lost" threw the attacker back even when he was winning the exchange; small crews threw only 2 ropes (one per 6 boarders), so two cutters parted the ships in the first wave (the developer's sloop: 33 men against 27, parted after wave 1).
   - Fixes (numbers in `boarding.json` `wave`): one rope per 4 boarders (`boardersPerRope`), 8 men cross per rope, at most 12 ropes; on the decks the boarders meet line 2, the remnants, snipers, cutters and half the reserve (`deckReserve` 0.5); decks taken and fewer than 1.6 x the boarders left below = ship taken (`decksCaptureRatio`); after the 4th wave a defender outnumbered 1.6 to 1 gives up; repelled by losses only while losing the exchange (`repelLossShare` 0.6 of the committed men); a wider roll 0.65-1.35; no own-deck bonus in a wave (`defenderBonus` 1.0); a line breaks at 40%.
   - **Bug:** after a paid ransom the same step still fought one more wave (men lost, sometimes a capture after the ransom). Fixed; a test checks that no wave follows the end of a boarding.
   - Result (`sim/boardingCalibration.test.ts`, bot planner on both sides): equal crews about 15% captured, sloop 33 v caravel 27 about 30%, sloop 60 v caravel 45 86%, brigantine 90 v sloop 32 98%, frigate 180 v brigantine 90 92%, sloop 60 v brigantine 90 0%.
   - Arena 90 min, seeds 5150 / 777: 0 warnings; contested grapples captured 84% / 92%, repelled 12% / 8%. Above the old 55-70% target, because bots grapple at a median of 2-3 to 1; the summary line now prints that median, and the odds by strength are checked by the calibration test instead of the arena share.
4. **Fire at will on a phone.** A double tap on the open sea (not on a ship, the chart or the HUD) shows the fire buttons for 10 s; while they show, the next double tap fires the side toward the tap, aimed at that distance (at most the longest shot); after the salvo the guns go back to the hand-set angle (as the double tap on a ship). A ship coming near keeps the buttons as before. The computer is unchanged (keys Q / E / Space).

## Checks
925 tests (calibration, the ransom bug, the lock, the sea tap, the summary median); `npm run build`, `build:test`; headless Chrome: ARENA asks for the code, the gear asks and opens after the right code, on a phone 844 x 390 the first sea double tap shows L / B / R, the second fires, the buttons fade after 10 s; arenas 90 min x 2 seeds, 0 warnings.

## Next
M4e-3: the attacker's boarding screen (sliders, the game's sprites half turned away, flags and officers).
