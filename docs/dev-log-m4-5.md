# Dev log: M4 step 5 (3 Dec 2026), lifeboats (D84), numbers from the arena

**Version `M4 5`, 789 tests.** Arena 90 min seed 5150: warnings 0.

## Lifeboats, first version (D84)
- A ship that **sinks** launches one boat with 5% of its crew (`LIFEBOAT.share`, fewer than 2 men: no boat). Not for an abandoned hull (you took a prize as your ship). Data: `boarding.json` `lifeboat` (`share`, `minMen`, `seconds` 120, `pickupM` 30, `maxSpeedMs` 6, `driftMs` 0.4).
- The boat drifts down the wind; a ship within 30 m, going at most 6 m/s, not struck, with room in its crew, takes the men aboard (D64: never above its full crew). Untaken, the boat vanishes after 2 minutes.
- Code: `sim/lifeboat.ts` (`boatMen`, `menTaken`, `stepLifeboats` at the end of every step), events `lifeboat` and `rescued`, `World.lifeboats`. View: a small brown boat (6 x 3) drifts and fades in `scenes/Cannonballs.ts` (it fades at the end of its life, it does not vanish at the moment of the rescue: first version). Log lines `LIFEBOAT:` and `RESCUED:`, summary line `lifeboats:`.
- Bots do not look for boats yet (so rescues are rare: 12 boats, 2 men taken in 90 min). Seeking boats and a small score are parked for later.
- Tests: `sim/lifeboat.test.ts` (5).

## Arena numbers (seed 5150, 90 min)
- 37 strikes, 2 re-hoisted; 34 grapples, 34 captures, **0 repelled**; 30 prizes sent, 11 sold (15 500 gold), 9 retaken, 0 lost; plunder 23 648 gold.
- Per class: caravel struck 20 / lost 6, fluyt struck 10 / lost 6, frigates and brigantines never strike.
- Not yet tuned: the plan asks for strikes in 40-60% of lost fights for traders and 10-25% for warships; the log shows struck ships, not struck-per-lost-fight, so I did not change numbers blindly. The "0 repelled" shows that bot boardings only start when they are sure to win; repelled boardings will come with your player test and D96.

## Left in M4
Your browser tests on PC / iPad / iPhone, the 4 h arena (also closes the M3c check), folding plan v0.7 (4.7, M4 checklist, D92-D97), the decision about D97 (Solo sides).
