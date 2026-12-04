# Dev log: M4 step 10 (4 Dec 2026), your test of M4 9

**Version `M4 10`.** 810 tests, build and `build:test` ok. Arena 90 min, seeds 5150 / 7 / 99: warnings 0 / 0 / 0.

## Your logs (Solo 10:11 and 11:53, arena 11:29, 3 h 34 min)
- **Your iPhone screenshot shows build `M4 6B`** (bottom of the screen): the phone ran an old page. After an update close the tab and open it again (or Settings > Safari > clear history), else you test old code.
- Solo 10:11: you took sloop 2 and sloop 6 and fluyt 7; sloop 6 sold in Santiago for 1000 gold; sloop 2 struck again 2 s later to a Dutch sloop and was lost by time. One warning: your own sloop aground 20 s at Hispaniola (your steering, not a bot fault).
- Solo 11:53: you took caravel 4, then brigantine 7 (77 men against your 31) boarded you, took you and sank your sloop.
- Arena 3.5 h: warnings 0; 101 boardings, **0 repelled**; 87 strikes; 47 prizes sold, 27 retaken; 25 boats, 6 men picked up.

## Why no boarding was repelled
A bot boards only with more men (1.2 x for a bold pirate), and a defender struck in the first rounds once its crew fell under 40%, even with more men than the boarders. Most "strikes" of sloops and brigantines (100% of their lost fights) were these strikes in a boarding, which are just the end of a lost boarding.

## Changes
- **Strike in a boarding only when losing** (`boarding.boardStrikeRatio` 1.0): a defender with more men than the boarders fights on.
- **Bold pirates** board a sound target with 0.9 x its crew (`botBoldRatio`, was 1.2): such a fight can go either way.
- **Class factor** brigantine 0.7 and frigate 0.7 (caravel 0.35 as before).
- **Log:** `lost fights <class>: struck at sea X%, in a boarding Y%` (the plan's target 10-25% / 40-60% is for strikes at sea).
- **ARENA RESULTS** (your iPad): the podium shows place, ship and name; below, a table of every ship with a header (PL, SHIP, CLASS, W, E, L, C, P, GOLD, HIT) and a legend; it scrolls (wheel, drag, arrows by the scroll bar). Classes shorten to 4 letters if the table is too wide.
- **Plunder window:** the head is as tall as the wreath (no more out of the window), a light sky band behind the flags so their shadow shows, the flags **wave** (14 columns moving on a sine, darker in the troughs).
- **Phone:** the FOES / goal list starts below the small top buttons; messages sit at the bottom between the broadside buttons and wrap to two lines; the gold line shows the ship price too (`G 1250 SHIP~240`).
- **Keys:** N is gone (C was gone since M4-6): M opens and closes the chart, a click sets route points, M ends.
- **New messages:** MEN RESCUED (men from a boat join you), PRIZE SOLD (+gold, port).

## Arena 90 min after the change
| seed | boardings | repelled | warnings |
|---|---|---|---|
| 5150 | 34 | 3 | 0 |
| 7 | 52 | 7 | 0 |
| 99 | 53 | 9 | 0 |
Strikes at sea per lost fight (three seeds together): sloop 29%, brigantine 64%, frigate 44%, fluyt 28%, caravel 26%. Samples are small (6-25 fights per class and seed); brigantine and frigate still look high: next tuning with a 4 h run.

## Your decisions (4 Dec)
- M4c yes, start with the sides (Netherlands only traders, others trade less).
- "slaves" -> "captives".
- Port rule: nobody may attack in safe water except renegades under black sails (this is already the rule since 3k).
- Order: tune strikes (this step), then bots rescue boats, then M4c. Proposal for the message window, chart zoom and the phone: `docs/ui-proposal-mobile-messages-*.md` (D98).
