# M4c-5b (7 Dec 2026, version `M4c 5b`): the phone boarding screen, after your iPhone test

Your test of 7 Dec (screenshot 13:54): text and pictograms still too small, three small buttons hard to hit, the ship card hard to read.

## Boarding screen on a phone (`view/boardingLayout.ts`, `scenes/BoardingScreen.ts`)
- 16 px letters for the header (class and men, WAVE n/4), the slider numbers, the style word, the last log line and the button words; the ropes / items line stays 8 px. Pictograms 2 x everywhere.
- Sliders row 46 px, buttons row 34 px (the same as a computer); margins 3 px.
- Log menu, sound and labels buttons: now at the top left of the scene, 46 x 22 px (about 2 x higher and 1.5 x wider), the log menu first.
- Items: one column of four icon-only boxes, 39 px wide, sharing the whole scene height at the right edge (a tap switches, a long press tells what it is). They are about 27 px high, not 48: four of 48 px do not fit under a 117 px scene.
- Pictograms only by default on a phone (`useDefaultLabelMode`: not saved, a choice made with the I+A button still wins). ATTACK! / HOLD! always show picture and word; RANSOM shows the percentage.
- Preset button: icon only, long press lists the three (rows 24 px, 16 px words).

## Ship card (`scenes/ShipConsole.ts`, `view/hudLayout.ts`, `view/topPanel.ts`, `scenes/TouchControls.ts`)
- On a phone the card fills the screen and takes the biggest letters that hold everything (16, 8, narrow 8 px; 8 px with two columns on the iPhone today).
- A sixth button in the top panel (its own ship picture, not a letter) opens it (besides a long press on the compass); the panel is wider, the button group is shifted 4 px right so it clears a tablet's ship panel.

## Not done
- No sails on a phone: the sails you see are painted into the hull pictures (the separate sails layer only tints them), so hiding them needs hull pictures without sails from `tools/render_ship.py`: a small art step, say if you want it.
- Stretching the window beyond the canvas: the black margin on the iPhone is the notch's safe area; the canvas already fills the rest.
- Multiplayer: default options and a timer on the boarding screen (your note) are written down for later, nothing built.

Tests 1034 (layout tests for the phone). Headless screenshots at 844 x 390 checked (attack and defence).
