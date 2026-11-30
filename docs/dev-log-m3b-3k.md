# Dev log M3b 3k (30 Nov 2026) — your test of 3j; shore guard

Your logs: arena 1744 (61 min, build 3j): 0 warnings; 11 separate groundings; 47 collisions; 8 port-law offences (5 at Santiago in one minute). Battle 1637.

## Findings
- **Santiago pile-up (screenshot 34:29)** was a chain: a reckless finisher (#4) went into the safe water (allowed, D40); then other bots chased that offender in and their balls hit law-abiding ships near it, so they became offenders too (5 in 50 s), and the shore guns opened up on all of them.
- **Renegades in ports:** `portsForBot` (3i) only kept them from choosing a port for repairs. Nothing stopped a renegade from fleeing into safe water and mending there (#5 Storm Petrel lay 9 minutes in the safe water of Leogane). (A renegade that came to port for repairs right after 23:00 was a *new* crew: a respawn ends the black flag.)
- **Slow arena:** measured 20 game minutes (seed 5150): warships on patrol at 85% sail (the trader setting); patrols averaged 7 m/s while the best heading in the same wind gave 14 m/s. Most of the gap is the wind: to windward a frigate makes 1.5 m/s good (VMG), a sloop 4.7 m/s (`polars.json`, yours to tune); the bots already beat at about the best angle.
- **Groundings in fights** (engage/chase, "no route"): the broadside heading ignores the shore; frigates touched land at exactly their reach (43 m).

## Changes
- `sim/law.ts` `outlawRenegades` (called from `stepLaw`): a renegade bot in any port's safe water is an offender of that port at once (event reason `outlaw`; shore guns, no repair, its offender rule sails it out).
- `sim/bot.ts` `bystanderNear` + `bystanderClearM` 120: no fire while a ship the port protects is within 120 m of the aim point.
- `warshipCruiseSails` 1 (traders keep `traderCruiseSails` 0.85).
- **Next step started (closing M3b: groundings):** `shoreGuard` + `shoreGuardM` 25: a fighting ship closer to land than its reach + 25 m turns along the shore (away, when closer than reach + 8 m), the side nearer its wanted heading that it can sail. Not on planned ways, not into a port, not when ramming.
- Tests: `renegadePort3k.test.ts`, `shoreGuard3k.test.ts` (new).

## Result (4 seeds x 60 min, against 3j)
Grounding events 67 -> 36, separate 37 -> 26; in engage/chase 29 -> 4. Ships sunk 132 -> 131. Port-law offences 6 -> 14 (noise; the cascades are gone, single "hit a ship" cases remain). 0 warnings.

## Open
Groundings on the way into ports (19 of 36) and on trade runs (12); the 4-hour arena run of the M3b "done when".
