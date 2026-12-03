# Dev log: M4 step 4b (3 Dec 2026), plunder window polish, sold ships live on, final screens

**Version `M4 4b`.** From your test of 3 Dec 12:22 (Solo and Arena logs, screenshot of the window).

## Answers
- **Why the prize flies a pirate flag:** a prize takes the flag and team of its captor (D94). In Solo you are a Pirate (D29), so the prize turned pirate. Its old flag is remembered (`prizeOf.nation`) for the case it is retaken.
- **What happened after the port:** it was sold (your gold grew), but the hull simply stayed in the world under your flag with the crew it had left (31%) and went on sailing. That was a gap; fixed now (below).

## What changed
1. **Sold ships live on** (`sim/prize.ts` `renewSold`): in Solo a sold prize gets a new life under the owner of the port where it was sold: the port's flag, team 1, a refitted hull, a full crew, an empty hold and the trade routes again. In the Arena nothing changes (the arena respawns it as before).
2. **Taking a prize as your ship sells the old one:** half its `valueGold` goes to your gold (event `oldShipSold`, a line `OLD SHIP SOLD:` in the log).
3. **Plunder window:** rows are 34 px (36 on touch), the label at +5 and the note at +19: nothing is clipped. The header shows the winner's flag in a laurel wreath, the title (`CARAVEL TAKEN!`) and the loser's flag crossed out. Flags are x3 (x2 when the logical height is below 320, the phone).
4. **Detail message after your choice** (`view/boardingUi.ts` `choiceNote`, tested): what exactly happens (take: crew moves, old ship sold for N; prize: crew, port sale, can be retaken, lost after 15 min; sink; let go: left alone for 5 min) and an **OK** button (tap, Enter, Space or G). The sea waits while it is shown.
5. **Final screens.** Solo banner: boarded / taken / repelled, plunder gold, cargo, prizes sold and old ships sold (`m4FinalLines`, only if you boarded someone). Arena: results rows and the podium show captures, gold and prizes sold; the pause table has `C` and `GOLD` columns.
6. **Rating:** `pilotScore` = wins + escape points + **0.5 per prize that reached a port** (plan 2.3). Pilots count `gold` and `prizesSold`.

## Tests
Vitest 784 (new: choice note, final lines, renewed sold ship, old ship sale, arena rows). Build, build:test and the headless arena are run before delivery.

## Open for your test
- The window on PC / iPad / iPhone (flags, wreath, spacing), the OK message, the Solo final banner (taller with the extra lines).
- A sold prize: it should come out of the port as a trader of the port's nation, and no longer as your ship.
- Solo scenarios (Pirate / Renegade / Navy): proposed as D97, not started (D37).
