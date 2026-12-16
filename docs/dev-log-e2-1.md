# E2-1: the ports pay (16 December 2026)

Your answers of 16 Dec: the port pays for prizes from its treasury (at most half of it); a poor port is weaker (guns and fleet); start with E2-1. (The Dutch purse per town is not in this step, see the end.)

## Rules (`sim/economy.ts`, `sim/port.ts`, `sim/prize.ts`, `sim/trade.ts`, `sim/shore.ts`; numbers in `data/economy.json`)
- **Production (the only gold that is made):** every port makes `productionPerMinute` 12 gold a minute.
- **Upkeep:** a minute costs each port `gunUpkeepPerMinute` 1 gold a gun and `garrisonUpkeepPerMinute` 4 (`stepPortBudget`). Whole gold pieces, the fraction waits (`spendTreasury`).
- **Start treasury 2500** (was 500): a reserve, so the first prizes of a Solo game are paid.
- **A prize is bought by the port** where it is sold: the captor gets the price less the 10% duty, but at most `prizePayShare` 50% of the treasury; the treasury pays it (before, the gold came from the air). A bounty is paid out of the same purse.
- **A cargo is paid by the port it arrives at** (before: the loading port was paid by nobody): the destination treasury pays the freight (a poor one pays what it has) to the loading port (or to the Dutch guild minus the duties). The captain's 10% share is taken from it.
- **A port keeps its own warships:** a warship of the port's flag (pirates at their haven) is mended, supplied with chain and grape shot and given new hands **at the port's cost** (`repairGoldPerHull` 0.1, `repairGoldPerSail` 0.05, the prices of E1-5 for hands and powder). A merchant pays herself, a foreign ship is mended free as before (her fee covered it).
- **A poor port** (treasury under `poorBelow` 400): its shore guns reload `poorReloadFactor` 2 times slower, and it does no repair work for its own fleet when the treasury is empty.
- The merchants' `rehome` rule (a port under 200 gold loses its merchants) is unchanged.

## Measurements (3 h arenas, seeds 5150 / 777, warnings 0)
- Treasuries at the end 192 - 3827 (before: 1.2k - 5.4k and growing in 90 min): the money circulates and some ports are poor (Pirate Haven 192, Cutlass Cove 240 in 5150; English Harbour 228 in 777).
- All the ports together 17.9k / 17.6k after 3 h (before about 25k after 90 min).
- Voyages 45 / 25; prizes sold 19 (14.1k gold) / 18 (14.3k) (before 28k in 90 min); Dutch purse 7.3k / 4.4k.
- Supplies sold 330 / 340 gold.

## Counters
Port window (U): made, upkeep, own fleet, paid for cargo, for prizes. Arena log: the line `port budget (E2-1) made / upkeep / repairs of own fleet / freight paid / prizes bought`.

## What to watch / tune
- A poor pirate haven cannot repair pirates: if it is too hard, raise `productionPerMinute` or lower `repairGoldPerHull`.
- The number that matters is the average treasury of the ports: 2000 now; the reserve of the proposal.

## Not done (E2-1b and later)
- A Dutch purse for each town (the guild purse is still one); escorts and insurance paid out of it.
- E2-2 stores of powder, shot, timber; E2-3 villages; E2-4 bounties, the insurance fund.
