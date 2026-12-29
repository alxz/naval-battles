# L10N-2a: messages on their way to the screen

29 December 2026, decision D197. Plan: `l10n-plan-ru.md`, section 6. Nothing changed for the player.

## A new idea: a message is its own code
The plan spoke of invented codes for events. The English phrase already is one: rules, battle log, LAN, saves and tests keep it, and only the screen has the language of the player. `shown()` in `view/lang.ts` does it:

1. The whole text is in the dictionary: its translation.
2. Else the phrase with places that fits it (`YOU LOST {0} MEN, THEY LOST {1}`), the one with the most letters of its own first. The numbers and names go into the translation; a name is looked up too.
3. Else sentence by sentence, then the parts of a list.
4. Else it stays English.

The answer is remembered, so there is no search in every frame. In English the text comes back at once.

Why: no thousand names to invent, no change of the rules, the log and the LAN; old saves can be read; two LAN captains see one message each in his own language. The price: a changed English phrase loses its translation, as in L10N-1.

## In the code
- `scenes/text.ts`: `paint()` translates by itself, `paintRaw()` draws the words as they are (the arena, texts already translated).
- Windows that measure or wrap a text ask `shown()` first: messages, log, goals, cards, target window, ship card, chart.
- Phrases that the code puts together from pieces are written by hand in `docs/translations/more-{ru,fr}.json`.
- `window.missed` (development): what the dictionary did not know.

A new screen draws with `paint()`; when it needs the width of a word it takes `shown()` and draws with `paintRaw()`.

## Minor decisions
The arena, the tuning panel and the battle log stay English. Short messages of a phone: 18 letters in English, 22 in the other languages.

## Checked
45 English pictures before and after: no difference. All tests, tsc, all builds. `sim/` and `net/` are untouched, so no baseline and no fuzz.
