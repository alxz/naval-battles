# NAV-3: every bot beats to windward the new way

30 December 2026, decision D206. The developer agreed to give the course of NAV-2 to all bots.

## What changed
- `windwardCourse` (`sim/bot/steering.ts`) in `cruise.ts`, `course.ts`, `ports.ts` (out and in), `boarding.ts` and the helmsman's own fights in `autopilot.ts`. Nobody wears the long way round; `avoidLand` and `shoreGuard` are no longer told the wind: every heading can be sailed since MP-15.
- `fightHeading`: within `FIGHT_STEER_M` (300 m) in engage, finish and ram, and in the captain's manoeuvres, the heading is steered exactly. In a fight a heading is an aim, not a place to get to. The first try did not know that: the order ASTERN never got into her wake with the wind ahead, and the tests caught it.
- `steerShip`: land ahead and more than 90 degrees to turn: sails for `harbourSpeedMps` first. Reason: a frigate at 9 m/s went aground at the quay of Santo Domingo (seed 777), with no tack at all.

## Measured
Four arenas of 90 minutes, seeds 11, 2024, 777, 5150, sums:

| | Before | After |
|---|---|---|
| voyages | 79 | 122 |
| of them eastward, against the trade wind | 32 | 57 |
| cargoes arrived | 25 | 43 |
| gold earned by the ports | 19,011 | 46,627 |
| groundings | 110 | 84 |
| made no way for 20 s | 210 | 173 |
| collisions | 199 | 239 |
| sunk | 42 | 42 |
| captured | 75 | 99 |
| warnings | 0 | 0 |

Voyages went up on every seed. The other numbers jump from seed to seed; four arenas are few for them. The mean pace of a voyage did not grow (5.2 and 4.8 m/s): merchants are not faster, more of them arrive.

Tried and dropped: telling the shore rules the wind again in a fight (groundings 133, made no way 266).

## Small decisions
- `FIGHT_STEER_M` stands in the code, so the fingerprint of `bots.json` in the logs stays.
- `steerWithTacks` stays for goals 90 degrees and more off the wind.
- New fingerprints in `client/tools/baseline.json`, on purpose.

## To watch
The ports grow rich faster. If prices and guards show it, that is a step of its own in the economy.
