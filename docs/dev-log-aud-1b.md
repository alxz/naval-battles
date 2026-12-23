# AUD-1b: rule errors (23 Dec 2026)

The second delivery from the audit (`audit-aud-0-2026-12-23-en.md`). `sim/` changed, so the arenas differ: the new baseline is below.

## Done
| Finding | Now |
|---|---|
| A5 | The rules of a step hear what commands did. Take the hunted ship and choose SINK: the job is done. The price on a head is paid for a ship that struck before the boarding too. A village gives a map one time in five. A scuttled prize launches a lifeboat, as with bots |
| B1 | Village guns bear 75 degrees to both sides (one side reached 180) |
| B2 | `sim/causes.ts`: the abandoned hull, whirlpool, ghost ship, kraken and waterspout have numbers of their own. A ship sunk by the fort of the second port leaves a lifeboat and points again. The banner and the log say "the kraken", not "the guns of ..." |
| B3 | TAKE: debt and the price on the head go with the captain. The price of the pirate you took does not stick to you. The berth in the fleet stays with the ship number: a bot comes back under its own flag |
| B4 | A port takes its duty on what it really paid. After buying a prize the treasury never holds more than before |
| B7 | `refitShip`: one list of what sinks with a ship (gold, reloads, white flag, boarding pause, rudder, ropes). Debt and price stay with the captain. For a bot also `forgetCaptain`: a new captain without debts |
| C1 | A waterspout sinks a ship when it takes the last of her hull |
| C2 | A new goal never names a ship on the bottom |
| C6 | A bot douses its lanterns by what it sees itself; it no longer reads the enemy's list |
| C7 | Arena: when two sink in one step, the count of escapes starts again for both |

## New baseline
| 90-minute arena | Fingerprint | warnings |
|---|---|---|
| seed 5150 | `8de84e67daa83eeb` | 0 |
| seed 777 | `6149774a177948cd` | 0 |

Command: `grep -vE "^started|  build: " LOG | sha256sum | cut -c1-16`.

## Balance: 6 arenas before and after (seeds 5150, 777, 11, 222, 3333, 90210)
| Sum | Before | After |
|---|---|---|
| Sunk | 64 | 73 |
| Captured | 118 | 127 |
| Collisions | 414 | 368 |
| Voyages of merchants | 133 | 175 |
| Treasure maps | 8 | 25 |

There are more voyages on each of the six seeds. The likely cause is B1: villages fire on merchants less. This was not tested apart. The rest is within the usual spread.

## Checked
- 1821 tests (new file `sim/aud1b.test.ts`), `tsc`, all builds. One seed twice: the logs were equal.
- Chrome 1280x720 and 844x390: a hunt with SINK (500 gold paid), the banner "Sunk by the kraken", a loss under LAN rules (gold gone, debt kept).

## New finding (not fixed)
- **B11.** A bot that sends a taken ship to port as a prize gets neither the price of a pirate nor the rise of the price on its own head (a pirate that took a merchant). Cause: the flag of the prize changes before `sim/payouts.ts` reads it. Human captains are not affected. Proposal: fix it in AUD-1c, it is balance too.

## Limits
- Not checked on real devices.
- At pirate havens the duty is as before: fences from abroad pay there, not the treasury.
- TAKE still wipes a breach of port law: the gunners do not know the captain on another ship.

## Next
AUD-1c: the pace of the bots (B6) and B11. Then the linter, then AUD-2.
