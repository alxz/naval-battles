# GN-1b + GN-2 + LS-7b (19 Dec 2026): your test of GN-1

## Your remarks and what was done
1. **One side did not fire.** Cause: the click box `onSea` (12-88% wide, 15-70% high) threw away silently every click in the lower 30% of the screen; the ship stands near the middle, so the lower side was dead. Fixed (GN-1b): `onAimSea` leaves out only the real panels (icon row, roster, compass, gun panel, minimap, a thin edge). Every refused click now leaves a red cross where it was made, a note with the reason (OUT OF ARC / OUT OF RANGE / RELOADING / NO GUNNERS) and an `AIM REFUSED` log line.
2. **Elevation in aimed fire.** Each gun gets its elevation from the range table, so the manual elevation does nothing in AIMED; the gun panel now reads AUTO.
3. **Parallel fire (your choice).** All guns of a side fire in one direction (from the middle of the battery to the point, each gun its own range = the same elevation), so the balls fall in a strip the length of the gun row: `planAimedFire` returns one direction for the side. Shooting along the enemy hull rakes her. Balance goes back towards D28 (fewer balls on one point).
4. **Settling (SHIFT, your idea).** PC: while SHIFT is held a cross follows the mouse, the arc of the serving side is drawn (full range now, not 100 m), a scatter oval narrows while the guns settle (`settleBaseSeconds` 1.4 s, minus 0.1 s per Battle level, never below 0.5 s; moving the mouse more than 10 px starts again). A click with SHIFT held is a shot at the settled share; a click without SHIFT is a hasty shot: scatter x1.7 (`hastyScatter`). The command `fireAt` carries `settle` (0..1) and the shot `scatterMul`.
5. **Phone.** A tap sets the aim for 5 s (a tap on a hostile ship locks it, the cross follows her); a second tap on the aim (within 56 px) fires with the settle reached so far; a double tap is a volley; a tap elsewhere moves the aim. A tap on empty sea no longer fires at once.
6. **Gun panel.** A circle for every gun next to the Q / E disc (rows of 6: a frigate has two rows), filled as the gun reloads, green when loaded, dark grey when there is no gunner for it; a thick ring round the disc turns green when the whole side is ready.
7. **Bots.** A bot fires only after the enemy has stayed inside a firing arc for the settle time of its ship (`bot.aimSettleS`); out of the arc, the count starts again.
8. **Dutchman (LS-7b).** The card has a pulsing neon green halo; sounds: the bell once in your own ear when she is born, a deep bell and the whirl when you meet her, a chime on every hit, a bell + roar + sinking sound at her end; `NeonFx` (scenes/NeonFx.ts): neon sparks and a ring on every hit and a big burst of rings and sparks when she sinks (new events `dutchmanHit`, `dutchmanSunk` now has x, y). Let her go: the curse lasts 15 minutes (`curseS` 900) and every outlaw warship on the map hunts you (`huntRangeM` 20000); the message comes in the middle of the screen.
9. **Jobs.** A card in the middle of the screen for a job taken, done (congratulations, gold, a bell) and lost.

## Files
sim: `aim.ts` (parallel fire, `settleSecondsOf`, `scatterMulOf`, `batteryOrigin`), `guns.ts` (scatter multiplier), `commands.ts`, `bot.ts`, `legends.ts`, `types.ts`; data: `guns.json`, `legends.json`; view: `pinch.ts` (`onAimSea`), `gunDots.ts`, `legendUi.ts`; scenes: `SeaScene.ts`, `LandingMarkers.ts`, `Hud.ts`, `InfoCard.ts`, `NeonFx.ts`.

## Limits and parked
* New sounds (a ghost chime, a neon blast) are not made yet: the existing bell, roar and whirl are reused. Offer 2-3 variants from `tools/make_sounds.py` if you want them.
* No HUD timer of the curse yet.
* "Pirates not busy fighting" is not tested: all outlaw warships of the map are told.
* Arcs per ship class, target lock for PC, port and village aimed guns: parked.
