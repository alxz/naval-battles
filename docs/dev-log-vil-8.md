# VIL-8 (14 Dec 2026): toll posts on the passages

Your question: why do arena bots not take villages and garrison them to control the passages?

## The cause
The arena had no villages at all (only Solo and LAN made them). Village guns did not fire at traders, and a bot's garrison did not grow.

## Toll posts
1. The arena has villages, drawn with flags, guns and the chart marks (`spectatorVillages`).
2. Each side (nation, pirates) sends its nearest free warship to take a passage village (`stepPostOrders`, one order at a
   time, 4 min apart). On the way only an enemy within 500 m turns it aside. It leaves about 40 men as the garrison.
3. A village taken in a storm grows its garrison, a bot's too.
4. A foreign bot merchant within the guns' reach of a flagged village pays 80 gold once a voyage (`sim/toll.ts`): from the
   port she loaded at to the holder nation's nearest port (no port: the village chest; a renegade: his purse).
5. A port with less than 80 gold cannot pay: the guns fire at her. Own flag passes free. You pay no toll.
6. Log lines `TOLL:` and `POST:`, a toll summary, `Tolls:` in the port counters (U).

Numbers: `data/villages.json toll`.

## The three fixes
- A merchant waits for an escort that is on its way up to 15 min (`convoy.json waitEscortS`); a ship for hire that is
  much nearer is taken instead of a far one of her flag (`hireNearerShare`).
- Cargo taken from somebody sells for 5 gold a ton (was 1).
- A prize has 20 minutes to reach a port (was 15).

## Also fixed
A raiding bot stopped steering about 200 m from the pier and often never landed (the ring is 150 m). This helps Solo too.

## Arenas (90 min, seeds 5150 / 777)
Warnings 0. Villages taken 10 / 6, orders 18 / 17, tolls 30 / 5 (2800 gold together), none refused.
Summed, against E1-2b: cargoes 40 (31), port gold from cargo 26,221 (29,138), caravans arrived 13 (16),
paid to escorts 690 (500).

## Still weak
- Escorts: still rarely beside a merchant (under a tenth of the time).
- Some garrisons get very strong (up to 136 men) and are hard to retake.
- Hispaniola south and the other posts held by locals have no flag, so they take no toll until somebody takes them.

## Checks
1327 tests, `tsc`, `npm run build`, `npm run build:test`, headless bundle, two arenas, one screenshot (arena village).
