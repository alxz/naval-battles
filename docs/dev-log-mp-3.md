# MP-3: the LAN host and the client mode (10 Dec 2026, `MP 3`)

Third step of the simple LAN multiplayer test (D107). A Node process holds the one world and a browser opened with `?join` plays as a captain of it. Solo and the arena are not changed.

## Pieces

- **`src/net/` (new, pure TypeScript, no Phaser):**
  - `protocol.ts`: the messages (client: `hello`, `cmd`, `ping`; host: `welcome`, `snap`, `pong`, `reject`) as JSON text; `commandProblem(command, shipId)`: a client may send only orders for his own ship (`setRudder setSails setElevation setAmmo fire jettison setRoute clearRoute prizeDecision board boardPlan boardParley boardAnswer boardLeave boardYield`); wind, LAN switch, `placeShip`, captains and bots are the host's; `cleanName`; limits (16 bytes of name, 16 KB per message).
  - `lanBattle.ts` `HostCore`: the world without any socket. `createLanWorld` repeats Solo's set-up (`createWorld`, `applySide`, classes, bot places, fog, `world.net`); `join` (the first captain gets ship 1, the next ones new sloops in a port of the side; a returning name gets his old ship back; `maxHumans` 4; a used name or a full host is refused), `leave`, `command` (checked, then queued), `step`, `snapshot`, `fullSnapshot`, `welcome`. Host duties: the bots are sailed as the Solo scene did (enemies hunt the first captain, friends the nearest enemy); a sunk captain gets a new sloop after `NET.respawnSeconds`; **the world stands still while nobody is on board**; the ship of a captain who left becomes a friendly bot and goes back to him when he returns by the same name.
  - `remoteSimulation.ts`: looks like a `Simulation` (`SimulationLike` in `sim/simulation.ts`: `world`, `tuning`, `queueCommand`, `update`, `takeEvents`, `pose`) but computes nothing. A snapshot replaces the world; ships are drawn on the line between their places in the two last snapshots (about one snapshot, 100 ms, late); events come with the snapshot; shots are extrapolated by the time since the snapshot; old or repeated snapshots are dropped; orders the host would refuse (wind slider, test switches) are not sent (counted).
  - `lanClient.ts`: the browser's WebSocket: `hello`, `welcome`, a ping every 2 s (round trip and the worst of the last minute), bytes received.
- **`host/lanHost.ts` + `vite.host.config.ts`, `npm run host`:** one Node process, `ws` on the same port as a small http server for `dist/` (the built game, `npm run build` first). `--port 4200 --seed N --side pirate|navy|renegade --bots N (0 = from the seed) --dist dist --dir host-logs`. The loop catches up with real time (up to 15 steps a turn), sends a snapshot every `NET.snapshotEverySteps` (3 = 10 a second) to everybody; a client with more than 2 MB waiting is skipped for that snapshot. `/log` shows the host log, `/status` a short JSON; the log file is written every minute and on exit. It prints the addresses to open.
- **`SeaScene` client mode (`?join` or `?join=address:port`, `&name=`; without a name the browser asks):** `sim` is the `RemoteSimulation`; the screen shows CONNECTING / THE HOST SAYS NO / NO CONNECTION until the world has come, then `joinLan` makes `myId` the ship the host gave. Every frame `followLan` points the camera at our ship, rebuilds the ship pictures when the host's list grew, shows CONNECTION LOST, and writes a `LAN: ping ...` line to the battle log every 30 s. In the client mode: no bot steering (the host does it), no restart / session save / pause by hiding the page, no local respawn (messages only), no LAN switch. `main.ts` starts straight in the sea with `?join`. The battle log calls our ship YOU and other captains by name (`setLogYou`, `who`).
- **Data:** `net.json` got `snapshotEverySteps` 3 and `maxHumans` 4. New dependency `ws` (+ `@types/ws`).

## Checked

- `net/lan.test.ts` (13): the command rule, names and messages; the host stands still without people; join / names / limit; orders only for the own ship (refused ones counted and logged); leave and return by name (friendly bot while away); respawn after 30 s; bot orders; `RemoteSimulation` shows the host world, sends orders as text, interpolates, turns the short way, drops a repeated snapshot.
- A real host (`node .host/lanHost.js`) with two scripted WebSocket clients: welcome, 35-40 snapshots in 6 s, ping answered, a foreign order / `setWind` / garbage refused and logged, a second `ANNA` refused, `/status`, `/log`, a path outside `dist` gives 404; the host keeps 30.0 steps a second.
- Headless Chrome (dev server, `?nosplash&join=127.0.0.1:4220&name=...`), a desktop and a phone (844 x 390) at once: both joined, ships 11, pictures 11, B's camera follows his own ship (index 10), A's full sails seen by B 2 s later, `setWind` from A not sent, A's reload gave him ship 1 back with his sails, no errors.
- 1150 tests. Two 90-min arenas, 30 bots (5150, 777): warnings 0, 68 / 76 wins, as in MP 2.

## Numbers (for MP-5)

- One step with 10 ships costs about 0.8 ms on the host. A snapshot of 11 ships is about 22 KB (about 17 KB with 7 ships): 10 a second is about 220 KB/s for each client. Good for a local network; if the logs of MP-5 show trouble, the next steps are binary ships and sending only the ships in view.

## Limits (first version)

- Everyone is on one team and one side (the host's `--side`). No boarding between two people yet (not forbidden by code: both teams are 0, so `board` of a friend is refused by the rules).
- The player's goal, the title screen, sides choice and the Tuning panel's world switches do nothing in a LAN game; no lobby (MP-4), no name check beyond a clean-up; a reload gives the ship back by name (anybody may use the name: no password).
- A phone held upright still shows the turn-device card, which stops that screen only (the sea goes on).
- The fog and the ship list are not filtered by what a captain sees: every client gets the whole world (the screen draws only what its captain sees, as in Solo; a cheater could read the rest).
