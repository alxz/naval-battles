# REP-1: reputation

27 December 2026, decision D183. First step of the milestone "Reputation and myths" (`rep-myths-plan-ru.md`). Career, Solo and LAN.

## What is new
Every captain has a **name** with five sides: England, Spain, France, the Dutch guild, the Brotherhood. A number from -10 to +10, 0 at the start. It belongs to the man: a changed or lost ship does not touch it.

| Number | Name | What it gives |
|---|---|---|
| +7 and more | hero | prices -20%, jobs pay +25%, a great job every day, a letter of marque for half |
| +3 .. +6 | friend | prices -10%, level II of the yard, a letter a quarter cheaper |
| -2 .. +2 | stranger | as before |
| -3 .. -5 | bad name | prices +25%, no work and no letter from the governor |
| -6 and less | cheat | prices x2, no work anywhere at this side |

## Deeds
| Deed | Name |
|---|---|
| a job done | +1 |
| a village relieved, a governor's hunt or guard | +2 |
| an attack they hear of | -5 and an enemy |
| a hunt on a pirate taken | Brotherhood -1 |
| a warship taken; a prize sold in a haven; a ransom | Brotherhood +1 |
| a Dutch merchant taken back from pirates | guild +1 |

## A dropped job
- The price is told before: in TAKE THIS JOB?, on the board, in GOALS, in the question before you drop it.
- The first -1, the next in a row -2, the third in a row: a cheat. A job done clears the count at that side.
- That port (or governor's house) gives no work for a game day, 12 minutes.
- A costly load (valuables, blockade) is handed back where it came from, or paid for. No gold: theft, 3 more.
- Free in the first minute, and when the goal was lost through no fault of yours.
- Leaving the merchant in your care counts as a dropped job for the guild; losing her in a fight does not.

## Mending a name
Gold at the board of the port or at the governor's, a point at a time up to 0: 80, 120 (bad), 200 (cheat). Without it a cheat could never come back, for nobody gives him work. Good deeds are free.

## Letter of marque
- It costs **400** (was 250); 300 for a friend, 200 for a hero.
- **The Crown takes a share of every prize sold**, by the custom of the port of the sale: English 10%, French 12%, Spanish 15%, a haven 0%. The gold goes to the nation of the letter. Your own old ship sent to the auction is not taxed.

## Shipyard
Level I costs 0.3 / 0.4 / 0.3 of the ship's worth, level II 0.9 / 1.05 / 0.9. Level II is stronger: hull -30% harm, guns +30%, sails +13%; only for friends of the port (+3).

## Where to look
The page YOUR NAME IN THE CARIBBEAN: the star, CAPTAIN in the pause window, the touch menu and the port. The port card has a row YOUR NAME, and its prices already count it.

## New concept: one function for a price
A price has three factors: flag, name, haggling. `priceFactor` in `sim/relations.ts` puts them together once, with a floor of 0.4 and a ceiling of x3, for the rule and for the screen. So the price on a button is always the one that is paid.

## Small decisions
1. The drops in a row are counted at each side by itself. 2. A passenger brought late costs only the pay. 3. A hero's extra pay is not held back: it comes from the treasury as far as it goes. 4. Resale of yard work 0.35 (was 0.5), else a hero with a letter could earn on it. 5. In Solo and LAN an attack does not change the name (war goes by the flag). 6. On a LAN the name is kept on the captain's ship while that sea lives. 7. Bought peace lifts the name to -2. 8. J opens the captain's window only in a career. 9. A ransom gives only a plus: that word cannot be broken yet. 10. One letter at a time, as before.

## Code
New: `sim/standing.ts`, `sim/goodName.ts`, `data/standing.json`, `view/goodName.ts`. Field `ShipState.repute`, command `mendName` (in `net/commandCheck.ts`), event `repute`. `dropCost` (`sim/contracts.ts`) serves the rule and the screen. `crownShare` (`sim/prize.ts`), rates in `data/career.json` `prizeShare`. Not to be mixed up with `reputation()` in `career.ts`.

## Arenas
Two of 90 minutes (seeds 5150 and 777): 0 warnings. Bots have no name, so nothing changes for them. 2414 tests (2377 before).
