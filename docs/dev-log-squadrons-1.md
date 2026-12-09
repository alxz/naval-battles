# Squadrons 1: convoys (9 Dec 2026, `Sq 1`)
The first small version of D54 "Squadrons", in the arena only.
- **Who:** every second trader (`data/convoy.json` `share` 0.5, no random numbers) gets the nearest free warship that is not a pirate. The escort is put `startGapM` astern of her, takes her side (`team`) and flag, so it does not fight her and her friends.
- **Escort on a cruise** (`cruise()` in `sim/bot.ts`): goes to a station `stationM` astern (a little to one side), within `joinM` matches her course and speed (sails by `sailsForSpeed`), full sail when behind. It knows her only within `seekM` (2500 m); beyond that it sails its own route.
- **Escort in a fight:** the usual modes. As a target an enemy within `guardRangeM` of the trader counts `guardBonusM` metres nearer (`sim/arena.ts`).
- **The trader:** with her escort within `stayM` (450 m) she keeps her course under threat instead of running (`traderMode`), unless her hull is below the flee share.
- **Break up:** `escorteeOf` releases the pair when the trader is sunk, struck, taken or not on the escort's side; a new life of either ends it (`releaseEscortsOf`). The escort gets its own side again.
- **Log:** `CONVOY: <escort> escorts <trader>` at the start.
- **Measure** (80 arenas of 8 bots, 15 game minutes, half the traders convoyed): convoyed traders sunk or taken 59 of 159 (37%), lone 104 of 161 (65%). With all traders convoyed the first try (no `stayM`) gave 80 against 84 of 160: the escort alone was not enough; the trader had to stay by her.
- **Not yet:** Solo convoys, pairs and packs of warships, loners by choice, convoys that re-form after a new life, a convoy that sails together to a port.
- Tests: `sim/convoy.test.ts` (7).
