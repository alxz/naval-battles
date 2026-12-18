# LS-5c: watcher frame guard, south-east and east starts, scroll windows, carry goals, crates, legend sounds (18 Dec 2026, `LS-5c`)

From your message of 18:24 (logs `naval-battle-log-2026-12-18-1808.txt`, `csgp-all-2026-12-18-18h09.txt`, `naval-arena-log-2026-12-18-1821.txt`).

## The observer freeze (Brainbox arena)
- **What the logs say:** the host ran the arena at x8 (about 240 steps a second, 30 patches a second). The PC watcher was healthy up to game minute 20 (60 fps, ping 1-17 ms), the phone watcher stopped after about 5 game minutes; no log has an error line. The HTML LOG button still worked, so the page was alive and only the Phaser frame loop had stopped: Phaser stops its loop for good when one frame throws.
- **Reproduction:** the built host in arena mode at x8 with a headless-Chrome watcher (PC size and phone size, 7 minutes, about 48 game minutes): 56-60 fps, worst frame 40-200 ms (software GL), no page error. The patch is 6 KB, a whole snapshot 45 KB, the copy of the world 1 ms. So it is not the load; it is an event that only a real session meets.
- **Fix (guard + diagnosis):** `SeaScene.update` is now a try / catch around `updateFrame`. A frame that throws is caught, the next frame goes on, and the error is written once per kind to the battle log and the arena log (`FRAME ERROR: text @ place`). A page-wide `error` listener writes `PAGE ERROR:` lines. These lines are posted to the host with the other client logs (`/logs`), so the next freeze names its cause.

## Starts
- **Solo:** a new Solo game starts at the friendly port nearest to the south-east corner (`data/view.json soloStartM` 6500 / 1800): a pirate in Cutlass Cove, the Spanish navy in San Juan, the English in English Harbour, the French in Santo Domingo; a renegade in open water 700 m from the nearest port. The trade wind makes every voyage west a run before the wind. A "reach this port" goal that names the starting port is drawn again.
- **LAN:** a new captain starts in the easternmost port of his side (`easternmostPort` in `view/respawn.ts`); a respawn after a loss stays the nearest port of the side.

## MESSAGES and GOALS as scrolls
- MESSAGES window: the `[a: A]` switch in its header (same setting as the message scrolls, kept in the browser), rows 10 px or 20 px, `windowLayout(width, height, px)`.
- GOALS: the open block is now a parchment scroll (`scenes/GoalsScroll.ts`) up to 70% x 60% of the screen: the goal in dark red ink, then FOES and their names (sunk ones marked `(SUNK)`), the same `[a: A]` switch, a scroll bar, wheel / finger drag; a tap on or beside it closes it.

## Carry goals (Solo only)
`carry` goal kind in `sim/goals.ts` (`noteCarry`, `VIP_LIMIT_MINUTES` 14): a third of the "reach a port" seeds. Valuables: load in one port of your side, land in another. Spy: meet him in the first port, bring him to the second. VIP: the same with 14 minutes from his boarding. The goal line follows the stage; a message tells when he is aboard; the goal is lost when the ship goes down (VIP: also when the time is up). A pirate carries between the two havens. 9 tests in `view/carryGoal.test.ts`. No gold payment yet (minor decision: the goal is its own reward until LS-6).

## Cargo thrown overboard (your questions)
- A trader that throws cargo loses the money: the port pays only for what is in the hold (`sim/trade.ts`), and nobody can pick the barrels up yet (they are a picture for 60 s).
- Flotsam is bigger and more colourful: a barrel 5 x 7 with pale hoops, three crates 7 x 7 (ochre, red, blue).
- **Parked (D37):** a pursuer that slows to a quarter of her speed alongside the flotsam takes 10-25% of the thrown cargo (a `world.floats` list with a pick-up like the finds). Needs a small step of its own.

## Sounds
Bell 2 (Flying Dutchman, `ghostBorn`), Roar 2 (kraken, `krakenBorn` and `krakenGrab`), Whirl 3 (`whirlpoolBorn`): files `public/assets/sounds/ghost-bell.wav`, `kraken-roar.wav`, `whirlpool.wav`, keys in `SOUND_KEYS`.

## Checks
1539 tests, build, build:test, host and headless bundles, two 90-minute arenas (5150 / 777) with warnings 0.
