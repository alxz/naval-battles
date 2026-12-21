# Milestone GN "Gunnery": aimed fire by click (18-19 Dec 2026)

*Milestone plan. Read it at the start of every chat that works on GN. Russian copy: `gunnery-plan-ru.md`. A new milestone: it did not enter the started LS milestone (D37). **GN-1 delivered 19 Dec** (core, computer and phone player, bots, per-gun reload): see `dev-log-gn-1.md`.*

## 1. What the developer wants (18 Dec, 23:00)
An **aimed fire** mode, the default. All guns of the side that faces the target train on the clicked (tapped) point and fire at it. Scatter ellipse, range, shot type, gunner and captain experience and ship damage stay. Port guns cannot fire to starboard and vice versa; the same for bow and stern. The firing arc is limited and grows with skill. Bots shoot the same way as the player. The old side broadside (Q, E, Space, Backspace, L R B S buttons) stays as a secondary way.

## 2. Answers (18 Dec)
| Question | Answer |
|---|---|
| Where in the plan | New milestone GN |
| Click | Every gun of the side that fits the arc trains on the point and fires when loaded; double click = one common volley of all loaded guns at once |
| Arcs | Broadside ±30° from abeam, bow and stern ±20°; grows with the Battle skill: +1° per level broadside, +0.75° bow and stern, skill capped at 8 (numbers in `data/guns.json`) |
| Size of the first step | Everything at once: core, player, bots, per-gun reload |

This replaces D63 ("bow and stern chasers are not trained") and extends M4d-6 (a double tap fired a broadside).

## 3. What was there before (from the code, 18 Dec)
- `sim/guns.ts` `orderBroadside`: the whole battery fires, one timer per side, one elevation per ship, the direction straight abeam, `trainDeg` off.
- Player: `SeaScene.fireAt` (double tap on an enemy ship) and phone buttons L R B S. Bots: `sim/bot.ts`, command `fire`, only when the aim point was near the beam line.

## 4. GN decisions (as built in GN-1)
1. **New command** `fireAt {shipId, x, y, targetId?, volley?}` (world metres). A LAN client may send it (`CLIENT_COMMANDS`); a non-finite point is ignored; bots use it too.
2. **`sim/aim.ts` (pure, tested):** a range / flight-time table built with the same `stepBall` as the ballistics (`flightTable`, `elevationFor`), `arcDegOf(ship, side)`, `planAimedFire` (per gun: the arc is judged from THAT gun's position, 4 iterations of flight time with lead, range, loaded?, crew), `orderAimedFire` (ammo, one shared salvo error, a `PendingShot` per gun with its own direction and elevation).
3. **Lead:** the gunners always allow for the ship's own motion (the ball keeps it); the target's motion only by a share `leadBase + leadPerBattle × Battle` (0.5 + 0.05 × Battle, cap 0.9). A click on water has no target, so no lead.
4. **Per-gun reload:** `ship.gunReload` (one timer per gun, jitter ±10% by the seeded RNG). `reloadPort` and the others stay as "until all guns are loaded" (HUD, old tests, broadside mode). The old broadside fills `gunReload` too, so an aimed shot cannot follow it at once. Prize reset clears it.
5. **Scatter:** one salvo error per command, one gun error per ball, as before (D28 untouched; `accuracy.test.ts` and `hit_table.py` unchanged). With perfect guns every ball lands within 3 m of the point at rest (test).
6. **Single click = ripple (0.4 s) of every loaded gun that bears; double click = volley:** also calls in the shots of the first click that still wait, so all go off in the same step.
7. **Bots:** `fireAt` at the enemy, aimed with their own range misjudgement (`aimErrorDeg` × 24 m per degree), they wait until 75% of the manned guns that bear are loaded, and keep all the old bans (port law, friend on the line, land in the way, truce). They fire from any bearing inside the arcs, not only abeam.
8. **Player modes:** AIMED (default) and BROADSIDE; TAB or the FIRE button of the pause window switches. In AIMED the old keys Q E Space Backspace stay as a backup; on touch the L R B S buttons are hidden. A click on a port mark opens the port card instead of firing.
9. **Picture:** firing arcs of the sides that carry guns (yellow while a gun of that side is loaded, grey while all reload), a ghost cross at the aimed point, a short note under the icon row (OUT OF ARC, OUT OF RANGE, RELOADING, NO GUNNERS), help (H) lines.
10. **LAN:** `fireAt` is a client command; `gunReload` and `ammoCarry` travel inside the ship objects of the slim snapshot (patch grows by a few dozen bytes while guns reload).

## 5. Steps
| Step | Content | State |
|---|---|---|
| GN-1 | Core (`aim.ts`, `gunReload`, `fireAt`), AIMED mode for computer and touch, bots on `fireAt`, notes, pause switch | **delivered 19 Dec** |
| GN-1b / GN-2 | Dead click zone fixed, SHIFT / tap aim with settling, hasty shot, parallel fire, per-gun circles, bots settle (dev-log-gn-2) | **delivered 19 Dec** |
| GN-2c | Review: one settling rule for player and bots (`settleStep`), SHIFT locks on a ship, honest aim ellipse (`aimSpread`), chain/grape owed by share, pause does not settle, fall dot (dev-log-gn-2c) | **delivered 19 Dec** |
| GN-2d | Your test 20 Dec: message X fixed, half range error (`gunElevShare`), right click = one gun, no plain-click fire in port water, phone shot menu from your ship, build number moved; port card text size, jobs by tap with YES / NO and doubloons, GAZETTE tab (dev-log-gn-2d) | **delivered 20 Dec** |
| HC-1 / HC-2 | Helm by a click (D116): click / tap = course, click on a target = fire or close in, round fire buttons on the phone (dev-log-hc-1) | **delivered 20 Dec** |
| HC-3 | Chart route vs click course, cursor on the chart, dashed route line in the game window (D117, dev-log-hc-3) | **delivered 21 Dec** |
| HC-4 | Interface shield, port card hot zones, CTRL course (D118, dev-log-hc-4) | **delivered 22 Dec** |
| HC-5 | Chase, route by CTRL, ESC melt, message slots, floe frame-error fix (D119, dev-log-hc-5) | **delivered 22 Dec** |
| GN-3 | Touch polish (tap targets, an on-screen hint for the arcs), iPad / phone remarks | open |

## 6. Tests (computer, phone 844 x 390, iPad 1024 x 768)
Done in GN-1 with headless Chrome (SwiftShader): a click on a ship at the beam fires the guns that bear (3 or 4 of 4 by the gun position), the foe loses hull; an out-of-arc click shows OUT OF ARC and fires nothing; a double click gives a volley; TAB switches to BROADSIDE and shows the L R B S buttons on a phone; the pause window has FIRE: AIMED / SIDE; no page errors. Arenas 5150 and 777: warnings 0, combat pace within the spread of the old code (see the dev log). Still for the developer's own devices: touch feel, accidental taps on the sea, LAN with two clients.

## 7. Parked
Arcs per ship class (`arcDeg` in `ships.json`), target lock, choosing guns by hand, range display per shot type, a gun-training sound, cursor aim preview, ready-gun dots on the HUD, aimed fire for the village and port guns, bots that choose their side to bring the most guns to bear.
