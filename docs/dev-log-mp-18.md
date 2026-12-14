# MP 18 (13 Dec 2026): cannons that look like cannons

Your wish of 13 Dec, with two reference pictures (a ship's truck carriage and a wheeled field gun).

## What changed
- **`tools/render_cannon.py`** (new): two guns as small 3D models, rendered the same way as the ships (same three-quarter view, light, outline, shadow). 16 directions, 1x and 2x, sheets in `client/public/assets/cannons/`, meta in `data/cannonArt.json`. Preview: `docs/art/cannon-preview.png`.
  - field gun: banded barrel, two big spoked wheels, a trail. Used by ports, forts, villages and the test islands.
  - wreck: a wheel off, the barrel in the dirt (a silenced village gun, with smoke).
  - naval gun: rendered for the preview only; on the ships the gun is part of the hull model.
- **Ships** (`tools/render_ship.py`): `deck_gun()` (carriage, four trucks, breech with knob, chase, muzzle) on every deck gun; a thicker barrel with a muzzle swell through the ports. All ship sheets re-rendered.
- **Port and fort guns** (`PortTowns.ts`): the flat drawing is gone; a picture stands on the same earthworks and turns with the camera.
- **Village guns** (`VillageMarks.ts`): pictures on trodden earth; the storm picture has the side view of the field gun.
- **Icons**: the fire buttons and gun-up / gun-down show a gun with knob and muzzle swell.
- **Test islands** (`tools/make_islands.py`): paste the field gun.

## Note on the reference
`Canon_Wheels.PNG` carries a stock watermark, so no pixel of it is used and it stays out of the repo. Our guns are drawn by code from their own shapes.

## Checks
1292 tests, `tsc`, `npm run build`, `npm run build:test`; one 90-minute arena (only pictures and screen code changed); phone screenshots 844 x 390 (ports, fort, village, storm picture).

## Later, if wanted
Recoil and smoke from the gun that fired; separate pictures for bigger fort guns; gun crews.

## MP 18b (14 Dec)
Review of MP 18: when a garrison fell below 25 men (3 guns to 2), the third gun picture stayed on screen. Fixed in `VillageMarks.ts`; checked in the browser (30, 10, 3 men).
