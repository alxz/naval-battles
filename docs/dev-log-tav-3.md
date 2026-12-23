# Dev log TAV-3: the tavern tables tell rumours (22 Dec 2026)

## Asked
Each table with its drinkers is one thing to click; highlight and a "?" cursor; a small box with the price and Yes / No; a sign over the table (bought or nothing there); talk that changes if you sit; the bought rumour marked on the right; the keeper nods instead of bending his head; the cat sleeps on the counter at night.

## Done
- **Three tables, three buttons.** Mouse over: the table brightens, cursor "?". Click or tap: name, teaser, price, YES / NO; buying opens the scroll.
- **Signs:** a green tick over a table whose rumour you bought; a red X for 2 s when there is nothing to tell or the rumour is stale.
- **Who sits there:** two tables hold the two sellers of the list (seats change daily), the third a passing guest (topman, pilot, cook, deserter).
- **The guest's talk changes** every 40 s of sitting (and with world time); about a third of the time he has nothing. His bought rumour appears in the list as HEARD.
- **Keeper nods** (two short nods every 12 s). **The cat** sleeps curled on the counter at night, on the sill by day.
- The room text no longer says "morning" over a night picture.

## Files
`sim/tavern.ts`, `sim/types.ts`, `sim/commands.ts`, `view/tavern.ts`, `view/tavernStage.ts`, `scenes/tavernStage.ts`, `scenes/TavernWindow.ts`, `scenes/SeaScene.ts`, `data/tavern.json` (`gossipSeconds`, `strangers`), `tools/make_tavern.py`, `public/assets/tavern/` (new `keeper-nod.png` and `cat-asleep.png`, a bigger sleeping cat right of the mug; `keeper-left.png`, `keeper-right.png` removed).

## Checks
1771 tests, `tsc`, web / test / host / headless builds; 90-minute arenas 5150 and 777 with 0 warnings; screens PC 1280 x 720, phone 844 x 390, tablet.

## Limits
Not tried on real phones or LAN with two clients. Touch screens have no hover: a tap opens the box at once.
