# VIL-9: escorts keep to the convoy, village chests, smaller garrisons, two Cuba villages (14 December 2026)

From your logs of 14 Dec (Solo 1824, Arena 1852) and your notes.

## What the logs showed about VIL-8
- It works: the arena had 42 tolls paid (3360 gold), none refused, 48 orders to take a post, 13 villages taken. Solo: 5 tolls, 5 villages taken.
- Escorts were raiding merchants: in the kept part of the arena log, 16 of 49 boardings of merchants were started by a ship hired as an escort.
- Garrisons at passages were about 70-100 men: too many for a sloop.

## Changes
- A warship on escort duty never targets or boards another merchant (pirates and renegades still are fair game). Off duty: the usual rules.
- Leash: farther than 800 m from every trader of its caravan it sails back, until within 400 m. It finishes a fight if the enemy is nearly beaten (struck or hull <= 25%) within 500 m (never past 1600 m), and it defends itself against a ship that hit it within 300 m.
- Toll gold goes into the village chest (cap 600 -> 800, the village income 20 -> 10 gold a minute). A bot warship of the owner that passes within 2.5 km calls for a chest of 150 gold or more (an order to take a post comes first); you take it when you land at your own village.
- A garrison holds at most 60 men (was 180). Men who do not fit after a storm row back to the ship.
- Wrecked village guns are back after 5 minutes (was 3). 10 would leave a passage open for a third of a long session.
- New villages: Cuba north centre (east of Havana) and Cuba west. Both are toll posts.

Numbers: `data/convoy.json` (leashM, returnM, finishHullShare, finishRangeM, defendM), `data/villages.json` (roomMen, treasuryCap, toll.collectMinGold, guns.restoreSeconds).

## Checks
- A 90 min run (seed 5150) with a counter on every boarding: 70 boardings, none of a merchant by a ship on escort duty.
- Bots fetch a chest rarely (fights interrupt them); most chests wait for an attacker or for you.
