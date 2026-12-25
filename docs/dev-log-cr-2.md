# Dev log CR-2: the captain's skills (25 Dec 2026)

In a Career the captain grows: deeds bring fame (job 30, ship sunk 20, ship taken 30, village 40, treasure 20), fame brings levels (ten), every level one point. The skills belong to the man: they stay when the ship is lost or changed.

| Skill | One point | All five |
|---|---|---|
| COMBAT | loading -2%, spread -4%, boarding +3% | -10%, -21%, +14% |
| NAVIGATION | speed +3%, turn +2%, faster against the wind | +15%, +7% |
| TRADE | yard and repair -5%, prizes and jobs +5% | 25% |
| SURGEON | 10% of the men lost in a sea fight come back | 50% |

Nine points for twenty places: he must choose.

The screen: LEVEL n!, a gold star beside the GOALS flag while a point is unspent; the star, key J or CAPTAIN in the pause window open the captain's window with a portrait that changes with skills and level.

A career older than CR-2 gets the fame of what is already done.

**Idea: one code for bots and for you.** Bots have had `battleSkill` and `seamanship` since M3; the captain's skills write the same two numbers on his ship, within the range of the best bots.

Minor decisions: the surgeon works after 45 quiet seconds, does not count the wounded of a boarding twice, never fills above the full crew; the extra pay comes from the port's treasury and never exceeds it; hiring is not discounted (a man costs 1 gold); points cannot be taken back; numbers in `data/career.json`, `captain`; the shipyard and the captain share `scenes/LevelsWindow.ts`.

Not yet: the Command skill (CR-4), a smaller penalty at night and in storms, men lost at a village. LAN and plain Solo are unchanged.
