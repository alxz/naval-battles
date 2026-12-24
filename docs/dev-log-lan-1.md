# LAN-1: the town on LAN, and convoys at LAN speed (23 Dec 2026)

On top of AUD-1c. The save format is unchanged. The LAN protocol has new optional fields: which jobs a port cannot pay now, and who was faster.

## The town on LAN
- **Why the board was empty.** The host hides the ports' money from the players, so the page saw 0 gold. A port with 0 gold offers no jobs, so on LAN the board was always empty. Now the host sends the numbers of the jobs a port cannot pay (`noWork`), without the sums.
- **Jobs.** Several captains may take the same job. The port sets the pay aside once. The first one is paid; for the others the job closes with a message: "BEN DID THE JOB FIRST: NO PAY FOR YOU".
- **The race is shown.** The board marks such a job `(RACE: BEN)`, and your own job has a row "IN THE RACE".
- **Hunts.** The winner is the captain who sank or took the target himself. If somebody else on your side did it, the captain who took the job first is paid.
- **Rumours.** Everybody who pays the same teller on the same day hears the same story: the same target, the same X on the chart. The first to dig up the chest or take the target wins; the others read "... WAS FASTER".

## Convoys
Measured in 12 games of 45 minutes, 26 bots, LAN speed x1.5. Your ship lies out of the way.

| | before | after |
|---|---|---|
| Speed of guard / merchant, m/s | 12.6 / 8.5 | 12.8 / 8.5 |
| Guard within 700 m of the merchant, share of time | 63 % | 64 % |
| Guard beyond 2.5 km | 6 % | 9 % |
| Merchants of a convoy together (within 700 m) | 65 % | 83 % |
| Rewards to guards for a convoy brought home | 56 | 59 |
| Convoy ships lost | 26 | 23 |
| Sunk / captured in all | 127 / 210 | 155 / 217 |
| Collisions | 930 | 702 |

- **Merchants are not faster than their guard.** AUD-1c did not harm the convoys: it was the same 63 % before it (4 games).
- **One error found and fixed.** At LAN speed a fast guard saw the shore 250 m ahead. In a strait 200 m wide she turned round and ran back down the wind for 10 minutes and more, while the slow merchant sailed through. Now a guard eases her sails in narrow water and passes the strait in 3 minutes.
- **The overall closeness of the guard hardly changed.** Straits are rare. The difference between 6 % and 9 %, and between the losses, is within the spread from game to game.
- **Why a guard is far away** (two games looked at closely, with a near variant of the fix): 41 % of that time she is damaged and goes for repair or falls behind, 21 % she is still on her way after being hired, 15 % she fights, 23 % she is sound and catching up.

The fix works only from the speed factor `fastSeaScale` 1.3 on, which means LAN. At x1 it cut the number of voyages in the arena by about a quarter, so Solo and the arena are untouched.

## Checked
- 1838 tests (new `net/lanTown.test.ts`, `sim/lanConvoy.test.ts`), `tsc`, all builds.
- Arenas of 90 minutes, warnings 0. The play is the same as in AUD-1c line by line; only the fingerprint of `bots.json` in the header changed. New baseline: 5150 `cf3cc29613dfe322`, 777 `8595713b69fec875`.
- Chrome, a real host, two captains (1280x720 and 844x390): both took the same job, BEN did it and got 1450 gold, ANNA got the message and no pay. Both bought the same rumour and got the same chart. No errors. I moved the ship to the pier with a service command.

## What to tune
`data/bots.json`: `narrowMinMps` 7 (the slowest speed in a strait), `beatRoomSeconds` 8 (more = slower near the shore), `fastSeaScale` 1.3.

## Limits
- The races for a chest and for a hunt were checked by tests only.
- Not checked on real devices.
- In Solo and in the arena a guard may still turn round in a very narrow strait.

## A question for later
Should a merchant wait for a guard who fell behind? Convoys would be tighter but slower, and easier for pirates.
