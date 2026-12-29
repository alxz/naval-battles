# CR-4b: orders to the companion, her card, the port

28 December 2026, decision D195. Career only. LAN, plain Solo and the arena play as before. Plan: `cr-4-plan-ru.md`.

![screens](art/cr-4/cr-4b-screens.png)

## For the player

| Order | Key | What she does |
|---|---|---|
| CLOSE | X | keeps her place beside you and fires from there; hunts no far enemy |
| ATTACK | C | goes for the ship on your target card, up to 1600 m from you; fear does not count, but below 30% hull she leaves |
| AWAY | N | runs until no enemy is within 900 m, lies to and mends; after 20 s of quiet she comes back by herself |
| the same order again | | it is taken back, she judges by herself as in CR-4a |

- A ship at peace with you: the first press only warns, the second within 5 s means war. Her deed is yours.
- Phone and iPad: the button SQUAD beside HELM (on an iPad over it); a tap opens three big squares. A phone of 568x320 has no room: there the orders stand on the card.
- A press on her plate (or the square SQUAD in the menu) opens her **card**: hull, sails, chain and grape, captain, orders, men, sale, farewell.
- **Men:** five at a time, both ways, when the ships are within 250 m and slower than 3 m/s. Each keeps the men she needs to sail.
- **Port:** you lie at the anchorage and she is within 600 m: she is mended and gets men and shot. You pay, at your price and by your name.
- **Sell:** she sails for the nearest port as your prize and goes under the hammer. The Crown takes its share as of every prize. **Let her go:** she leaves under her old flag. Both buttons want a second press.

## A new idea: an order is stronger than character
Every bot captain has fear and a feeling for the odds. Before the fix a companion under ATTACK ran from a brigantine with 83% of her hull. Now:

```
hull below 30%?  -> she leaves
an order?        -> she obeys
no order         -> she judges by herself, by her character
```

## Where it is
- `sim/squad.ts`: `orderSquad`, `attackProblem`, `dangerFor`, the end of an order in `stepOrder`; kept in `Mate.order` / `targetId` (saved with the career).
- `sim/bot.ts`: `keepClose` (the caravan's station and the guns), `keepAway`; `sim/bot/decide.ts`: a ship sent out does not weigh her chances.
- `sim/squadCare.ts`: `giveMen`, `menRoom`, `partWith`. `sim/port.ts`: `stepPortRepair` knows who pays (`payer`), `mateAtPort`.
- `sim/squadList.ts`: `isMate`, `doerOf`, `matesOf`: a small file any rule may ask.
- Commands `squadOrder`, `squadMen`, `squadLeave`: host only (LAN refuses them).
- Screen: `view/squadPad.ts`, `view/mateCard.ts` (tested), `scenes/SquadPad.ts`, `scenes/MateWindow.ts`, `scenes/sea/SquadControl.ts`. Numbers: `data/squad.json`.

## Measured
24 fights each in the open sea, a bot at the captain's helm (won / lost / undecided; in brackets how often she was sunk or taken):

| You and she against | By herself | CLOSE | ATTACK | AWAY |
|---|---|---|---|---|
| sloop + sloop against a sloop | 18 / 6 / 0 (1) | 7 / 12 / 5 (3) | 19 / 3 / 2 (4) | 6 / 13 / 5 (1) |
| sloop + sloop against a brigantine | 6 / 13 / 5 (8) | 5 / 14 / 5 (4) | 16 / 5 / 3 (9) | 1 / 10 / 13 (2) |
| brigantine + brigantine against a frigate | 6 / 16 / 2 (7) | 5 / 10 / 9 (5) | 10 / 6 / 8 (12) | 0 / 12 / 12 (2) |

ATTACK wins fights and costs companions; AWAY saves her; CLOSE is the weakest in a fight. Under ATTACK she hit the enemy 691 times and you 21 times: scatter; she no longer fires through you on purpose.

## Small decisions
- One order for all; one for each comes with the third ship (4c).
- Key C with a companion is ATTACK; without one it calls friends as before.
- She cannot be sent against a man wanted alive.
- ATTACK ends when the enemy has struck, sunk or is lost from sight.
- Under AWAY she is not waited for on a route and not called behind.
- Men come back at a sale or farewell only when she is beside you.
- She can be sold at sea too: she finds the port herself (and may be retaken on the way).
- In port you are served first, then she; there is no switch.
- The game goes on behind the card.

## Checks
2568 tests together with NET-3 (`sim/squadOrders.test.ts`, `view/squadPad.test.ts`). Both arenas give the same play (5150 `68f9c9b947eeee26`, 777 `fa4aceb993e1fb14`), warnings 0. `npm run fuzz` 12 minutes, seeds 1, 2, 3: orders, men and farewell are among the random commands.
