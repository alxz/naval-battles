# CV-1: a merchant waits for her guard (23 Dec 2026)

On top of AUD-2. Works only at LAN speed. The LAN protocol and the save format are unchanged.

## The rule
- The guard is farther than 800 m: the merchant slows to 2 m/s and waits.
- The guard is within 500 m: they sail on together.
- She waits at most **3 minutes** for one separation, and again only after the guard was with her. Why 3: a guard at 13 m/s makes about 770 m in one minute and about 2300 m in three.
- **She does not wait:** less than 1500 m from the port she sails to; while she runs from an enemy; for a guard farther than 3 km; for a guard who runs, goes for repair or has lost more than half her hull.

## Measured on LAN: 12 games of 45 minutes, 26 bots
| | no waiting | waiting |
|---|---|---|
| Guard within 700 m | 64 % | 68 % |
| Guard beyond 2.5 km | 9 % | 5 % |
| Mean distance to the guard, m | 841 | 702 |
| Voyages started | 252 | 257 |
| Convoy ships lost | 23 | 20 |
| Rewards for a convoy brought home | 59 | 52 |
| Sunk / captured in all | 155 / 217 | 156 / 238 |

In 12 games merchants waited 305 times and the guard came back in 154 of them. Guards are closer and there are no fewer voyages. The differences in losses and rewards are within the random spread.

## Why not in Solo and in the arena
At speed x1 six arenas had 141 voyages instead of 175, and the guards were no closer (78 % against 77 % within 700 m). So it works from `holdFromScale` 1.3 on.

## Checked
- 1846 tests (new `sim/hold.test.ts`), `tsc`, all builds.
- Arenas 5150 `cf3cc29613dfe322`, 777 `8595713b69fec875`: the same as in AUD-2; warnings 0.
- Chrome 1280x720 and 844x390, Solo and LAN with two captains: no errors.

## What to tune
`data/convoy.json`: `holdSeconds` 180, `holdFromM` 800, `holdUntilM` 500, `holdMaxM` 3000, `holdNearPortM` 1500, `holdSpeedMps` 2, `holdFromScale` 1.3.

## Limits
- In about half of the cases the guard does not come in time: she fights or is damaged. Then the merchant sails on.
- Not checked on real devices.
