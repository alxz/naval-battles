# Dev log VB-1b: the village battle screen (24 Dec 2026)

## What is in it
When your boats land at a village that is not yours, the old storm window is gone. You now get the battle of VB-1a on a screen, on PC and phone. Your own village keeps its window (garrison slider).

| Step | What you see | What you do |
|---|---|---|
| Before the storm | the village, "?" over their watches | spy, bribe, pay a peasant, buy surrender; PLAN, or LEAVE |
| Plan | your men on three roads | + and - (hold to repeat), the means for each road, START |
| Rounds | their captain's shout, your men and theirs | RUSH, VOLLEY or HOLD, then READY (15 s, then it goes by itself) |
| Last stand | the strong house | OFFER TERMS (if they refuse, the storm goes in at once) or STORM |
| End | the result card | CONTINUE; after a victory your village window opens |

Keys: Enter = the big button, R V H = the style, Esc = back or leave.

## New ideas, in simple words
- **A facade.** The scene still talks to one `VillageScreen`. It hands a foreign village to `AssaultScreen`, so the many "is a village window open?" checks in the scene did not change.
- **A pure view.** `view/assaultView.ts` turns the world into the numbers and places of the screen. It has no Phaser, so tests can check it, including that everything fits a phone.
- **A blocker zone.** The screen puts an invisible rectangle over the whole game. It takes every tap, so hidden buttons of the sea do not react under it.
- **Draw once.** The ground is drawn only when something changes (village, night, gate, fire). The men and the smoke are redrawn each frame.

## Also changed in the rules
- A plan sent without a style only lands the men: you hear the shout before round 1. Bots still fight round 1 at once.
- A human captain has the long window (60 s) for each decision in a LAN game.
- The defenders' next choice is no longer sent over the LAN.

## Minor decisions
1. No pinch zoom: the whole field is always on the screen.
2. The first plan is about 1.6 times the guess, 30 / 40 / 30; a small party all goes to the gate.
3. A thrown-back group defaults to GO HELP.
4. "THEY CONSIDER YOUR TERMS" lasts 2.5 s; it is only for show.
5. Unknown defenders wear the Dutch brown hats of the boarding figures.
6. The ship window (key I) no longer opens over a village window.

## Not in this step
- Animation of the men, sounds, night and fire looks: VB-1c (only a short smoke and a shake now).
- LAN: the owner's guard placement, and a living defender answering terms: VB-1d.
- The old one-crowd storm is still in `sim/` (nothing calls it): to be removed.

## Checks
- `npm test`, `tsc`, `build`, `build:test`, host and headless builds.
- Two 90-minute bot arenas (seeds 5150, 777): warnings 0, villages the same as VB-1a (8 of 8, 7 of 7).
- Screens: a whole battle played on PC 1280x720 (hamlet) and phone 844x390 (garrison).
- Not checked: a real LAN game, a real phone, a stockade village on screen.
