# BS-1d: boarding on a LAN, the small step (24 Dec 2026, D144)

## What was planned and why it changed
The plan said: two living captains cry to each other (true, false or silent) with two countdowns. It cannot happen today. All people on a LAN are on one team (the first version of the LAN game), and a boarding between two ships of one team is refused. So a living captain only ever boards a bot. You chose the small step: keep the bot's secret, test with two real pages, fix what breaks. **The duel waits** for a mode where captains can be on opposite sides.

## The new idea: the host keeps a secret
On a LAN the host computer runs the world and sends it to every browser. A bot picks the style of the next wave before you choose, and its captain cries (sometimes a lie). The picked style was sent too, so a curious player could read it in the browser's developer tools. Now the host removes `nextA` and `nextD` from the copy it sends (`slimWorld` in `net/lanBattle.ts`). It keeps them itself and fights with them. The browser gets only the cry.

## Fixed on the way
The small **LAN** button (logs, send log, new sea) lay on top of VOLLEY and CONTINUE, on the PC and the phone. It is now put away while a boarding or a village screen is open and comes back after.

## How it was checked
A real host and two browser pages (1280x720 and 844x390): one attack on a bot and one defence, once with AUTO and once with a style picked by hand. The cry showed, the hand pick was the style fought, no `nextA` / `nextD` reached a page. The ships were put side by side by a test hook on the host.

## Not checked
Real devices and Wi-Fi. On a LAN: a ransom, STRIKE, LEAVE, posts of the men, the village screen with the hidden button.
