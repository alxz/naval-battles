# Dev log M4d-6: double tap to fire (4 Dec 2026)

Version `M4d 6`, 860 tests. Your order 4 Dec: double tap first, then auction 2, then responsive windows.

## What it does
A double tap (phone, iPad) or double click (computer) on an enemy ship you can see:
1. picks the ship under the finger (centre within 34 px, `shipUnder`);
2. picks the gun side that points at it: of the batteries you have (broadsides, bow chasers, stern chasers) the one whose line of fire is nearest to the target's bearing (`sideToward`);
3. sets the elevation that reaches it (`elevationForRange`, the same bisection as the gun strip) and fires that side. If it is out of range, or the guns are still reloading, nothing happens (the fire command is the normal one: a reloading side simply does not fire).
Two taps count as a double tap within 0.4 s and 36 px (`DoubleTap`). Only on the open sea (not on the buttons: the same zone as the pinch), not in the arena, not with the chart, the pause menu or a banner open. Pure parts in `view/doubleTap.ts` (tested); the scene part is `SeaScene.fireAt`.

## To test
Phone: double tap an enemy in range on each side, ahead and astern; out of range; a ship you cannot see. Then say if the L / R / B / S buttons can go (the idea of this step).
Note: a double click on a computer is a click-click on the sea, no keyboard needed.
