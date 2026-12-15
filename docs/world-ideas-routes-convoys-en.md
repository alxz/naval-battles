# Parked 15 Dec: routes, wind and convoys (after the E1-4 logs)

Your notes of 15 Dec: with some winds the far ports take for ever (most of all in Solo and LAN); the traders of one caravan ran off by different ways; one escort for the whole caravan. The first small version is in E1-4b (`dev-log-e1-4b.md`). What is left is parked here, with the options.

## Why a voyage takes long (what the logs and the probe showed)
- The map is now 19.6 km wide; a trader at 10 m/s needs 33 minutes from end to end with the wind behind her, about twice that beating to windward (no-go cone 45 deg).
- In the 15 Dec arena log (3 h 40 min, 20 merchants) only 19 voyages ended in two hours: about one per merchant in two hours.
- Three causes were bugs, not geography (fixed in E1-4b): a caravan leader crept at 30% sails for a follower that had sailed on ahead (the leaders eased their sails for 70 minutes in all); followers with an enemy in sight ignored the caravan; a follower that could not enter the leader port chose a new port every step (4000 times in 2 minutes) and filled the log.
- What is left is the wind: ways within 70 deg of the wind direction cost twice the time.

## Options for the wind (E1-4b did the first one)
1. **A merchant likes a way against the wind less** (`windFactor`, `data/economy.json upwindDeg 70, upwindWeight 0.35`). Done. Cheap, no new rules. The sea still fills with traffic in both directions as the wind turns (`windDrift`).
2. **The choice by estimated time (ETA)**: weigh a port by freight per hour of sailing, not per km: sail time from the polar diagram for the tack angle (`sim/upwind.ts`), distance round the land by the map grid (`seaWayM`). More exact than 1, costs a route plan per candidate (cache it per port pair and wind sector of 45 deg).
3. **Trade winds**: the wind of the arena and Solo changes by `windDrift`; a stronger bias (the wind blows from the east most of the time, with now and then a week of north or south) would make long ways in one direction fast and the other slow on purpose, as it really was (the Windward Passage, the leeward ports). Sets the economy: east-west traffic by the southern ways.
4. **Shorter distances**: Antigua moved 1.2 km east is the biggest stretch; Havana-English Harbour is 15 km. A second pirate port or a Dutch free port in the east (St Eustatius) would split the ways; the nations' ports are already 2/2/4/2.
5. **Faster time**: Solo has x2/x4 (held at x1 near a foe); LAN has `speedScale` 1.5. A fast-travel to a known port with the pause-less rule "a trip over open sea with no ship in 3 km skips ahead" (like Sid Meier's Pirates / Port Royale): parked as an idea for Solo mobile mode.
6. **Route stops for the autopilot** (you, not bots): the chart route (M) picks stops by the open tack, not the straight line: a first version of this is the helmsman of D106 (`planRouteGrids`); VMG tacking is in the parked list (D37).

## Convoys: the rules we have, and how we could change them
Now: a trader waits in port up to 6 minutes (15 with an escort on the way) for an escort of her flag (or one hired by the port or the Dutch guild); traders of one flag in one port form a caravan (the one that waited longest leads); the leader plans the way and the followers copy her destination and keep their station astern; the leader eases her sails (30%) when a member is more than 600 m behind; one escort for every three traders (E1-4b; it was one per caravan); an escort that is 800 m from every trader breaks off a chase and returns.
Questions to decide later:
- Does the escort fight at the caravan or hunt? (now: it keeps the caravan unless an enemy is within 700 m of a trader)
- Formation: a column astern (now: stations one to either side) or a box with the escort between the enemy and the traders?
- Who leads: the slowest (now the one who waited longest) or the escort? A slow fluyt leader keeps the group together; a caravel leader would outrun the fluyts.
- A caravan under attack: scatter (every ship for herself) or close up. Now they run one by one (`traderMode`); a close-up rule would raise the value of the escort.
- Pay: now 120 gold to a trader, 150 to an escort, 60 per trader that arrived (UI 5).
