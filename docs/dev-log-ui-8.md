# UI-8: one style for the windows, a modal orders sheet, quieter title waves (22 Dec 2026)

From your test of SO-1 (log 18:42) and your three notes. Decision D127.

## Orders sheet
- While it is open nothing under it takes a press, the wheel or a drag, and the gun panel shows no hint under the mouse. A press beside the sheet closes it.
- Solo waits under it; a game message waits too.
- LAN: the battle goes on; the sheet closes 30 s after the last press in it (the seconds stand by the X).
- A message or a card over the chart dims the chart and the sheet; the message is solid there.
- [a]:A switches big and small letters (one setting with MESSAGES, GOALS and the ship card). A phone or tablet gives the sheet the whole screen.

## MESSAGES, icons, keys
- TAB opens and closes MESSAGES; B switches aimed fire / broadside.
- The log keeps 100 messages. A page holds 20 on a computer, 10 on a phone; NEWER / OLDER at the foot. A phone gives the page the whole screen with a low head.
- The newspaper and the flag are 12 x 12 pictures of one size with no frame.

## Ship card (I)
- A parchment scroll with the same letters switch and an X. The data is unchanged.

## Calls for help
- The helmsman called again every time another enemy became the nearest one. Now: one call a fight, the next after `callAgainSeconds` (90) or after the sea round you was clear, and only when the call would send somebody. So his calls are never refused. Your own C / CALL is unchanged.

## Sounds
- Title waves half as loud (bell too). Four new waves: back, splash (how to play), lap (next page), surf (arena code). `tools/make_sounds.py --title`.

## Checks
- 231 test files passed; tsc clean; all builds. Screens 1280x720, 844x390, 780x360, 1180x820, and the LAN behaviour of the sheet (the LAN flag set in one page; not with two clients).
- Not tried on a real phone; the sounds were not heard by me.

## Limits
- On a phone the sheet fills the screen: close it with the X.
