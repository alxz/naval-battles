# L10N-4 and L10N-5: fights, legends, the gazette and LAN in three languages

29 December 2026, decision D200. Plan: `l10n-plan-ru.md`, section 6. The rules of the game are the same.

![screens](art/l10n/l10n-5-screens.png)

## For the player
| Where | Now in Russian and French |
|---|---|
| boarding | buttons, orders, tips, the result of a wave, the choice about the prize, the shout (the voice stays English) |
| village and siege | storm, walls, bosun, spy, tricks, relief, news of the siege |
| dice (Liar) | rules, bids, words of the sailors |
| on board | incidents, requests of passing ships, good cheer |
| legends and finds | cards and messages |
| port gazette | all of it, the ships in the harbour too |
| LAN | lobby, invite code, the NET menu. Each captain sees his own language |

Still English as planned: battle log, arena, tuning panel, technical refusals of the host, Dev tab, the title of the game.

## In the code
- Page windows translate a text when they write it: `crewDom.ts`, `LobbyPanel.ts`, `LanTools.ts`, `CodeDialog.ts`, the gazette in `PortCard.ts`.
- A long phrase is translated first and cut into lines after (shout and tips of a boarding).
- `view/gazette.ts`, `gazetteLine()`: the ships in the harbour are translated one by one.
- `view/lang.ts`: before `km` a pattern takes a number only; a phrase in capitals is not found inside an ordinary sentence.
- `view/langFight.test.ts`: the game makes the texts of fights, dice, legends, lobby and gazette itself; no English may stay.

## Not checked
- Real phones and Safari; French by a native speaker.
- Not looked at on screen: the walls (defence of a village), a running dice game, the prize window. A test checks their words.
