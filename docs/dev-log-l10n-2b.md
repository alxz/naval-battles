# L10N-2b: the sea in three languages

29 December 2026, decision D198. Plan: `l10n-plan-ru.md`, section 6. The rules of the game did not change.

![screens](art/l10n/l10n-2b-screens.png)

## For the player
Russian and French now cover the sea: messages, lookout, weather, night, wounds; the HUD, the target card, the buttons of the helmsman and the squadron, help H; the windows of goals, messages, chart, orders, ship, companion, plunder; the short messages and the menu of a phone; ports, islands and classes of ships.

Still English: port, tavern, shipyard, board, governor, captain window (L10N-3); boarding screen, village, siege, dice (L10N-4); gazette and incidents on board (L10N-5). Ships and pirates keep their names.

## How the texts are made
- A name that cannot be bent stands in quotes or after a colon.
- SHE of a ship is masculine in both languages.
- A number stands after a colon or chooses its form.
- The words of the thumb stick have four letters at most.

## In the code
- Words: `docs/translations/`; phrases put together by the code: `more-{ru,fr}.json`.
- A mark for a second meaning: `HOLD|cargo`, `BOARD|ship`, `CLOSE|squad`.
- `fitWord()` in `scenes/text.ts`: a word wider than its button in small letters (menu of a phone, orders window).
- `view/langSea.test.ts`: about 130 finished messages, no English word may be left.
- `shown()`: a place before GOLD, MEN, SHIPS, M takes a number only.

## Minor decisions
Two long names are shorter on the chart (Бухта Сабли, Остров Юности). Letters of keys and Y / N are not translated. The messages about the captain's name and level are translated now, their windows in L10N-3. Battle log, arena and the test lines of help H stay English.

## Checked
Tests, tsc, all builds; 45 English pictures differ only by the version; Russian and French screens on PC, phone, iPad and a 568x320 phone with large letters; two LAN captains, one Russian, one French, in one sea.

## Not checked
Real phones, Safari; the French by a native speaker; a long game (a rare message may still be English). On a 568x320 phone the hint of the thumb stick lies over the repair line, as in English.
