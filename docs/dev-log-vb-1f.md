# Dev log VB-1f: the storm no longer sticks, the battle is not lost, the defence has a plan (24 Dec 2026)

## The storm that would not start (iPad)
**Not an iPad fault.** Another ship was already fighting at that village. The rules refuse a second storm (and a spy) then, but the screen said nothing. In Solo the sea stands still while the window is open, so the other battle could never end: a deadlock.

| Before | Now |
|---|---|
| you could land in the middle of another battle | landing is refused: "a battle is on there: wait" |
| the other battle began after you landed: lit buttons that did nothing | FRIGATE 3 STORMS THIS VILLAGE, the sea runs, your time to answer is kept, then it is your turn |
| nobody in the village: no storm possible | the village is taken without a fight |
| the game did not answer a button | after 1.5 s: NOT POSSIBLE NOW: TRY AGAIN OR LEAVE |

## The lost battle (iPad after sleep)
**Cause.** The battle was kept in `sessionStorage`, which lives as long as the tab. A sleeping iPad closes the browser and that memory goes.

**Now.** The same record also goes to `localStorage` (it stays on the device). The title shows a green plate CONTINUE YOUR BATTLE (keys C and Enter). It is kept for 14 days and removed when the battle ends. One battle, the last Solo one.

## Defending your village
The card shows a plan at the left: three roads, posts with their men, the enemy on the roads, the strong house. At the right two rows of buttons: guard and arms. The window of your own village has the arms too.

| Arms | Effect |
|---|---|
| PIKES | x1.2 against a RUSH |
| MUSKETS | x1.2 in their own VOLLEY |
| WATER | fire and grenades of the enemy work like axes |

**AUTO (the elder).** 60%: he sees which road most men take and guards it; else the habit of the village. 50%: he notices fire or grenades and takes water; else pikes against a crowd, muskets against a few. He sees only what can be seen from the shore and may be wrong.

## Minor decisions
1. AUTO from the start; he decides when the storm begins.
2. Guard and arms are set apart: one by you, the other by AUTO.
3. AUTO does not answer the terms: silence still means fight.
4. Numbers: `data/assault.json` (`armsBonus`, `elder`).

## Checks
The deadlock and the lost tab were repeated in tests and on screens (PC, phone 844x390, iPad 1180x820 with touch). **Not checked:** a real iPad.
