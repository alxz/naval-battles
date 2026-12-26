# VB-2d: guns at a village

26 December 2026, decision D170. Plan: `vb-2-plan-ru.md`, part 4 (Russian).

## A new idea: noise against surprise
A broadside breaks the gate and wakes everybody. By day there is nothing to lose, at night the dark is gone. So the same button is good by day and bad at night.

## Three kinds of guns
- **The ship fires first**: the gate covers half as well, 1 man falls, the spirit of the village -5, the gun at the gate is silent. The price: no dark, no quiet path, plunder -10%. The answer: WATER (and earth) halves it. A full broadside is 6 guns a side or more; the ship must lie by the pier with men at her guns.
- **The field gun** (one a storm, a means of a group, 1 item): a round to set up, then it shoots the gate down, then grape; in the end it opens the door of the strong house. 4 men stand by it. The answer: a RUSH of the defenders keeps it silent. A group thrown back loses it. It does not go through the forest.
- **The gun of the village at the gate**: grape in round 1. A garrison of a nation has it while her guns work (before, it fired even when they had been wrecked from the sea); a captain on his walls may choose it (`GUN`) instead of an ambush or a bonfire. All can see it.

## Boarding
Boarders with 1.6 times the men of the defender are never thrown back (yes of the developer, 26 Dec; in his log 9 men went back before 4). `thrownBack` in `sim/boarding.ts`, the same for bots.

## Who can do it
Bots, bosun and elder try all of it in their heads. In LAN both sides see the broadside, the field gun and the gun at the gate.

## Measured
Wins in the head, a stockade, 25 men to 24, 1500 battles each (nothing / broadside / powder / field gun): all roads by day 63 / 78 / 73 / 55%, at night 85 / 68 / 90 / 73%; all by the gate by day 54 / 76 / 75 / 80%, at night 65 / 76 / 87 / 91%.

Two arenas of 90 minutes (seeds 5150, 777): 27 storms by bots, 25 won, warnings 0. A field gun in 7 storms, a broadside in 3, a gun at the gate in 8. Mostly the ship is silent: the bot sees a good chance anyway and spares the plunder.

## Numbers
`client/src/data/assault.json`: `guns`. Rules: `coverNow`, `fireGun`, `salvoOf` in `sim/assault.ts`; `broadsideAt`, `gateGun` in `sim/villageAssault.ts`.
