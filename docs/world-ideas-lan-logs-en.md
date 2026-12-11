> DONE in MP-9 (11 Dec): points 1-4 are built (`host/clientLogs.ts`, `/logs`, the LAN menu). "Later" stays parked.

# Idea: collect the logs of a LAN test the easy way (10 Dec 2026, parked, D37)

Developer's wish (10 Dec): a simpler way to get the logs of the host AND of all clients, for example a separate button, or let the client who started the session (the lobby leader) take the host's logs. He tests on 2 PCs + 1 iPhone, where saving a log on each device by hand is slow (an iPhone has no easy file access).

## Small first version (proposal)

1. **Clients send their log to the host by themselves.** Every 60 s (and when the page is hidden or closed) a LAN client posts its battle log text to the host: `POST /clientlog?name=ANNA` (HTTP, body up to a few MB; the WebSocket limit of 16 KB stays as it is). The host keeps the newest text per name and writes it to `host-logs/<session>/client-ANNA.txt`. Nothing for the player to press.
2. **One page on the host: `/logs`.** Lists the host log and every client log with their size and age, a link to each, and one link **"download all"** (a zip, or one text file with all of them, separated by header lines). Open it from any device in the network: `http://192.168.0.208:4200/logs`. An iPhone opens it in Safari and can share / save the text.
3. **A button in the game for the leader:** in the pause window of a LAN client, `LOGS` opens `/logs` in a new tab (every captain may see it; no secrets in a LAN test). Another small button `SEND LOG NOW` for a client that wants to push its log at once.
4. The host log and the client logs get the same session stamp (the seed and the start time) so that the files of one test stay together.

## Later

- Merge host and client lines on one time line (the host `STATUS`, the client `LAN: ping`, the `SUNK` / `TIME UP` lines) in one file for reading.
- Delete logs older than N days; a size cap.
- With the Python backend (O1) the logs go to the server's database (`world-ideas-battle-stats-en.md`).

## Why not now

MP-5b (the developer's test round) is running; a new feature does not enter a started step (D37). It is small (about one step: `host/lanHost.ts` two routes, `lanClient` a timer, one button in the pause window) and can be the next step after the test logs are read.
