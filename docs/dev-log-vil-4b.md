# Dev log VIL 4b (12 Dec 2026): fixes after the first test of waves

**Version `VIL 4b`.** From the test log `csgp-all-2026-12-12-13h53.txt` and your notes.

## What the log showed
Waves work (the log has `wave 1 ... -> won` lines; every storm of this test ended in one wave because the garrisons were small). APPLY at your village
**did work** (`takes 1 men aboard`, `takes 2 men aboard` at 37:21 / 37:30), but nothing on the screen said so: no feedback, and the
slider stayed where it was. The window then closed by its clock (`leaves ... (timeout)`).

## Changes
- **Veterans in the landing party.** Veterans are now counted: a party takes veterans in the share of the crew's veterancy (`veterancy` 0.5 =
  half of the men sent are veterans). A veteran counts as 1 + `vetBonus` (0.5) men in the wave and falls in step with the men. The ship loses
  veterancy by the dead veterans over the whole crew; a village taken adds the usual win bonus (`gainVeterancy`). The screen shows
  `VETERANS ~n` before and `ASHORE a OF b, VETERANS n` during the storm; the wave line says `LOST 4 (2 VET)`; the log has the veterans lost / left.
- **APPLY feedback.** After APPLY the slider goes back to NO CHANGE and a green line says `3 MEN BACK TO THE SHIP: GARRISON 25` (5 s).
- **Window time.** Your own / just taken village window stays 60 s (`ownWindowSeconds` in `data/villages.json`); every APPLY restarts the clock.
  (A storm decision still has 25 s in LAN.)
- **`SLOW DOWN TO LAND AT ...`** is hidden while the chart (M) is open.

## Next: VIL-5 (your picture wishes of 12 Dec, parked as the next step in `world-ideas-villages-*`)
A bigger picture seen more from above; 2-4 attackers' boats in the water (by the party's size), half-turned, 2.5D; defenders with small barricades
and little cannons by the village; the attackers land at the water's edge; shots, flashes and smoke at the start as in a boarding; at the end the
winner's flag over the village. All animation runs in parallel with the decision clock.
