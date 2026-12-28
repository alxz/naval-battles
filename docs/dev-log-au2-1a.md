# AU2-1a: repairs after the second audit

27 December 2026, decision D187. The findings: `audit-2-aud-0-2026-12-27-en.md`. Solo, career and LAN. The numbers of the sea are the same: both arenas gave the same result as before.

## What was repaired
| No. | It was | It is |
|---|---|---|
| **A1** | a full browser: the career silently stopped being saved | a save takes the last 2000 lines of the log and 40 reports (1,850,000 -> about 440,000 characters). No room: the old text logs go. Still no room: CAREER NOT SAVED, and SAVE + QUIT gives a file; a second press leaves |
| **A2** | a pirate was paid at once for hunting a pirate | no ship of your own side on the board, the other jobs stay (your choice). A hunt is paid only for the deed: sunk or taken |
| **B1** | a siege froze after the phone slept | the pause lies over the window of a village or a boarding, with RESUME, SAVE LOG and the end |
| **B3** | a clock set back deleted the career | reading never deletes a career. One of another version: the title screen says so and asks before NEW CAREER |
| **B4** | the old storm order took a village past its defender | the order and the old storm are gone |
| **B5** | two saves every 4 s, also in the pause (21-31 ms) | one text for both places, 4-5 ms; nothing in the pause |
| C1 | a sold ship kept torn sails, wounds and price | she starts whole |
| C2 | a merchant taken as your ship left you her papers | only your own record goes with you |
| C3 | "survive" ran while you were away from the LAN | the clock stands until you come back |
| C4 | a captain sank and left: the wreck stayed | the ship comes back as a bot |
| C5 | an error in the goals stopped the host | the same guard as for the step |
| C6 | a random number inside a sort (dice) | the lots are drawn before it |
| C8 | any number of log names on the host | 40 at most |
| C9, C10 | dead code, two equal branches | removed (below) |

**Left for AU2-1b** (the arenas will change): B2 a boarding near the shore, C7 the purse.

## Also found on the way
END GAME in the pause over a siege put the verdict under the village window. The window now closes when the game ends.

## A new word: quota
A browser gives each site a fixed room (`localStorage`, about 5 million characters in Chrome). A write that does not fit throws an error and the old text stays. The error was caught, but nobody asked for the answer. Now `keepLasting` returns true or false and the scene acts on it.

## Removed
`sim/`: `stormVillage`, `stormChance`, `resolveStormWave`, `stormEnd`, `Storm`, event `villageWave`, command `villageAssault`, numbers `itemBonus`, `lossShare`, `vetBonus` of `villages.json` (nothing read them any more). `view/`: `portInfo.ts` and `purse.ts` whole, old parts of `boardingPlan.ts`, `villageUi.ts` and others. Functions that serve only the tests of `sim/` stay.

## Minor decisions
1. After a page is loaded again SAVE LOG holds the last 2000 lines from before it, not all. 2. The last Solo battle is never thrown away to make room, only the text logs. 3. Over a fight the pause has three buttons: the other windows would open under it. 4. The save format did not change; old saves are read. 5. The LAN protocol lost one order that no page ever sent.

## Code
`view/sessionSave.ts` (`battleText`, `keepText`, `keepLasting`), `view/careerView.ts` (`careerUnread`, `CAREER_NOTES`), `scenes/PauseMenu.ts` (`raise`), `sim/contracts.ts` (`offersFor`, `ownTarget`), `sim/captainGoals.ts` (`goalPauses`, `leftTick`), `sim/fleet.ts`, `net/lanBattle.ts` (`stepFailed`), `host/clientLogs.ts` (`MAX_LOG_NAMES`). Tests: `sim/au21a.test.ts`, `view/sessionSave.test.ts`.

## Checks
2469 tests (2485 before: 20 new, 36 of the removed code gone or rewritten). Arenas of 90 minutes: warnings 0, fingerprints `be3f4becd5b7597c` (5150) and `85a4c549da80eeae` (777), equal to `HYD-1`. LAN with random orders 16 minutes: the world is whole. In Chrome: the pause over a siege (PC, phone, iPad; large letters), a full browser, the file, a career of another version.
