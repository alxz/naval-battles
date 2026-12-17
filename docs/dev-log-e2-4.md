# E2-4: bounties (16 Dec 2026, `E2-4`)

**Idea.** A pirate or a renegade who sinks or takes honest merchants gets a price on his head. A nation warship that sinks or takes him is paid that price by the nearest port of its flag, on top of the usual prize money. A small first version; bots do not choose targets by the price yet (parked).

## Rules (`sim/payouts.ts`, numbers in `data/economy.json`)
- **Outlaw** = a pirate (`nation 'pirates'`, also a hidden one) or a renegade bot.
- **The price grows** by `bountyPerMerchant` 60 gold for every honest merchant (a trader that is not a pirate) the outlaw sinks or takes, up to `bountyMax` 600. A taken ship that is retaken (`retaken`) neither raises nor pays.
- **Who is paid:** only a warship of a nation (not a pirate, a trader or a renegade). The nearest port of its flag pays from its treasury (the Dutch purse, the Crown or the Brethren purse as for prize money; an empty purse pays what it has).
  - sinking an outlaw: prize money (as in E1-3) + the price;
  - taking an outlaw: only the price (the ship is sold separately).
- After payment the price is 0 (also when the purse paid less).
- Events `bountyRaised`, `bounty`; log lines `WANTED PRICE:` and `BOUNTY:`; the money summary has `bounties (E2-4) paid per port` and `prices on heads now`.
- HOW page (money rules) has two more lines.

## Tests
`sim/e24.test.ts`, 8 tests: growth and cap; a warship sinking a merchant gets no price; a taken and a retaken merchant; sinking an outlaw pays prize money + price from the nearest port; a capture pays only the price; an empty purse; pirate against pirate pays nothing; no price = the old prize money.

## Arena (2 x 90 min, seeds 5150 and 777): warnings 0
No bounty line at all. The reason, found by a debug print: in the arena the pirates that take merchants take traders that are pirates themselves (`traderPirateShare`), so there is no honest victim and no price. The feature is for Solo, where a pirate player (or a renegade) meets honest traders and the nation ships hunt him. A Solo log is needed to see it (developer's test).

## Minor decisions (assistant)
60 gold per merchant, cap 600; a capture pays the price without prize money; the price is cleared even when the purse is empty; no decay of the price over time; outlaw = pirate or renegade.

## Parked
Bots choose targets by the price; per-nation wanted lists; the price on the player's card / port notice board; Dutch purse per town and the Brethren share of plunder (balance items stay open, see `world-ideas-economy-balance-*`).
