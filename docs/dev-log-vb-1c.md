# Dev log VB-1c: the village battle as in the accepted sketch (24 Dec 2026)

## Why this step
The developer tested VB-1b: the village did not look like the sketch he had accepted, the fight could not be understood (men only shook in their places), no grenades, fire, flashes or smoke, and the three styles were hard to read.
**Cause of the wrong look:** while VB-1b was made, the pictures of the sketch did not load in the check, and only its buttons and numbers were compared. The village was drawn anew and simpler. From now on a screen is compared with the picture of the sketch itself.

## What is in it
| Part | Now |
|---|---|
| Village | the very pictures of the sketch: houses with shade and side walls, church or big house, palisade, gate, carts, mill, woods, beach; three sizes; night with lamps |
| A round | men run up the roads, both sides fire, pots and grenades fly, the gate burns, axes cut, men fall, then the numbers change |
| Breakthrough | your men run round by the broken road to the square, the watch falls back; the camera goes with them |
| Strong house | shots from its windows |
| Styles | a sign (swords, musket, shield), big letters, what it beats; during the round YOU and THEY side by side, who had the better style, the losses |
| Sounds | horn and words of their captain, muskets, steel, grenade, fire, axes, the hurt (from the boarding) |

## New ideas, in simple words
- **A sheet of things.** `tools/make_village_field.py` draws all houses and trees on one picture (`things.png`) and writes where each one is cut out and where it stands (`data/villageField.json`). The ground is a separate picture.
- **Depth by the feet.** Things and men are sorted by the line their feet stand on. So a man walks behind a cart and in front of a bush. This gives the pseudo-3D.
- **A play after the numbers.** The rules (`sim/`) count the round at once. `view/assaultFight.ts` then acts it out in about 4 seconds from a list of cues ("at 0.45 s fire, at 1.0 s the grenade bursts"). It cannot change the result.

## Numbers to tune
`FIGHT_T` in `client/src/view/assaultFight.ts`: shoot 0.45, clash 1.35, over 3.2, done 3.9, moved 6 s.

## Minor decisions
1. READY stops while a round is acted out; the new numbers appear after it.
2. The sign of the shouted style stands beside the shout. The shout may still be a lie.
3. Up to 12 little men stand for a road and 18 for the square; one figure is one man while they fit.
4. The fallen stay on the field till the end (18 at most).
5. No flag known: the green cloth of the locals, as in the sketch.
6. The camera moves up and down only; it does not come closer on the square as the sketch had it (uneven pixels).

## Not in this step
- VB-1d (LAN): the owner places his guard, a living defender answers the terms.
- Men walking out of the strong house after the terms.

## Checks
- `npm test`: 1938 tests, 258 files; `tsc`, `build`, `build:test`, host and headless builds.
- `sim/` was not changed after VB-1b, so its two 90-minute arenas stand (warnings 0).
- Whole battles on the screen: PC 1280x720 (hamlet, garrison; lost and won; strong house stormed), phone 844x390 (pirate village, night) and 932x430; iPad 1024x768 only the first screen.
- Not checked: a real phone, a real LAN game, terms accepted (the refusal was seen), how the sounds are heard.
