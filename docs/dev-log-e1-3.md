# E1-3: the Dutch only trade; what the ports pay out (14 December 2026)

Your decision on the Netherlands and the third step of E1 (`world-ideas-economy-en.md`).

## The Netherlands
- No Dutch warships, villages or ports. Honest merchants are Dutch, but for 25% under English, Spanish or French colours. Smugglers stay as before; pirate merchants stay rare and hidden.
- The Dutch guilds have one common purse (3000 gold at the start). It lives in the world state for the session; SQLite later.
- A Dutch cargo: the guilds earn, 40% goes to the ports as duty (half where loaded, half where landed). A run to a pirate haven is contraband: no duty.
- The guilds pay for the escort, the village tolls and the insurance of their ships. Dutch merchants pay the port entry fee from their own purse, like everybody.

## Payouts
- Sale duty: 10% of every prize sold stays with the port.
- Insurance: 150 gold for a merchant sunk or taken out of a caravan or from beside her escort (from the guilds or the loading port), once a voyage.
- Prize money: 100 gold to a nation warship that sinks a pirate or an enemy warship, from the nearest port of her flag.
- An empty purse pays nothing. A home port with less than 200 gold loses its merchants to the richest port of their flag, else of another nation (and they take its colours).

## Also
- A warship under an order to take a village no longer looks for fights on the way: it answers only the ship that hit it within 300 m.

Numbers: `data/economy.json`. Code: `sim/payouts.ts` (new), `sim/economy.ts` (`purseAt`, `payerOf`), `sim/trade.ts`, `sim/nation.ts`, `sim/renegade.ts`.

## Not done
- Nations do not treat Dutch merchants as neutral: any warship of another flag may still attack them.
- The guild purse shows only in the arena / battle log summary, not on screen.

## Checks (two 90 min arenas, 0 warnings)
| Seed | Dutch cargoes | Guild purse (from 3000) | Villages taken | Tolls | Insurance / prize money |
|---|---|---|---|---|---|
| 5150 | 9 | 5366 | 9 | 28 | 4 / 2 |
| 777 | 12 | 10750 | 7 | 8 | 2 / 1 |

No port and no guild ran out of gold. Villages taken are up (VIL-9 test arenas: 5 and 2).
