# Dev log: M4 step 6 (3 Dec 2026), answers to fire, boarding messages, stern guns, speeds, pinch zoom, map on M

**Version `M4 6`.** From your tests of 3 Dec 15:02 (Arena) and 15:41 (Solo).

## Arena: why bot #1 did not answer (found and fixed)
A bot waiting for a free berth sits in mode `port` (or `idle` while it besieges a ship in safe water). In `sim/arena.ts` `chooseTargets` such a bot only *noted* a new target and went on waiting, and a bot with a protected old target skipped the target search at all. So it neither answered shots nor left. Now:
- `noteHits` (every step) remembers who hit a bot last, for `ARENA.retaliationSeconds` = 20 s (`hitBy`).
- The shooter gets a bonus in `targetScore` (`retaliationBonusM` 900 m): a ship that shoots at you is a better target than a far one.
- A bot waiting for a berth or lying idle outside a port turns on its shooter (mode `chase`, the berth wait ends); the "protected old target" shortcut no longer skips the search while it is under fire.
Tests: 2 new in `arena.test.ts`. The case "it then chased #3 but never reached it while #2 kept hitting" is covered by the same bonus (the shooter wins while it is hitting).

## Solo log 15:41
- You were never repelled in this log: you took SLOOP 4 and FLUYT 2 by boarding. At 34:01 a pirate sloop grappled **you** (60 men against your 18 in the taken fluyt, after 422 s aground) and took the fluyt: the defeat banner "Taken by ..." was the only message. Now a short message appears near your ship for every boarding that concerns you: `BOARDING REPELLED!` (your try failed: your losses, theirs, 30 s wait), `BOARDERS REPELLED!` (you beat them), `BOARDED!` (men against men). Tested in `boardingUi.test.ts`.
- A pirate FLUYT 2 [pirates] was boarded by you, a pirate: that is the rule "pirates attack everyone" of today; D97 (sides) will fix who may attack whom.

## Stern chasers (your request)
The sim already had stern chasers (fluyt and caravel have 2). Now you can fire them: **Backspace** or **Shift + Space** (computer), a new **S** button left of **B** (tablet / phone; it shows only if your ship has stern guns and counts the reload). A diamond marks where the stern ball would land (like the bow one). H help shows it.

## Speeds
New option **ship speeds**: the speed in m/s beside the name of every ship in view (Solo: from the sight rule, not for your own ship; Arena: in the name over the ship). Off by default; key **Y**, or the "ship speeds (Y)" box in the settings panel (dev build). On a phone there is no switch yet (a settings screen is planned, see the roadmap).

## Controls
- Map: **M** (was C). Sound off / on moved to **O** (was M). H help and the hint line updated.
- **Pinch zoom** on a phone / iPad: two fingers on the sea step the zoom in / out (the automatic combat zoom steps aside, like for the wheel). Fingers that start on a button do not count (`view/pinch.ts`, tested).

## Tests
Vitest 794. Build, build:test and the headless arena are run before delivery (see the delivery message).

## Open for your test
Pinch on iPad / iPhone (the finger thresholds), the S button position on the phone, the toast position (above the middle of the screen), speeds in the arena names.
