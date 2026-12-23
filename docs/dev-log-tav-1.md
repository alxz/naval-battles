# Dev log TAV-1: the tavern (22 Dec 2026)

## What you asked
A tavern over the whole screen in three parts: on the left third a picture of the room (day or night as in the game); on the right the name of the house, the keeper, what goes on now, a list of simple useless rumours, and one or two people who sell better news for gold. A tap on a name and a yes opens a new scroll with the rumour (letter size switchable); what you heard goes to the tasks and messages.

## What was done
- **Door:** a gold TAVERN button beside the tabs of the port card. It opens only when your ship lies in that port's safe water. Solo stands still under it; in a LAN battle it closes after 30 s without a touch.
- **The room (a living picture, 216 x 360):** windows with the sea and a ship (day or night as in the game), lanterns, barrels, the counter, three tables with guests on chairs (legs and skirts shown), two women, candles, a sleeping dog. All by code: `tools/make_tavern.py` draws layers and sprites into `public/assets/tavern/`, `view/tavernStage.ts` says what is where and when, `scenes/tavernStage.ts` paints it (10 frames a second) and lays the light map over it.
- **What moves:** the waitress goes round the three tables (her back to us going up, her face coming down), after 2-3 rounds leaves past the counter to the right and comes back; the keeper (hair, moustache, beard) shakes his head, draws a mug and sets it on the counter, later it is gone; one guest at each table drinks; dice are played at the right table; a sailor plays the fiddle; the candle flames twitch and light the tables warmly at night; a ginger cat walks the window sill, sits a minute, walks, lies a minute.
- **Day and night:** the guests swap seats.
- **Words:** each of the ten ports has its house, keeper and two sellers (`data/tavern.json`). The free talk: 4 lines a day from 24.
- **Rumours worth gold** (always true when you pay; the money goes to the port's treasury):

| Kind | Price | What you get | When it is over |
|---|---|---|---|
| Buried gold | 150 | a treasure map (circle on the chart) | the map is used up |
| Laden merchant | 80 | her name, cargo, ports and where she was | she is lost, comes in, or 24 min pass |
| Full village chest | 100 | the village, its gold and men | the chest or the owner changes, or 24 min |
| Outlaw with a price (nation captains only) | 60 | who and where | she is lost, or 24 min |

- **Limits:** one rumour a day from each person; at most 3 held. The sellers never offer the same kind on one day.
- **Tasks:** each rumour is numbered in GOALS after the goal and the job, with HOW, HEARD AT, GOOD FOR, WHERE; a pin on the chart, the sea, the screen edge and the minimap. A RUMOUR line in MESSAGES. A second tap on the man opens the scroll again.
- **Sim:** `sim/tavern.ts` (`tavernOffers`, `buyProblem`, `buyRumour`, `stepTavern`), command `buyRumour` (allowed for LAN clients), events `rumourBought`, `rumourOver`. Words: `view/tavern.ts`. Window: `scenes/TavernWindow.ts`.

## Checks
- 1754 tests, `tsc`, the builds (web, test, host, headless). 90-minute arenas, seeds 5150 and 777: 0 warnings (only the picture changed after them).
- Screens: PC 1280 x 720 and phone 844 x 390: card, tavern, question, scroll in both letter sizes, pins, GOALS, night.

## Not done / limits
- The governor's task and reputation by nation (second step of the plan).
- On a phone the room takes its third; the sellers are reached by a scroll with large letters.
- LAN with two clients and real phones not tried.
- Bots do not buy rumours.
