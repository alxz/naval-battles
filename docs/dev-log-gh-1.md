# GH-1: gun readiness only when needed

Your idea of 25 Dec: the readiness arcs round the ship showed all the time on a phone; the computer had none.

## What it does
- `view/gunHud.ts` (pure, tested): the indicators show while a manned gun loads (a gun without a gunner never holds them open), you aim or fire, the slider or R / F move the guns, a gun note shows (NO GUNNERS...), or a known foe is within 700 m. 4 s after the last reason they fade out in 0.4 s. Hidden in safe water, in the arena, with the chart or a window open.
- The arcs are on the computer too (same picture as on the phone, without the range ovals).
- The strip dots and the cannons over them stay at 35% at rest, the shot frames at 55%, solid while the arcs show.
- Computer shot row: a 28 x 28 frame per kind, the key on a plate above it, the icon at 3x, the number inside at the bottom (white, black outline, max 99, 0 in red when none, a pixel infinity sign for round shot, `view/ammoBadge.ts`). Loaded kind: yellow frame. `AMMO_ROW_H` 24 -> 44.
- Phone: the middle button has the same number / infinity inside.
- Range ovals (slider): a thin line from the ship to the oval and a faint fill, so it reads as where the guns land. They move out and in with the range and grow with it: the scatter really is wide far away.

Numbers: `data/view.json` -> `gunHud`. No `sim/` change, no arenas. Not done: the HOW page lines (the pages are full).
