# AUD-1c: the pace and the bounties of the bots (23 Dec 2026)

The third delivery from the audit, on top of AUD-1b. All the fixes of AUD-0 that were decided are done.

## Done
- **B6, pace.** Ships sail 1.5 times faster on LAN and 1.15 times in Solo. The bots set their sails as if the factor were always 1: a bot that wanted 4 m/s in a harbour made 6. Now the simulation writes the factor into the world (`world.speedScale`, absent at x1), and `sailsForSpeed`, `harbourSails` and `caravanPace` use it. The same goes for your own helmsman when he attacks by order.
- **B11, bounties.** A bot decides about its prize at once, and the flag changed before the reward was counted. Now the flag she was taken under decides (`sim/payouts.ts`). A warship gets the price on a pirate's head; the price on a pirate who takes a merchant rises.

## Measured: 40 minutes, 26 bots, seeds 5150, 777, 11, 222
The captain's ship lies at anchor in Havana.

| | LAN before | LAN after | Solo before | Solo after |
|---|---|---|---|---|
| Speed in a harbour, m/s | 4.95 | 3.91 | 4.17 | 3.89 |
| Speed in a fight, m/s | 12.7 | 10.2 | 9.5 | 8.8 |
| Sunk | 43 | 29 | 53 | 43 |
| Captured | 69 | 60 | 56 | 67 |
| Collisions | 308 | 445 | 197 | 156 |
| Hull lost in collisions | 18219 | 12595 | 8152 | 6244 |
| Groundings | 84 | 104 | 64 | 62 |
| Bounties paid | 1 | 8 | 0 | 8 |

The speeds and the bounties can be trusted. The rest depends much on chance: 189 of the LAN collisions fell on one seed, where merchants jostled at Havana beside the test ship that never moves. The damage in collisions still fell by 31 %.

## New baseline
| 90-minute arena | Fingerprint | warnings |
|---|---|---|
| seed 5150 | `32514a4e9fb2046a` | 0 |
| seed 777 | `f6ca35a4b673b301` | 0 |

Fights, collisions and voyages are as in AUD-1b. New are the bounties: 2 and 3 paid (0 before), prices on heads rose 5 and 12 times.

## Checked
- 1827 tests (new file `sim/aud1c.test.ts`), `tsc`, all builds.
- Chrome 1280x720 and 844x390: Solo (factor 1.15) and LAN with two captains (1.5), no errors.

## What to tune
`data/bots.json`: `fightSpeed` 7.5 (pace of a fight), `harbourSpeedMps` 4. `data/net.json`: `speedScale` 1.5. If a LAN fight feels slow, raise `fightSpeed`; the arena changes with it.

## Limits
- Not checked on real devices.
- The bots still take the wind as steady: the gusts of a squall are not in their reckoning.

## Next
The linter as a step of its own, then AUD-2: `BUILD_LABEL` into its own file.
