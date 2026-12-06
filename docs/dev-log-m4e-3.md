# Dev log — M4e-3: the boarding screen (attacker) and the lifeboat fixes (5 Dec 2026, version `M4e 3`)

## What the developer asked
After the test of `M4e 2b` (log `naval-battle-log-2026-12-05-1750.txt`): "I could not pick up the boat after sinking the sloop: is that normal?" Answer: by the rules yes (centre of the ship within 30 m, at most 6 m/s, 120 s), but nothing on the screen said so. The developer approved the four fixes, asked to go straight on with M4e-3 (the full boarding screen) and to take the best decision myself on any open question.

## Lifeboats and the BOARD button
- **Pickup by the hull:** a ship takes the men when its hull is within `lifeboat.pickupGapM` 15 m of the boat (as near as a boarding) or its centre within 30 m (the old rule), at most 6 m/s, with room aboard (`sim/lifeboat.ts` `boatGap`, `canPickUp`).
- **Hint near a boat** (within 80 m of the hull): `SLOW DOWN: LIFEBOAT 5 MEN 37 S`, `LIFEBOAT 5 MEN: ALONGSIDE 37 S`, `LIFEBOAT: NO ROOM ABOARD` (`view/boardingUi.ts` `boatHint`; the BOARD hint goes first when both apply).
- **Lost boat:** event `lifeboatLost`, log line `LIFEBOAT LOST: nobody took the 5 men of ... in time`.
- **BOARD warns** `(FEW MEN!)` when your crew is below 1.4 x the repel line (25% of the full crew): such a boarding is thrown back after the first wave. Your log of 17:50 had one (about 20 men after the prize crew left).

## M4e-3: the boarding screen
Your grapple in Solo (not a struck ship: that is taken at once, as before) opens a full screen; the sea stands still while it is open. Each wave is fought when you press ATTACK!: the scene runs one step with your plan (command `boardPlan`), then the screen plays the wave for 3.4 s.
- **Header:** BOARDING - WAVE n/4; you: class, men, morale; them: class, men as a band (`~27-63`, the scouting error of D102), morale; ropes and items.
- **Scene:** the game's own ship pictures (2x sheets), bows south and half turned away from each other (yours frame 11 of 32, theirs frame 5), side by side with a beam's gap; ropes between the rails; crews as figures (3 x 7 px: hat, face, coat red / blue, white trousers, cutlass), one figure for about crew / 28 men; officers in black tricornes with gold epaulettes; both flags on staffs at the sterns; the dead lie on the decks; a shot officer falls.
- **Wave animation:** snipers' flashes and smoke in the rigging, cut ropes flash red and vanish, boarders cross on the ropes that hold, the clash at their rail (flashes, smoke, men falling).
- **Controls:** sliders ROPES (first wave only) / BOARDERS / SNIPERS / HOLDERS with the exact number above each (the sim's own `fitAttack` keeps them legal), STYLE (RUSH / VOLLEY / HOLD, with THEY: their last style), the four items (GRAPE, GRENADES, ARMOUR, RUM, while the hold has them), presets RUSH / BALANCED / CAREFUL, AUTO (the bosun's plan by the bots' rule, pressed by itself after 0.9 s), RANSOM 50% / 75% (from the second wave, at most 2 offers), LEAVE (cast off: no men lost, 30 s wait), ATTACK!. Keys: Enter / Space = ATTACK!, 1-3 presets, 4 AUTO.
- **Log:** the last line over the scene; `[+]` opens the whole log of this boarding.
- **End card:** SHIP TAKEN! / THROWN BACK! / ROPES CUT! / RANSOM PAID! / CAST OFF with the numbers; CONTINUE closes it, then the plunder window as before.
- Code: pure `view/boardingLayout.ts` (one layout for a phone and a computer) and `view/boardingPlan.ts` (sliders, items, presets, AUTO, band, report lines), with tests; `scenes/BoardingScreen.ts`; in `sim/`: `world.boardingAutoDefence` (your defence stays AUTO until M4e-4), command `boardLeave`, event `withdrew`, the full wave report in the `boardWave` event.

## Decisions taken on the open questions (by the developer's leave, 5 Dec)
1. The wave style (RUSH > VOLLEY > HOLD) stays: one tap, the presets and AUTO choose it for you, and it gives the clash a small guessing game.
2. AUTO stays on for the next boardings of the session until you press a preset or a slider.
3. Your defence stays AUTO until M4e-4 (the defender's screen).
4. Ransom: you may demand it from the second wave, 50% then 75% of their gold; a refusal goes into the log.
5. LEAVE costs no men and gives the same 30 s wait as a repulse.
6. Their men are a band, their morale exact (simple first; scouting of morale later if wanted).
7. The tuning gear is hidden while the screen is open.

## Audit finds
- **The events of the player's own commands were lost:** the step cleared the event list after applying your commands, so your grapple never wrote `BOARDS:` (none in your logs), and LEAVE showed no result. Now they are kept (`sim/simulation.ts`), with a test.
- The last wave's log line said `STYLES EVEN` after a capture (the report was gone with the boarding): the `boardWave` event now carries the report.

## Checks
947 tests; `npm run build`, `build:test`; headless Chrome with the real ship sheets (PC 1280 x 800 and phone 844 x 390): the screen, sliders, waves, RANSOM refused, AUTO, LEAVE (CAST OFF), the log, the capture and then the plunder window; arenas 90 min, seeds 5150 / 777: 0 warnings; contested grapples captured 73% / 90%, repelled 14% / 10%, ransom 14% / 0% (bots grapple at a median of 2.9 / 1.8 to 1). Lifeboats: the pickup is the old rule (centre within 30 m) or the new one (hull within 15 m), so nothing got harder; bots still rescue few boats (1 of 16 / 5 of 16; it was 1 of 5 in 30 min before this step): a known weakness of the bots' approach, owed.

## Next
M4e-4: the defender's screen (your lines, cutters, items, answer to a ransom, capitulation as the defeat banner).
