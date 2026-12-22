# SO-1: standing orders and the slow dark ship (22 Dec 2026)

A step of `solo-depth-plan-en.md`, section 4. Decision D126.

## The window
- Chart (M) -> the button **ORDERS**. A sheet over the chart: three ready sets (CAREFUL, KEEP THE ROUTE, HUNTER) and the rows of the table. A press counts at once, the choice is kept in the browser.
- Close it with the X, ESC or a press beside the sheet.

| Meeting | Choices today | Default |
|---|---|---|
| Merchant | go on | go on |
| Warship of another nation | go on / evade | evade |
| Pirate or renegade | go on / evade | evade |
| Legend | go on / evade / stop with the bell | evade |
| A village fires | go on / go round | go round |
| Call the friends | no / yes | yes |

The attack comes in SO-2, the escort of a merchant in SO-3. So HUNTER only sails past everybody and calls the friends for now.

## How it works (`sim/orders.ts`)
- The orders hold while the helmsman follows **a route from the chart**. Your rudder ends the route and the order with it. A course by a click (HC-1) and CHASE are your own steering: no order touches them.
- **A meeting** starts at 900 m (a legend: 750 m) and ends when the ship is farther than 1300 m or out of sight for 6 s. He judges by what the lookout sees: a false flag fools him too.
- **Evade** is two things. A ship that minds her own business is passed at 480 m, and the voyage goes on. A ship that keeps her bow on you for 4 s makes him run at full sail (`fleeHeading`, the same sums as the bots').
- His patience ends: 180 s of running or 90 s of passing. Then he writes SHE IS STILL THERE and makes for the point under full sail for 150 s. Without this rule a ship in a strait could go in circles for the whole game.
- Close to the port (600 m to the end of the route) he does not turn away: the port is the shelter.
- Sails: during a meeting they are his. Your own level comes back after it. Touch them in a meeting and they are yours again.
- **Villages**: a known hostile village with guns is a circle of 240 m (the guns reach 220), closed on the helmsman's grid. A whirlpool too, 320 m. A route point inside the circle: no circle, you mean to go there. A circle that shuts the only passage: he goes through.
- **Friends**: one call for each armed enemy, and only when somebody can come.

## Sailing dark
- At night a ship without lanterns is 35% slower (`darkSpeedFactor` 0.65). Less in the dusk. No loss in a port whose lamps burn and within 700 m of a lighthouse.
- One rule for all. So a bot puts its lanterns out only while the enemy does not see it. A runner in plain view keeps lights and speed; a hunter who is seen lights hers and gives chase.

## A new idea: a state with memory
Asking "is the enemy nearer than 900 m? then turn away" afresh each step makes a ship tremble: away at 899 m, back at 901 m. So a meeting has a memory (`route.meet`): in at 900 m, out at 1300 m, and counters of seconds. Different limits for in and out are called **hysteresis**. A thermostat works the same way.

## Where to turn the numbers
`data/orders.json`: `meetM`, `clearM`, `berthM`, `evadeMaxSeconds`, `ignoreSeconds`, `villageRoundM`. `data/daylight.json`: `darkSpeedFactor`.

## Checks
- 1721 tests, tsc, 4 builds. Arenas 5150 and 777, 90 minutes each: warnings 0.
- A bench run: a brigantine sails routes from port to port, 18 minutes, six worlds (three navy, three pirate).

| | CAREFUL | no orders |
|---|---|---|
| hull lost, total | 1405 | 3609 |
| voyages finished | 7 | 13 |

- So the careful helmsman saves the ship, but the voyage takes clearly longer. Where an enemy lies in a narrow strait to windward he may not get through at all: then KEEP THE ROUTE, or your own rudder.
- Screens 1280x720, 844x390, 780x360, 1180x820, and LAN with two clients (computer and phone): every captain has his own orders.

## Limits
- While he evades, the helmsman does not think of the circles round villages: in a chase he may come under their guns.
- Not tried on a real phone.
