# MP-5: review of the LAN code and the holes it showed (10 Dec 2026, `MP 5`)

A careful read of everything MP-1 .. MP-4 added (host, lobby, client, snapshot buffer, lobby panel, scene glue), looking for what breaks when a real person uses it: a reload, a phone that sleeps, a Wi-Fi that drops, a host that is restarted, a bad address. No game rules changed (`sim/` is untouched, only a type-free helper in `net/`).

## Found and fixed

| # | What was wrong | Why it matters | Fix |
|---|---|---|---|
| 1 | The same name on a new connection was refused ("the name X is in use") while the old connection was still there. A reloaded page, or a phone that slept (the host does not see a dead socket for minutes), could not get back. After NEW SEA the reloading pages raced their own old lobby entries. | The test in a room is all reloads and sleeping phones | The same name = the same person: the old connection is dropped and the newcomer takes its place (its ship in a running game, its place in the queue in the lobby): `HostCore.idByName`, `Lobby.idOf` / `takeOver`, `dropConnection` in `lanHost.ts` |
| 2 | A TRY AGAIN, or any second `connect`, kept the old snapshots: the new host's ticks were lower, so every new snapshot was thrown away as "old" for ever (the screen froze on the first world). Late events of the old socket could also change the new state. | Any retry after a lost line or a restarted host | `RemoteSimulation.reset()` at every `connect`; the socket handlers ignore a socket that is not the current one |
| 3 | A dead socket (a sleeping phone, a dropped Wi-Fi) stayed for minutes with a ship that nobody steered, still counted as a captain (the first captain is the one the enemies hunt). | The enemies hunt a ghost; the name stays used | A heartbeat on the host: a ping to every socket every 10 s, one that did not answer in the round is cut (10-20 s); the ship then goes on as a friendly bot |
| 4 | When the line dropped in a running game the screen said "CONNECTION TO THE HOST LOST" for ever. | You had to reload by hand | Every 3 s the client asks the host's `/status`; when it answers the page loads again and connects by itself with the same name (it gets its ship back, or the lobby if the host began a new sea) |
| 5 | `GET /%zz` (a broken %-escape) threw in the host's request handler and stopped the whole host. A bad message could do the same. | One stray request ends the test for everybody | `decodeURIComponent` guarded (400); the message handler is in try / catch and writes `ERROR in a message ...`; an unexpected error writes `HOST CRASHED` with the stack into the log file before the host stops |
| 6 | The NEW SEA button and the reconnect asked the host from a page served by another address (`?join=address:port` with the dev server): the browser refuses an answer without a CORS header. | The dev-server way of testing | `/status` and `/new` answer with `access-control-allow-origin: *` |
| 7 | An old refusal text ("only ANNA may start") stayed under the lobby list for ever. | Cosmetic | The reason is cleared with the next `lobby` message |

## Checked

- 1164 tests (3 new: reset after a new host, `idByName`, lobby `takeOver`), `tsc` clean (client and host), `npm run build`, `npm run build:test`, host bundle rebuilt.
- Real host and scripted clients (port 4241): ANNA comes twice in the lobby -> the second takes her place (still the leader), START gives ANNA ship 1 and BOB ship 11, a third ANNA in the running game gets ship 1 again and the second one is dropped (`DROPPED: #3: ANNA came again`); `GET /%zz` answers 400; `/status` still answers.
- Headless Chrome against the dev server and a real host (`?join=127.0.0.1:4242&name=ANNA`): lobby -> START -> sailing; the host is killed: status `closed` within 2.5 s, "TRYING AGAIN" note; the host comes back: the page loads again by itself and shows the lobby (the new host has not begun) with the name already in; START: sailing again.
- Arena 90 min (seed 5150): see the numbers in the summary below.

## Still open (not fixed here)

- The NEW SEA button lives only in the lobby panel: a game that is running is restarted by `curl -X POST http://<host>:4200/new` (or from a second page that is still in the lobby). An in-game place for it (the pause window) is a small step for later.
- A name has no password: anybody who types ANNA takes ANNA's ship (a LAN test, listed as a limit).
- No IPv6 and no `wss` (an https page cannot talk to the plain `ws` host): the host is for a local network.
- A page in a background tab on an iPhone may not answer the heartbeat and is cut after 10-20 s; it comes back by itself when the page is shown again.
- F3 (the slow first minute after a host start) is still only watched.
