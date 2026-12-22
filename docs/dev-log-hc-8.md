# HC-8: two crosses on a phone (22 Dec 2026)

Your wish after the test of JOB-1. Decision D125.

## Left: movement (`scenes/MovePad.ts`)
- A see-through circle with four positions. Left / right: the rudder while held. Up / down: the sails, a step a tap; held, they go on changing.
- One position at a time: a turn does not touch the sails. Near the diagonal the old position stays.
- The finger may slide from one position to another and even off the circle: the rudder holds until the finger lifts.
- The sail strip is gone. Four pips beside the speed in the closed ship panel show the sails (before, only the open panel had them).

## Right: guns (`scenes/TouchControls.ts`)
- A cross of round buttons: port, shot kind, starboard; the bow gun on top, the stern gun below. The side guns are drawn from the side.
- The middle: tap = the next kind of shot that is aboard; hold = the menu of three. Holding a fire button opens the same menu.
- Reloading: the seconds on the button. No guns on that side: an empty faint ring.
- The cross is always there and brighter near an enemy. A tap between the buttons is not an aim at the sea.
- The elevation strip stays at the right edge, above the cross.

## Why movement at the left
Nearly all two-thumb games do it so: the left thumb steers, the right one makes the exact taps. With the right hand you both aim (a tap on the sea) and fire. A mirrored layout for left-handers is parked.

## The rest
- The GOALS and MESSAGES icons moved under the ship panel, away from the thumb.

## What the logs show
- Solo 15:51 (16 min): 121 balls, 59 hits, the pirate Tavern Bill sunk, a village taken, two goals done. The end: the brigantine Dead Reckoner (hull 14%, 24 men) took the sloop with 22 men in one wave, 19 lost.
- Arena 15:57 (48 min): one warning. Caravel #17 touched the shore at Islet 3, was marked ON LAND and worked herself free after 13 s.

## Checks
1699 tests, tsc, 4 builds. The game rules (`sim/`) did not change, so no arenas were run. Screens 844x390, 780x360 and a tablet 1180x820 with real touches in headless Chrome: sails, rudder, a finger off the circle, a shot by a second finger during a turn, the change of shot, the menu; no page errors.

## Limits
- Not tested on a real phone: the size and the transparency can be judged only by hand. The size: `crossButtonSize` in `view/hudLayout.ts`.
