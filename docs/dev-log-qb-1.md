# QB-1: quest board rotation, job counter, goal fix, night light, lightning (21 Dec 2026)

**Your test:** log `naval-battle-log-2026-12-21-2033.txt` (goal EARN 2500 GOLD, two spy jobs, the card said 1854), plus four wishes: the autopilot must stop at the last point, lanterns must light the sea at night, lightning in storms, and the start of the quest board 2.

## Log analysis
- Goal line `EARN 2500 GOLD 0/2500`. Counted income: capture 122 + prize sold 900 + treasure 744 + wreckage 29 + 59 = **1854**.
- Not counted by `goldOfEvent` (sim/goals.ts): `contractDone` (spy 570 + valuables 1200) and `dutchmanSunk` (396). That is the 3890 you earned. **Fix:** `goldOfEvent` now counts `contractDone`, `dutchmanSunk`, `ghostDestroyed`, `krakenSlain`, `convoyReward` (own ship), `bounty` (`byShipId` is you) and a won `villageStormed`.
- The spy job was advertised TO PORT ROYAL FOR 1470 and paid **570**: the old rule paid `min(pay, treasury of the giving port at landing)` and San Juan had spent its gold. **Fix:** escrow. `acceptContract` refuses with `poor` if the treasury is below the pay, otherwise takes the pay out of the port treasury at once (`Contract.escrow`); `stepContracts` pays it in full; abandon, loss or late returns it (`refund`).

## Quest board (first step of QB)
- Offers change every `SLOT_SECONDS = 720` (a game day, was 600).
- A done job (key `from|kind|to`) is not offered again for `COOLDOWN_SLOTS = 3` days, then returns with pay 85-125% of the road price (hash of the slot, rounded to 10).
- `world.jobBook`: `done` per ship and `taken` per key. The BOARD tab shows **Jobs you have done**; the done message ends with `(JOB n DONE)`.

## Autopilot
At the last point of a route the helmsman puts the rudder amidships and sets sails 0 (`sim/autopilot.ts`, commands with `auto`). Chart (M) routes and CTRL routes both end this way; a `course` route (phone tap) never ends.

## Night and storms (scenes only)
- `NightView`: bow and stern lanterns (spots with |f| >= 0.5) draw five additive warm circles of radius about one hull length; with the lanterns out your own darkness is stronger (veil x1.35, up to 0.8).
- `WeatherView.lightning`: for 'squall' and 'rain' cells of strength >= 0.75, slots of 7 s, 55% of slots strike, the bolt stands at the cell centre, double pulse over 0.5 s, screen flash `0.12 + 0.5 x nearness`, weaker by day. All from `world.tick`, so no random call. The old night-only flash is gone.

## Checks
`npm test` 1627 tests (new `sim/qb1.test.ts`: stop at the last point, goal counting; `contracts.test.ts`: escrow, refund, cooldown, pay variety), `tsc`, 4 builds, arenas seeds 5150 and 777 (90 min) warnings 0, headless Chrome PC 1280x720 and phone 844x390: lit and unlit night, a bolt and flash in a squall, no page errors.

## Limits / parked
- Next steps need your go-ahead: QB-2 spies (to a foreign port, counted only at its central circle, some at night; to a pirate village), QB-3 hunt a named ship (CHASE fits), QB-4 epics after 5 jobs (map delivery with all pirates hunting you; kraken beak needs a trophy item).
- Bots still take no jobs. The Mac and phone check of the lantern glow is yours.
