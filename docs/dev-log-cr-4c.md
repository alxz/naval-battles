# CR-4c: change of ships

31 December 2026, decision D209. The third ship is put off: on 31 December the developer decided to stay with two ships for now. Picture: `art/cr-4c/cr-4c-screens.png`.

## Aboard the companion's ship
The button CHANGE SHIPS on the companion's card; a second press confirms.

| Stays with the ship | Goes with the man |
|---|---|
| crew and its boarding skill, guns, shot | gold, debt, price on his head |
| hull, sails, wounds, cargo | name with the sides, enemies, letter of marque |
| the work of the yard, the ship's name | skills, false flag, breaches of port law |

Not when: farther than 250 m; either ship over 3 m/s; a boarding; an enemy the companion can see within 600 m; his men ashore or digging; his own ship is a merchant. The card tells which.

Her order and temper stay. It clears no name: the enemies know both his ships.

## His ship is lost
| | A new sloop | The companion's ship |
|---|---|---|
| gold | half | half |
| where | the nearest port | where she is |
| crew and hull | half a crew, whole hull | as they are |
| enemies | nobody knows him | all remember him |
| companion | stays | none any more |

No choice when she is lost too, has struck or is in a boarding: then the sloop alone.

## How
`sim/changeShip.ts`: a captain's number is his for life (camera, jobs, saves point at it), so the bodies change places: `changeBodies` moves every field but `THE_MANS`. `swapProblem` / `swapShips` (command `squadSwap`), `mayBoardMate` / `boardMate` (command `newLife` with `aboard`). Events `squadNews` `swapped`, `aboard`. Screen: `view/changeShip.ts` (`SWAP_REFUSALS`, `lossChoice`), `MateWindow`, `Banner.setChoice`, `BattleSession.changeShips` / `boardMate`.

## For a third ship
Every rule takes the companion's number. Needed: a limit of 2, a place on the other side, two plates, two buttons on the banner of the loss.

## Minor decisions
- A first sloop without a name is christened when she becomes a companion.
- The lost hull goes under the companion's number; the living sea sends a stranger in her place one day.
- The distance to an enemy is that of repair: `mendDangerM` in `squad.json`.
- Enter on the banner still means the new sloop.
