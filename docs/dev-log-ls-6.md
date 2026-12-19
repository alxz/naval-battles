# LS-6: the quest board (18 Dec 2026, `LS-6`)

First version of the contracts of the plan (D20), in the port card.

## What it is
- New tab **BOARD** in the port card (only for a captain with a ship, not for the arena's watcher). Three offers a port, new ones every 10 game minutes, drawn from the slot number (`sim/contracts.ts` `offersAt`: no state of its own, the same slot gives the same offers; no two the same).
- Kinds (first version, all carry jobs between two ports of the same owner and kind): **valuables**, **a spy**, **a VIP**. Pay by the way: 9 / 11 / 14 gold per 100 m (floor 80). A VIP has a time limit: the way at a mean 5 m/s plus a quarter, at least 10 minutes.
- Pay comes from the treasury of the port that gave the job (E2-1) and is paid when you land the load in the destination port's safe water (not as an offender). A port whose treasury is under 1.2 times the pay does not offer the job: a poor port offers less.
- **TAKE 1..3** (enabled only when you lie in that port's safe water and have no job), **ABANDON**. One job a ship. The job is lost with the ship, when a VIP waits too long, or when you give it up.
- Messages JOB / JOB DONE / JOB LOST and `CONTRACT:` lines in the log. LAN: the commands `acceptContract` / `abandonContract` go through the host; every captain has his own job (`world.contracts`).

## Code
`sim/contracts.ts` (`offersAt`, `acceptContract`, `abandonContract`, `stepContracts`, `vipMinutes`), types `Contract` / `ContractOffer` and events in `sim/types.ts`, `stepContracts` in `sim/step.ts`, `view/portCard.ts` (tab + `boardActions`), `scenes/PortCard.ts` (buttons, hook `act`), `SeaScene.boardAct`. 7 tests in `sim/contracts.test.ts`.
The Solo carry goals of LS-5c now also give a VIP time by the way.

## Parked
Escort, hunt a named outlaw, salvage a wreck, rescue, buy a map as board kinds; a chart mark of the destination; job lines on the HUD (the BOARD tab shows the job and its time left); bots do not take jobs; reputation.

## Checks
1546 tests, builds, two 90-minute arenas (5150 / 777).
