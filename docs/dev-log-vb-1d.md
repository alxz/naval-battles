# Dev log VB-1d: a captain defends his village (24 Dec 2026)

## What is in it
| Moment | What you see | What you do |
|---|---|---|
| Your village window | POST THE GUARD | EVEN 30/40/30, GATE 20/60/20, SIDES 40/20/40, LEFT 60/20/20, RIGHT 20/20/60 |
| Boats land at a village of your side | the card ALARM over the sea; the game goes on | post the guard anew before the fight begins |
| The fight | the card: your men and theirs | sail to help, or not |
| They offer terms | 20 seconds | ACCEPT or FIGHT ON; no answer = the storm |

It works in Solo (bots attack your side) and in LAN (another captain too). The attacker sees THEY CONSIDER YOUR TERMS with the seconds left.

**ACCEPT:** the village is lost, your last men walk to your nearest other village (while it has room), a quarter of the chest is yours. **FIGHT ON:** one round of storm against the strong house.

## New ideas, in simple words
- **A pending question in the world.** `Assault.asked` holds until when an answer is awaited. It is plain data, so it travels over the LAN; the host counts the time, not the browser.
- **The host is the judge.** A browser only asks (`villageWatch`, `villageAnswer`). The rules check that the village is yours, so nobody can post a guard for somebody else.

## Minor decisions
1. In Solo your side's villages are yours to defend: a Spanish captain hears of every Spanish village.
2. A bot waits 20 s (was 10) before it attacks a village of a living captain's side.
3. The guard can be changed only at the pier or during an alarm, not once the fight has begun.
4. With several captains of one side the nearest one is named in the log; any of them may answer, the first answer counts.
5. A village taken by somebody else forgets the posted guard.
6. The old paper message UNDER ATTACK is gone: the card says more.

## Checks
Tests, builds, two arenas (warnings 0), PC 1280x720 and phone 844x390, a fight of two captains through the host core.
- Not checked: a LAN game on two real devices.
