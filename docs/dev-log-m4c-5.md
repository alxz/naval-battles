# M4c-5 (7 Dec 2026, version `M4c 5`): the boarding screen on a phone

Your test (logs 1130 / 1148): on a phone the boarding screen has tiny text and icons. Your answers of 12:15: items in a column at the right of the scene (a long press gives options), the presets as ONE button with a "..." marker, tablet and computer stay as they are.

## What changed (a phone only: logical height < 330; `view/boardingLayout.ts`, `scenes/BoardingScreen.ts`)
- Sliders row 40 px high (was 34), buttons row 30 px (was 24): more room for the numbers and pictures.
- Items (GRAPE / GRENADES / ARMOUR / RUM; NETS in defence): a column of four icon-only boxes (26 px wide) inside the scene at its right edge, above the log line. A tap switches the item; a long press shows its tip.
- Presets: ONE button showing the chosen preset (picture and word) with three dots in its corner. A tap goes to the next preset (RUSH, BALANCED, CAREFUL); a long press opens a list of the three over the scene (`presetMenu` rects); a tap on one picks it, a tap elsewhere closes the list.
- The scene: no sails drawn (less clutter), half as many figures (one per two men more than before) so the crews read as a schematic.
- Tablet and computer: unchanged (three preset buttons, items 2 x 2 in the sliders row).
- Tests: `boardingLayout.test.ts` (phone sizes 519x240, 400x240, 568x320: one preset button, items in one column inside the scene above the log, the list on the screen; a big screen keeps its three buttons). 1034 tests.

## Not done / owed
- Ships "a bit farther away and larger": the scale is still set by the scene height; look at it on the iPhone and tell me what to change.
- Your device check on iPhone / iPad.
- Friends that come to your fight (shared contacts) are the next step.
