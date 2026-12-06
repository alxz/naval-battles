# Dev log — M4e-5b: your test of 5a, the boarding screen comes alive, tips (6 Dec 2026, version `M4e 5b`)

Your test of M4e-5a: the iPad Solo log `naval-battle-log-2026-12-06-1158.txt` (36 min) and the 3 h arena `naval-arena-log-2026-12-06-1244.txt` (80 grapples, captured 74%, repelled 19%, ransom 7%, warnings 0). Solo had no faults; your notes became this step. M4e-5 is now split in two: **5b** (this one: your notes on the boarding screen and the fixes) and **5c** (the phone pass: the binoculars button at the right edge, pinch zoom, cannon pictures on the fire buttons, no gun panel, the gear in the top panel, the splash and the "turn your phone" card in portrait; then veterancy, the new sounds from `tools/make_sounds.py` (it is in your repository, nothing to send), text fit of the pause / auction / HUD hints, and the 4 h arena with two seeds that closes M3c and M4).

## Fixes from your test
- **Your old ship when you take a prize.** It used to sink on the spot while 1000 gold came at once (and the log said it was sunk by the shore guns of Santo Domingo: a wrong name for "nobody"). Now (`oldShipPlan` in `sim/prize.ts`): if after a prize crew for the old ship (`prizeCrewFor`, a sloop needs 10) you still have the new ship's sailing crew (a frigate needs 30), the old ship sails to the nearest port under your flag as your prize and is sold there like any prize (the gold comes at the sale, it can be retaken on the way). If not, it is scuttled with a clear message. Your case: 19 men cannot sail a frigate and send a sloop, so the sloop would be scuttled, and the plunder window now says so before you choose (`OLD SLOOP SCUTTLED: FEW MEN` / `OLD SLOOP TO PORT: ~1000 GOLD`). Log lines `OLD SHIP:`.
- **Time x2 / x4** slows to x1 for a ship within **450 m** (was 600: about where the flag and the deck show). Your own prizes no longer hold the time back.
- **Your prizes on the chart and the minimap are green** (the chart writes `prize` by them) and their marks follow them even out of sight: you know where your own prize crew sails.

## The boarding screen
- **Big ships.** The bigger ship of the two sets the scale: it reaches from the top of the scene to below its lower edge (the bowsprit hides under the controls). A smaller ship is drawn at the same scale, so a sloop beside a frigate looks small. Both are **1.5 x wider** (room for the crews). The deck where the men stand is measured on the pictures (`deckPoint`), so the crews, the ropes and the nets lie on the decks at every size.
- **Flags** on their own staffs at the outer sides, with water between flag and ship.
- **Crews by nation**: pirates in four kinds of clothes (a bandana, a striped shirt, a bare chest with a sash, a waistcoat with a brown hat); Spanish soldiers in a steel **morion and breastplate**, and sailors; other nations' sailors in a tarred hat. Every figure keeps its side colour (red: you, blue: them). **Officers and captains** in black tricornes edged in gold with gold epaulettes (a Spanish officer with a breastplate); the pirate captain in a coat of his colour with a white feather. Each captain stands aft. The figures grow with the ships.
- **Fire and smoke**: big muzzle flashes (snipers in the rigging, a musket volley at the rail, a load of grape before the wave when you take GRAPE), orange **grenade bursts** when grenades are used, and **smoke that grows and drifts with the wind** of the sea (the direction and strength of the real wind) and lingers after the wave.
- **Debris**: from the first wave on, planks, splinters and broken spars float round the ships, more after each wave.
- **Boarding nets** are drawn on your rail when you defend with NETS.
- **BOARDED!**: when they board you, the header is dark red and its edge and title blink red and yellow (my choice: a warning colour that is still easy to read; the attack header stays blue).
- **Sound button** (a speaker, green waves on, a red cross off) beside `I+A`; the same switch as O and the panel.
- **The log after the fight**: the log button now works on the end card too (CONTINUE or Enter closes the log first, then the screen).

## Tips (your question: "what is I+A?")
- `I+A` switches the button labels: **I**cons **A**nd words / **I** = icons only / **A** = words only.
- Every control of the boarding screen has a **tip** (`view/boardingTips.ts`): rest the mouse on it for 1 s, or hold a finger on it for about half a second (the long press does not press the button; a short tap still does). The tips use the numbers from `boarding.json` (grenades +20%, armour 25% fewer losses, ...), so they never tell an old rule. A tip from a long press stays 3.5 s.
- Buttons now act when the finger lifts (needed to tell a tap from a long press); sliders still move at once.

## Checked
964 tests (958 + 6: old ship sent / scuttled, friend marks, time held back, tips); `npm run build`, `build:test`; headless Chrome: PC 1280 x 800, phone 844 x 390, small phone 568 x 320; attack and defence, waves, tips, the end card with its log, the plunder window. Arenas: see the end.

Arenas (90 min, `M4e 5b`; the bots' rules are unchanged, the numbers match 5a): seed 5150 - 22 contested grapples, 40 waves, captured 73%, repelled 14%, ransom 14%, warnings 0; seed 777 - 29 grapples, 55 waves, captured 90%, repelled 10%, warnings 0.
