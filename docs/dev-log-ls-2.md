# LS-2: night and day (17 Dec 2026, `LS-2`)

Second step of milestone LS (D110, `docs/living-sea-plan-en.md` section 3). Plus a fix from the developer's test of LS-1.

## Log of 17 Dec 21:54 (LS-1) and the village guns
- LS-1 works in Solo (finds, letters, castaways).
- **Bug: a village gun out of reach** (Cuba west: two of three guns silenced, the third never). The gun stood 32 m up the slope, 12 m high; a sloop's ball (75 m/s, 10 deg at most) tops out about 12 m, so every ball struck the slope first. Same for Gonave south, Cuba north west, Antigua north (9-14 m). Now `villageGunSpots` walks a high gun down toward the sea while it stays on land, until its ground is at most `guns.maxGroundM` 6 m. A check of all 72 guns: every one can be hit by a sloop's ball from open water; test `sim/villageGunsReach.test.ts` (on the real map).

## Night and day (`sim/daylight.ts`, `data/daylight.json`)
- `world.daylight = { startS }` (no field = always day: old saves, the unit tests). `startDaylight(world, seed)` in Solo, the arena, the LAN battle and arena, the headless arena: the sea starts in the morning or by day, never at night. Tuning > View "night and day (next sea)".
- Day 720 s (D42): morning 10%, day 45%, evening 10%, night 35%; `lightAt` 1 by day, 0.15 at night, smooth ramps; event `daylight` at every change.
- **Sight** (`stepPerception`): every range x `visibilityAt(light)`: 0.4 at night; 0.9 in a port's safe water and within 700 m of a lighthouse (`litPlace`). Fog on top.
- **Lanterns** (`ShipState.lanterns`, command `setLanterns`, event `lanterns`): a lit ship at night is seen as "something there" from 1100 m and as a silhouette from 500 m (dimmer in fog), never her flag. A dark ship has only the night ranges.
- **Gunfire** reveals the shooter 1.3x farther at night (`revealFactor`).
- **Bots** (`sim/lanterns.ts`): lit by day; at night traders and nation warships keep them lit, a runner (flee, break off) goes dark, a pirate or renegade goes dark by habit (70% of them, by id).
- **You**: key K or a tap on the moon icon (next to the minimap). Message at nightfall says whether you sail lit or dark.

## Screen
- `scenes/NightView.ts`: a dark blue veil over the sea (`view/night.ts nightShade`, at most 0.58), lantern glows at bow and stern of the ships you see, lit windows in towns and villages (40% of the houses, fixed by place), the turning beam of the two lighthouses; a sun / half sun / moon icon (with your lantern lit or struck through at night).
- Port card picture at night (`nightPicture`: darker and bluer, warm lamps stay lit; repainted as the light changes).
- Messages NIGHT FALLS / DAWN / LANTERNS; HOW page: K.
- Log: `NIGHT:` lines, `(night)` after every sighting at night, summary `night and day (LS-2): nights, lanterns put out by bots, sightings at night (median distance)`.

## Not done (parked in the LS plan)
Night aim error beyond 150 m (only bots aim by a formula; left for now), moon phases, a sky clock text.

## Tests
`sim/daylight.test.ts` (9: phases and light, start, sight, lanterns, a dark sloop slips past at 600 m, the command, phase changes, bots' lanterns), `view/night.test.ts` (4), `sim/villageGunsReach.test.ts` (1).

## Minor decisions (assistant)
Darkness max 0.58 (the sea stays readable); the moon icon left of the minimap; lanterns lit by default; 70% of pirates go dark; town lights = 40% of the houses; no night penalty to your own aim.
