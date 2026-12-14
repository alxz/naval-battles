# E1-2 (14 Dec 2026): merchants earn for the ports

## Rules (`sim/trade.ts`, numbers in `data/economy.json`)
- Every bot merchant belongs to a home port of her flag. Open pirates and renegades do not trade.
- Havana, Santo Domingo and San Juan make sugar and coffee; the other ports guns, powder and tobacco. A port buys what it does not make; the pirate havens make nothing and buy all (smugglers).
- She loads, sails to a buyer and on arrival (150 m) the port she **loaded at** earns for what is still in the hold: cargo thrown overboard is money lost. 10% goes to her own purse. Then she loads again: for home, or from home to a new buyer.
- Freight = tons x price x (1 + 0.1 x km by sea): the far ways pay more.
- A follower of a caravan goes where the leader goes.
- Cargo taken from a hold (warship, pirate, you) is sold in the next port that serves you: 1 gold a ton.
- A merchant sold in a pirate haven takes a nation flag (your note of 14 Dec); a warship stays a pirate.

## What you see
Port counters: `Trade: gold (cargoes)`. A message on selling taken cargo. Log: `VOYAGE:`, `TRADE:`, `SALE:` lines and a `port trade` summary.

## Arenas (90 min, seeds 5150 / 777)
Warnings 0 / 0. 58 / 50 voyages begun, only 6 / 3 arrived; 30 / 28 sales of taken cargo. The far ways are long and merchants are often caught: E1-3 (insurance, guards) and balance should look at this.

## Next: E1-3
Port payments (insurance, guards, prize money, sale duty); no money in the treasury, no pay, and merchants turn to other ports.
