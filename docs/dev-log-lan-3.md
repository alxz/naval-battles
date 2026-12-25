# Dev log LAN-3: an own flag for every captain (25 Dec 2026)

## Why
The developer saw no choice of a nation for the second player. The log showed the reason: the iPhone came into a running game, so it was shown no lobby and got England, like the PC. Both ships also appeared at one point and bumped.

## What was done
| Before | Now |
|---|---|
| one person chose the side for all | everyone chooses for himself |
| entering a running game: no choice | THE GAME IS ON: CHOOSE YOUR FLAG, then SET SAIL |
| a separate side RIVALS | not needed: different flags = enemies, the same = allies |
| buttons with words | pictures of flags; the chosen name above, a caption under each |
| captains of one side at one point | the second appears near, but at a distance |
| all names of people yellow | an ally yellow, an enemy red |

Two lines under the flags: WITH YOU and AGAINST YOU.

## Five flags
Spain (Cross of Burgundy), France (golden lilies), England (St George), pirates (JOLLY ROGER, black), renegade (BLOODY FLAG, red with a skull and sabres; above it RENEGADE: ALONE AGAINST ALL).

**Why red.** The inverted black flag explained nothing. The red flag meant "no quarter", and it is never taken for the black one, even small on a ship. It is used in Solo too. Two renegades are enemies of each other as well.

## New idea: the side belongs to the person, not to the world
The world had one field "whom the people serve". Now every captain has his own; forts, villages, patrols and orders ask about this captain.

## Minor decisions
1. Back with the same flag: your ship goes on. Another flag: a new sloop.
2. A page that reconnects by itself (a sleeping phone) goes straight to its ship, no lobby.
3. NEW SEA keeps the flags; the browser remembers the choice too.
4. No limits: all four may take one flag.
5. The captain's own log has a fight line: hits, wounds, raking.

## Fixed on the way
A phone held upright hung the title page ("Invalid array length"; an old bug, Solo too). Now it shows the request to turn the device.

## Checks
Tests `net/lanSides.test.ts`, `host/lanHost.live.test.ts`, `view/bigFlags.test.ts`. A real host with three pages: PC England, phone 844x390 France, iPad 1180x820 a renegade entering a running game; the PC storms a French village, the phone gets the defence card. The lobby with four captains on a phone 390 and 340 high: SET SAIL is whole. **Not checked:** real devices and Wi-Fi; a fight of four people at once.
