# Dev log VIL 4 (12 Dec 2026): the village storm in waves, by the boarding's rock-paper-scissors

**Version `VIL 4`.** From your note of 11 Dec ("the storm by the boarding's rock-paper-scissors, defenders +15%").

## What changed
- **A storm is up to 4 waves** (`sim/villageWaves.ts`, pure rules). In each wave both sides choose a style: RUSH beats VOLLEY, VOLLEY
  beats HOLD, HOLD beats RUSH (the same `styleBeats` / `styleFactor` as the boarding at sea). Then `WAVE.exchanges` exchanges of
  `linePower` (men x skill x morale x items x style x a roll 0.65-1.35) are fought between your landing party and the garrison.
  The garrison's power is also x worth of the holder (locals 0.5, pirates 1, navy 1.2, held 1) x 1.15 (defenders' bonus).
  Losses use the boarding's `lossPerPower`; morale moves like in a boarding.
- **How a wave ends.** The village falls when the garrison is down to `breakShare` (40%) of its start (the rest run) or gone. The storm
  fails when the landing party is down to 40% of the men sent, or gone, or after wave 4. Otherwise you are asked again: another wave
  (add men and items from the ship, change the style), or WITHDRAW (the men ashore row back; the fee is still paid).
- **The garrison's style.** Each village has a habit style (by its id, always the same one). 45% of waves the garrison uses its habit;
  else it answers your LAST style with the style that beats it, with a chance by who holds the village (locals 15%, pirates 35%, navy 50%,
  your side 40%); else it picks at random. The first wave has nothing to answer, so it is habit or random.
- **Screen** (`scenes/VillageScreen.ts`): three buttons RUSH / VOLLEY / HOLD (keys R / V / H) under the sliders; between waves the
  sliders say ADD MEN / ADD ITEMS; the odds line is now `FORCE BY YOUR GUESS ~n%` (men and items only, the styles roll on top); a row
  shows the last wave: `VOLLEY v HOLD +: LOST 19, KILLED 25` (`+` your style won, `-` theirs); the rows show WAVE n OF 4 DONE and
  ASHORE a OF b SENT. The decision clock restarts after every wave (LAN: if it runs out, the boats are called back with the survivors).
- **Events:** `villageWave` per wave (both styles, losses, who is left, `end` = next / won / lost); `villageStormed` stays as the final
  event of the storm. Log: `VILLAGE: wave n at ...`; the end line `villages: N taken in M storms in W waves`.
- **Bots** (`sim/villageBots.ts`): the first wave as before (men for the 80% wish, a style by the world tick and village id); after
  a wave a bot goes on while its men ashore are at least 90% (`botKeepOn`) of its guess of the garrison, in the style that beats the
  garrison's last one, adding men if it still lacks; otherwise it withdraws.

## Tests and checks
New: `villageWaves.test.ts` (wave maths, ends, defender style), two multi-wave tests in `villages.test.ts`, bot test adapted, `waveLine`.
Screenshots (phone 844 x 390): first wave with the style buttons; after wave 1 with the result line. Numbers to tune in
`data/villages.json` (`defenderSkill`, `habitShare`, `counterShare`, `botKeepOn`) and in `WAVE` (shared with the boarding).

## Next
MP-13: goals for every player, the end message to all, the points table. F13 (autopilot), F14 (aim marks) wait for logs.
