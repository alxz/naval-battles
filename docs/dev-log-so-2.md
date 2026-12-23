# SO-2: the order "attack" (22 Dec 2026)

A step of `solo-depth-plan-en.md`, section 4. Decision D128.

## The window

| Meeting | Choices | Default |
|---|---|---|
| Merchant | go on / **attack** | go on |
| Warship of another nation | go on / evade / **attack** | evade |
| Pirate or renegade | go on / evade / **attack** | evade |
| Legend | go on / evade / stop with the bell / **attack** | evade |
| A village fires | go round / go on / **silence** / **and land** | go round |

With big letters the words are FIGHT, GUNS and LAND. HUNTER now attacks everybody and silences village guns.

## What the helmsman and the bosun do (`sim/attack.ts`)
- He lies broadside on at the distance the bots fight at. The bosun fires when the guns have settled, at least half of the side is loaded, no hill and no friend is in the line. No shot in port water. The shot kind is the one **you** loaded.
- **Below 60% of your hull** he breaks off (BREAK OFF!) and evades; a merchant is simply left. The order to attack with such a hull means "evade".
- A struck ship, or a merchant below 35% hull: the fire stops, he comes alongside. **Boarding is yours.** After 90 s alongside without it the voyage goes on.
- 240 s without coming within 280 m, or she reaches port: he lets her be.
- A navy captain does not attack merchants of nations at peace. A whirlpool and the harmless ghost cannot be attacked: he evades them.
- **Village**: only when the way to the firing place is open water. He lies 140 m to seaward and fires until every gun is wrecked. "And land": he then stops off the pier, the boats are your word.
- Your rudder ends the route and the attack, as before.

## A new idea: one rule for many
The helmsman uses the same sums as the bots: the broadside heading, the settling of the guns, the check for a friend in the line of fire. When a number changes for the bots, it changes for him too. This is why the attack needed little new code.

## Where to turn the numbers
`data/orders.json`: `attackHullShare`, `takeHullShare`, `attackMaxSeconds`, `attackReachM`, `alongsideSeconds`, `villageSeeM`, `villageStandM`, `villageRoomM`.

## Checks
- 1732 tests, tsc, 4 builds. Arenas 5150 and 777, 90 minutes each: warnings 0.
- A bench run with HUNTER, a brigantine, four worlds of 25 minutes: hits, one ship sunk, strikes, break-offs; no grounding.
- Screens 1280x720, 844x390, 780x360, 1180x820.

## Limits
- Village guns are not always silenced: in a trial on real shores some places succeeded in 2-4 minutes, at others he gave up or wrecked only a part of the guns.
- A faster ship simply runs away from him.
- Attacking a legend has no test of its own. "Friends" are called against ships only.
- LAN and a real phone: not tried.
