# Dev log VIL 5 (12 Dec 2026): the living village picture

**Version `VIL 5`.** Your picture wishes of 12 Dec. Art and animation only (`scenes/VillageBattle.ts`, pure numbers in `view/battlePicture.ts`); the rules did not change.

## What you see
- The picture is bigger (132 x 90, was 120 x 72) and seen more from above: grass, huts with a lit roof top, a path to the shore, sand, surf, a pier on the left, a blockhouse with the flag staff.
- **Boats:** 2-4 attackers' boats (12 men to a boat) row in from the sea when the window opens and stop in the shallows; they bob. After a lost storm they row away.
- **Men:** your men stand at the water's edge (one figure = about 4 men, up to 10), the garrison stands behind three small barricades with two little cannons (red coats; blue when the village is yours).
- **Waves:** at every wave both lines fire: flashes and clouds of smoke drifting up (16 volleys in the first wave, 10 later); RUSH moves your line forward and back; the fallen figures tip over and fade; the numbers of figures follow the real numbers.
- **The end:** a win = a salute and the new flag is hoisted up the staff; a loss = the boats row off (the REPELLED card as before). After a win the figures on the line are your garrison.
- All of it runs on the scene's clock, apart from the decision clock of the window.
- Fix on the way: the RUSH / VOLLEY / HOLD labels stayed on the window of your own village after a won storm.

## Checks
Screenshots (phone 844 x 390): boats rowing in, the landing line, a wave with smoke, the won village with the pirate flag. Test: `view/battlePicture.test.ts`.
Parked for later: night / rain variants, ships' guns firing from the sea, a different look for each owner's blockhouse.
