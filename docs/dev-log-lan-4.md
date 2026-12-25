# Dev log LAN-4: settings, the captain of a village, the defence from the walls (25 Dec 2026)

## Settings are kept
One small text in the browser's lasting storage (`naval.settings`): sound, volume, shake, auto zoom and zoom, Christmas look, minimap, rings, bars; how you post your men: the storm plan (as shares, so it fits any party), the guard and arms a taken village gets, AUTO and the posts of a boarding. Written once a second when something changed, and when the phone hides the page.

## Whose village
It was the **nearest** captain of the nation; now the one who took it is written in the village.

| Case | Who decides |
|---|---|
| the owner is in the game, anywhere | he alone: alarm, guard, arms, terms |
| he left, is sunk or changed his flag | the nearest ally for the time; then he again |
| an ally visits | may add men; chest and garrison are not his |
| the attacker wants to buy the surrender | no: ASK ITS CAPTAIN |

After the boats come in nobody may storm for 12 seconds (the countdown stands on START).

## Two attackers at once
The first START fights, the other waits and sees whose battle it is; then he may attack the winner.

## The walls
The owner lies at his pier: TO THE WALLS: I COMMAND. He posts his men on the three roads, gives arms, and chooses RUSH, VOLLEY or HOLD in secret each round; the round is fought when both have chosen, after 10 silent seconds the elder orders. In the strong house he answers the terms. The attacker hears no shout then. It works in Solo against bots too.

**New idea: a waiting order.** READY of the attacker is put in a box (`waiting`) until the defender has ordered; what is in it never goes to the other browser.

## Minor decisions
1. An enemy near the pier but out of the grapple's reach does not keep your boats back.
2. A village of your nation without a captain gets one when he leaves men there.

## Checks
`settings.test.ts`, `villageCaptain.test.ts`, `lanVillage.test.ts`; a real host with a PC storming and a phone defending to the last house. **Not checked:** real devices; three captains at one village on live screens.
