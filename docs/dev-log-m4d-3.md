# Dev log M4d-3 "Handy phone", step 3 (4 Dec 2026)

Version `M4d 3`, 853 tests, arena 90 min seed 5150: 0 warnings.

## Done
- **Chart zoom** (x1 / 1.5 / 2 / 3 / 4): pinch on touch, wheel at cursor on PC, `[+]` / `[-]` buttons; drag pans when zoomed; everything clipped to the sea rectangle (`view/chart.ts`: `clipSegment`, `clipPolygon`).
- **Shot menu**: long press (0.35 s) on L / R / B / S opens a small menu next to the button: icon, name, hint, count; lift the finger over a row or tap it. Short tap still fires. The old ammo button is gone (`view/ammoMenu.ts`, `scenes/AmmoMenu.ts`, hints in `data/ammo.json`).
- **Strips**: sails and gun elevation are thin vertical strips (track = 1/3 of a button, marker = 1/2 of a button, thicker than the track); touch area stays wide. Sails snap to 0/25/50/75/100; guns show range notches 100..400 m (`view/strips.ts`, `scenes/Strips.ts`).
- **Folded goals**: the goal line is the header, `[+]` opens gold, `FOES n/m` and the names list.
- **PC target card**: class on the left, `NNN m  S.S m/s` on the right, speed only with Y. Chevron no longer shows x2/x4.

## Known
- Gun range numbers can touch the gun text plate at the 200 m notch (cosmetic).
- Solo goal variety: proposal in `docs/world-ideas-solo-goals-en.md` (parked, D37).
