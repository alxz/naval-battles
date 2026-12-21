# HC-5: chase, route by CTRL, ESC melt, message slots, a frame-error fix (22 Dec 2026, `HC-5`)

From your test of 21 Dec (logs 1654 and 1722).

## The bug in the log 1722 (keys dead, the view moved away)
`FRAME ERROR: Cannot read properties of undefined (reading 'x') @ fillPoints / fillEllipse` at 59:28 and 1:10:19, both in snow. Cause found and reproduced: the ice floes (`WeatherView.floes`) were drawn with `fillEllipse(..., smoothness 0)`; Phaser 4 makes an empty point list for 0 and `fillPoints` reads `points[0].x`. The error killed the rest of the frame (the camera, the keys, the chart) every frame while a floe was alive (14 s). Fix: smoothness 12 / 10, the floe clock takes at most 0.25 s per frame (a page that woke after a pause no longer spawns a flood), and the weather draw is wrapped: a failure writes one `WEATHER VIEW ERROR` line and the frame goes on. This was the open "fillEllipse FRAME ERROR" item.
The log 1654 had no errors.

## New
- **CTRL / Command + click = a route point** (not a bare heading): the helmsman goes round the land he knows (as with the chart). **CTRL + SHIFT + click** adds a point (up to 4, a fifth wipes the oldest). A and D take the helm back. Touch still sets a heading by a tap.
- **CHASE:** a click or tap on an enemy the guns do not reach, or CTRL + click on any enemy: a new `setCourse` every 0.5 s aimed ahead of her by her speed (`startChase`, `stepChase`; client side, no change in `sim/`). A, D, the chart, a route, her sinking or losing her from sight ends it. Note `CHASE n: A OR D STOPS`.
- **Melt:** ESC or the X of a card (`InfoCard.dismiss`) or of a game message (`closeToast`) fades it out in 0.3 s and it is click-through at once. ESC closes a card, then a message, before the usual chain.
- **Message slots:** the game message stands at the top (16 % of the screen); if a live target or your own ship is in its place and the other edge (bottom, 20 % above the foot) is empty, it moves there (held 1.5 s, no jumping); if both are busy it fades to 0.3. "Where is the fight" = the live known ships, legends, tentacles, port and village guns and your ship inside the rectangle plus 24 px (`targetsIn`).
- Cards of legends and the message list keep their place (parked).

## Checks
`tsc` clean, tests, builds. Browser PC: CTRL click: 1 route point, CTRL + SHIFT: 2; click on a far enemy: chase with a course that follows the moved enemy, a rudder command ends it; a message over an enemy moves to the bottom slot; ESC melts it (alpha falls, then gone). Reproduced the floe error (smoothness 0 throws, 10 is fine).

## Limits
- The chase is plain pursuit with a lead, not a fixed approach; it does not trim sails (the sails stay yours).
- The gun panel redesign is not in this step (proposal in the chat).
