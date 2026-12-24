# BS-1a: new rules of boarding (24 Dec 2026)

On top of AUD-3. Plan: `boarding-screen-plan-en.md` (decisions of 23 Dec). Decision D141. The rules change, the screen is still the old one.

## New in the game
- **The captain's cry.** A bot picks its style before you plan and shouts. The cry is true: traders 80%, pirates 65%, the navy 60%. The bot does not know your plan. The old screen shows it as a log line `THEY SHOUT: ...`; the presets and AUTO answer it.
- **Axes in the first wave.** It was one man, now six: before the throw we expect six ropes (`ropesGuess`).
- **Mast tops.** Places: sloop 6, caravel and fluyt 8, brigantine 10, frigate 16. A shot hits 25-53%. One hit puts out two cutters (they stand in the open); other men are harder: x0.5 for the attackers, x0.8 for the defenders.
- **Aim at the officer** (field `aim` of a plan). Each hit fells him with a chance of 40%. No button yet, only bots use it.
- **Officers.** Sloop 1 (-10% power), caravel, fluyt, brigantine 2 (-8% each), frigate 3 (-5% each), until the end of this fight. The last one down: the cry is always true.
- **Pikes.** A stock of 20-80 by class. A fifth of those in use breaks in a wave; refilled free in port. A defence without any fights at x0.9.
- **Wounded.** Half of the men lost count as wounded (`woundedA`, `woundedD`). They are still out: the number waits for the surgeon skill.
- **Ransom.** You may offer before the first wave too. The bot wants half up to 1.1 to 1, three quarters up to 1.6 to 1, above that only everything and only when shaken. A quarter too little: he names his own sum, PAY or REFUSE. Under 100 gold he takes nothing.

## The techniques in simple words
**A hidden choice.** The bot's style is written into the boarding (`nextA`, `nextD`) before you make yours. So a cry can be trusted as evidence: the bot cannot change its mind after seeing your plan.

**Rules as pure functions.** `resolveWave` takes numbers and a dice function and returns what happened. A test passes a constant 0.5 for the dice and checks every formula exactly. The same in Java: a method without fields that is given its `Random` from outside.

## Where to turn the numbers
`data/boarding.json`, block `wave`: `cryTruth`, `nests`, `officers`, `officerAim`, `cutterHit`, `coverHit`, `coverHitD`, `pikesNone`, `pikeBreak`, `stock.*.pikes`, `offerPoorRatio`, `offerFairRatio`, `offerMinGold`, `postAttack`, `postDefence`, `defenderBonus`. The words of the cries: block `cries`.

## Strength (700 fights a row, share of captures)
Your sloop 47 defends against a sloop 60, the style against the cry:

| Where the men go | You are taken |
|---|---|
| pikes | 66% |
| cut the ropes | 48% |
| tops, at the boarders | 63% |
| tops, at the officer | 58% |

The old screen: as in your fight (always HOLD, one cutter) 91%; BALANCED against the cry 74%; AUTO 69%.
You attack, 50 against 42: over the side 65%, guard the ropes 81%, tops 93%, tops at the officer 76%.
Two bots: 60 against 47 81%, 45 against 45 18%, 60 against 90 0%.

The arena, 7 runs of 90 minutes before and after (the same seeds 1-5, 5150, 777), fights with resistance: 116 before (repelled 17%, ransom 3%), 108 now (repelled 13%, ransom 3%). The goal of 15-25% is just missed: bots attack at about 2.8 to 1. The knob: `defenderBonus`.

## Different from the plan
- The defender is stronger (`defenderBonus` 1.0 -> 1.22): the bots' new plans send more men, without this the defence would lose more often.
- Cutting is a little harder (0.55 / 0.8 -> 0.5 / 0.75) and a holder is worth more (`holderFactor` 0.7 -> 0.3): GUARD ROPES was useless.
- The defenders' shooters hit men in cover at x0.8, not x0.5: MASTS in defence is no worse than pikes now.
- In the first wave a strong bot picks RUSH in 60% of the fights, it was always: else nobody needs the cry.

## Minor decisions
At most one officer a wave on each side. Three texts for a style. The arena log has no cries, only the log of your own fight (`CRY`). A living captain cries nothing yet (BS-1d).

## Checked
1869 tests (the new ones in `sim/boardingBs1.test.ts`), `tsc`, all builds. Arenas 5150 `733459e5f3fa84c1`, 777 `9d0d122d502181f2`, warnings 0: a new baseline, the rules changed. Chrome 1280x720 and 844x390: a defence, a ransom of 50% -> he wants 75% (2810 of 3747), refused, a wave; an attack. No page errors.

## Limits
- The old screen does not show officers, pikes or the shooters' aim; only bots choose a post (BOARD / GUARD ROPES and the others). All that in BS-1b.
- MASTS in attack is too good against a bot, which often cuts ropes. Look again after BS-1b.
- LAN: the host also sends the pages the bot's real style (`nextA`, `nextD`); the screen does not show it, but BS-1d must hide it. LAN was not checked in a browser.

## Next
BS-1b: the new screen in new files.
