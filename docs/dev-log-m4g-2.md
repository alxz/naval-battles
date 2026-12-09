# M4g-2: what your three Solo logs of 8 Dec showed (8 Dec 2026, `M4g 2`)

Logs 19:18 (Netherlands), 19:35 and 19:49 (England).

**Bots and the rules (what was right):** friends rammed and sank your enemies (SLOOP 4 sank FLUYT 7); bots wait outside a port's safe water when they cannot sink the target there (FINISH? ... waits outside), one went in anyway as "reckless" (by design); your prizes sold with the bounty (+500 for the pirate SLOOP 5); bots do board each other (19:18 at 17:23 SLOOP 4 took CARAVEL 3; 19:35 the pirate FRIGATE 8 took you with 166 men against 32); the helmsman went round Gonave (LAND AHEAD).

**Fixed:**
1. **A new boarding in the pause** (19:18: SLOOP 5 repelled at 09:00, you grappled it at 09:06): the pause after a boarding (30 s) now forbids boarding the same pair too, for you and for bots (`canBoard`, `wantsToBoard`).
2. **A friend turned pirate** (19:18: SLOOP 4, a Dutch friend, sank nobody for 10 minutes, hid under a false flag at 15:00, you sank it at 26:15): in Solo the ships of your team never turn pirate (`stepRenegades`). Enemies still may.
3. **Prize lost 600 m from port** (19:49: a hurt fluyt made about 1.8 m/s from Pedro Bank and its 15 minutes ran out): the voyage clock now stops while the prize comes nearer to a port than ever before; a stuck prize is still lost.
4. **Nation warships take prizes** (your question): before, only pirates boarded on advantage; a navy ship boarded only a struck enemy. Now a warship of a nation also boards a pirate (the bounty) or an enemy trader when it outnumbers it 1.5 to 1 and the enemy is slow or badly hurt (no gamble on a sound ship).
5. **Why the guns fire:** a message when you become an offender: PIRATES ONLY! in a haven, WANTED! elsewhere; the log says "no right to lie there (not a pirate)" instead of "under the black flag".
6. **SAIL AGAIN** (after a win, a loss or END GAME) goes back to the title screen: you choose your side again, with a clean profile (the page loads anew; the last battle's log stays downloadable). The arena restarts as before.

**Pirate Haven (your question):** yes, by design (D86): only pirates (and a few smuggling traders) may lie there; any ship of a nation, yours included when you serve the Navy, is an intruder at once and the guns fire. You were pardoned after staying away (11:23).

Tests: truce + boarding, loyal friends, prize clock, nation warships boarding (1058). Arenas 90 min seeds 5150 / 777.
