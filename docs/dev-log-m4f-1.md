# Dev log — M4f-1: the world turns around your ship, new binoculars (6 Dec 2026, version `M4f 1`)

Your test of 5c and your proposal: in Solo the ship stays in the middle with its bow to the north-east and the world turns around it; a switch in the settings brings back the old look. The step comes between M4e and the responsive windows (M4e is closed, so it breaks no started milestone, D37).

## What other games do (short, from memory, not searched)
Top-down sea games of this kind mostly keep the **sea still and turn the ship** (Sid Meier's Pirates! at sea, the strategy-map games, most 2D arcade shooters). The games where the ship "stays" and the world turns are the 3D ones with a camera behind the ship (Sea of Thieves, Assassin's Creed Black Flag, Naval Action): there the horizon turns, which is the same thing as your idea. Navigation displays call it "heading up" (the ship's bow is always up) against "north up". Both are normal; heading up is easier for beginners and for choosing the broadside, north up is easier for planning a route. So both modes, as you wished.

## The view
- **World turns** (the new default, `Tuning > View > world turns (not the ship)`; kept in the browser, `view/turnMode.ts`): your ship is in the middle, its bow always to the **north-east** (`BOW_ON_SCREEN_RAD` = -45 degrees). The camera turns by `-45 degrees - heading` every frame (`view/worldTurn.ts`, pure, 7 tests). **L is always the upper left side, R the lower right**, so the choice of the broadside is the same as on the screen.
- **Ship turns**: the old look, byte for byte (the camera does not turn).
- The **arena** and its free view always keep the sea still (you watch, you do not steer).

## How it is drawn
- **Two cameras.** The main camera draws the sea (water, islands, towns, ships, shots, smoke, wakes, rings) and turns; a second camera draws everything with scroll factor 0 (the HUD, windows, buttons) and never turns. New objects are sorted at the start of every draw (`SeaScene.sortObjects`). Input works on the HUD camera (a click at the mirrored place does nothing, checked in headless Chrome).
- **Ships stay sharp.** The pictures are 16 / 32 ready-made directions, so the picture is chosen for the direction **on the screen** (heading + turn) and turned back by the same amount (`showShip(..., turnRad)`): no turned pixels, the pseudo-3D look is kept. The sail cloth layer, the Christmas layer and the ships at the quays follow.
- **Water**: a tile picture as wide as the screen diagonal so that the corners are never empty; its phase follows the world point in the middle. **Islands**: the tiles are asked for a square as wide as the diagonal (`Islands.update(..., turned)`).
- **Texts and bars** stay upright: the hull bars, names, flags, hats of the ships are drawn in screen places (`ShipBars` poses are screen pixels / s, drawn after the camera has moved); texts of the sea (port names, SOLD) turn back by the camera's turn.
- **Everything that maps the world to the screen** uses one pair of functions (`toScreen` / `toWorld`): the red edge arrows with distances, the panels that go see-through over a ship, the double tap on a foe, the double tap on the open sea, the minimap frame (the box that holds the turned screen), the **auto combat zoom** (it looks for the enemy on the turned screen).
- **The compass** turns with the world (north is where the rose says), with the N letter and the wind and no-go wedge.
- Left as it was: the minimap and the chart are **north up** (a chart is a chart); the sound panning still uses the world's left / right (a small thing for later, parking).

## Binoculars
Redrawn in the pseudo-3D look of the ships, turned half a turn: the near barrel bigger and lower, the far one higher, brass rings, **sea-green glass** with a white glint, a dark outline (`icons.ts`, same key `icon-spyglass`, same places).

## Your logs 1658 and 1701
Two short Solo battles (about 3 min each): nothing odd in them (0 warnings in the second, 1 warning line in the log header text only). In the second you were sunk by SLOOP 2 [pirates] at 96 m; you fired 84 balls with 33 hull hits against its 8 balls; the ammo was chain shot (it takes sails, not hull), which is why it kept 98% of its hull. A hint for the next log: grape at 60-100 m and round shot for hulls.

## Checked
978 tests (968 + 7 worldTurn + 2 turnMode + 1 autoZoom); `npm run build`, `build:test`; headless Chrome: PC 1100 x 640 and phone 844 x 390, both modes, several headings, near an island; the click test; two 90 min arenas: seed 5150 (53 wins, 60 collisions) and seed 777 (49 wins, 94 collisions), both "warnings 0".
