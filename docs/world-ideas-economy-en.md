# Economy: first version (E1) and the canal near Léogâne. For discussion (14 Dec 2026)

No code yet. An early start of M5 "Living sea" (D117), as a small first version (D37). All modes (Solo, LAN, arena) get it at once: the rules live in `sim/`.

## E1: three steps
1. **Port treasury and entry fee.** One fee per port entry (20 gold to start, `data/economy.json`), then 5 minutes of free re-entry. Port income shows in the counters (U) and the arena log.
2. **Traders earn for their home port.** Each trader bot belongs to a port of one side. Cargo delivered to port B earns for the home port; the return leg earns too. Cargo thrown overboard is income lost. A pirate who captures a trader gets the cargo money.
3. **Port spending.** Insurance for caravans and convoys, pay for convoy guards, prize money for warships that sink enemies, a duty to the port on every ship sold at auction.

**Remote routes pay:** freight grows with the length of the way by sea, plus a premium for dear goods (sugar, coffee), so Havana, Santo Domingo and San Juan are attractive by themselves.

**Later (E2 = M5-2/M5-3):** port stocks and prices (spread D31), a market screen, the human buys and sells.

## Questions
1. **Order.** The roadmap puts the economy after SD, MM and ON. Do E1 now? Recommended: yes, these three steps only, then back to SD.
2. **Entry fee.** Does everybody pay, bots and pirate havens included? With no gold? Recommended: all pay; without gold you may enter but get no repair.
3. **Goods.** Remote ports make sugar and coffee, the others (Port Royal, Santiago, Tortuga, Léogâne) make guns, powder and tobacco, and each port buys what it does not make? Recommended.
4. **Empty treasury.** No money, no insurance or prize money? Recommended: yes, each port starts with a reserve.
5. **The human in E1** earns from captured cargo, prizes and escort pay; own trading comes in E2. Fine?

## Lake and canal near Léogâne
RUM RUNNER was not stuck because of the shore alone: the bot picked the port by the straight line, across land. MP 19 picks it by sea.

| Way | Now by sea | With a canal (about) |
|---|---|---|
| Léogâne – Santo Domingo | 8.3 km | 3.4 km |
| Léogâne – San Juan | 11.7 km | 6 km |

**For:** a short cut for sloops, a place for ambush and smuggling.

**Against:** it shortens the way to the remote ports (against the "remote pays more" idea); "sloop only" means a channel about 45 m wide with no room to turn or tack, so it needs towing rules and bot tests; a human brigantine will try it too; the map changes and old arena seeds stop being comparable (O10).

**Recommendation:** not now. Park it as a "smugglers' passage" and return after E1.

## Parked 14 Dec: ambushes (D37)
A few bots of one nation (or pirates together) pick a place on a trade route and wait there. First small version: two warships of one flag, a spot by a cape or a port, they attack together.

## Parked 15 Dec: the economy for all four modes (D37, your questions of 15 Dec)
The rules stay in one core (`sim/`); the modes differ in goals, speed and saving (numbers per mode in a later `data/modes.json`, never branches in the rules).

**What the best games of the genre do, and what we take**
- Port Royale, Patrician: trade routes set once and sailed by themselves; prices that follow the stock of a port. For us: a player's merchant sails a route by herself while he fights (E2); prices from `produces` and the stock.
- Sid Meier's Pirates!: a reputation with every nation, ranks, a letter of marque. For us: reputation per nation gives a discount on dues and opens ports of an enemy; a Renegade who earns a letter of marque turns Navy (links the three Solo sides).
- Assassin's Creed Black Flag: fleet missions with a timer. Good for a phone (a short session, the result waits); later.
- Sea of Thieves, Naval Action: contracts for a voyage, a fight for ports. For cooperative and multiplayer.

**Per mode**
- Solo phone: short contracts (3-10 minutes of game time), quick rank and statistics, saving at any moment (the world is plain JSON), pause when the phone sleeps.
- Solo computer: a slow strategy layer on the same world: own villages and ports, trade routes, treaties; longer contracts. Pause and saving at any moment.
- Cooperative (arena + LAN + Solo goals): one set of goals for everybody on a side, a personal score by contribution (the credit rules, MP 12), statistics kept between sessions (SQLite). A phone is possible, not required.
- Multiplayer: no pause; every player chooses a side, goals may differ; the economy lives on the host.

**Pieces, in a small first version each**
1. E1-5: supplies for gold in villages (a stock of powder, ball, repair, men that refills with time; the gold goes into the village chest); ports sell by unit.
2. Reputation per nation (dues discount, entry to enemy ports).
3. Contracts (deliver N tons to a port in M minutes) with the rank and statistics.
4. A player's trade route (E2).
5. A treaty table in `data/relations.json` (the Peace of Ryswick, 1697: two nations become neutral); the "neutral" row of the dues already works.
6. Where the guilds' purse goes (it only grows: 15000 gold in 90 minutes): dearer escorts, ships bought for the guilds.
7. Dutch neutrality in the fight rules (no nation attacks a Dutch merchant): to decide with the developer.
