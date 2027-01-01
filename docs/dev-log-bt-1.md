# BT-1: the parts of a ship

1 Jan 2027, decision D215. Plan: `sea-fight-plan-en.md`. Picture: `art/bt-1/bt-1-screens.png`. Solo, career, LAN, arenas.

## Rules (`sim/parts.ts`, numbers `data/wounds.json`)
| Where the ball comes in | What breaks |
|---|---|
| the lowest quarter of the hull (`waterShare`) | a leak, 11% (`leakWater`); above it 1.3% (`leakHigh`) |
| the middle of a side | a gun of THIS side, 35% (`gun`), the one nearest to the hole |
| the bow (`endShare` of the length) | the fore sail, 20% (`jib`): she turns at 75% |
| along the deck | a gun is hit as before (ST-1), and now it is broken (only the last one of a side loads anew); the rudder as before |

- `ShipState.gunsOut` (absent = all whole), the gun in work first; `wounds.gun` is the work left on it, 40 s with a full crew. Order of the work: fire, leak, rudder, mast, fore sail, guns. A mended gun has still to be loaded.
- The last gun of a side never breaks. `wholeGuns`, `gunBroken`, `brokenOn` are the only way to ask about a gun.
- Command `mendFirst` takes `side` with `gun`. Event `wound` has `side`, event `hit` has `part` (BT-3 can draw the hole there).
- Bots: `weakSide` (more than half of the guns out, and the other side better) turns her round; a salvo waits for the whole guns only.

## Screen
`view/hullCard.ts` (the picture, the place, `pickPart`: the nearest BROKEN part), `scenes/HullCard.ts` (was `WoundBar.ts`). Red cross in the gun strip of a computer, a red piece of the arc on a phone. The arcs had gun 0 at the bow; it is at the stern, mended.

## Arenas before and after
Six arenas of an hour, the same seeds (777, 5150, 101, 202, 303, 404), warnings 0.

| | Before | After |
|---|---|---|
| sunk | 56 | 65 |
| captured | 106 | 112 |
| struck | 62 | 64 |
| round shot hits | 2654 | 2514 |
| men lost | 3304 | 3321 |
| leaks | 107 | 116 |
| sunk by a leak or a fire | 1 | 6 |
| guns broken | 0 | 401 |
| fore sails torn | 0 | 70 |

Round shot by part: waterline 644, the sides 711, bow 401, stern 360. New fingerprints in `tools/baseline.json`.

## Minor decisions
- Broken guns of others are seen from near only (`net/captainView.ts`).
- `strength` (fight or run) does not count broken guns yet.
- A gun sinks nobody: who set the fire or made the leak keeps the win.
