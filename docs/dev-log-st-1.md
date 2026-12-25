# Dev log ST-1: position in a sea fight (24 Dec 2026)

## New idea: raking fire
A ball **across** the deck meets one side. A ball **along** the deck (into the bow or the stern) passes every gun and every man. That is why captains tried to pass astern of an enemy.

| Where it hits | Men | Hull | A gun thrown over |
|---|---|---|---|
| side | x1 | x1 | no |
| bow | x1.5 | x1.15 | 30% |
| stern | x2 | x1.3 | 50% |

"Along" means within 30 degrees of the keel. A gun thrown over is not lost, it loads anew. Only round shot does it. One rule for all: player, bots, forts.

## What you see
1. **The plate RAKE HER STERN! / RAKE HER BOW!** You lie at the bow or stern of the ship on the target card and a side bears. Always at one place, high on the screen.
2. **Two yellow cones** at the target while you aim (SHIFT on a computer, a tap on a phone). The one you stand in is brighter.
3. **YOU RAKE HER STERN** after a hit; **THEY RAKE YOUR STERN: TURN** when it is you.

## Three characters of captains
| Character | How he fights | Share |
|---|---|---|
| GUNNER | chain into the sails from 125 m first, then farther off than usual (+25 m), aims better, tries to pass astern | 35% |
| BOARDER | comes close (-55 m), takes grape earlier, rams more, is content with a smaller advantage in men | 30% |
| CAREFUL | leaves earlier: at 42% of the hull, not at 30% | 35% |

Look at a ship through the spyglass from where her flag can be seen: the word stands over her, and later in her window (row CAPTAIN). Traders have none.

## Numbers
`data/damage.json` (`rake`) and `data/bots.json` (`characters`).

## Minor decisions
1. The plate and the cones are a little stricter than the rule (26 degrees, not 30), so they never promise too much.
2. A character takes no random number of the game: ships and skills of a seed stay the same.
3. Bots do not yet hide their stern on purpose. That is for ST-3 (manoeuvres).

## Arena: 4 battles of 90 minutes, before and after
| | Before | After |
|---|---|---|
| Fights lost (sunk and taken) | 143 | 124 |
| Sunk | 50 | 42 |
| Taken by boarding | 93 | 82 |
| Boardings repelled | 12 (11%) | 14 (15%) |
| Men lost to shot | 2123 | 2549 |
| Collisions | 301 | 382 |
| Warnings | 0 | 0 |

27% of the balls that hit a hull come in at the bow or stern, though the bots hardly try for it. More collisions: the boarders come closer. Fewer fights end: careful captains leave earlier. Seeds differ a lot (one: 17 and 7 sunk, another: 11 and 15), so the finding is only that the balance is not broken; your own play will tell more.

## Checks
1977 tests, `tsc`, all builds, arenas (warnings 0). Screens: PC 1280x720, phone 844x390, iPad 1180x820. **Not checked:** real devices.

