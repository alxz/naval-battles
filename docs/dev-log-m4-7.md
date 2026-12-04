# Dev log: M4 step 7 (3 Dec 2026), your test 19:13

**Version `M4 7`.** From the Solo log 19:05, the arena log 17:38 and your answers to the M4-6b questions. 801 tests, arena 90 min on two seeds: warnings 0 (seed 5150: 17 captures, 35 sunk, 4 prizes sold; seed 7: 25 captures, 20 sunk, 7 prizes sold).

## Bug: the sold prize kept the winner's look
A prize sold in port gets the port owner's flag (`renewSold`), but (1) every ship that had seen it still remembered the pirate flag (a contact keeps a pirate nation until it sees another), and (2) the bot kept `renegade`, so the sails stayed black. Now `renewSold` rewrites the flag in every contact and clears `renegade`. Test in `prize.test.ts`.

## New rules (numbers in `boarding.json` `prize`)
- **Shelling your own prize** (your idea, good): the captor's side may hit its prize 2 times in 10 s for free, every further hit cuts the sale price by 10% (`ownHitsFree`, `ownHitsSeconds`, `ownHitPenalty`). `notePrizeHits` runs after the guns; `prizeSaleGold` gives the price. The "send as prize" note warns about it.
- **Sinking a beaten ship still pays** (your idea, good): 5% of the ship's value (or of its cargo gold if more) and 1% of its crew, at least one man (`salvageGoldShare`, `salvageCrewShare`). The event `salvage`; the crew share is small by design (a sloop has a few dozen men), it is mostly a gesture. The window shows the amount under "SINK IT".
- **Your ship's price**: a line `GOLD 1250   SHIP ~240` (a phone: `G 1250` in the FOES line). The window now says what your old ship sells for under "TAKE THE SHIP" and the price of the prize under "SEND AS PRIZE", so you can compare.

## Screen
- "BOARDING REPELLED!" and the other toasts stay 10 s. New toast **BOARDING WON!** with your men lost, shown after the plunder window and its OK note.
- Plunder window: a bigger **golden laurel wreath** with a ribbon, flags with a shadow, pole, light top and dark bottom edge.
- Final screen: on a computer the lines stand 18 px apart (a phone keeps 12).
- Gun-chaser diamonds (bow, stern) appear only when a foe is within 650 m and within 50 degrees of that gun (`view.json`).
- Chart: on a computer a click sets or moves a route point even when the chart was opened with M (C or M closes it; in the arena a click still closes).
- Lifeboat picture: 16 x 8 with oars and men.

## Solo
Bots in a new battle: 6 to 8 (was 3 to 5), spawn 900 to 2600 m from you (was 1100 to 2000). The panel slider goes to 10.

## Your questions
- Arena log 17:38: pirates now board traders: 53 boardings, 53 captures, 46 of them fluyts and caravels, only 18 of 51 sinkings were traders. The line "sunk by ... with 78% of its hull left" is the **winner's** hull; the log now says so.
- Lifeboats: bots do not chase them yet. Proposal for M4c / later (parked, D37): a warship or pirate that is not fighting and has lost crew rescues a boat within 400 m and the men join it (the same `rescued` rule); a trader never; no killing of survivors (it would not fit a Pirate with a reputation and costs a message). Many sailing games do something similar (rescued sailors join your crew, or a ransom for prisoners).

## Still open for closing M4
4 h arena, strike counter per lost fight, fold plan v0.7 (4.7, M4 checklist, D92 to D97).
