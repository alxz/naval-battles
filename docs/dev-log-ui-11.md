# UI-11: one letter size for the whole game

26 December 2026, decision D180.

## Before
The size of the letters lived in several places: a switch of its own in the gazette, the log and the tavern, and STD / BIG on a phone. The fight screens had none.

## Now
One setting: `SMALL`, `NORMAL`, `LARGE`. Change it anywhere, it changes everywhere and is kept on this device.

Where: the menu (`a:A` at the foot), the pause (`LETTERS: NORMAL`), any window (`aAA`, `CTRL` + wheel, two fingers), **every fight screen** (`a:A`; in a boarding on a phone it is inside the menu).

| | SMALL | NORMAL | LARGE |
|---|---|---|---|
| Windows (port, tavern, gazette, log, target) | small | middle | big |
| Boarding and village fight, PC and iPad | small lines thin | small lines in the clear font | the whole screen one step larger |
| The same, phone | the whole screen smaller | as before | the whole screen one step larger |
| Sea, phone | smaller, more in view | as before | as NORMAL |
| Sea, PC and iPad | no change | no change | no change |

## New concept: a step of scale
A pixel picture may only grow by whole numbers: 2, 3, 4. A fraction blurs the pixels. So "larger" is not a slider but the next step: a PC of 1280x720 is drawn as 640x360, in a fight with `LARGE` as 427x240. Less room, bigger letters. If less than 420x194 would be left, the step is not taken.

With little room the words get shorter (`BEFORE THE STORM` becomes `THE BEACH`, `CENTRE` becomes `MID`); the figures of a price are never cut.

## Forgotten
The old separate sizes of the windows go back to `NORMAL`. The phone's `STD` becomes `SMALL`.

## Code
`view/letters.ts` (the setting), `view/pixelLayout.ts` (the step), `scenes/ScreenFit.ts`, `scenes/BoardPainter.ts`. Layout test: `view/fightLetters.test.ts`.
