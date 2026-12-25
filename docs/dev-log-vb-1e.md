# Dev log VB-1e: a new window of your own village (24 Dec 2026)

## Why
The developer asked: the window after a victory came from the old version, with another picture. A new one is needed: beautiful, with clear buttons, good on a phone.

## What is in it
The whole screen, on the same field as the battle. After a victory the men run to their posts at once; the marks of the fight stay.

| What | Computer | Phone |
|---|---|---|
| Garrison | - and + (hold: faster, right button: 10 men), a slider, the left / right keys (Shift: 10) | - and + (hold: faster), a slider |
| Guard | five buttons with a picture, keys 1-5, a click on a post | five buttons, a tap on a post |
| Leave | SAIL, Enter, Esc | SAIL |

APPLY is gone: the men set off when the hand rests (0.45 s). On the battle plan the right button on - and + makes five steps.

## A new idea
**One canvas for two screens.** `VillageScreen` makes one field (`AssaultField`) and lends it to the battle (`AssaultScreen`) and to the home (`HomeScreen`), so the picture does not jump between them.

## Minor decisions
1. A village looks as it did when it was taken (`Village.look`); the rules do not read it.
2. A double tap does nothing: quick presses on + would set it off by chance. A long press counts faster.
3. A guard button shows three bars: left, gate, right.
4. With no guard chosen the button nearest to the habit of the village is lit.

## Removed
`scenes/VillageBattle.ts`, `view/battlePicture.ts` and its test (the old picture).

## Checks
1949 tests, `tsc`, builds, two arenas (warnings 0). Screens: PC 1280x720 (after a real victory and a visit in peace), phones 844x390 and 932x430. Not checked: a real phone.
