# ST-3: manoeuvres

26 December 2026, decision D179.

## New concept: the helmsman keeps a station, not a course
Until now the autopilot sailed **to a point** on the chart. In a fight a point is useless: the enemy moves. What you need is a place **relative to her**: so many metres off, broadside on. That place is worked out again every step and the helmsman always steers for it. Navies called it keeping station.

Why her stern: a ball through the stern flies the whole length of the ship (RAKE, step ST-1) and hurts more, while she can hardly answer, because her guns are in her sides.

## Six orders
| Order | PC | What the helmsman does |
|---|---|---|
| 80 M | 5 | 80 m off, broadside on (grape, close fight) |
| 140 M | 6 | 140 m (the usual fight) |
| 250 M | 7 | 250 m (far, little hits you too) |
| STERN | 8 | goes round to her stern and lies across it |
| RUN | 9 | the fastest course away from her with this wind |
| STOP | 0 | the helm is yours again |

- PC: small squares left of the guns. Touch: one square `HELM` that opens the six.
- The target is the enemy on the target card; the squares show within 900 m.
- **The guns are always yours.** The helmsman steers and trims the sails.
- Touch the rudder: the manoeuvre is over. Touch the sails: the sails are yours, the rudder his.
- A chart route waits and goes on afterwards.
- It ends by itself when she sinks, strikes, is out of sight for 8 seconds, or, with RUN, is 900 m away.
- Shoals and other ships are avoided as before.

## Does it help
24 duels of 4 minutes per row, equal brigantines, against the usual bot, firing whenever possible. Damage in hull points.

| Order | Dealt | Taken | Better than the bot |
|---|---|---|---|
| 80 M | 390 | 188 | 22 of 24 |
| 140 M | 380 | 290 | 20 of 24 |
| 250 M | 335 | 204 | 20 of 24 |
| STERN | 400 | 143 | 24 of 24 |

Against a target sailing straight, 54% of the hits with `STERN` rake her; 9-27% otherwise.

**Limit.** `RUN` does not shake off an equally fast ship that chases you: the distance stays near 200 m. Cut her sails with chain shot first, or have a faster ship.

## Bots in pairs
When two bots fight one enemy, the farther goes for her stern (`BotState.flank`). Before, both lay side by side and rubbed. The rule works against bots too.

## Arenas
Two of 90 minutes (seeds 5150 and 777): warnings 0. Collisions in arena 5150: 13, in VB-2f 25. One arena proves nothing, but the direction is right.

## LAN
The host checks the command `manoeuvre` like any other. Tested: `STERN` on the PC and `140 M` on the phone against each other, the host steers both.

## Numbers
`client/src/data/orders.json`, `man`: `nearM`, `midM`, `farM`, `sternM` 75, `lostSeconds` 8, `freeM` 900, `mateM` 350. Rules: `sim/manoeuvre.ts`. Buttons: `view/helmPad.ts`, `scenes/HelmPad.ts`.
