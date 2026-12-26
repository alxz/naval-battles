# MOB-2: the phone after the first test

26 December 2026, decision D172. Reason: the test of the developer on an iPhone (log 11:44). Plan: `mobile-ui-plan-ru.md`. `sim/` was not changed.

## What was wrong and why
| Complaint | Cause in the code | Now |
|---|---|---|
| A stray tap breaks the course and the route | in MOB-1 a tap on a quiet sea set the course | a tap never steers; a hold of 0.6 s sets the course |
| While aiming the ship turns her bow to the target | a finger held on an enemy longer than 0.6 s began a CHASE (HC-5) | in a fight a touch of the sea or an enemy does not change the course |
| The target is off the screen or under the buttons | the zoom was never under 1, the camera looked at your ship only | a fight camera, see below |
| No map | it was hidden in a fight | a small map is always there |
| No letter buttons, no pinch | the log of MOB-1 was drawn anew without them; TEXT went under MORE; a pinch did not reach the menu, the pause window, the ship card and the orders | all are back |

## Course
- A hold on a quiet sea sets the course.
- With a route from the chart the first hold asks `ON ROUTE. HOLD AGAIN TO LEAVE IT`; a second within 4 s changes the course.
- A chase starts only in the target card (CHASE). Nearer than 250 m it ends: `CLOSE: THE HELM IS YOURS`. The ship keeps her course until you take the helm.
- The chase of a computer is as before (CTRL + click).

## New idea: the safe area of the camera
The **safe area** is the part of the screen with no buttons or panels. The camera moves aside so that both ships are inside it; if both do not fit, your own stays. Zoom of a fight: 0.667. A test goes round the circle by 15 degrees at 30, 120 and 212 m (the range of the guns).
The camera frames the ship you aim at, else the nearest one, and does not jump to another until that one is 30% nearer. A pinch in a fight lasts until the fight is over.

## Map
Small in a fight (a phone), plain while sailing. A tap: big for 6 s. Another tap: the chart. A tap beside it closes the big map.

## Letters
- Log: a button and a pinch, three sizes.
- Menu: a button A+ / A- (a phone). A pinch in the menu and the pause window does the same.
- Goals, ship, orders: a pinch and the button.
- The buttons of the menu and the pause window act when the finger goes up; else the first finger of a pinch would press one.

## Log
Lines `TOUCH:` tell the course, the chase and the mode of the screen. The log said nothing about them before.

## Numbers
`data/view.json`: `fightCamera`, `fightZoomSteps`, `touchHelm`, `touchMap`.

## Checked
Headless Chrome, touches and two fingers: 844x390 and 1180x820; PC 1280x720; arena. No real phone.

## Next
MOB-3: the fire joystick in place of the gun cross, levels of help, slower time, a left-handed layout.
