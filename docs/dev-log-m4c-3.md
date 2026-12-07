# Dev log — M4c-3: faster upwind, ship card, whole men, lists on a computer (7 Dec 2026, version `M4c 3`)

Your test of 7 Dec (Solo logs 1044 and 1048). Four notes, all small first versions.

## 1. Headway against the wind: 3 m/s and up to 10 (`data/upwind.json`)
- A bow into the wind makes **3 m/s** for an average crew (was 1); the edge of the no-go angle **5 m/s**; the best crews (seamanship 1.2) **about 8 – 10 m/s** there (skillGain 3.3 → 4.5, topMps 5 → 10, floor factor 0.5 → 0.9, so a poor crew still makes 2.7 – 4.5).
- The crawl now **fades out** over the 10° beyond the no-go angle (before it stopped at once and the speed jumped where the polar took over); a test walks the angles and checks no jump above 2.5 m/s.
- Still a floor under the polar, so a beam reach or a run is not slower than beating (the three-crews test passes).

## 2. The ship card (I) as a table (`view/shipConsole.ts`, `scenes/ShipConsole.ts`, `scenes/iconTextures.ts`)
- Four sections with a coloured picture before every line: **SHIP** (gold, hull, sails, hold), **CREW** (men, officers, veterans, boarders, snipers, reserve), **BOARDING STORES** (ropes, items, and the five kinds grape / grenades / armour / rum / nets), **GUNPOWDER** (round, chain, grapeshot). Your **gold** moved here from the goals list.
- It uses as few columns as the screen needs (1 – 4, measured with the real font): two on a computer, three on a phone, so it stays low. Greyed lines: nothing of it aboard.
- New pictures (`view/boardingIcons.ts`): man, officer, veteran, rope, hull, sail, ball, chain, barrel, newspaper. The picture textures are made in `scenes/iconTextures.ts` (moved out of the boarding screen).
- Honest limits: there is one officer on every ship (as on the boarding screen); veterans = veterancy × men; boarders and snipers are both "up to" the same pool (the line under the table says so); the five boarding items are one shared stock, each kind usable once per wave.

## 3. Men are whole (`wholeCrew` in `sim/condition.ts`)
The crew grows in port by fractions (38.6 men), and the plunder window, the take / prize options and the men who join read that number with decimals. Now **every count is the nearest whole man** (38.6 reads and counts 39). The same number is used when it is carried out: `prizeOptions`, `oldShipPlan`, `takeShip`, `applyPrizeChoice`, `salvage`, `capture` (men join), so what is written is exactly what goes and what stays. 2 tests.

## 4. Lists on a computer (`view/messageLog.ts`, `scenes/Messages.ts`, `scenes/Roster.ts`)
- **GOALS** hangs from the bottom right edge directly **under the minimap** (the minimap moved up by 18 px); in a narrow window it stands above the minimap. A tap opens the list **upwards** over the minimap (the goal in two short lines, FOES n/m, the names). Your gold is no longer in it.
- **MESSAGES** is now a **newspaper icon with the number of unread messages** in the top left corner; a tap opens the list (the icon and the total), a tap on the header closes it. Both lists are **160 px wide** when open (`LIST_W_PC`). The log counts all messages ever added (`total`), so the unread count survives the 200 message limit.
- Phones and tablets keep the bottom band (MESSAGES | GOALS) of M4d-4; not touched.

## Files
New: `scenes/iconTextures.ts`. Changed: `data/upwind.json`, `sim/step.ts`, `sim/condition.ts`, `sim/prize.ts`, `sim/boarding.ts`, `view/shipConsole.ts`, `view/boardingIcons.ts`, `view/messageLog.ts`, `view/hudLayout.ts`, `scenes/ShipConsole.ts`, `scenes/Messages.ts`, `scenes/Roster.ts`, `scenes/SeaScene.ts`, `scenes/BoardingScreen.ts`, tests, `view/version.ts`, `view/arenaLog.ts`.

## Not checked
The phone layout of the card (3 columns) and the unchanged bottom band: looked at in headless Chrome on a computer only; please check on the iPhone and iPad.
