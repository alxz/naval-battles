# LIFE-1 and HC-6b: a living sea and the thin gun strip (22 Dec 2026)

Why: in your Solo test one bot out of eight fired in 80 minutes. The review and the next steps: `solo-depth-plan-en.md`. Decision D123.

## The fleet (`sim/fleet.ts`, `data/fleet.json`)
- **24-28 bots** in Solo and LAN: 40% merchants, 25% pirates, the rest warships of four nations. 30% start 900-2600 m from you, the others near their ports.
- **The nations are at war** by `relations.json`. The Dutch are neutral to the nations; pirates attack everybody but their own. A bot picks a target only by the flag it can see, so a false flag works on bots too.
- **Convoys and escorts** in Solo are now the same as in the arena: warships hire on to merchants, the Dutch included.
- **Replacement**: 60 s after a ship is sunk, a new one sails from the port of her flag nearest to the place of loss: same class, new name. If you are within 600 m of that port, the next one is used.
- **Names** (`data/shipNames.json`): 50 for pirates and 40 for each nation, up to 16 letters. They show on the target card (computer, when the flag is seen), in the pause list, messages, hunt jobs and the log.

## Goals, ports, finds
- A new goal of another kind comes 20 s after GOAL DONE or GOAL LOST.
- A bot without money no longer waits in port for a repair it cannot pay. This rule works in the arena too.
- Finds are not born while you are in safe water, and keep 300 m apart.
- END GAME judges by your own score: the nations now sink each other without you.

## Interface
- Port card: 90% of the screen on a computer, 95% on a phone. BOARD tab: a wide column with the job, a narrow one with pay and time.
- PAUSED: buttons in a column on the right, the ship list scrolls by wheel or finger. The list has only the ships you met.
- **HC-6b**, the computer gun strip (210 x 30, 20% more see-through): a cannon icon and the port circles, angle and range, a cannon icon and the starboard circles; more than six guns a side go in two rows; the bow and stern guns are thin bars in the centre. The hint Q / E / SPACE / + and - shows on hover. The version number moved under the strip.

## Fixed on the way
- The foe list in the GOALS scroll lost the target ship if she stood after the 16th place.

## Checks
1704 tests, tsc, 4 builds. Arenas 5150 and 777, 90 minutes each: warnings 0. Solo without a screen, 40 minutes each for navy, pirate and renegade (6 runs): 770-1040 shots, 8-15 ships sunk, all replaced, about 4 ships on escort on average, warnings 0. Screens 1280x720 and 844x390 in headless Chrome: sea, target, pause, port, BOARD, new goal; no page errors.

Network: 44 KB/s per player instead of 34 with 14 bots (`--snap 2`: 27).

## Limits
- The first steps of a new game build the path grid: a stall of about 2-3 s, as before.
- The phone target card has no ship name: there is no room.
- A battle kept before this version is not resumed (`SESSION_VERSION` 2).
- Not tested on a real phone or in LAN with two clients.
