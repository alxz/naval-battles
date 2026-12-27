# CR-3b: hunt and guard

27 December 2026, decision D182. Follows CR-3a (`dev-log-cr-3a.md`). Career only. CR-3 is complete.

## What is new
The first row in the governor's window is the work of the day: new every day (12 minutes), one a house.

| Who gives it | Work | Pay | Who pays |
|---|---|---|---|
| the governor | sink or take a named pirate | sloop 550, brigantine 850, frigate 1750; a quarter more with this nation's letter | the Crown |
| the Dutch agent | see a merchant safely to a port of another nation | 200 + 12 per 100 m, 150 more for a second raider | the guild |

The pay is held back at once, as for the board. One job a ship. Give it up in GOALS.

## Hunt
- A real ship that sails the sea without you too.
- Every 4 minutes word comes where he was seen: the pin on the chart moves.
- He is a man for your strength: not a frigate for a sloop when there are others.
- The Brotherhood does not mind the attack on him: it is the business of the side that hired you (as before with targets of the board).

## Guard
- The merchant puts to sea at once. One or two pirates lie on her way.
- While you are within **700 m** she **cannot be boarded**, holds her course and leaves the enemy to you. They can still fire on her.
- Beyond 700 m she eases her sails and waits. Beyond 1500 m a warning comes, and after 4 minutes she sails on without you.
- She is in port and you are near: the pay is yours.
- She is not sent dead against the wind when there is another port.

## New concept: why the 700 metres
I ran the guard on the computer. With no defender she was taken in 7 cases of 8 within 3-6 minutes, nearly always by one boarding after a single hit. Even with a defender no more than 3 of 8 came in: there was no time. "Nobody boards her beside you" gives the time for a fight, and the guns decide.

| Guardian (a simple autopilot, 10 voyages) | Brought in |
|---|---|
| nobody with guns near, old rules | 1 of 8 |
| a sloop | 6 of 10 (one voyage did not end within 40 minutes) |
| a brigantine | 6 of 10 |

A person plays better than the autopilot. A voyage takes 5 to 40 game minutes, longer against the wind: time x2 and x4 helps.

## Code
`sim/governorJobs.ts`, `sim/contracts.ts` (kinds `warrant`, `guard`, `payer`), `BotState.ward`, `canBoard`. Numbers: `data/career.json`, `jobs`. Event `jobNews`. Words: `view/missionWords.ts`.

## Arenas
Two of 90 minutes (seeds 5150 and 777): warnings 0. There is no career in the arena.
