# HYD-1: the hydra

27 December 2026, decision D186. Fourth and last step of the milestone "Reputation and myths" (`rep-myths-plan-ru.md`). Career, Solo and LAN. Sketch: `art/rep-myths/hydra.png`.

## The fight step by step
| Step | What happens |
|---|---|
| 1. The sea boils | nine dark patches 260 m ahead. 20 seconds to decide: turn away or load |
| 2. Nine dragon heads | in a ring (radius 105 m) that turns slowly and swims after the ship |
| 3. Fire | each head spits once in 23-36 seconds at a ship within 170 m. A red ring: where it falls. It flies 3.2 seconds |
| 4. A cut neck | a count from 75 over the stump, then, once only, a new head, lighter in colour and half as strong |
| 5. Victory | all nine down at the same time: 1200 gold at once, in LAN shared by damage |
| Leaving | nobody within 450 m for 45 seconds, or 9 minutes gone: she dives |

| Shot | A whole head (40) | A new one (20) |
|---|---|---|
| **chain** | 1 hit | 1 |
| round | 2 | 1 |
| grape | 7 | 4 |

A hit of the fire: the wound "fire", 1.5% of the hull and 1.5% of the sails.

## Not a second kraken
| Kraken | Hydra |
|---|---|
| the cold north | the warm south (y from 900), deep water, 1500 m or more from a port |
| holds the ship | does not hold: leave whenever you like |
| cut what is near | cut fast: the necks grow again |

## Trials (13 fights each, a captain played by a program)
| Who | How it ended |
|---|---|
| a captain under way: sloop, brigantine, frigate | 13 wins of 13, about 4.5 minutes, 63-97% of the hull left |
| the same, firing less often (brigantine) | 13 of 13, 59% of the hull left |
| caravel (2 guns) | 5 of 13 in 7 minutes: better to leave |
| a brigantine lying still | 4 of 13, sunk in nine |

The trials had a limit of 7 minutes; it was then raised to 9 to give small ships some room. A living captain errs more than the program.

## New idea: lead
To hit a moving ship one aims at where she **will be**: speed times the time of flight. The hydra takes only a quarter of it (`spitLead` 0.25), so the fire falls astern of a ship under way. With `spitLead` 1 she would be nearly unbeatable. The useful knobs: `spitLead`, `spitEveryS`, `regrowS` in `data/legends.json`.

## Different from the plan
1. Nine heads, not five, with the faces of dragons in three-quarter view, both eyes seen (asked for by the developer 27 Dec, `art/rep-myths/hydra-heads.png`). A head grows again after 75 seconds, not 20, and only once: when it grew twice the frigate never won within 7 minutes. 2. No mending of the hull within 500 m of her: a ship lying still mended herself in the fight. 3. The picture has its own file `scenes/HydraView.ts`, the sounds are in `tools/make_myth_sounds.py`.

## Small decisions
1. She comes only to a person with 60% of the hull or more and no enemy within 900 m; never in the arena. 2. Not together with the kraken. 3. Bots keep 330 m away. 4. The officer's order THE HYDRA: the guns take the nearest head. 5. Short words in the fight, a big card only for the victory. 6. Solo goes at x1 within 700 m of her. 7. A rumour in the gazette: NINE NECKS IN THE SOUTH. 8. The gold is paid at once, the coins on the water are only a picture.

## Code
New: `sim/hydra.ts` (`bearHydra`, `stepHydra`, `strikeHydra`, `spitAim`), `view/hydraShape.ts` (neck), `scenes/HydraView.ts`, `scenes/hydraHead.ts` (the dragon head), sounds `hydra-roar.wav`, `fire-spit.wav`. Numbers in `data/legends.json`, block `hydra`. World: `World.legends.hydra`, cause of loss `BY_HYDRA`. The dice are those of the legends.

## Checks
2485 tests (2471 before). Arenas of 90 minutes (seeds 5150 and 777): 0 warnings; she is not in them, as there are no people. LAN with one phone browser: warning, fight, card and 1200 gold, the page never fell behind the host.
