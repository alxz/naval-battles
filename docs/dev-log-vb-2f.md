# VB-2f: spies and people

26 December 2026, decision D178. Plan: `vb-2-plan-ru.md`, parts 7 and 10 (Russian). The last step of VB-2.

## A new idea: news you cannot be sure of
There are two witnesses before a round: the shout of their captain (it may be a lie) and the whisper of your man inside (right two times out of three). When they agree, it is almost surely true. A computer weighs them by the rule of Bayes (`styleOdds` in `sim/assaultBrain.ts`).

## What is new
- **The man inside.** A spy who gets in (40 gold) stays and whispers their style before every round; the plate counts how often he was wrong. With a living captain on the walls he hears only the first order of a round: a change of mind is a bluff.
- **Counter spies.** On the walls, before the fight, 40 gold, once a landing: a spy inside, or one who comes later, is bought and always lies. The attacker is not told. A computer stops listening after two wrong whispers.
- **Men of straw.** `STRAW` among the things to prepare: 35% of the garrison (4 at least) in straw on the weakest road in sight; a spy is fooled too; after round 1 all is plain. Villages without a captain do it on about one day in five.
- **An informer from the tavern.** 120 gold (100 by night): a man in one of the near garrisons. When your boats come he is inside already: the true watch, no straw, no alarm, both secret deeds still free.
- **A revolt.** A fifth secret deed, 100 gold, in a village taken by force or worn down by a siege (courage -15): 60% by night, 35% by day, hunger up to +30%, an informer +20%, half with a captain on the walls. A fifth of the guard must hold the square, courage -6. Bots call it against your villages as well, when a storm alone is too risky.

## LAN
Only the page of the village's captain shows that a spy was bought (event `villageCounter`); the world copy for the wire does not hold it. Commands `villageCounter`, `villageDeed` revolt, `villageTrick` dummies.

## Measured
300 storms a number, the gate with a powder keg, led by the bosun. Garrison / party: nothing, a spy, a bought spy, a revolt, spy and revolt. 26/26: 39, 59, 19, 68, 79%. 26/30: 60, 74, 37, 84, 90%. 32/36: 48, 69, 35, 77, 84%.

## Arenas
Two of 90 minutes (seeds 5150 and 777): warnings 0. 23 storms, 21 won. Men of straw stood twice, a relief ran 6 times. No bot needed a revolt or a spy: they won without, or the enemy was far too strong. Where a revolt decides, a bot calls it: a test shows that.

## Numbers
`client/src/data/assault.json`: `spies`, `deeds.revolt`; the price of the informer in `data/tavern.json`. Rules `sim/spies.ts`, words `view/spyView.ts`.
