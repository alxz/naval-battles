# FUN-1: life on board

27 December 2026, decision D184. Second step of the milestone "Reputation and myths" (`rep-myths-plan-ru.md`). Career, Solo and LAN.

## Incidents on board
On a quiet sea something small happens now and then. A card: a picture, a few words, three answers. Each answer tells what it brings.

| Incident | Answer | What follows |
|---|---|---|
| **A stowaway** | let him stay | +1 man (if there is room) and a mark on the chart: a wreck |
| | ashore at the next port | in the next port that is no enemy your name +1 |
| | help the cook | good cheer, 8 minutes |
| **A rat in the soup** | laugh | good cheer, 3 minutes |
| | the officers' dinner | -20 gold, good cheer, 10 minutes |
| | joins the crew | in 3-7 minutes the rat brings 8-25 gold |
| **Whose parrot?** | Tom's, a gunner | guns load faster, 8 minutes |
| | Pierre's, a carpenter | repairs go faster, 8 minutes |
| | the ship's | both, 3 minutes |

**When:** the first after 5-7 minutes, then 9-13 apart; the same one not within 40 minutes. Never with an enemy within 800 m, near a legend, in a squall, aground, in a port, in a boarding or at a village.

**Good cheer** (a new rule): guns load 10% faster, hull and sails mend 30% faster. The ship card (I or SHIP) shows the time left. It goes with the captain to a prize.

## The dice game Liar
DICE in the pause window (PC) or in the touch menu. Jack believes all, Tom is careful, Pierre likes to lie. Stake 10, pot 40, five dice each. The rules are on the first page of the window.

- The ship sails on, time x1. An enemy within 800 m or a hit: SAIL!, the stake comes back.
- If you get up yourself, the stake stays on the table (the window asks first).
- The turn goes you, Jack, Tom, Pierre: Pierre speaks just before you, Jack answers you.
- Keys: arrows change the word, Enter says it, L = LIAR, Esc = get up.

**The sailors do not peep.** A sailor knows his own dice, the last word and the number of dice. `chanceOf` gives the chance; a test checks that other dice under the other cups do not change his answer.

**It is not an income.** Over 1500 games for each way of thinking: a plain captain wins about 29%, a thoughtful one about 44%. That is +2..+8 gold a game on average.

## New concept: binomial probability
Every hidden die helps one time in three (the face, or a one). "How likely is it that at least 4 of 15 dice help?" = 1 minus the chances of exactly 0, 1, 2 and 3. A character is a few numbers in `data/dice.json`: `doubt`, `bluff`, `trust`.

## LAN
No pause. An incident first knocks: a button with a count of 60 seconds; not pressed, it goes away. The dice of the sailors do not leave the host until the cups go up. You have 45 seconds for your word, then the men play on without you and the stake is lost.

## Small decisions
1. On a LAN everything works but the pause. 2. Three incidents, as planned; a new one is an entry in `aboard.json`, words and a picture. 3. "Buy fresh food" became the officers' dinner: there is no shop at sea. 4. Every answer is a good one; the choice is what you need. 5. X or Esc puts the card away with no effect. 6. The card is deaf for the first 0.6 s, against a chance press. 7. Nobody may say "ones". 8. A sailor has the first word. 9. The touch menu has nine squares. 10. You may play in a port; enemies do not matter there.

## Code
New: `sim/aboard.ts`, `sim/dice.ts`, `sim/types/aboard.ts`, `data/aboard.json`, `data/dice.json`, `view/aboard.ts`, `view/dice.ts`, `view/crewPicture.ts` (portraits by code), `scenes/IncidentCard.ts`, `scenes/DiceWindow.ts`, `scenes/crewDom.ts`. World: `aboard`, `dice`; ship: `cheer`. Commands: `incident`, `diceStart`, `diceBid`, `diceCall`, `diceNext`, `diceLeave`. `hideDice` in `slimWorld`. Its own dice (`diceAt`); the other dice of the world are not moved.

## Arenas
Two of 90 minutes (seeds 5150 and 777): 0 warnings. Bots have neither incidents nor dice. 2449 tests (2414 before).
