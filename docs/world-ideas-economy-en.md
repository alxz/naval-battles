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
