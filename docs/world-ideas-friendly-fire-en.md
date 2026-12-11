# Idea: bots do not shoot through friends (11 Dec 2026, parked, D37; next step MP-11)

Developer's wish (11 Dec, LAN test): convoy escorts and friendly bots that see an enemy fire at it when a friend (bot or human) is on the line of fire. Teach them to look first. Sometimes they may fire anyway: the chance is higher for a bold, ruthless fighter and lower for a careful, skilled one. Instead of shooting they may leave, find a safe firing place, wait while keeping a good course, or go for boarding or ramming.

## What the code does now
Balls hit any ship but the shooter's own (no team check in `hits.ts`), so friendly fire does damage. A bot fires when its aim point is within 10 m of the line of fire (`sim/bot.ts`); it never looks at who stands in between.

## Small first version (proposal)
1. **A clear-line test** (`sim/fireLine.ts`, pure): for a salvo (the beam side, with the lead point) and for the chasers (along the centre line), find friendly ships (the same team, also humans) that stand within the ship's width of the flight path between the muzzle and the enemy, and nearer than the enemy (the ball's range is about 200 m, so only the first part of the path matters). Result: the nearest blocker and how much of the path it covers. A unit test per case (a friend between, behind the enemy, beside the line, a human, a prize of the same team).
2. **A decision** when the line is blocked (`sim/bot.ts`, before firing): a roll with a fixed seeded draw and a risk number from the bot's traits: `risk = recklessness` where recklessness = courage × (1 − care); care from gunnery skill and a new `carefulness` trait drawn at birth (like courage and loner/pack). A reckless bot fires anyway with chance `risk`, at most once per reload (no volleys through a friend), and a careful one almost never. A human friend counts as more costly than a bot friend (the roll is halved).
3. **Without firing, the bot does one of:** (a) shift: steer so that the line is clear (turn the beam a little, speed up or slow down: choose the cheaper by the heading change), (b) wait while it keeps the course that brings it to its enemy (no shot, no loss of way), (c) board or ram when `wantsToBoard` / the ram rule says yes, (d) leave if it is a trader or the odds are poor (the existing rules).
4. **Log line:** `HOLDS FIRE: SLOOP 7 (friend SLOOP 3 on the line)` once per 10 s per ship, and `FIRES THROUGH` when the roll said so; the arena log counts both and the friendly hits (`FRIENDLY FIRE: hits on a friend`), so that the effect can be measured against today's number.

## Measure
Two 90-min arenas before and after: friendly hits per hour (today: count them first from the `hit` events with the same team), wins per hour, warnings 0.

## Later
Cover fire over a friend's head (ballistics with height), pilot's warning "FRIEND ON THE LINE" for the human captain, a penalty for a human who hits a friend.
