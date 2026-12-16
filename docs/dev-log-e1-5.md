# E1-5: powder and new hands are sold (16 December 2026)

Your answers: only powder and new hands cost gold (repair stays free); a ship with little gold buys what she can; prices follow the same flag factors as the entry fee.

## Rules (`sim/port.ts` `stepPortRepair`, `sim/ammo.ts` `buyAmmo`, numbers in `data/economy.json`)
- **Powder** = chain and grape shot (round shot is not counted yet). One broadside costs `chainPrice` 3 / `grapePrice` 2 gold, times the class factor of the ship (sloop 1 ... frigate 3) and the port's dues factor (own x0.5, friend x1, neutral x1.5; an enemy port sells none, as in E1-4). Chain is bought first.
- **New hands**: `crewPrice` 1 gold a man times the dues factor (no class factor). Each whole hand is paid as he signs on; with less gold fewer sign on.
- **No gold = nothing bought** (the hands still sign on up to 60% of a full crew when the fee was not paid, as in E1-1).
- The gold goes into the port's treasury; the counter `supplies` (port counters U, arena log line `supplies sold ... per port`).
- A world without port money (old tests) gives both for nothing, as before.

## Checked
`npm test` 1385 (5 new in `sim/supplies.test.ts`), tsc, builds. Arenas 5150 / 777, 90 min: warnings 0; supplies sold 65 / 121 gold in all.

## What it means
The bots use little chain and grape and lose few men at the ports, so this is a **small sink**, not the answer to the Dutch purse (6.5k / 3.9k after 90 min). For you as a captain it is real money. The prices are numbers in `economy.json`; raise them to feel it. A bigger sink (round shot counted, repair for gold, port upkeep) is a separate decision.

## Not done
- Repair for gold (you chose to keep it free).
- Round shot stock; a market screen (E2).
