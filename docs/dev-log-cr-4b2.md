# CR-4b2: the companion at rest, the order MEND, the distance

30 December 2026, decision D202. From the developer's test (log of 30 Dec, 11:15). The arena plays as before.

![screens](art/cr-4/cr-4b2-screens.png)

## What the log showed
| Complaint | What it was |
|---|---|
| nobody mends at sea | 1. The rule took any ship of another team for an enemy, and in the living sea each flag is a team: a peaceful trader 400 m off stopped the work. 2. The companion never came to rest: a frigate with 30 men tacked for ever towards her place astern |
| she keeps far off | the same: from 450 to 850 m in 6 minutes in the trial |
| no way to fill her crew | 68 men of 180 after 56 minutes in Leogane: a port works only while she lies still, and 53 times she was "worked free" (20 s without way = stuck) |
| | the line "no gold for the fee: no repair" was false for her; and she was sent to take a village |

## Now
- Only an enemy within 350 m (`fleet.json` `repairSafeM`) stops repair: `repairStopper`, `atOdds`. The arena keeps 500 m and every team.
- He lies to: she lies to near him and mends (`mayRest`: 350 m, hurt or served by a port 500 m).
- The status line says why there is no repair (`view/repairNote.ts`).
- Order MEND (key comma): she lies to where she is, mends to 75%, runs from an enemy within 600 m, then comes back.
- CLOSE at 50, 100 or 300 m of water: X or a click opens a list for 4 s, X again takes the next, X later takes the order back; touch: a long press.

## Measured
A frigate at 12% with 30 men: at sea 75% in 2.5 minutes (before: nothing in 6), in Leogane 180 of 180 men in 160 s for about 375 gold (before, from 510 m: 50 men in 6 minutes). Under way (asked / median): a sloop behind a brigantine 50 / 60, 100 / 109, 300 / 313 m; a frigate behind a brigantine at 5 m/s about 300 m whatever is asked, at 3 m/s 50 / 125, 100 / 174, 300 / 349.

## Small decisions
A ship that has struck stops no repair; the new rule holds in Solo, LAN and the career, for bots too; the plate shows men of the full crew; orders are events (`squadNews` `ordered`); on a computer the buttons stand in two rows.

## Checked
2643 tests, tsc, all builds, the same play in both arenas, warnings 0, fuzz 12 minutes; screens in Russian on PC, phone 844x390 and 568x320, iPad; keys, taps and the long press in the browser. Not checked: real phones, French on the screen, the left hand but for the layout test. Why the captain's own ship did not mend the log cannot tell for certain: a ship he did not see, or a hull at 75% or more.
