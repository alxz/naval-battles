# Dev log M4d-4, phone layout 2 and results table (4 Dec 2026)

Version `M4d 4`, 853 tests. Your M4d-3 test (logs 1622 / 1637).

## Done
- **Phone buttons:** the rudder arrows are 1.25x bigger and pressed into the bottom corners (`EDGE_GAP` 2 px, `rudderSize`); the fire buttons stand beside them on the same bottom line; B and the stern button above them.
- **Strips:** pressed to the screen edges (the sail strip left, the gun strip right), above the rudder arrows. The drawn track hugs the edge, the marker (half a button) stays flush with it, the touch area stays a full button wide (`stripTrack(r, name)`, `stripThumb`).
- **Goals:** on a phone the goal block moved to the bottom band beside MESSAGES: `MESSAGES [+]` on the left half, `GOALS [+]` on the right half of the band between the corner buttons (`bottomBand`, `goalsAnchor`). Opened, it grows upward: the goal (yellow), gold, `FOES n/m`, the names. A computer keeps the goal line top right under the target card.
- **Version label** on a phone moved under the chevron (the bottom band is taken).
- **ARENA RESULTS:** the table measured its line as 10 px, the font's real line is higher, so a long list ran onto EXIT / SAVE LOG / BACK. Now `measureRowH` measures two lines and the visible row count, scroll step and bar follow it. A narrow window (< 420 px) uses the compact forms.

## Not done: responsive windows (your last point)
All windows already take the screen size in logical pixels (the game scales by whole numbers), but several have fixed widths (460 px results, 300 px lists, plunder window, banners, tuning). A real pass (wrapping text, smaller fonts, moving buttons) touches every window: proposed as step M4d-5, one window at a time, starting with ARENA RESULTS, the plunder window and PAUSED.
