# E1-1 (14 Dec 2026): the money of the ports

First step of the economy (your yes of 14 Dec, `world-ideas-economy-*.md`). All modes: Solo, LAN, arena.

## The rules (`sim/economy.ts`, numbers in `data/economy.json`)
- Every port starts with a treasury of 500 gold.
- A ship that comes into a port's safe water pays 20 gold. For 5 minutes she then goes out and in for nothing.
- Everybody pays: people and bots, nations and pirates, the havens too. A ship born in a port pays nothing for that stay; a prize under a prize crew pays nothing (the port's duty comes from the sale, E1-3).
- No gold: she may come in, but no repair, no sails, no powder. Hands sign on up to 60% of a full crew. Gold that comes to her in port pays the fee at once.
- A bot with no gold does not run to a port for repairs.

## What you see
- A message on paying and on having no gold.
- The port counters (U): `Treasury: N (fees M)`.
- The log: `PORT FEE:` lines and a `port money` line in the summary.

## Next
E1-2: traders earn for their home port (goods, longer ways pay more). E1-3: what a port pays out (insurance, guards, prize money), and traders leaving a port with no money.

## Checks
1307 tests, `tsc`, `npm run build`, `npm run build:test`, headless bundle, two 90-minute arenas, phone screenshot.
