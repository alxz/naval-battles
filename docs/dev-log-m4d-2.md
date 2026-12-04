# Dev log: M4d step 2 (4 Dec 2026), your test of M4d 1

**Version `M4d 2`.** Tests 835 (+9), build and `build:test` ok, arena 90 min seed 5150 checked. M4d is delivered in two archives: this one (screen fixes, top panel, big window) and M4d-3 (chart zoom, shot menu by long press, sail and gun strips, folded foes on a phone). The double-tap shot comes after M4d-3 (your order).

## Your test (log 14:44, arena 13:..15:13, screenshots)
- PC: the strip sat on top of the key-hint line; the foes list was always open.
- iPhone: a toast, the plunder window, the CLOSE IN hint and the end banner lay on top of the strip and its open list.

## Changes
- **Strip on a computer:** top left under the sound icons and the hint line (`PC_TOP` 34 px), 260 px wide; the list opens downwards. It steps aside while the help / debug text (H) is on.
- **Strip on a phone steps aside** (and its list closes) while a boarding toast, the plunder window, the detail note or a final banner is on screen.
- **Top panel (phone / iPad):** the five small buttons (spyglass, sound, auto zoom, pause, time speed) are gone from the screen. A small chevron tab hangs at the top edge; a tap slides a see-through panel with the five buttons down; it slides away after 4 s without a touch (a touch on the panel keeps it). The tab shows `x2` / `x4` while the time runs faster (orange = held at x1). Files: `view/topPanel.ts` (pure, 5 tests), `scenes/TopPanel.ts`; `TouchControls.slideTop`, `Hud.slideTop`.
- **Big messages window:** in the open list a `[+]` opens a window over almost the whole screen with every message of the battle (time, text, wrapped); drag or wheel scrolls, a bar on the right shows where you are; the red cross (or ESC) closes it. In Solo the game waits while it is open. `MessagesWindow` in `scenes/Messages.ts`, `windowLayout` in `view/messageLog.ts` (4 tests).
- **Foes list on a computer:** folded by default: `FOES 3/8 [+]` under the goal and gold lines; a click opens and closes the list.
- **Target card:** with the speed option (Y) on, the card shows the target's speed (`4.5 m/s`) at its right edge (only for a ship you can see).

## Not done yet (M4d-3)
Chart zoom (pinch, wheel, [+] [-]); the shot kind menu on a long press of L / R / B with icons and a short text; sail and gun strips with notches; the foes line on a phone opening into a list.

## Please check
- iPhone / iPad: the chevron at the top; the panel's five buttons work; it goes away after 4 s; the speed on the chevron; no overlap of the strip with toasts and windows; `[+]` window and its cross.
- PC: strip place, `FOES [+]`, target speed with Y.
- The page must say `M4d 2`.
