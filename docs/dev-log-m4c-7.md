# M4c-7: fixes from the iPhone test of M4c 6 (7 Dec 2026, `M4c 7`)

Your log `naval-battle-log-2026-12-07-2102.txt` and screenshot 21-07-33.

Boarding screen
- Log, sound and labels buttons: a column at the LEFT edge of the scene, as big as the item buttons on the right (`view/boardingLayout.ts`). They no longer cover your flag.
- Both columns hide under every card: the log, the wave result, the end card, their ransom demand and the tactic list (long press on the preset button) (`sideHidden()`); hidden buttons take no taps and have no tips.
- "BUTTONS: ICONS ONLY" is a small 8 px note in the log bar for 2 s, not a 16 px log line.
- WAVE n RESULT: a card over the scene and the sliders row, almost opaque, title 24 px, lines 16 px, closes by itself after 6 s or by a tap on it (ships, figures and flags hide under it).
- End card: no log bar under it (the title was shown twice), the line is 16 px, the card closes by itself after 15 s (CONTINUE sooner).
- Header 31 px on a phone (was 28), the line under the names 2 px lower: the text no longer touches the frame.

Sea screen, phone
- MESSAGES: the newspaper icon of the computer, at the left edge above the sail strip (like the binoculars above the gun strip), with the unread count; a tap opens the list above it (`paperButton`, `messagesLayout`). It stays under the target card.
- GOALS: centred in the bottom band (it has the band alone now).
- The minimap hides and takes no taps while the end banner, the choice after a victory or the prize window is shown (`endCardsShown`).

Tests: boardingLayout (left column), messageLog (icon place, no overlap with buttons).  Arena: only scenes / view changed, `sim/` untouched; one 90 min arena (seed 5150) run anyway.
Idea for GOALS (not done): show the strip only for 15 s after the goal changes, or while a tap holds it open.
