# Dev log CR-0: the free captain (25 Dec 2026)

## What it is
A new button **CAREER** beside SOLO. You serve nobody. The old Solo is unchanged. Start: a sloop, half a crew, 150 gold, one of the three ports nearest to the middle of the map, the neutral Dutch flag, every port open (the havens too), jobs from the boards, no goal of the battle.

## Who is an enemy
Five sides: England, Spain, France, the Dutch, the pirates.

| Deed | Result |
|---|---|
| 1-2 hits on a ship | a warning |
| the third hit, a boarding, a storm of a village | the whole side is an enemy: ships, ports, villages |
| you answer who fired first; a renegade; the ship your job names | nothing |
| another ship | a clean name, unless a ship of that side is within 1500 m |
| your ship is lost | a clean name, half the gold, a new sloop in the nearest port |

It stands on the ship card (key I) and in the target window. Peaceful ships off the screen have a pale triangle.

## The save
By itself every 4 seconds and when the phone hides the page, in a place of its own. SAVE + QUIT in the pause window; CONTINUE, NEW CAREER (asks twice), SAVE TO FILE, LOAD FILE on the title screen.

## New idea: standing instead of team
"Enemy" was another `team` number. A free captain needs more: Spain may be an enemy and England not. The list of enemies (`foes`) is written on his ship, and bots, ports, guns and the helmsman look there first.

## Minor decisions
1. The list is on the ship, so changing ships works by itself. 2. The helmsman does not attack peaceful ships. 3. Auto zoom ignores them. 4. Numbers in `data/career.json`.

## Not yet
Witnesses (CR-1): a side learns of an attack at once. No skills, no shipyard, no career in LAN.

## Checks
`career.test.ts`, `careerView.test.ts`; screens on PC and phone. **Not checked:** many hours of play; the file on a real iPhone.
