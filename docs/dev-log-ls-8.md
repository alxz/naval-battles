# Dev log LS-8 (19 Dec 2026)

Answer to the test of 19 Dec 21:15.

- **Message windows.** Every InfoCard has an X (top right, `[a: A]` moved left); the ship toast has an X too. One card at a time: `SeaScene.openCard` hides the other cards and the toast (everything stays in the MESSAGES list); a toast is not drawn while a card is open.
- **Neon for mystic messages.** Dutchman (born, met, sunk, curse, end), the Drowned (born, destroyed) and the kraken (born, grab, slain) come as neon InfoCards (`mysticCard`); the neon edge now breathes (additive outline). Other messages keep the common scroll style.
- **Legend of the Flying Dutchman.** `tools/make_dutchman_legend.py` draws a 128 px picture: a skull-faced captain in a tricorne before the ghost ship, lightning, storm sea. The card shows it in a 176 px frame, it flickers and lightning flashes over it; `dutchman-laugh.wav` (3 s, `make_sounds.py --neon`) plays when the legend opens.
- **Hit flashes.** `NeonFx.hit`: flash 15 m to 40 m plus a second one, wider rings, 90 sparks.
- **Harbour.** `weather.json harbourShelter` 0: a ship inside a port's safe water (`DAMAGE.port.safeRange`) is not hit by a waterspout (`shelterFactor`, test in `weather.test.ts`). All ports shelter the same (minor decision; hidden harbours need no extra flag).
- **Lamps** hang on short poles: bow and stern lamps past the tips, side lamps past the rails (`NightView`).
- **Parked:** reefs and rocks (`world-ideas-reefs-en.md`); the one-time `fillEllipse` FRAME ERROR from the log (Phaser 4 wants the smoothness argument; guarded, cause not found).
