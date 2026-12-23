# Dev log TAV-4: goals, the port button, the tavern (23 Dec 2026)

## What you found and asked for
The wheel over the goals window zoomed the sea; tasks should be cancellable; the (i) button should float at the pier above the ships; the two tavern windows were identical and both had a moon; leaving the tavern should return to the port card; zoom of the tavern scene and of its letters.

The log `naval-battle-log-2026-12-23-1132.txt` (build TAV-3, 1:34) holds no errors or warnings.

## Done
- **Wheel and pinch** under GOALS and MESSAGES no longer move the sea; they scroll the list.
- **Giving a task up** in GOALS: a GIVE IT UP button under the board job and under each rumour; a second press within 3 s confirms.
  - Board job: the held-back pay returns to the port and the offer is on the board again (until the game day changes).
  - Rumour: leaves the list, its man may sell it again the same day; a treasure chart bought with it goes too. The gold paid is not returned.
  - The goal of the voyage cannot be given up.
- **The (i) button** stands just past the head of the pier, above the ships, never off the screen; it hides under windows and cards.
- **Two different windows:** the ship in the roads (with the only moon at night) and a headland with a fort, houses and a palm.
- **Leaving the tavern** (X, ESC, LAN timer) brings back the port card.
- **The scene:** wheel or two fingers lean in (x3) and back (the whole scene), a drag looks round.
- **Letters:** wheel or two fingers over the text change the three sizes. A long page on a PC rolls with Shift + wheel, a mouse drag or the scrollbar.

## Parked
- Hiring a new crew in the tavern: waiting for your ideas for the scene.
- VB-1 (village battle): the discussion goes on.

## Checks
- 1777 tests, `tsc`, builds (web, test, host, headless). Arenas 90 min, seeds 5150 and 777: 0 warnings.
- Screens: PC 1280 x 720 and phone 844 x 390.

## Limits
- Not tested on real phones, a real touchpad, or LAN with two clients.
- Giving up the pirates' map job does not lift a hunt already started: it ends by its own timer.
