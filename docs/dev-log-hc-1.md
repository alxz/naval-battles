# Dev log HC-1 + HC-2: the helm by a click (20 Dec 2026)

Your idea of 20 Dec, with the rules agreed the same evening (D116).

## Computer
- **A click on the sea sets a course** (`setCourse {shipId, headingRad}`, a client command for LAN too). The helmsman of the autopilot holds the heading and beats to windward along it when it lies in the wind's eye (`thinkAutopilot`, `route.course`); he never touches the sails and does not plan round land; aground ends the course. A D or the rudder take the helm back (D73).
- The course waits a double-click's time (0.4 s): the second click of a double click fires at the point and the course is not set.
- **A click on a target** (an enemy ship, a shore gun, a village gun, the Dutchman, the Drowned, a kraken arm): the guns reach it -> a (hasty) shot; out of the arc or range -> a course towards it. **A friend is never fired at by a click** (a course towards her). SHIFT + click = settled shot, right click = one gun, as before. A port's mark opens its card and does not steer.
- **The cursor** shows what a click will do: crosshair = fire, a small ship's wheel = course.
- **The course is shown:** a dashed line with an arrow ahead of the bow, a ring where you clicked, and the note `COURSE 147` (with HEADWIND - TACKING) where AUTO was.
- **Pause window:** a new button CLICK: COURSE / CLICK: FIRE (kept in the browser): FIRE is the GN way (a click fires).
- A ship lying still remembers the course; the note says NO WAY ON: SET SAIL.

## Phone and tablet (HC-2)
- Tap the sea = course; tap a target the guns reach = aim (the cross follows her, the guns settle); tap the aim again or double tap = fire; a target out of reach = a course towards it.
- **Round see-through fire buttons** beside the rudder buttons are back in contact with an enemy: with a live aim that side fires at it (settled if the guns settled), else the old broadside.
- A long press / double tap on your ship still opens the shot menu.

## Tests
`view/clickIntent.ts` (what a click means) and the course note with tests; 3 tests of the course in `autopilot.test.ts`. Browser: PC click -> course in 0.4 s, the ship on it after 8 s, double click fires without a course, click on an enemy abeam fires, cursor crosshair / wheel; phone: tap -> course, tap on an enemy -> aim, starboard button fires 4 balls at it.

Parked: the course line is plain (no tack zigzag), a lookout warning before land on the course, one gun on a phone.
