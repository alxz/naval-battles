# E2-3: the Crown and the price list (16 December 2026)

Your answers of 16 Dec: the model "Crown, port, captain" with three rules, player credit with a limit and a free patch to 30%, the money of a nation from colonial goods instead of 12 gold a minute.

## The three rules (HOW: page "RULES OF THE WORLD", 4/4 on a computer, 3/3 on a phone)
1. Money comes from Europe: the Crown pays for sugar and coffee brought to a port of its nation.
2. All else costs gold: fee, repair, powder, hands; the flag sets the price (own x0.5, neutral x1.5, enemy x3, an enemy port sells no powder or hands); a port buys your prizes (at most half its gold).
3. No gold: your own flag gives credit, half of your next gold pays it back; any port that lets you in patches you free to 30%; pirates get no credit.

## In the code (`sim/economy.ts`, `sim/trade.ts`, `sim/port.ts`, `sim/prize.ts`; numbers in `data/economy.json`)
- **The Crowns** `world.economy.crowns`: Spain, France, England (start `crownStartTreasury` 6000) and the Brethren of the Coast for the pirate havens (`brethrenStartTreasury` 3000). The Dutch keep their guild (no Crown).
- **The only money that comes into the world:** `colonialGoods` sugar and coffee. When such a cargo arrives, Europe pays the freight; the Crown of the port of arrival (the Brethren at a haven) takes `crownDutyShare` 20%, the rest goes to the cargo's owner (loading port or Dutch guild). Other goods (guns, powder, tobacco) are bought by the port of arrival out of its treasury (E2-1).
- **Production 12 a minute is gone** (`productionPerMinute` 0); the upkeep of guns and garrison stays.
- **Tax and aid** once a minute (`stepCrowns`): a port above `reserveGold` 3000 pays 10% of the surplus to its Crown; a port under `poorBelow` 400 is topped up to `aidTo` 800 if its Crown has gold. Log `CROWN: the england Crown helps Port Royal with 650 gold`.
- **Repair for gold for everybody** (`repairPricePerHull` 0.3, `repairPricePerSail` 0.15 gold a point, times the flag factor) into the port's treasury; the nation's own warships (and a player in its navy) on the **Crown's warrant** (the Crown pays; powder and hands too).
- **Credit** (`creditShare` 0.3 of the ship's value, `repayShare` 0.5): only a person, only in a port of his own flag, never a pirate or a renegade; `ship.debt`; messages ON CREDIT / DEBT PAID; log `CREDIT:`.
- **Free patch** to `patchShare` 30% of hull and sails when she cannot pay (also when she cannot pay the fee); message NO GOLD FOR REPAIR, once a stay.
- **Fences at a haven** (`fenceShare` 0.6): a prize sold at a pirate haven is bought by fences with money from outside at 60% of its price, the haven keeps its duty. Found in the first 3 h arena (seed 777): the pirates bought their own prizes and went broke (Brethren 0, Pirate Haven 81).
- Port window (U): repair sold, Crown aid and tax, the price list. Economy window (P): a table of the Crowns. Arena log: `crowns (E2-3) treasury / colonial duty / tax in / aid out / warrants / lent`.

## Measurements (3 h arenas, seeds 5150 / 777, final build)
warnings 0 / 0; voyages 50 / 40; ports at the end 605-3029 / 602-2714 (no port broke); Crowns: Spain 6.4k / 4.5k, France 8.0k / 6.4k, England 5.2k / 11.6k, Brethren 4.2k / 0.3k; aid given 0-2.8k per Crown; repair sold 2.3k / 2.9k; prizes sold 20 (17.8k) / 22 (17.0k).

## Still open
- The Dutch guild still only grows (9.6k / 11.5k in 3 h): the next step gives every Dutch town its own purse and makes it pay (escorts, insurance, new ships).
- The Brethren are poor in some seeds (0.3k): watch it in your games; a share of plunder for them is the next knob.
- Stores of the ports (one number), villages, prizes back to the market (later steps).

## Checks
`npm test` 1406 (new `sim/e23.test.ts`), tsc, builds (game, test, host, headless), the HOW page on a phone (screenshot).
