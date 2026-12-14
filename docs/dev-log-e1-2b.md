# E1-2b (14 Dec 2026): a safer sea for trade

Your 6.5-hour arena log (14 Dec 15:13): 18 cargoes arrived by 3:18, only 5 more by 6:31.

## The cause
A warship that had sunk nobody for 10 minutes could turn pirate under a false flag, and a boarding capture did not count.
In the test arenas 14-16 of 16 warships were pirates within half an hour. Pirates do not hunt each other, so they piled
onto one merchant under different flags, and none of them took escort duty.

## Changes
1. A capture or a surrender resets the idle clock. No warship turns hidden pirate while a quarter of them are pirates
   (`renegade.json hiddenMaxShare`).
2. A renegade takes two breaches of port law in one life (`renegadeOffences`). A new life starts clean.
3. Two traders per warship: arena 20 / 10 (`arena.json`), Solo mix 2:1 with at least 2 warships (`world.json
   enemyTraderShare`, `enemyMinWarships`).
4. The port where a merchant loaded pays her escort on arrival (150 + 60 per trader, x2 if it fought). With no free
   warship of her flag, that port hires one of another flag (Solo: of the same side only).
5. Freight x5 (`economy.json freightMult`).
6. Havens pay double for plunder and contraband (`havenMult`); smugglers are 25% of traders (`bots.json
   havenSmugglerShare`) and take half their new loads to a haven (`smugglerRunShare`).

## Known limit
A hired escort of another flag will not fight a warship of its own nation that attacks its merchant.

## Arenas (90 min, seeds 5150 / 777)
Summed over both runs, compared with E1-2 on the same seeds: cargoes arrived 9 -> 31; port gold from cargo 973 -> 29,138;
caravans arrived 2 -> 16; lost fights per merchant 6.9 -> 4.4; hidden-pirate turns 6; warnings 0.
Still weak: escorts. Merchants had one only about 3% of their time and the ports paid 500 gold for guards.

## Checks
1318 tests, `tsc`, `npm run build`, `npm run build:test`, headless bundle, two arenas. No new screenshots (one added line
in the port counters).
