# M4g-5: your logs of 9 Dec 11:41 (9 Dec 2026, `M4g 5`)

## The boarding hang (mobile log 1051)
Cause found in the code, not a browser problem. The boarding screen runs ONE step of the sea per order. A bot attacker may ask a ransom at the start of a wave: in that step `stepBoarding` only wrote `parley` and left; the player's screen (`waitingStep`) waited for `waiting = 'parley'`, which came only in the NEXT step, which nobody ran (the sea stands still). So ATTACK showed "..." for ever, and the sliders, strategy, ransom and STRIKE were all locked by the same flag. The log shows it: wave 1, then after your reload "RANSOM: YOU pays 81 gold".
Fixed in three layers:
- `sim/boarding.ts`: the bot's ransom is answered (a bot) or put to the screen (`waiting = 'parley'`) in the same step; a refusal goes on to the wave at once. Test in `boardingWaves.test.ts`.
- `BoardingScreen`: LEAVE / STRIKE (two taps) and RANSOM / OFFER are handled before the lock, so they work at any moment of the plan phase; a ransom asked of you is shown whenever it stands in the world; a step with no answer frees the buttons after 1.5 s (`WAIT_FAILSAFE_SECONDS`).
- Same code for the PC (one screen).

## Fonts BIG / STD
The size is one global choice (`naval.uiSize`, kept in the browser, applied by the screen fit to every scene). What differed was the letter size inside windows: the open boarding log used 8 px letters while the cards and the one-line log use 16 px. Now the open log is 16 px on a phone, in both sizes. Other windows keep their own 8 / 16 / 24 px roles; if you still see a window that does not follow the size, send a photo and the mode.

## Portrait
The turn-the-device card now has depth 1000 (the boarding screen was 200+).

## Icons
GOALS (flag) above MESSAGES (newspaper), as icons, on the phone and the computer. Computer: the goals block opens downward and MESSAGES stands under it. Phone: the icons are above the sail strip at the left edge; the target card moved 32 px right; an opened list stands right of the sail strip, one list at a time.

## Spyglass
`spyglassZoom` 0.5 -> 0.435 (15% more width and height).

## Parked
Fire before boarding: `docs/world-ideas-fire-ship-en.md` (D37).

## Decisions taken without asking (minor)
- A waiting step frees itself after 1.5 s; STRIKE keeps its "SURE?" second tap.
- Opening one list on the phone folds the other.
- Spyglass: more zoom-out, not a longer sight range of the ships.

## Checked
Tests, build, build:test, arena seeds 5150 and 777 (warnings 0), screenshots: phone 844 x 390 BIG / STD with lists, boarding log, portrait boarding, PC.

## Owed / next
Your device check (iPhone / iPad): TEXT BIG / STD, the icon column, the boarding with a ransom. Next: more goals (D99), Squadrons.
