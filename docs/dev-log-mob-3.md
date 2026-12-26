# MOB-3: the fire joystick

26 December 2026, decision D173. Plan: `mobile-ui-plan-ru.md`. `sim/` was not changed.

## New idea: relative control
The game holds the aim, the finger only **corrects** it. Where the finger comes down does not matter, only where it goes. Lift it and touch again: the shift goes on from where it was, not from zero.

## How to fire
| Gesture | What happens |
|---|---|
| nothing | the aim stands on the nearest enemy, the guns settle by themselves |
| a finger slides on the joystick | the aim shifts the same way, up to 40 m off the target |
| the finger lifts | the shift stays and goes with the target, also after a volley |
| a short tap on the joystick | fire |
| a finger that lies longer than 0.6 s and does not move | nothing (only slower time) |
| a tap on an enemy | she is the target, the aim is on her middle again |
| a double tap on an enemy | all guns at one moment |
| NEXT (a sight with an arrow) | the next target, from near to far |

A new target puts the shift back to zero. A stray tap on the sea does not spoil the aim. With no enemy near the finger puts the aim on the sea, up to the range of the guns.

## What the joystick tells
One word and a ring: `FIRE` yellow (not settled yet), `FIRE` green (settled), a number (seconds of loading), `TURN` (out of arc), `FAR`, `MEN!` (no gunners), `AIM` (no target). The knob stands where the aim is shifted.
`TURN` does not turn the ship: since the test of MOB-1 only the player steers in a fight.

## Help: menu, MORE, CONTROLS
| Level | Who aims | Who fires |
|---|---|---|
| FULL | the game | the bosun: guns settled, half a side loaded, no friend or hill on the line, the target has not struck, no port water |
| **AIM** (usual) | the game, the shift is yours | you |
| MANUAL | you, by a tap on the sea | you: the old cross and the elevation strip |

There too: GUNS RIGHT / LEFT (the pad and the guns change places) and BUTTONS NORMAL / BIG (x1.2). All is kept on the device.

## Time
Solo: while a finger lies on the joystick the sea and the settling of the guns run at half speed. LAN has one clock for all: no slowing.

## Fixed on the way
- Two thumbs (the pad and the guns) are no pinch any more and do not change the zoom.
- The target card is see-through when a ship lies under it, and lets the tap through to her.
- The fight camera puts both ships nearer to the middle (lean 0.5, was 0.25).

## Numbers
`data/view.json`, `fireStick`: 40 m, 8 px, 0.6 s, time x0.5, targets up to 600 m.

## Checked
Headless Chrome, touches: 844x390 and 1180x820, two fingers at once; PC and arena unchanged. No real phone. Not played over LAN (the `fireAt` command is the old one).

## Next
MOB-3b: port tiles, short buttons for the storm and the boarding, a pinch in the village and the port.
