# Dev log: M4 step 9 (4 Dec 2026), caravel surrenders less, bold pirates

**Version `M4 9`.** 804 tests, build and `build:test` ok. Your yes to the proposal from M4-8.

## Your logs 23:37 and 23:49
No errors. Solo: you took pirate brigantine 6 (3 rounds, you lost 17 men, they 14) and a Spanish frigate sank your 5-man sloop 34 minutes later. Arena (M4 8): the salvage line works (3 times, 200-400 gold and 1 man each), 15 prizes sold.

## Changes (numbers in `boarding.json`)
- **Class factor** `surrender.classFactor` = `{ caravel: 0.35 }`: multiplies the strike chance of that class (also the hopeless-trader chance). Test in `surrender.test.ts`.
- **Bold pirates** `boarding.botBoldRatio` 1.2 and `botBoldShare` 0.5: a pirate with at least 1.2 x the target's crew, within 500 m, boards even a sound target if its pair hash (`isBoldPair`, no random draw in a think step) falls in half of the pairs. So some boardings are repelled. Tests in `boarding.test.ts`.

## Arena 90 min, three seeds (5150 / 7 / 99), warnings 0 / 1 / 0
| | lost fights struck, caravel | fluyt | repelled boardings |
|---|---|---|---|
| before (4 h, 5150) | 82% | 39% | 0 of 67 |
| seed 5150 | 67% | 67% (3 fights) | 0 of 24 |
| seed 7 | 58% | 45% | 3 of 51 |
| seed 99 | 55% | 50% | 1 of 31 |

- Caravel and fluyt now sit near the 40-60% target. Repelled boardings exist, still rare (4 of 106).
- Side effect: sloops and brigantines now struck in 35-100% of their lost fights (target 10-25%): bold pirates board them and they give up in the rounds. This is the next number to look at, with more seeds.
- The one warning (seed 7): frigate #10 aground for 20 s in mode `port` near Hispaniola (-898, 1182); an old kind of event, not from this step.
