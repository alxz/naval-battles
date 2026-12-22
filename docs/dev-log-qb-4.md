# QB-2, QB-3, QB-4: spies, hunts and epics on the quest board (21 Dec 2026)

One delivery for the three steps you asked for after HC-6. All in `sim/contracts.ts`; the board is still drawn from the slot (a game day, QB-1) and the pay is held back from the giving port at accept.

## QB-2: spies
- **AGENT** (`agent`): a spy to a port of **another nation** (not a haven, from a port that is not a haven). He counts only **inside 70 m of the port centre** (`AGENT_CENTRE_M`), not in the safe water; the shore guns of an enemy port are the danger. 4 in 10 are **night jobs**: by day at the centre the contact waits (`contractWait`, the message appears once), the pay counts when the light is below 0.45. Pay: 16 gold / 100 m, +25% at night.
- **SCOUT** (`scout`): a spy to a **pirate village** (owner `pirates`, only in worlds with villages: Solo and LAN). He counts at the pier (`landRadiusM` 150 m) at 3 m/s or slower. 13 gold / 100 m.
- A kind with nobody to go to (no foreign port, no village, no outlaw) becomes a carry job, so the old boards look as before. Havens offer only the old three.

## QB-3: hunt
- `hunt`: a nation port names one **outlaw ship afloat** (pirate or renegade, not a prize; `huntName`: CLASS NO. id). Pay 15% of her class value. She is **sunk by you or a friend** (the `sunk` event of the step) or **taken** (her team becomes yours): done; sunk by somebody else or gone: `contractFailed 'gone'`, the pay goes back to the port. The accept message says where she was (`whereWords`). CHASE (HC-5) closes in on her.

## QB-4: epics (after five jobs)
- A fourth offer (index 3, about one slot in three) for a ship with `EPIC_AFTER_JOBS = 5` done jobs; `offersAt(world, port, ports, viewerJobs)`.
- **THE PIRATES MAP** (`epicMap`, 2200-3000 gold, 45 min): stage `fetch`: lie slowly at a pirate village pier; the map is yours and **the Dutchman's hunt starts** (`startCurse(world, id, 'map')`: every pirate and renegade at sea hunts you for 15 min; its own card text). Stage `deliver`: back in the safe water of the giving port: the pay and a **treasure map** (`giveMap`).
- **THE KRAKEN BEAK** (`epicBeak`, 1800-2600 gold, 60 min): stage `fetch`: when you are in the far north (`inKrakenWater`) and none lives, the kraken is called near you (`summonKraken`: the usual place rules, else open water 1100 m off); a share in her death (`krakenSlain` for you) gives the beak; if she dives unslain she is called again. Stage `deliver` as above.
- `contractStage` event: "YOU HAVE THE MAP / THE BEAK IS YOURS: BRING IT TO ..." as a short message; the job line of the GOALS scroll tells the stage.
- Epics are also off the board for 3 days after one is done; none offered by havens or in the arena (no villages: only the beak).

## UI
Port card BOARD: `HUNT THE OUTLAW: BRIGANTINE NO. 5`, `AN AGENT ABROAD TO TORTUGA (night only, at the centre)`, `A SCOUT TO CUBA NORTH WEST`, `EPIC: THE KRAKEN BEAK`; your job rows show the stage. Messages and the job line name the goal; the failure text for a lost hunt.

## Checks
1646 tests (contracts.test.ts: 24, on its own little map for the owners; agent circle and night wait, scout pier and speed, hunt sunk / prize / somebody else, epics before and after five jobs, the map and the curse, the beak and the kraken), tsc, 4 builds, arenas 5150 and 777 (90 min), headless Chrome PC 1280x720 and phone 844x390: the board with a hunt, an agent, a scout, a spy and an epic; no page errors.

## Limits / parked
- No marker of the village or the hunted ship on the chart yet (the job line and the message name them; CHASE for ships). A map pin per job is the next small step.
- Bots take no jobs. The pirate-captain side gets only the three old kinds at havens. The curse hunters are renegades only when you sail as a pirate (parked since LS-7).
- Not tried on a real phone or in LAN with two clients.
