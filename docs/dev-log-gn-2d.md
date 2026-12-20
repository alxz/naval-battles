# Dev log GN-2d: your test of 20 Dec (gunnery, message X, port card)

- **The X of the messages did not work.** The ship-message X had a click box with origin 0.5: it sat half its size up-left of the drawn X, so a click on the X missed. Fixed (origin 0); the X is now gold with a dark edge and letter like the port card's, with a hand cursor (also the neon cards' X, `[a: A]` switches, MESSAGES X).
- **Range error halved** (your choice a): `guns.json gunElevShare` 0.5: only half of one gun's own error goes up / down; sideways keeps all of it. Battle 4 at 150 m: one sigma along the line about 21 m (was about 35). Arenas: hit share 35% / 30% (was 25% / 30%), wins 21 / 25.
- **One gun:** PC right click fires only the loaded gun nearest the point (`fireAt.single`). Help line updated.
- **Port water:** a plain click / tap in port water (your ship or the point inside a port's safe water) does not fire; PC: SHIFT + click (or Q / E / Space); phone: a double tap. Note PORT WATER: ... TO FIRE.
- **Build number** in the middle of the bottom edge of the gun panel (the gun circles covered it).
- **Phone shot menu:** a long press or a double tap on your own ship opens the shot menu beside her, see-through, closes by itself after 3 s.
- **Port card:** text size button (three sizes, kept in the browser); jobs on the BOARD tab are taken by a tap on the row: TAKE THIS JOB? with a picture (pile of doubloons by the pay; candle and beer at night, wine and ham by day, `view/rewardPicture.ts`), YES / NO; a small pile on every job row. New tab GAZETTE (`view/gazette.ts`, `data/gazette.json`): masthead, day, two columns THE SEA THIS DAY (weather and wind round the port, ships seen in the harbour today, latest sinkings and captures) and RUMOURS AND NOTICES (outlaws with a price, 3 tavern rumours a day per town from 24), scrolls.
- Gazette text is set in a serif face (newspaper look); headings stay in the pixel fonts.

Not done / parked: one gun on a phone (no gesture yet), the new gun panel (three sketches for your choice), the one-time `fillEllipse` FRAME ERROR.
