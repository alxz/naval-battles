# MP-4: the lobby, names of captains, smooth picture and a smaller snapshot (10 Dec 2026, `MP 4`)

Fourth step of the simple LAN multiplayer test (D107), with the answers to the developer's first LAN test (two browsers on one PC against the host on Brainbox, logs `naval-battle-log-2026-12-10-1835` and `-1839`) and one new decision, D108. Solo and the arena are not changed.

## What the logs said

- The network was fine: ping 3-10 ms (worst 34 ms, once 629 ms in the first minute), 0 stale snapshots, 0 orders not sent. 300 snapshots per 30 s = 10 a second, 32 KB each (about 320 KB/s).
- So the jerky picture was not the network. The cause is in `RemoteSimulation` (MP-3): a ship went from "where the last snapshot found it" to the new snapshot over the average gap. A snapshot that came early made the ship jump to the old target, a late one made it stand still. Measured with a model (a ship at 10 m/s, snapshots delayed by 0-60 ms at random, 60 fps): the old way gave steps from 0.000 m (standing) to 0.708 m (four times the normal 0.167 m) per frame; the new way keeps every step between 0.151 and 0.173 m.
- Two heavy browsers (Chrome and Firefox) on one PC also share one CPU; the next logs will tell (the LAN line now writes frame times, see below).

## Research (short)

- Snapshot interpolation (Gaffer On Games, Valve, Unity Netcode): keep the last snapshots and draw the world a little in the past, so that two snapshots around the drawing time nearly always exist; the delay is one snapshot gap plus a margin for jitter; with 10 snapshots a second the minimum delay is 100 ms. Our linear interpolation is the standard first choice.
- Compression of snapshots (Gaffer On Games, "Snapshot Compression"): quantise the numbers, then send only what changed against a baseline (delta). Delta needs acknowledgements and baselines per client: too much for a LAN test; kept for later.
- `ws` `permessage-deflate`: supported, but the library itself warns about memory and speed costs and advises to test with a real load. Measured here: 14.0 KB -> 2.9 KB (4.8 times) for 0.18 ms of CPU a message, but the gaps between snapshots became a little more uneven (sd 29 against 20 ms) and the first one came late. A LAN has bandwidth to spare, so it is OFF by default: `npm run host -- --deflate` turns it on for a slow link.

## Pieces

- **`net/remoteSimulation.ts` rewritten (D108):** the screen keeps the last 12 snapshots with their host tick and draws the sea at a render tick `clock * 30 + offset - delay`: `offset` is the best (earliest) arrival of the last 30 snapshots, followed slowly (0.1 per snapshot); `delay` = one snapshot gap + 1 step + twice the measured unevenness (at most +9 steps); with nothing newer the ship holds still; after a pause of 1.5 s (a sleeping tab) the clock starts again (`resets`). `pose(i)` interpolates between the two snapshots around the render tick. Normal delay about 137 ms. Shots are still drawn from the newest snapshot (the shot starts 1-2 m ahead of a ship: not visible).
- **Slim snapshot (D108, `net/lanBattle.ts` `slimWorld`, `roundNumbers`):** the host sends a copy of the world without what only the host reads: the route, progress and plan memory of the bots (17 fields, checked against `scenes/` and `view/`), the sight lists of ships that nobody sails (the screen needs only its own), the fog banks except every `fogEverySnapshots` = 50th snapshot (5 s; between them the client drifts them with `stepFog`, the same rule); numbers with 3 decimals. 13 bots and 2 captains: 47.8 KB -> 14.0 KB (-71%), about 140 KB/s per client; the join snapshot (with fog) 18.3 KB. Building it costs 0.18 ms. Side effect: the client's SIGHTED lines for bot-against-bot pairs still come from the events; only the `sight` statistics of the log count the captains alone.
- **Lobby (MP-4):**
  - `net/lobby.ts` `Lobby`: the people who wait with their names (unique, at most `NET.maxHumans` 4), the first one is the leader, the lead passes on when he goes; `takeAll` at the start.
  - Protocol: client `start`; host `lobby {players, leader, you, max, seed, side}`.
  - `host/lanHost.ts`: a person who says `hello` waits in the lobby until the leader sends `start`; then everybody gets a ship (`HostCore.join`), the `welcome` and the whole world. A game already running (`begun`) takes new people at once (also a captain who left, by name). `POST /new` (the NEW SEA button, or `curl -X POST http://host:4200/new`) makes a new `HostCore` with a new seed and sends everybody back to the lobby. `/status` shows `phase`, `lobby`, `seed`, `wireKB`; the STATUS line of the log has the wire KB and the phase. Host option `--deflate` (off).
  - `net/lanClient.ts`: statuses `idle / connecting / lobby / joined / rejected / closed`; `connect(url, name)` and `start()`.
  - `view/lobbyView.ts` (pure, 3 tests): what the panel says (name box and JOIN, CONNECTING, THE HOST SAYS NO + TRY AGAIN, the roster with `*` for the leader and `(YOU)`, START only for the leader, WAITING FOR <LEADER> TO START). `scenes/LobbyPanel.ts`: the panel is HTML over the canvas (a real input box brings up the keyboard on an iPhone / iPad; keys typed there do not reach the game). The name is kept in the browser (`localStorage`), `?name=` joins at once, `?join` alone shows the box.
  - `SeaScene`: `?join[=address:port]` makes the `LanClient` and the panel; the world comes after START. When the host starts a new sea, a joined client reloads the page and connects by itself (`sessionStorage`).
