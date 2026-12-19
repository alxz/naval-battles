# LS-7: goals scroll, the Drowned, the real Flying Dutchman (18 Dec 2026, `LS-7`)

From your test of LS-6 (19:50 and 20:00).

## The GOALS scroll
- **Bug:** the tap that opened the scroll ended on the new full-screen "close" layer and closed it at once (a mouse showed it only while you kept clicking). Now only a press that BEGAN on the layer closes it, and never in the first 250 ms (`scenes/GoalsScroll.ts`).
- The foes list is gone from the scroll unless the goal names a ship (sink the pirate / the biggest ship): then only THAT ship is listed (`view/jobLine.ts` `goalShipId`). The free place holds the whole goal text and, under it, your quest board job (`JOB: THE VIP FROM A TO B FOR 200 GOLD, 2:00 LEFT`, `jobLine`). The scroll keeps its [a: A] switch and scrolls when the text is long. The scroll icon stays while there is a goal or a job even with no foes.

## The Drowned (the old pale ghost of LS-5)
The glowing hull on the sea floor is kept as it was and is called **THE DROWNED** in every text (lookout, crew cries, "sinks", log). The code still says `ghost`.

## The real Flying Dutchman (`sim/legends.ts`, `data/legends.json` `dutchman`)
- An **empty black ship under torn black sails** sails the open sea, 900-2500 m ahead of a human captain, aimed across his way (any time of day, about 1.2 times an hour, one at a time; never in a world without a human captain, so the arena does not see her). Speed 4.2 m/s, hull 180, no guns, no crew. Round shot hurts her fully, grape / chain 30%.
- **The lookout's call** (card with her picture) when she is born; the **bosun's cry** when a human captain's lookout (900 m) first sees her: the clock starts, **3 minutes** (`graceS`).
- **Sunk in time:** the captain who hurt her most gets a **treasure map**, **2 norms of grape** (12 broadsides), **1 norm of chain** (6) and a **chest 300-500 gold, twice as much if it took 60 s or less** (`fastS`).
- **Not sunk in time:** she melts away and **the curse** lies on that ship for **10 minutes** (`curseS`): every 5 s every pirate / renegade warship of the other team within 8000 m is told where you are (the same call the friends use, `tellFriend`), so they come. The curse ends by time or when you sink. Unmet, she melts into the mist after 15 minutes with no harm.
- Messages: UNKNOWN SHIP AHEAD / THE FLYING DUTCHMAN! / THE DUTCHMAN SINKS! / THE CURSE IS ON US / THE CURSE LIFTS; chart mark (a black ship with a green ring) while your lookout sees her; `LEGEND:` lines in the log and a summary line (born / met / sunk / curses). Sound: the ghost bell, a tone lower.
- **Art:** `tools/make_dutchman.py` makes `dutchman_32_1x.png` / `_2x.png` (32 directions, the frigate's frame, black hull, black ragged sails, a thin green light on the edges, a faint halo, no shadow) from the frigate sheets. `scenes/LegendView.ts` draws her with a breathing green glow and a wake of mist.

## Cards: the Dutchman card and her legend
- `scenes/InfoCard.ts` (pure part `view/infoCardLayout.ts`): picture, title, text; **[a: A]** switches the letters, **wheel or a finger drag scrolls** a long text; it goes away after 10 s of being left alone (touch, scroll or a mouse over it start the time again) or by a tap.
- On the bosun's card the **title is a link** ("THE FLYING DUTCHMAN! [?]"): a tap opens a second card over it with the best known version of the legend and the old hands' prophecy (`DUTCHMAN_LEGEND` in `view/legendUi.ts`, numbers from the game's own data). Both close by themselves.
- Message scrolls (the toasts near the ship) now scroll too when the text does not fit, and a message being touched stays up. GOALS and MESSAGES already had the switch and the scroll. Row heights were measured (the 16 px lines are 22 px high, 8 px lines 11) and used in the three scrolls.

## Not yet
The MP-13 goal-reached table, the plunder window and the boarding result card keep their own look (no switch / scroll yet). Hunters in Solo: for a pirate player the other pirates are friends, so only renegades hunt (a spawn of hunters is parked). Bots do not meet the Dutchman. Boarding her, a ghostly salvo, the Dutchman at night only: parked.

## Checks
1557 tests (new: `sim/ls7.test.ts` 5, `view/infoCardLayout.test.ts` 4, `view/jobLine.test.ts` 2), builds, two 90-minute arenas (5150 / 777).
