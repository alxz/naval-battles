# Dev log — M4e-5c: the phone pass, veterancy, boarding sounds, 4 h arena (6 Dec 2026, version `M4e 5c`)

The rest of M4e-5: your phone and iPad notes of 6 Dec, the boarding veterancy of the plan (D102), the new boarding sounds, a text-fit check of the windows not yet checked, and the 4 h arena with two seeds that closes M3c and M4.

## Phone and iPad (your notes 6 Dec)
- **Binoculars instead of the spyglass**, at the right edge above the gun strip, always on the screen (no longer in the sliding top panel). No frame, no plate: a light picture at the same see-through level as the other button labels; it turns yellow while you look. On a phone the gun strip starts a little lower to make room (`touchButtonRects`, test in `hudLayout.test.ts`). The computer's icon is the same binoculars.
- **The gear is a button of the top panel** (where the spyglass was); the page's own gear at the edge is hidden on touch screens. A tap asks for the code of the day when locked (D105), then opens the panel.
- **No angle and range panel** on touch screens (the gun strip with its 100 / 200 m notches shows it).
- **Cannon pictures on the fire buttons**: a gun seen from above with its muzzle toward its side: left for L, right for R, up and a step smaller for the bow chaser, down for the stern chasers. Loaded: the gun in yellow; reloading: a faint gun with the seconds over it. The long press still opens the shot menu.
- **Pinch zoom**: it was there since M4-6, but it could not leave zoom x1 outward, and iOS Safari takes a two-finger pinch for its own page zoom (it ignores `user-scalable=no`). Now: the page's gesture events are blocked (`main.ts`), the pinch steps like the mouse wheel (spreading past the widest zoom opens the spyglass, pinching in puts it away), a step needs 1.2 x the finger distance (was 1.3), and two fingers never count as a double tap (which fires).
- **Portrait**: the splash now shows the "turn your device" card over everything and takes no tap until the phone lies sideways (three short lines on a narrow screen). Turned to landscape, the title lays out again; the second title line of the narrow layout no longer stays behind.

## Veterancy (plan D102 step 6)
- `ShipState.veterancy` 0..1 (it already aimed the snipers: `snipeBase + snipeVet x vet`). Now it also adds to the fighting power: line power x (1 + `vetPower` 0.2 x vet).
- A crew gains `vetWin` 0.05 for a **fought** boarding won: the attacker that takes the ship, the defender that throws the boarders back. A struck ship taken without a fight teaches nothing.
- Bots are born with veterancy by their gunners' skill (no new random draw, so a seed plays as before up to the first fight): warships and pirates up to 0.4, traders up to 0.15. The skills log line shows it (`vet 0.23`).
- Your crew starts at 0 and keeps its veterancy when you take a prize as your ship (the men go over). The boarding log tells you after a won fight: `YOUR CREW: VETERANS 10% (+5)`.

## Boarding sounds
- `tools/make_sounds.py` makes three new sounds after the old ones (so the old files stay byte for byte the same): **musket** (a dry crack and a puff), **steel** (three ringing clangs), **roar** (a swelling crowd of voices). Run `uv run --with numpy tools/make_sounds.py` to make them again.
- The boarding screen plays them with the animation: muskets with the snipers' and the line's flashes, a cannon thump with the grape, the roar when the boarders swing across, steel in the clash, a crash for each grenade; panned left or right by where it happens on the screen. The sound button and O switch them too.

## Text fit of the other windows
- **Pause** on a small phone: the class column cut the ship numbers ("BRIGANTINE BRIGANTINE"); it is gone (the names already say the class; your ship shows `YOU (SLOOP)`), and with many ships the lines close up and the title moves up, so the last row no longer runs under the buttons.
- The bosun's note was already split on a phone; the auction label and the boarding hints fit. Nothing else was cut on 844 x 390 and 568 x 320.

## Checked
968 tests (964 + 4); `npm run build`, `build:test`; headless Chrome: phone 844 x 390, small phone 568 x 320, iPad 1180 x 820, portrait 390 x 844 (splash and game), the turn from portrait to landscape, the PC icons. The 4 h arenas: see the end.

## Brigantine and frigate strike less (owed since M4-8)
In the first 4 h runs warships struck in 35-64% of their lost fights (target 10-25%). Their class factor in the surrender chance went 0.7 > 0.3 > **0.15** (`boarding.json surrender.classFactor`), each time checked with two 4 h arenas. At 0.15 brigantine and frigate together struck in 13 of 55 lost fights = **24%** (brigantine 21% / 10%, frigate 32% / 25%).

## 4 h arenas (close M3c and M4)
240 game minutes, 20 bots, `M4e 5c` with the final numbers:
- seed 5150: warnings 0; Havana 30 visits; 70 contested grapples, captured 89%, repelled 11%; collisions 186; lifeboats 42, 57 men taken aboard.
- seed 777: warnings 0; Havana 35 visits; 70 contested grapples, captured 86%, repelled 11%, ransom 3%; collisions 234; lifeboats 27, 31 men taken aboard.

**M3c "Cuba and the Caymans" and M4 "Boarding and capture" are closed** (their "done when": the 4 h arena on the final map with 0 warnings, Havana visited, the strike rate in range). With them, release R2 "Skirmish" is reached.
