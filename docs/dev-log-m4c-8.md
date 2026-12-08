# M4c-8: team-kill of prizes and the new life after a loss (8 Dec 2026, `M4c 8`)

Your logs `naval-battle-log-2026-12-08-1718.txt` and `...-1730.txt`.

1. Team-kill (log 1718: FLUYT 3 and FLUYT 6, sent as prizes, were sunk 70 s and 40 s later by BRIGANTINE 7 and SLOOP 8 of your own flag).
   Cause: a prize takes the captor's team and flag, but a friend that was already fighting that ship kept it as `enemyId` and went on shooting. Only the captor's own bot ignored its prize.
   Fix (`sim/bot.ts`): at every think a bot whose target is now of its own team drops it (`enemyId` -1, finish / siege memory cleared, chase / engage / board go idle). Test in `friends.test.ts`.
2. Shore guns after SAIL AGAIN (log 1730): the side stays (here a renegade), and the new ship was put at the wreck place, in the safe water of Pirate Haven, where a renegade is an offender. Nothing of the old world was carried over: all offences were already gone.
   Fix (`view/respawn.ts`, `SeaScene.restart`): after a loss the new ship appears in the centre of the nearest port of your side (pirate: a haven or a pirate port; Navy: a port of your nation); a renegade has no friends and starts in the open sea at least 700 m from the nearest port. The heading goes to the freest water. A victory restart keeps the old place.
3. Your statistics (kills, gold, ...) should survive a loss: there is no career record in the game yet (the tallies start again with every battle); parked as an idea in the plan (needs the backend profile), small first version later.

Tests: `respawn.test.ts` (4), `friends.test.ts` (+1). Arenas 90 min seeds 5150 / 777.
