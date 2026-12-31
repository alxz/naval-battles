# ECO-1a: wages and food

31 December 2026, decision D210. Plan: `upkeep-plan-ru.md`. The developer chose on 31 December: career only; food is bought by itself up to a chosen store; a companion's crew costs the same; no pay means an angry crew, then men who leave. Picture: `art/eco-1a/eco-1a-screens.png`.

## The rule
One bill at dawn (a day is 12 minutes), for the men of all his ships, from one purse and one store. The first dawn is free.

| | How much | If there is none |
|---|---|---|
| wages | 1 gold a man | guns load 15% slower; from the second day in a row 10% of the men leave in a port, once a day |
| food | one ration a man | 5% of the men are lost every day, guns load 25% slower |

- A port fills the store up to 3, 5 (at first) or 10 days: 0.5 gold a ration times what the port thinks of him (`priceFactor`). An enemy port sells too. Beyond one day it leaves him the gold of the next wages. No gold: bread for one day.
- His own village fills it for nothing.
- He chooses how full a crew a port signs on (half, 3 of 4, whole); nobody is dismissed.

## How
`sim/upkeep.ts` `stepUpkeep` (from `stepCareer`), state `CareerState.upkeep`, numbers `data/upkeep.json`. `ShipState.grim` is written once a second on his ships and read by `grimReload` (`sim/guns.ts`). `crewWanted` is asked in `stepPortRepair`. Command `setStores` (host only), event `upkeep` (`dawn`, `paid`, `left`, `stores`). Words `view/upkeep.ts`, short words `upkeepShort` in `view/shortMessage.ts`; `CardView.serviceActions` are the buttons of the services page.

## Minor decisions
- Only the last day is owed; it is paid as soon as there is gold.
- A crew never falls below the men who sail the ship.
- The bill waits during a boarding and while boats are ashore.
- A new ship after a loss: food for 5 days, no debt, a free dawn. An old career gets the same.
- Bots, Solo, LAN and the arena are unchanged.

## Next
ECO-1b sharing the plunder, ECO-1c the village.
