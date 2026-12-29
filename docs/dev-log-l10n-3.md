# L10N-3: the shore in three languages

29 December 2026, decision D199. Plan: `l10n-plan-ru.md`, section 6. The rules of the game are the same.

![screens](art/l10n/l10n-3-screens.png)

## For the player
Now in Russian and French: the port card (tiles of a phone, repair, trade, the board of jobs, the YES / NO questions), the tavern (room, keepers, talk, sellers, the scroll of a rumour), the shipyard, the governor, the Dutch agent and the chief, the captain (skills, his name), and the names of 27 villages.

Still English: boarding, village, siege, dice (L10N-4); the gazette and incidents on board (L10N-5); the Dev tab.

## In the code
- The windows of the shore are pages (DOM). `TavernWindow.ts` and `LevelsWindow.ts` translate in one place, `el()`; `PortCard.ts` at each text.
- `scenes/fitDom.ts`: smaller letters for a word wider than its place on a page.
- `view/lang.ts`: a phrase may have a twin in other letters (`{0} GOLD` on a button, `{0} gold` in a line); a text in small letters finds a phrase written in capitals.
- Marks: `Port|tab` (not the port side), `Governor|door`, `BAD|scale`.
- `view/langShore.test.ts`: the game itself makes the texts of all windows of the shore for all ports and several captains; no English word may be left.

## Small decisions
- People and signs of the taverns are translated; ships and pirate nicknames stay.
- Money on buttons in Russian: `400 ЗОЛ.`.
- Under 350 px of height the picture in the question about a job is smaller: the title and the buttons did not fit, in English too.

## Tests on a slow computer
The arena test took 119 s on the developer's PC, its limit was 90 s. The game was sound. The long tests in nine files have 300 s each now, the others 60 s.

## Checked
2615 tests, tsc, all builds, the file for testers; 45 English pictures the same but for the version; screens in Russian (PC, phone, iPad, 568x320, large letters on a phone) and French (PC, phone; on iPad the port card and the shipyard).

## Not checked
Real phones, Safari, a long career, these windows in LAN, French by a native speaker.
