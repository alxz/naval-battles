# VB-1: the village battle, version 2 (23 Dec 2026, under discussion)

Accepted version 3 of 23 Dec is kept in the Project copy of vb-1-plan-ru.md; the text below is version 2. VB-1a (rules and bots) is done: dev-log-vb-1a.md.

Sketches (four screens, one decision each, captions in Russian): `docs/art/vb-1-step1..4.png`.

## In short
Three roads lead in: left, centre, right, each with a barricade; behind them the square and the flag. Break any barricade and the fight moves to the square, without cover.

## 1. Scouting (optional, before the alarm)
| Action | Gold | Night / day | Success | Failure |
|---|---|---|---|---|
| Spy | 40 | 75% / 40% | men per road, troop type, morale | alarm: defender morale +10 |
| Bribe the guard | 80 | 60% / 25% | half the guard of one road leaves | gold lost, alarm |

Once each per assault. Starting numbers, tuned in JSON.

## 2. Deployment
- The attacker splits the party over three roads (all on one is allowed).
- The defender: the owner sets the watch in the village window beforehand; bots choose by personality; default 30 / 40 / 30. An owner in the game gets an alarm and 30 s to move men.
- The other side's split is hidden (except by the spy).

## 3. At a barricade
- The attacker picks which road to fight first.
- Exchange: both choose RUSH / VOLLEY / HOLD, revealed together. RUSH beats VOLLEY, VOLLEY beats HOLD, HOLD beats RUSH.
- **Hint:** their captain shouts a line first. True for locals 80%, pirates 65%, soldiers 55%.
- First to win two exchanges takes the barricade. The barricade lowers defender losses; more men hit harder.
- An unguarded road is walked through.

## 4. Breakthrough and square
- Each barricade taken: defender morale -25.
- All guards fall back to the square; beaten attacking groups return to the boats.
- Only the groups that broke through fight in the square. Same choice, no barricades. The side out of morale or men flees or yields.
- No barricade taken: the assault has failed.

## Morale
Locals 60, pirates 80, soldiers 100; attacker 90 (+10 veterans). One bar per side.

## Kept from today
Items, veterans, night landing, paid withdrawal. Village guns: each working gun takes one attacker at the landing.

## Example
Pirate guards 6 / 9 / 3, morale 80, seen by the spy. 22 attackers send 4 / 4 / 14 and start on the right: 14 against 3 take it (morale 55). Attack the other roads for another -25, or go to the square at once: 14 against about 16, no cover. Only the groups that broke through fight there, so each barricade taken also adds men.

## Where the ideas come from
Sid Meier's Pirates! (2004): left, centre and right approaches, cover, morale. Colonel Blotto: hidden split of forces over several fields. Suikoden II duels: the opponent's line hints at the move. Port Royale 2: auto-resolved land attack, simple but nothing to watch.

## Deliveries
VB-1a rules, tests, bots, spy and bribe. VB-1b the four-screen window and animation. VB-1c the owner's watch and alarm.

## Questions
1. Locals have 3-8 men today, too few for three roads: raise to 9-15, or keep the quick fight for them?
2. Does a beaten group go to the boats, or may it switch to the next road?
3. Are captain's hints wanted?
4. Only the attacker picks the order?
