# Parked idea: guns in hostile villages (12 Dec 2026, your idea after the 13b test)

Not a civilian village (locals): a village held by pirates or a nation's garrison fires on passing ships of an enemy side: a few light guns behind the village, a small arc close to the coast, weak calibre, a little damage (a warning, not a danger). Needs: which villages have guns (garrison / pirate, not locals), the arc (like the port's shore guns but 150-250 m range), the damage numbers in `data/villages.json`, no fire at friends, a log line and a message "FIRED ON BY X VILLAGE"; bots avoid the arc with the same law check as for port guns (`sim/law.ts`). Parked (D37): after MP-14 and the quay ships test.

## Extension (13 Dec 2026, developer's idea, parked)
- 2-3 small guns per hostile village; they can be destroyed from ships (a village has gun hit points).
- Silenced guns allow a landing; with the guns alive the village is protected, and a moored ship can be sunk or badly hurt.
- If the guns are alive during a storm, the defenders' odds rise a lot (a bonus in `sim/villages.ts`, number in `data/villages.json`).
- Guns come back after a time (3 minutes is a good start, maybe longer for a big garrison).
- A village taken by an ally (same side) does not fire; otherwise it fires at the enemy.
- Ideas to make play varied: silencing leaves a visible wreck and smoke; a cheap raid (boats) at night may spike the guns; a village with 3 guns can be silenced by a duel of range (guns are weak, so a bigger ship outranges them); a prize for silencing without landing (a bounty from the owner's enemy).
