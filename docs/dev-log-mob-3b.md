# MOB-3b: ports and battles, big

26 December 2026, decision D174. Plan and mock-ups: `mobile-ui-plan-ru.md`. `sim/` was not changed; the screens of a computer are as before.

## Port
Eight squares in place of the row of tabs: TAVERN, YARD, TRADE, REPAIR, JOBS, NEWS, CAPTAIN, LEAVE. A red badge: how many jobs there are (or `!`: a job is taken, or the captain has a point). A pale square is closed; a tap says why.
Over the squares one line: `ENEMY PORT`, the number of guns, and (i): all about the port. Every page has BACK at the top.
The painting of the port: a tap or two fingers open it over the whole screen. Two fingers look closer, one moves it, a double tap goes back.

## Storm of a village
- Four buttons, there were seven: QUICK (the bosun leads), PLAN, TRICKS (spy, bribe, peasant, buy them), an arrow to the ship with the price of leaving.
- Over them: how many men the bosun takes and his odds: `16 GOOD`.
- On the roads a sign of the land and the number of the watch. A tap on a sign says it in words.
- Two fingers: the field up to 3 times bigger. A double tap: there and back.

## Orders RUSH, VOLLEY, HOLD
One card in all battles (boarding, storm, defence): a sign, a big word, and in the dark box the sign of the order it beats. READY stays.

## Idea: a press counts when the finger goes up
A button works when the finger **goes up** in the same place; else the first finger of a pinch would press one. + and - work at once: they are held.

## Where in the code
`view/portTiles.ts`, `view/closeLook.ts` (pure, tested); `scenes/CloseLook.ts`, `scenes/orderCard.ts`, `scenes/portPictureLook.ts`; `PortCard.paintHome`, `AssaultScreen.drawShort`, `landSigns.drawLandShort`.

## Checked
Headless Chrome, touches and two fingers: 844x390 and 1180x820; PC 1280x720. No real phone. The defence of a village (WallsScreen) has the same card but was not played.
MOB-3 was also checked in a career (a tap on a peaceful ship opens the fight) and over LAN: two phones against each other, the volley arrived.

## Next
MOB-4: sleep and return, start from the Home Screen.
