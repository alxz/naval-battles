# Dev log: M4d step 1 "MESSAGES strip" (4 Dec 2026)

**Version `M4d 1`.** 826 tests (16 new), build and `build:test` ok. M4d = "A comfortable phone" (D98); this is its first step. By D37 only the strip is in; the big window, chart zoom and the new buttons come as separate steps, each tested by you.

## What it does
- Every message that pops up for 10 s (boarding won / repelled / boarded, men rescued, prize sold) is also written into a **log** (up to 200 messages, with the game time).
- A **strip** `MESSAGES 3 | 12:03 BOARDING WON!` (green = good, red = bad) sits
  - on a computer: at the top, in the middle, between the sound icons and the target card; the list opens **downwards**;
  - on a phone / iPad: at the bottom, between the buttons (clear of every touch button, there is a test); the list opens **upwards**.
- A tap on the strip (`+` / `-`) opens and closes the list: 3-10 lines by the screen height (a third of it). Long messages wrap and are indented under their time line.
- The list scrolls with a **finger drag** or the **mouse wheel** (the sea does not zoom while the wheel is over the list). A new message jumps back to the newest line.
- The strip is hidden while there is nothing in the log and in the arena. A new battle clears the log.

## Files
- `view/messageLog.ts` (pure): `MessageLog`, `clockText`, `stripText`, `displayLines`, `listRows`, `clampOffset`, `visibleSlice`, `messagesLayout`; test `view/messageLog.test.ts` (16).
- `scenes/Messages.ts`: the drawing (a plate redrawn only when something changes, texts through the pool, two zones).
- `scenes/SeaScene.ts`: creates `Messages`, feeds the log from `boardingToast`, guards the wheel zoom, hides in the arena.

## Not in this step (next in M4d)
1. The big window `[+]` inside the list (all messages, Solo paused, closed with a cross).
2. Chart zoom: pinch ×1.5 / 2 / 3 / 4, wheel and `[+] [-]` on a computer.
3. Phone controls: shot kind by long press, sail and gun strips with notches, 3 top buttons, folded foes list.
4. More messages in the log (sinking, strikes, port, goal).

## Please check (visuals; the headless browser cannot draw)
- iPhone: the strip at the bottom between the buttons; open it; does the list cover too much? Drag to scroll.
- iPad and computer: the position, the wheel over the list.
- After an update the iPhone page must say `M4d 1` at the bottom.
