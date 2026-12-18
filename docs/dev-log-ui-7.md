# UI-7: the port card, second pass (17 Dec 2026, `UI-7`)

From the developer's test of E2-4 and the port card (17 Dec): the card was pretty but tiny (a computer and, worse, a phone), too many details for a player, the key U opened the nearest port from anywhere, the (i) button hid the speed clock on a phone, the binoculars were too faint.

## Logs of 17 Dec (E2-4)
- Solo (`naval-battle-log-...1933`): the bounty works: `WANTED PRICE` grew 60, 120, 180, 240 on the player's sloop (a pirate), and `BOUNTY: the port of Santiago pays BRIGANTINE 7 [spain] 240 gold for YOU` (with 100 prize money) when the Spanish brigantine sank him; the counter `bounties (E2-4)` shows Santiago 240.
- Arena (`naval-arena-log-...1920`, LAN, 2 h 11 min): bounties in the arena too (a Port Royal sloop got 60 for a brigantine that took a fluyt); warnings 1: a fluyt `ON LAND, not aground` at (4802, -52) near Hispaniola after "made no way for 20 s (mode port)" (once in 2 h; a navigation item, not touched here, see below).

## What changed
- **Big letters.** Rows 16 px (phone) / 20 px (computer), tabs 16 / 19 px, title 14 / 24 px; the card is 97% of a phone screen, up to 78% of a computer screen (it was 66%). On a phone the picture column is narrow (its caption is dropped) so the text has the room.
- **A scroll bar you can see.** A 14 px bar (webkit / Firefox) and a `MORE v` shadow at the foot while the list goes on (an iPhone hides its overlay bar).
- **Tabs for the player:** PORT (flag, kind, to you, offender, poor purse, safe water, shore guns), SERVICES (entry fee, repair, shot, hands, free patch, credit, in short words), TRADE (makes, buys, for Europe, prizes). The old traffic / defence / finance tabs are one **DEV** tab with headings (TRAFFIC, DEFENCE, SERVICES, TRADE, FINANCE); it shows in the arena, with the gear switch `portFinance`, and after the code of the day (`devUnlocked()`); in a release build without the code it is not there. Money rows keep their old rule (arena / switch, never in a LAN battle: `financeShown`).
- **U** (and on a computer the (i) button) now open only a port that lies **on the screen** (`portInView`, pure, tested); nothing in sight: a two-second note `NO PORT IN SIGHT`. Same rule in Solo, LAN and the arena. The arena also opens a card by a tap on a port's ring or name, and now by a **tap on a town on the chart** (`Chart` `onPort`, 22 px reach); in Solo and LAN the chart keeps its route taps.
- **The (i) button:** on a phone (`pointer:coarse`) at the bottom, 150 px right of the centre (clear of the speed clock, the fire buttons and the bosun's note), a little see-through (0.82); on a computer where it was.
- **Binoculars:** icon alpha 0.9 (was 0.55), also after the spyglass goes off (`SPYGLASS_ALPHA`).

## Tests
`portCard.test.ts` rewritten for the new tabs (9 tests) and `portInView` (1 more).

## Minor decisions (assistant)
Dev tab rule as above; U rule uses the camera centre and the screen size (a turned view: the circle that fits); chart taps on towns only in the arena; the card on a computer is not larger than 1100 x 640.

## Open
A fluyt on land near Hispaniola (arena warning); the card's text size has no user setting (the screen size decides).
