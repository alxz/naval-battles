# MOB-1: the screen knows what the player is doing

26 December 2026, decision D171. Plan: `mobile-ui-plan-ru.md`. `sim/` was not changed.

## New idea: screen mode and hysteresis
A phone screen is small, so the game decides what to show. A **mode** is a name for what the player is doing: sailing or fighting. It has **two limits**: in at 450 m, out at 600 m. With one limit a ship on the border would switch the guns on and off all the time. This is hysteresis; the standing orders (SO-1) use it too.

| Mode | When | On the screen |
|---|---|---|
| Sailing | no foe in sight within 450 m | compass, speed, sails, hull; menu button; minimap; spyglass and clock; pale pad |
| Fight | a foe in sight within 450 m, or shots; out after 600 m or 8 s of quiet with no foe | guns, elevation strip, target, bright pad; no minimap on a phone |
| A port, a village, a boarding at hand | there is something to press | one round button: PORT, LAND, BOARD |

The Dutch and anyone who is not a foe now do not start a fight. There is no fight in the safe water of a port.

## Menu
One button at the left of the minimap; the red number counts what is new. Eight squares: GOALS, LOG, CAPTAIN, SHIP, ORDERS, FRIENDS, LAMPS, SOUND. Below: RESUME, MORE (pause and settings), END (QUIT in a career, which is saved). END and QUIT need a second press. The menu pauses Solo; in LAN the world goes on.

## Messages
- A line instead of the scroll: icon, up to 18 letters, a number. `PRIZE SOLD +1240`. 4 s, bad news 7 s. A tap opens the old scroll with the full text.
- In a fight the line shows only danger. The rest waits in the log.
- Log: big rows, roll with a finger, a tap opens the full text.

## Controls
- Quiet sea: **a tap sets the course**. Before, a tap always aimed the guns and a long press (0.6 s) set the course.
- Fight: as before (tap aims, long press steers).

## Numbers
`data/view.json`: `screenMode` (450, 600, 8), `shortMessage` (4, 7). Short words: the table in `view/shortMessage.ts`.

## Fixed
A speed of 10 and more ran into the sail marks: the panel is 20 points wider. The pad and the red word under the panel can be read on snow and sand.

## Checked
Headless Chrome with touches: 844x390, 667x375, 1180x820, PC 1280x720 (unchanged), LAN from the lobby to the menu, arena, career. No real phone.

## Left
The elevation strip and the gun cross stay until MOB-3 (fire joystick). Fight camera: MOB-2. The LAN tools window still has small letters.