- **MP 3b, names:** a person's name in yellow over his ship (from the silhouette level on, not over your own ship, `WANTED: NAME` in red when he is an offender), in the foes list instead of `SHIP n`, and the help window (H) gets `CAPTAINS 2: ANNA (you), BOB` and a `LAN:` line (ping, picture delay, bytes a snapshot).
- **Log:** the `LAN: ping` line (every 30 s) now adds bytes a snapshot, the picture delay, clock resets, frames a second, the worst frame and the count of frames slower than 50 ms. `SUNK` lines name another person (`killer: captain BOB`, `loser: captain BOB`) instead of `player`.
- **Data:** `net.json`: `fogEverySnapshots` 50, `interpolationExtraSteps` 1, `interpolationMaxExtraSteps` 9.

## Checked

- 1161 tests (`net/lan.test.ts` 16, `net/lobby.test.ts` 5, `view/lobbyView.test.ts` 3): smooth pace at 0 and 60 ms of jitter, the fog carried and drifted, the clock reset after a break, a slim world (no `route` / `plan` / `progress`, sight only of captains, fog only now and then, 3 decimals), the shortest turn, the lobby rules.
- A real host with scripted clients: ANNA and BOB in the lobby, BOB's `start` refused (`only ANNA may start`), a second ANNA refused, START gives ships 1 and 11 and the world, CARL joins the running game at once (ship 12), `/status` says `running` and the wire bytes, `POST /new` sends all three back to the lobby with a new seed.
- Headless Chrome (dev server + host): two pages, both lobbies with the roster `* ANNA (YOU) | BOB`, only the leader sees START, both on board after START (20 ships, `captains: ANNA, BOB`, own ships 1 and 20). One page alone: 898 frames in 15 s (60 a second), longest frame 33 ms, a frame with a new snapshot as fast as any other (median 16.7 ms), picture delay 137 ms, 0 resets, 0 stale. (Software rendering; the real devices decide.)
- Host: 12 KB a snapshot, slowest loop 14-18 ms, 0 skipped clients in a 4 minute run with 21 ships.
- Arena 90 min (30 bots, seed 5150): warnings 0 (the simulation is not changed: only a type and the data file).

## How to test (MP-5 starts from here)

1. On Brainbox: `bash scripts/run-linux.sh update`, then `bash scripts/run-linux.sh host` (builds, then serves; add `--deflate` only to try the compression).
2. On each device open `http://192.168.0.208:4200/?join`, type a name, JOIN. The first one is the leader and presses START; the others wait in the list. A late captain just joins.
3. Look: the other captain's ship moves evenly, his name is yellow above it, `H` lists the captains. Press `L` (log) and read the `LAN: ping ...` line: `picture ... ms behind`, `frames ... a second`, `slower than 50 ms`.
4. NEW SEA button (two taps) in the lobby panel or `curl -X POST http://192.168.0.208:4200/new`: everybody goes back to the lobby.

## Limits

- One team and one side for all captains (`--side`); no password on a name; a reload or a new tab with the same name takes his ship back.
- The lobby panel is shown only before the game; the NEW SEA button is in it, so a running game is restarted by `curl` or by another device that opens the panel (a page that has already joined has no panel).
- Binary snapshots, sending only the ships in view and delta against a baseline are the next steps if the logs of MP-5 ask for them.
