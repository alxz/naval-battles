# Idea (parked, D37): the simple multiplayer test and the order of work

**10 Dec: out of the parking lot as D107 (milestone MP in the plan). Developer: all humans on one side, Solo's world first. MP-1 (captains list) done: `dev-log-mp-1.md`.**

Written 10 Dec 2026 from the developer's questions. It adds to `world-ideas-lan-multiplayer-en.md` (the architecture, the host choices and the network optimisation are there). The multiplayer build starts in a NEW chat; this file is the briefing.

## The developer's order (10 Dec)
1. Fix the current errors first (the tests of UI 3, UI 4 ...).
2. Then a SIMPLE multiplayer (2-3 human testers at once on one local network).
3. After the simple multiplayer is tested successfully: decide O1 and build the Python backend (accounts, cloud saves, leaderboard).

## The first test: what it is
- **Mode:** one shared sea, every human on his own ship, bots around, no teams at first ("co-op against bots": the same world as Solo or the arena, with several human captains). Nobody boards a human ship in the first version (boarding between two humans needs a design of its own).
- **Testers' devices:** MacBook, iPhone, iPad, Windows PC. All are plain browser clients: no install.
- **Host:** one Node.js process on one computer of the LAN, best the Windows PC (or a Linux box at home), not the MacBook (it is needed for the iOS build). The host serves the game files and keeps a WebSocket. Clients open `http://192.168.x.x:port`.
- **Technology:** Node + the same `sim/` code (it has no Phaser and no `Math.random`), WebSocket (`ws`), the host rules and clients draw (host-authoritative, not lockstep: Chrome and Safari may differ in the last digits of `Math.sin`). Snapshots 10-15 Hz, the client interpolates (the interpolation already exists), shots as events (no balls on the wire), the full JSON only at joining. Details and the numbers: `world-ideas-lan-multiplayer-en.md`.
- **Order of small steps:**
  1. A list of human captains instead of `PLAYER_ID` / `world.playerId` (take a `shipId` everywhere); a test with two scripted clients and no network.
  2. Windows that stop the world (boarding screen, plunder window, console, pause, time x2/x4) get timers and a default answer; time scale is the host's, one speed for all (x1).
  3. The Node host, snapshots, events; `SeaScene` gets a client mode (no local `Simulation`).
  4. Lobby: name, START, 2-4 players; one battle = one session; disconnect and return with a token.
  5. A test round with 2-3 testers; a log per client and a log of the host (same format as the arena log) so findings can be read as now.

## Points to decide in the new chat
- What the clock does: one speed x1 for everybody (recommended); no pause while humans sail.
- The goal of a round: a shared goal (sink N, earn gold) or each captain's own score.
- A human who is sunk: a new ship in a port of his side (as in Solo, `view/respawn.ts`) after a delay.
- Does a human see another human by the same sight rules (yes, same perception).
- Friendly fire between humans: off for the first test.
- What goes to the host log: connections, commands rejected, ping per client.

## Not now
WebRTC / a host in a browser, an internet server, accounts, cloud saves, a leaderboard (all after the simple test and O1).
