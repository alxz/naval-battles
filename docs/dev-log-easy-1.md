# EASY-1: cabin boy or captain

31 December 2026, decision D211. The developer asked for a game without micromanagement. His answers: Solo and career; repair and powder for nothing; before ECO-1b. Picture: `art/easy-1/easy-1-screens.png`.

| | CAPTAIN | CABIN BOY |
|---|---|---|
| port entry, repair, powder, men | gold | free |
| wages and food (career) | every dawn | none |
| debt to the Crown | may happen | never |
| a dropped job | gold and name | nothing |
| a lost ship in a career | half the gold | none |
| an enemy port sells no powder and no men | yes | yes |
| shipyard, tavern, governor, witnesses, prizes | yes | yes |

Bots pay as ever.

## How
`World.easy` (host only in `FIELDS`), `sim/easy.ts` `isEasy(world, shipId)`: asked in `stepEconomy` (no fee), `stepPortRepair` (no money of the port = all free), `dropCost`, `brokeWord`, `stepUpkeep`, the purse of a lost ship. Command `goEasy` (host only, one way). The question: `data/rules.json`, `view/easyMode.ts`, state `rules` of `TitleScene` on the layout of the sides; the last answer is kept in the browser (`csg.rules`). Pause window: `BattleSession.pressRules`.

**A new cost or penalty must ask `isEasy`.** ECO-1b: a cabin boy is not asked about the shares.

## Minor decisions
- Mending a bad name with gold and the fee of a village (20) stay.
- Old saves open with the captain's rules.

## Next, if wanted
EASY-2: help in a fight and less text for children; a short plan first.
