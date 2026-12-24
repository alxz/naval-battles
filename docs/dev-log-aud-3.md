# AUD-3: types by topic (23 Dec 2026)

On top of CV-1. The game is unchanged.

## Done
- `sim/types.ts` was one file of 2027 lines with every type of the rules. Now there is a folder `sim/types/` with 15 files by topic: ship, guns, sight, sea, treasure, legends, economy, town, village, boarding, bot, orders, events, commands, world. The biggest has 240 lines.
- The old `sim/types.ts` stays, with 22 lines. Every `import ... from './types'` in 237 files works without a change.
- The types were moved word for word; a script checked it. Four comments did not stand at their own type and went back to it (`Pilot`, `ConvoyStat`, `BotPersonality`, `Happening`).

## The technique in simple words
**A barrel** is a file that holds nothing itself and passes on what other files hold: `export * from './types/ship'`. A package in Java plays a similar part: you use a class and do not think about its file. The gain: code can be sorted without touching those who use it.

**The rule:** a new type goes into the file of its topic, not into `types.ts`.

## Checked
- 1846 tests, `tsc`, all builds. Arenas 5150 `cf3cc29613dfe322`, 777 `8595713b69fec875`, warnings 0: the same as before.
- Chrome 1280x720 and 844x390, Solo and LAN with two captains: no errors.

## Next
Boarding, step BS-1a (`boarding-screen-plan-ru.md`): its new fields go into `types/boarding.ts`. The rest of the audit (AUD-4 and on) after BS-1d.
