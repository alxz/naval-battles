# HC-4: an interface shield, port card hot zones, CTRL course (22 Dec 2026, `HC-4`)

From your test of 21 Dec (logs 1504 and 1529) and our talk: scope chosen by you: shield + crosses + wheel; port card only at the centre, the name and the buildings; course by CTRL. Messages are only made click-through and slightly transparent; the new places for messages and the gun panel go to a separate chat.

## What was wrong
1. A press on a card, a message or the chart X closed it in its own handler, and the scene-level handler (which runs after) found nothing under the pointer: the same press set a course.
2. The whole 90 m ring of a port opened its card, and the same press set a course.
3. On a computer every click on empty sea changed the course by accident.

## Code
- `scenes/SeaScene.ts`: `pressOnUi(p, over, toastsPass)`: a press is "on the interface" when Phaser listed an object under it BEFORE the handlers ran (`currentlyOver`), when it is inside the rectangle of a card / message list / pause menu / chart / game message, when the port card is open, or within 0.3 s after the last window closed (`stepUiLock`, `uiLockUntil`). Used by the main click handler and the port ring handler. A plain PC click (no CTRL) goes through a game message (`BoardingUi.isToast`, `toastBounds`); CTRL + click does not.
- `courseClick(x, y, second, ctrl)`: on a computer a course needs CTRL; a plain click on empty sea does nothing; a plain click on a target in reach still fires; CTRL + click on a ship steers to it; a course goes at once (no 0.4 s wait; the wait stays for touch).
- Wheel: over a card or window it does not zoom the sea; the chart keeps its zoom.
- `view/portHit.ts` (new, pure) + `PortTowns.spots()`: a card opens only for a press and release on the buoy (20 px) or in the town (42 m round its square) or on the name label; the same press does not set a course.
- `InfoCard.bounds()`, `BoardingUi.toastBounds()/isToast()`; key CTRL added; cursor: wheel only while CTRL is held; pause button `CLICK: CTRL / FIRE`; HOW lines in `data/howto.json`.
- No change in `sim/` (no arenas needed).

- Mac (HC-4b, 22 Dec): CTRL **or Command** + click is a course (Ctrl + click on a Mac can come as a right click); the cursor wheel shows while either is held (a window-level key tracker, `modHeld`).
- The game message turns transparent (alpha 0.3, smooth) while a live target (foe or other ship, legend, tentacle, port or village gun) stands under it or within 24 px; solid again after (`SeaScene.targetUnder`, `stepToastFade`, `BoardingUi.setToastAlpha`). Cards of legends are not faded yet.

## Checks
`tsc` clean, tests +3 (`view/portHit.test.ts`). Browser PC 1280 x 720: plain click on sea: no course; CTRL + click: course; cursor wheel with CTRL, arrow without; click 100 ms after the chart closed ignored; click in the ring: no card; click on the buoy: card. Phone 844 x 390: tap sets a course, the same locks, buoy tap opens the card; no page errors.

## Limits
- A game message hides nothing now for plain clicks, but it still stands over the enemy; moving it is the next chat.
- Pursuit (CHASE) and `BOARD REFUSED` log lines were not chosen; parked.
