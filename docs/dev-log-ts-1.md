# TS-1: the new title screen (21 Dec 2026)

**Your wish:** a unique title screen with its own art, for computer and phone: the name much bigger, a pirate captain and a naval officer at the edges as scrolls, a black ship in three quarters, the Flying Dutchman patrolling the horizon, buttons SOLO / LAN / ARENA / HOW at the bottom and a side pop-up for SOLO.

## What the screen is now
- **Scene** `scenes/TitleScene.ts` (same key `Title`, same states `tap / menu / how / code / side / lan`).
  - `preload()` loads the pictures of this screen (phone set or computer set, by the same test `ScreenFit` uses) with a thin loading bar.
  - The sunset picture (`bg-pc.png` 1024 x 400, `bg-phone.png` 720 x 240) is centred; a tall window gets the top / bottom colour above and below it.
  - Left: the **WANTED** scroll with the pirate (snarl, eye patch); right: the **ROYAL PATENT** scroll with the officer (haughty, long face, a smirk). Faces look straight at you. The words on the scrolls are live pixel-font text (not baked).
  - The black ship stands in three quarters, bow to the middle; an 8-frame loop changes the waterline over the hull and the foam.
  - The **Flying Dutchman** (black hull, neon green edge) sails slowly (7 px a second) between the two scrolls; at each scroll she squeezes edge-on, opens out the other way (the picture is swapped) and sails back. Her waterline changes with her motion too.
  - The name is live Press Start 2P text: **40 px** on a computer (2 lines, `CANE, SALT` / `& GUNPOWDER`), 24 px on a phone; if 40 px does not fit between the scrolls they stand lower, under the two lines. The ship never goes up under the name.
  - Bottom strip: **SOLO / LAN / ARENA / HOW** (was TO BATTLE! / HOW / ARENA / LAN). TAP TO SET SAIL stands in the same strip on a touch screen.
  - **SOLO** opens a pop-up over the dimmed picture: PIRATE / NAVY / RENEGADE / **RANDOM** (RANDOM picks one of the three at random in the scene; the sim is not touched). Keys: 1-4, first letters, **X** for RANDOM (R stays RENEGADE), S or B or Enter on the front screen.
  - HOW still shows the pages of `data/howto.json` (the game says what it is about and the keys).
  - "A GAME BY AZAP" is gone from the front screen (the line stays free for the author later: `footer` in the scene is a hint line now, used for NO LAN HOST HERE).
- **Pure layout** `view/splash.ts` (+ `splash.test.ts`): `splashLayout`, `scrollWords`, `patrol` (the Dutchman's path), `randomSide`, motion numbers from `data/titleArt.json`.
- **Art tools** (all drawn by code, no downloaded art): `tools/make_title.py` writes `client/public/assets/title/*.png` and `client/src/data/titleArt.json`; it uses `tools/title_art.py` (scrolls, 3/4 ship, Dutchman, waves), `tools/faces.py` (the two portraits), `tools/loading_art.py` (the sunset).
- `sideLayout` (view/titleLayout.ts): on a phone BACK moves to the header row so that four sides fit in 240 px. `sides.json` has the 4th entry `random`.
- The old `titleLayout()` is kept (still unit tested) but the scene does not use it any more.

## Checks
- Vitest of the two layout modules: 48 tests pass (splash 30 new + titleLayout, with the side test now for 4 rows).
- The scene was run in headless Chrome (SwiftShader) in a harness with only `TitleScene`: computer 1200 x 800 (logical 400 high) and phone 844 x 390 (logical 240): front screen, side pop-up, HOW; no page errors.
- The full `npm test`, `tsc`, `build`, `build:test` and arenas run on your machine (this step has no `sim/` change; the arenas are not needed).

## Limits / parked
- The text of the mock "loading" tip line is not in the game; the loading bar is a plain bar.
- The Dutchman's turn is a squeeze, not a drawn turn sheet; the hero ship has no reflection; phone scrolls are the computer ones scaled by 0.6 (a native phone drawing is parked).
- The hero ship hull and sails merge into one dark shape (it is a silhouette against the sunset); a more detailed hull can be drawn later.
- The author line (for example "BY AZAP") can be added under the buttons or in the band; parked until you say where.
- Guide (`game-guide-ru.md` and the PDF) is not rebuilt: collect the title screen with LS-5 .. HC-5 for the next guide update.
