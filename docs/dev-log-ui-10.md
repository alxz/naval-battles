# UI-10: the captain, the shipyard, the star and the letters

25 December 2026, decision D165.

- The hint of the key G goes over a message; no room: under it; none there either: it waits (the key works).
- The captain's window can be looked at anywhere; a point is spent only in a port that deals with you or in a village of your side (`learningPlace`). The port card has a CAPTAIN button.
- The star stands in the column of GOALS and MESSAGES all through a career: dark without a point, gold with one, blinking where it can be spent.
- New pictures painted by code: `view/pixelPaint.ts` is a small brush (Bezier shapes, lines, ovals, a mask, an outline, dithering). The portrait changes with fame and skills, the ship with her class (one, two or three masts) and refit. They fill their frame: a tall one gets more wall or sky.
- Letters of three sizes in the captain's and the shipyard's window: a button, the wheel, two fingers; the wheel and two fingers also in the port card and on the parchments (a long parchment still rolls with the wheel). **Not yet:** the fight screens (boarding, storm, walls): their layout is measured to the letter and needs a step of its own.

Code: `view/captainPicture.ts`, `view/shipyardPicture.ts`, `scenes/letterGestures.ts`, `scenes/LevelsWindow.ts`, `hintPlace`, `starIcon`.
