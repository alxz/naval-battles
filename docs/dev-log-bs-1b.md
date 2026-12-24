# BS-1b: the new boarding screen (24 Dec 2026)

On top of BS-1a (`f991a5d`). Plan: `boarding-screen-plan-en.md`. Decision D142. The rules (`sim/`) did not change.

## A wave
1. Their captain shouts (the white plate by his ship).
2. You press RUSH, VOLLEY or HOLD. The card says what it beats.
3. READY lights up and counts 15 seconds. READY starts the wave at once, the end of the count starts it too. Another style or another post: the count starts again. In Solo nothing counts before a choice.
4. The wave takes 5 seconds: grapples, a volley, the ships close, the jump over the rail, the fight, the fallen, back.
5. The result stands by the ships: losses, ropes cut, whose style won. No result card any more.

## The buttons
| Before | Now |
|---|---|
| 4 sliders, 4 items, STYLE, 3 presets, 4 buttons at once | 3 styles, 3 posts, READY, 4 small buttons |
| The style changed by pressing round and round | One card a style, it says what it beats |
| OFFER: the next share, no choice | GOLD: 50, 75 or 100% with the sum, also before the first wave |
| Sliders always there | DETAILS: sliders and items for those who want them |

**Posts.** Defence: PIKES + NETS, CUT ROPES, MASTS. Attack: BOARD, GUARD ROPES, MASTS. The bosun places the men until you press (BOSUN, then YOU); your choice stays. A second press on MASTS changes the target: cutters or boarders, then the officer.

**Keys.** 1 2 3 styles, Q W E posts, Enter or Space READY, 4 AUTO, the mouse wheel looks closer.

**Phone.** Six buttons: the post, three styles, READY, MENU. MENU and the post open buttons at the edges, the ships stay in view. Two fingers zoom up to x3, one moves, a double tap returns.

**AUTO.** The bosun shows a style, a second later he presses READY. Any press of yours takes back command.

## New ideas in simple words
**Pseudo-3D.** The camera hangs above and a little south. A point on a deck has three numbers: along the ship, across it, and its height. Height only lifts the point up the screen (0.65 px a px). So flat pictures are enough: `pointOf` in `view/boardStage.ts` says where a figure stands. Who is lower on the screen is nearer and drawn on top.

**Container.** A Phaser box with the sea, the ships and the men inside. A closer look changes one number, the scale of the box. The buttons lie outside and do not grow.

**Pool.** 72 pictures of men are made once. Every frame gives them new places and hides the rest. Making and destroying objects every frame is slow, like `new` in a hot Java loop.

**One list of buttons.** `buttons()` returns the place, the tip and the action of every button. A press and a tip read the same list, so they cannot disagree.

## The pictures
`tools/render_boarding.py` takes the 3D ship models of the game, removes sails and masts, widens the deck, shrinks the deck guns to 0.6 and draws the people of five nations (three sailors and an officer each, six poses). Run `uv run --with numpy --with pillow tools/render_boarding.py` only to change the art: the files are in the repository.

## Where to tune
`client/src/data/boardScreen.json`: `readySeconds` 15, `waveSeconds` 5, `resultSeconds` 7, `endSeconds` 20, `figures` (figures of the larger crew), `gapOpenM` / `gapClosedM` (water between the rails), `offerShares`, `maxZoom`.

## Minor decisions
- Their number of men stays a band (~36-84): the exact one would give the scouting away.
- The screen does not know where their men stand: the figures are placed the same whatever their plan is.
- The numbers in the header change after the scene of the wave, not before it.
- While DETAILS, GOLD or the log is open the 15 seconds stand still. On LAN the host's clock runs on.
- On LAN your count ends a second before the host's, so the plan arrives in time.
- The end window closes by itself after 20 s; an open log holds it.
- After a pinch the zoom becomes whole (x1, x2, x3): even pixels.
- On LAN, when a living defender offers gold, the attacker can now answer TAKE or FIGHT ON. The old screen said nothing.
- The old `BoardingScreen.ts` is deleted: no 1900 lines of dead code.

## Checked
1888 tests, `tsc`, all builds. `sim/` unchanged, so no arenas: the baseline stays. Chrome 1280x720, 844x390 and 568x320: defence, attack, all five classes, a ransom of 50% and his sum of 75%, a refusal, DETAILS, MASTS with a target, waves, AUTO, SHIP TAKEN, SHIP LOST, THROWN BACK, CAST OFF, STRIKE, the log, a two-finger zoom, a long-press tip, icons only. The LAN clocks: in one browser with the LAN rules switched on (30 s without a choice, a demand without an answer).

## Limits
- The wave is simple so far: fire, sharks, the horn, voices and cries come in BS-1c.
- LAN with two real pages is not checked. A living captain's cry: BS-1d.
- Not checked on an iPhone, iPad or Android: look at the button sizes and the pinch.

## Next
BS-1c: the full animation and the sounds. Check the licence of the voices first.
