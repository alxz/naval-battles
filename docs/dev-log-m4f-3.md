# Dev log — M4f-3: responsive windows + the 4 h arenas (7 Dec 2026, version `M4f 3`)

## The 4 h arenas (close M3c and M4)
Two arenas of 240 game minutes on the M4f 2 build (seeds 5150 and 777, 16 min real each): **warnings 0** in both.

| | seed 5150 | seed 777 |
|---|---|---|
| wins | 118 | 109 |
| collisions | 232 | 137 |
| surrenders (struck / hoisted again) | 27 / 4 | 36 / 5 |
| boardings: grapples / captures / repelled | 83 / 74 / 9 | 88 / 78 / 8 |
| plunder gold, men joined | 87824, 25 | 111220, 30 |

Strikes at sea per lost fight (sunk + taken), the owed tuning (target 10-25%):

| class | seed 5150 | seed 777 |
|---|---|---|
| sloop | 21% | 35% |
| brigantine | 20% | 0% (5 fights) |
| fluyt | 14% | 29% |
| frigate | 45% (20 fights) | 25% (12 fights) |
| caravel | 11% | 31% |

Brigantine and frigate are inside or near the target now (class factor 0.15 from M4e-5c). The frigate in seed 5150 is high (9 of 20) but the samples are small; not changed. Strikes inside a boarding: 0 in both (a defender strikes there only when outnumbered, see boardStrikeRatio). Groundings are few (a caravel 14x in 5150, mostly separate, 24 s in all), no stuck ships. M3c (Cuba, Cayman, 8 ports) and M4 (boarding and capture) are **closed**.

## Responsive windows
Cause found on the small phone (568 x 320, the case of your 5c test): `ScreenFit` keeps the integer scale, but with zoom 1 -> 1 Phaser did not touch the canvas CSS size, so it stayed at the first guess (640 x 360) and was **bigger than the screen**: every window was cut at the left and top (title `SSAGES 14`, ARENA RESULTS title off the plate). One fix in `scenes/ScreenFit.ts`: after `resize` the canvas CSS size is set to `width * cssZoom` x `height * cssZoom`.
Checked in headless Chrome at 1100 x 640, 844 x 390 and 568 x 320 (touch): MESSAGES, ARENA RESULTS, PAUSED, the plunder window, the splash with HOW. All whole now. The 844 x 390 results table keeps four rows above the buttons (it scrolls).
Not done (small): the HUD buttons faintly show through the results plate on a computer; the auction text and the code dialog were looked at only on the splash.

## Checked
`npm test` 991 passed, `npm run build`, `npm run build:test`, headless bundle, two 90-minute arenas on the M4f 3 build (seeds 5150 and 777: 42 wins each, warnings 0).
