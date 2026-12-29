# L10N-1: the game speaks three languages (the base)

29 December 2026, decision D196 (the developer answered 1A 2A 3A 4A). Plan: `l10n-plan-ru.md`. The rules of the game did not change.

![screens](art/l10n/l10n-1-screens.png)

## For the player
- The button `EN` / `RU` / `FR`: bottom left on the title screen, top right in the pause window. It opens a window with the three languages, each in its own words.
- First start: the language of the browser if it is Russian or French, else English. The choice is kept in the browser.
- Changed in the pause: the page loads again and the battle goes on (Solo, Career, LAN). If the browser keeps nothing there is no change, and the window says so.
- Translated: title, sides, career panel, arena code, pause, CONTROLS, HOW, TURN YOUR DEVICE. The rest stays English until the next steps.
- No language button in a boarding, a village fight or the arena.

## A new idea: the dictionary and its key
The key is the English phrase itself: `tr('ENEMIES: {0}', names)`, `trn(one, many, n)` for numbers, `tr('BACK|career')` with a mark of the meaning that nobody sees. No translation: the English phrase is shown. An English phrase that changed loses its translation, and `view/lang.test.ts` names it.

## Where to translate
| File | What |
|---|---|
| `docs/translations/ru-ui.json`, `fr-ui.json` | phrases of the code |
| `docs/translations/data-texts-*.json` | texts of `data/*.json` |
| `docs/translations/names-*.json` | ports, islands, classes of ships, words under the port pictures |
| `client/src/data/howto.ru.json`, `howto.fr.json` | the HOW pages, edited there |

Then `node tools/extract_ui_strings.cjs ...` (the command is at its top) writes `client/src/data/lang/ru.json` and `fr.json`, which the game reads. Never edit those two by hand.

## In the code
- `view/lang.ts` (`tr`, `trn`, `lang`, `keepLang`), `scenes/LanguageWindow.ts`, `view/languageLayout.ts`, `view/howto.ts`.
- `scenes/text.ts`: the Russian letters are in files of their own under the old names of the fonts (`tools/make_fonts.py`).
- `view/latinKey.ts`: the keys of the title screen work with a Russian layout too.
- `BattleSession.readyToReload`: keep the battle first, then load the page.

## Checked
2602 tests, tsc, all builds; screens in three languages on PC, phone, iPad, a 568x320 phone and three sizes of letters; 45 English pictures before and after differ only by the button and the version; two LAN captains changed the language and came back to their ships.

## Not checked
Real phones and Safari; the French by a native speaker. On a 568x320 phone the HOW lines are longer than the screen, as they were in English before.
