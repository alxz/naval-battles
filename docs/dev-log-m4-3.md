# Dev log: M4 step 3 (3 Dec 2026), prizes; cargo you can see; statistics screens

**Version `M4 3`, 764 tests.**

## Prizes (D94)
- `sim/prize.ts`, `data/boarding.json` "prize" (`PRIZE`): after a capture the captor decides (`prizeChoiceFor`, the bot rule; your window comes in M4-4):
  - **prize** when it keeps its own sailing crew + 4 after the prize crew (a full sailing crew of the prize): the prize takes the captor's flag and team, sails to the nearest port it may use (bot mode `port`), fights nobody; in a port's safe water it is **sold** (half its `valueGold` to the captor); after 15 min at sea it is **lost**; on the way anyone may board and **retake** it;
  - **release**: a nation's warship short of men lets a trader go (its captor leaves it alone 5 min);
  - **sink**: otherwise scuttled. Your own ship, if taken, is always lost.
- Command `prizeDecision` (for your window in M4-4); `take` is refused until then.
- `canBoard`: never a ship of your own team (the captor once re-boarded its own prize 170 times in one arena: fixed).
- Arena: a capture is a win (also counted as `captures` of the pilot); the taken ship counts as one loss and comes back when its prize voyage ends (sold, lost, sunk); a scuttle is no second win.

## Cargo you can see (your test 3 Dec)
- **Crates by the flag:** a trader's hold, seen at the flag's range: 3 crates full, 2 about half, 1 a little, none empty (`view/cargoLook.ts`, `ShipBars`).
- **Barrels and crates on the water** where cargo went over the side, drifting downwind for a minute (`Cannonballs`, event `jettison` now has the place).
- **When a trader throws cargo** (answer to "can I catch it laden?"): only when the hunter is within 450 m and gaining, 30% of what is left each time, not more often than every 45 s; a hopeless trader strikes before that. Before (M3 7b) it threw the whole hold at any range as soon as the hunter gained, often in the first minute. A quick hunter now takes most of the cargo.

## Statistics screens (your note 3 Dec)
- **H (Solo and Arena):** four lines of this game's counters (struck, rehoisted, cargo thrown, boardings taken / repelled, prizes sent / sold / retaken, scuttled / released, plunder), "mine: taken N, gold G", the state of your ship or the followed one, and for every bot after its mode: STRUCK / BOARDING r2 / PRIZE of #3 40s / repelled, crew, gold, hold (`view/m4Status.ts`).
- **(+) arena table:** columns C (captures) and GOLD, and "struck" / "prize" after a ship; **as many rows as fit the screen** (`fitRows`): iPad and iPhone showed only the best three because of a fixed phone rule; the ship you follow takes the last row when not all fit. Please check on iPad and iPhone.

## Arena 90 min, seed 5150
32 strikes (3 re-hoisted), 29 grapples, 29 captures, 0 repelled, plunder 22,820 gold with cargo (72 t, 35 t, 16 t, ...), 26 prizes sent, 9 sold (14,000 gold), 8 retaken, 0 lost, 3 released; cargo thrown 101 times (in parts); warnings 0.

## Idea D96 (parked)
Your boarding party and landing tactics idea: `docs/world-ideas-m4-boarding-en.md` (after M4; first version with M6 Captain or before PvP).

## Next
M4-4: your side: key G and the BOARD button, the boarding bar, the plunder window (take / prize / sink / release), take the ship, Solo goal counts captures.
