# Proposal: phone interface, message window, chart zoom (4 Dec 2026)

Status: **for discussion** (D98, new ideas under D37: not part of M4; you decide where they go in the plan).

## 1. What good games and guides do
- **Less on screen.** Epic's guide for mobile Fortnite: a plain UI, primary buttons where the thumb rests; bad mobile controls copy gamepad buttons to the screen, good ones ask which natural gesture expresses the action. Buttons and icons at least 44 x 44 pt (Apple HIG: 44 x 44 default, 28 x 28 minimum).
- **Tanks / ships on phones (World of Tanks / Warships Blitz):** right thumb fires and picks the shell next to the fire button; speed is a stepped throttle on the left; a double tap fires all ready guns.
- **Secondary things go into a menu**; the screen keeps only what a fight needs every few seconds.

## 2. Our phone today (iPhone, logical height 240)
13 control buttons + 5 small ones at the top + minimap + ship panel + foes list + goal + hints. Overlaps: FOES list under the small buttons (fixed in M4-10), messages over the goal (moved to the bottom in M4-10).

## 3. Phone proposal (steps, each checked on its own)
1. **Shot kind by a long press on L / R / B** (round / chain / grape in a small fan above the button). The shot button goes. -1 button.
2. **Sails as a vertical notched strip** on the left (drag up / down, notches 0 / 25 / 50 / 75 / 100%) instead of + and -. -1 button, finer control.
3. **Gun angle as the same narrow strip** on the right instead of two buttons (notches = range 100 / 200 / 300 / 400 m). -1 button.
4. **Top row: 3 buttons** instead of 5: pause, chart, "≡" (sound, spyglass, auto zoom, time speed inside).
5. **Foes list folded** into one "FOES 3/3 ▾" plate; a tap opens it.
6. **A message strip** (section 4) instead of plates over the fight.
Together: 9 big buttons + 2 strips instead of 18 buttons.

## 4. Message window (your idea)
- A strip `MESSAGES 3  +` (the last message in one line beside it). `+` opens a list of 3-10 lines (by screen height), scrolled by finger / wheel; the header becomes `MESSAGES  -`.
- In the open list a `[+]` button opens a big window with every message of the session (time, text); Solo pauses; a cross closes it.
- It collects: boarding won / repelled, strikes, prize sent / sold / lost / retaken, salvage, men rescued, prize shelling penalty, battle goal.
- The pop-up plate stays 10 s, then "flies" into the strip.

## 5. Chart zoom
- Phone / iPad: pinch on the open chart (x1, x1.5, x2, x3, x4), one finger drags the chart (a route point is still a long press).
- Computer: mouse wheel at the cursor and `[+] [-]` buttons in the chart corner; drag with the right button or with Space held.

## 6. Order (proposal)
1. M4-11: bots rescue lifeboats (your order), then M4 is closed.
2. M4c-1: sides in Solo and arena (the Netherlands only traders; England / France / Spain and pirates; some neutral to the player), port rule (in safe water only renegades under black sails may be attacked), "slaves" -> "captives".
3. **M4d "A comfortable phone"**: message window -> chart zoom -> steps 1-6 of section 3, one at a time with your check.
2 and 3 can swap if the phone matters more now.
