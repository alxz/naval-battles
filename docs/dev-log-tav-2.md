# Dev log TAV-2: a bigger, livelier tavern and bigger letters (22 Dec 2026)

## Asked (after the TAV-1 test; the 21:44 log has no errors)
A bigger picture (up to 40%), bigger letters in three sizes, a wooden frame round the window, fixes to people and candles, a sleeping fiddler, cards by night, night prices; a bigger port card with bigger letters; a letter size switch in the chase window.

## Done
- **Picture:** 40% of the width, canvas 312 x 440 (was 216 x 360): more wall, ceiling beams, hams and strings, a door, pegs, barrels, stools, a fourth lantern, shelves and counter to the right wall. A phone crops top and bottom, a tablet a little of the sides.
- **Frame:** wooden frame with corner nails, gold edges round picture and text, space from the browser edges (24 px, 12 px on a phone).
- **Candles** nearer the front of each table. **Dice:** two sailors, taking turns; by day a woman sits in profile at the right edge. **Smiles** lighter.
- **Waitress:** the tray is before her, so from behind her head and body hide it.
- **Fiddler** by night plays 5 s and sleeps 15 s. **Keeper** tilts his head slowly. **Near table by night:** cards, then beer, then cards (13 s).
- **Night prices:** treasure 150 -> 130, merchant 80 -> 70, village 100 -> 85, outlaw 60 -> 50 (`data/tavern.json`, `nightPrice`).
- **Tavern letters:** three sizes (18 / 23 / 29 px on a computer, 13 / 15 / 18 px on a phone), one button goes round them.
- **Port card:** 96% of a computer screen, 98% of a phone; all three sizes much bigger; tabs wrap; the X is no longer under the settings button.
- **Chase window:** [a:A] switch, large letters twice the small and on by default; drawn over the minimap; boarding hints hide while it is open.

## Checks
- 1766 tests, `tsc`, four builds. 90-minute arenas, seeds 5150 and 777: 0 warnings.
- Screens: PC 1280 x 720, phone 844 x 390, tablet 1180 x 820.

## Limits
- Real phones and a two-client LAN were not tried.
- On a phone the large chase window takes almost the whole height.
- With large letters you scroll to the sellers.
