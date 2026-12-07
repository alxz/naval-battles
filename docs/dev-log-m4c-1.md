# Dev log — M4c-1: sides (8 Dec 2026 plan, built 7 Dec, version `M4c 1`)

First small version of D97 "Solo sides" with the first goals by side (D99). Nothing from bounty, letters of marque or port welcome yet (D101, later).

## What you see
- **TO BATTLE!** now opens "CHOOSE YOUR SIDE": **PIRATE**, **NAVY**, **RENEGADE**, each with one line of words and BACK (mouse / touch, or keys 1 2 3, P N R, Esc). The side stays for the next battles of the session and is kept in the session save.
- The first message of a battle (MESSAGES, and the battle log) says which side you sail for.
- Friends of your side are your team (no boarding, no hits, green on the chart as your prizes are); they fight the nearest enemy, not you.

## The rules (`sim/sides.ts`, pure, 8 tests)
| side | your flag | friends (team 0) | enemies (team 1) |
|---|---|---|---|
| Pirate | black | pirate bots | every ship of a nation |
| Navy | one nation, drawn by the battle seed (`navyNationFor`) | ships of that nation | pirates and all other nations |
| Renegade | black | nobody | everybody (what Solo was before) |

Enmity in the rules is still only `team` inequality, so nothing else in `sim/` changed. A Pirate battle always has an enemy: if all bots are pirates (one bot is always a pirate), the last bot gets an honest flag. Bots in Solo had only one target (you); a friend now gets `setBot` with `friendEnemyFor` (the nearest afloat enemy) and picks another when that one sinks. Limit of the first version: enemy bots still go only for you, they do not fight your friends back.

## Goals by side (`view/goal.ts`, 6 new tests)
- Pirate: sink 3 ships **or** take a prize (new goal `captureShip`: done by a prize or by taking the ship; lost when no enemy is left).
- Navy: sink a named pirate (enemy pirates only) or sink N enemies. Friends are never counted; a friend that sinks is not a kill.
- Renegade: as before.
- The boarding screen shows your own flag (was always black).

## Files
New: `sim/sides.ts` + test, `data/sides.json` (words). Changed: `view/goal.ts` (+test), `view/titleLayout.ts` (`sideLayout`, +test), `view/sessionSave.ts`, `scenes/TitleScene.ts`, `scenes/SeaScene.ts`, `view/version.ts`, `view/arenaLog.ts`.

## Checked
`npm test`, `npm run build`, `npm run build:test`, headless bundle, headless Chrome (PC 1000 x 500, phone 844 x 390, small phone 568 x 320): the side screen whole, a battle started for each side (flags and teams as in the table), two 90-minute arenas (seeds 5150 and 777: 42 wins each, warnings 0; the arena itself does not use sides).

## Owed / next
- Enemy bots do not fight your friends; no neutral traders yet (D97 table says Navy never attacks traders).
- Bounty, captives, the port welcome by side, the Navy nation chosen by you (now drawn), goals "earn gold", "reach a port" (D99, D101).
- Your device check of the side screen on phone and iPad.
