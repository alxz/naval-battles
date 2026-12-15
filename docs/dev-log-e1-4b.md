# E1-4b: the logs of 15 Dec, caravans that keep together, the wind in the merchants' choice, the help pages (15 December 2026)

Your logs: arena `1352` (3 h 40 min) and Solo `1411`; your notes on routes and wind, the cargo thrown over the side near a port, the caravans that scatter, one escort, and the help page.

## What the logs say about E1-4 (balance)
- Arena 3 h 40 min: warnings 0, nobody stuck, no TOWED FREE needed; 188 collisions is as before; fees by relation: enemy 39, friend 44, neutral 10, own 29. The second English port lives (English Harbour treasury 3636, 4 cargoes). Nothing broke in the E1-4 balance.
- The Dutch guild purse grows with time (18 496 gold at 3 h 40 min, 5 000 an hour); port treasuries 2 000-8 000 (they began with 500). There is no money sink yet (parked in `world-ideas-economy-*.md`).
- Solo: no Dutch merchant at all (guild 3000 / 0): the same bug as in the LAN host (E1-4), in the place I had not looked at: `SeaScene.restart` settled the flags before the bots were written down. Fixed (the human is named).
- The arena log was drowned: 4028 of its 12000 kept lines were one ship choosing a new port again and again.

## Bugs found (all with a probe of the arena, seed 5150)
1. **The voyage storm**: a follower of a caravan whose leader sails to a port that is closed to her (`blockedPorts`) took the leader's port at once, was refused it, chose a new one, took the leader's again... every step, for two minutes (4028 lines). Now such a follower leaves the caravan (`sim/trade.ts`, `releaseFollower`).
2. **Followers ran off**: a trader in a caravan whose bot knew an enemy (always in the arena) sailed her own way to the port at full sail, as a lone trader. The leader, waiting for her, crept at 30% sails (the log says the leaders eased their sails for 70 minutes in all), the follower got 3600 m away. Now a trader in a caravan always keeps her station, with an enemy known or not (`sim/bot.ts`, the `trade` branch calls `cruise`), and the leader waits also then. A test (`convoyCohesion.test.ts`, 10 minutes of the arena) says: a follower that is not fleeing was farther than 2500 m from the leader in 20% of the samples before, in under 8% now.
3. **Cargo over the side near a port**: a trader threw cargo when any enemy within 450 m came a little closer (also when she herself sailed up to a warship that lay still, or lay in port). Now only when the enemy is really coming at her (bow toward her, closing) and never inside the safe water of a port. Thrown in the arena: about 80 times in two hours, now 40-47 in 90 minutes.
4. **One escort**: by design, one per caravan. Now one for every three traders (`data/convoy.json tradersPerEscort`: 4 traders = 2 escorts), as many as the escort cap lets.

## The wind and the far ports
`windFactor` (`sim/trade.ts`, `data/economy.json upwindDeg 70, upwindWeight 0.35`): the weight of a port in the merchant's choice is multiplied by 0.35 for a way straight into the wind and grows to 1 at 70 deg from it. Convoys: the leader eases to 50% (was 30%) when a member is 1000 m behind (was 600). The options we did not take yet (ETA by the polar diagram, trade winds, a fast journey for Solo mobile) are in `world-ideas-routes-convoys-*.md`.
The arena log has a new line `voyages (E1-4b ...)`: how long the merchants need, going east and going west, the slowest ways.

## The help page
HOW has pages (NEXT, key N / right arrow / space): keys and mouse in three pages (sailing and fighting; chart, view and windows incl. Y U P L O; the gears menu and the modes: what needs the gear and its code of the day, Solo / Arena / LAN differences), touch in two. `data/howto.json`, `howLayout` has the NEXT button.

## Checks
`npm test` 1357 passed (184 files), `npm run build`, `npm run build:test`, the headless bundle rebuilt; screenshots of the HOW pages (computer 1280 x 720, phone 844 x 390). Two arenas of 90 minutes (E1-4 numbers: your 3 h 40 min log, and my E1-4 arena of the morning):

| | seed 5150 | seed 777 | before (E1-4) |
|---|---|---|---|
| warnings / stuck / TOWED FREE | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| voyages ended in 90 min | 29 | 25 | about 14 (19 in 2 h) |
| followers within 700 m of the leader | 81% | 78% | 50% |
| followers beyond 3000 m | 11% (one caravan) | 2% | 11% |
| leaders eased their sails (minutes) | 45 | 61 | 70 in 2 h, 137-173 in the first try |
| cargo thrown over the side | 59 | 42 | 82 in 2 h |
| pace of a voyage (straight line) | 4.7 m/s | 4.6 m/s | 1.5-4.5 |
| Dutch purse | 8009 | 7364 | 9227 / 11524 |

(The first try with the leader easing to 30% at 600 m gave 26 / 15 voyages and the leaders crept 173 / 137 minutes: the eased pace is now 50% at 1000 m.)

## Decisions I made
Escort rule 1 per 3 traders; leader eases 50% at 1000 m; upwind weight 0.35 from 70 deg; the trade branch of a follower goes through `cruise`; the throw rule uses `huntedBy`; help in 3 + 2 pages; the arena log voyage line by straight-line km.

## Not done
The way in a convoy under attack (close up or scatter), the formation, the choice by ETA (see parked), money sinks, the Dutch neutrality in fights; phone/iPad tests; the help page only in English.
