# MP-8: snapshots as patches, 30 a second, no more freezing on a late packet, the full splash in the lobby (10 Dec 2026, `MP 8`)

Reason: the developer's third LAN test of 10 Dec (logs 2325 Firefox PC, 2325 (1) Chrome PC, 2310 MacBook Pro 2015): "x1.5 is better; the ships still move a little jerkily; think about less traffic and less dependence of the client on the exchange"; and "why not the same splash with the name of the game as in Solo?".

## What the logs say (3 devices, seed 988235, England / Spain, 10-12 minutes each)

- The network is healthy: ping 3-35 ms (worst of a minute up to 368 ms once on a PC and 217 ms on the MacBook), 0 stale, 0 orders not sent, clock reset 0 times, no stall in the first 30 s (F3 is better: the warm-up of MP 8 is not in these logs yet).
- Frames: 60 a second on all three devices, worst frame 17-40 ms, 0 slower than 50 ms, **except Firefox for about 90 s (1:01-1:02:42: 51, 32, 32, 33 frames a second)**, while the second PC window was open and in front (the browser slows a window that is not in front). Written down as F8.
- The picture ran 102-200 ms behind the host and the number moved between 102 and 193 ms inside one test: the delay of the picture followed the unevenness of the arrivals directly. A delay that jumps by a step moves every ship by a step in one frame. **That is a plausible cause of the "jerks"; the logs cannot prove it.** So the new log line counts the frames that had to be drawn past the newest snapshot (see below), and the next test will show it in numbers.
- A snapshot weighed 10.7-12.2 KB, 15 a second: about 165 KB/s to every device. Not a limit on a LAN, but every packet is a chance to wait on the Wi-Fi.

## What changed

1. **Patches instead of the whole world** (`net/delta.ts`, new; `HostCore.snapshot`, `RemoteSimulation.receive`). Between two snapshots almost nothing changes (names, classes, nations, cargo...); what moves is a few numbers of every ship. The host keeps the world it sent last (rounded, without the fog) and sends only the difference: `{ tick, from, delta, events }`. The browser lays the patch over its own copy of the host's world (the screen gets a copy, so nothing the screen does can spoil the base). A whole world (a "key snapshot", with the fog banks) goes first, every `keyEverySeconds` = 5 s, and for everybody whenever a captain joins or a browser asks (`resync`). A patch names the snapshot it follows (`from`); if that is not the snapshot the browser has (a slow-client skip, a lost packet), the browser asks for a whole world and waits for it. A TCP line keeps the order and loses nothing, so a patch normally always fits. Measured (real host, 14 bots, 2 captains, 120 s): **a patch 1.5-1.7 KB instead of 11 KB; 28 KB/s at 15 snapshots a second (was 165), 47 KB/s at 30 a second**; the host spends 0.27-0.40 ms on a snapshot.
2. **30 snapshots a second** (`net.json snapshotEverySteps` 2 -> 1; host option `--snap 2` returns to 15). With patches 30 a second is cheaper than 15 a second of whole worlds. The delay of the picture is one gap + one step + the margin: about 33 ms less. The browser takes the gap from the `welcome`.
3. **A late snapshot no longer freezes the ships** (dead reckoning). When the picture catches up with the newest snapshot, the ships go on along the way of the last two snapshots for at most `extrapolateMaxSteps` = 4 steps (133 ms), then stand still. A ship that moved more than 60 m between two snapshots (a new sloop in a port) is not drawn sliding there.
4. **The picture delay changes slowly**: at most one step of delay per second up and 0.3 down (3% and 1% of the clock speed, nobody sees it), instead of jumping with the estimate of the unevenness. The window of arrivals is two seconds whatever the rate.
5. **The log line counts the late frames**: `late snapshots: A of B frames drawn ahead of the newest snapshot, C of them standing still, D whole worlds asked for in all` (counted per 30 s). If A is small, the jerks are not from the network.
6. **F3: the host warms up** (`warmUpHost`): a throw-away world sails 12 s (steps, key and patch snapshots) before the host listens, so node has compiled the hot code before the first START. The host log says `warm-up: N ms`. A test checks that the real game after it is exactly the game without it.
7. **The LAN lobby shows the full splash with the name of the game** (`TitleScene` `lan` mode now keeps the title lines and the subtitle); the lobby panel stands below the name (`LobbyPanel.setTopFraction`, tighter on a low screen); the name line inside the panel is gone. Checked at 1100 x 640 and at 844 x 390 (scale 2): the name, the sea, the panel with the name box / SIDE / START / NEW SEA all fit.

## Decided on the way (small)

- No compression on the wire (D108 measured: a little more unevenness); patches make it unnecessary.
- The browser's own copy of the base is cloned (a JSON copy; `structuredClone` needs iOS 15.4) for the screen at every snapshot (0.1 ms): the old scenes may keep references or write to the world without breaking the chain.
- `fogEverySnapshots` became `keyEverySeconds` (5 s) because the number of snapshots a second is now an option.
- The client asks for a whole world only once per break (`waitingKey`): it ignores patches until the whole world comes (about 33-66 ms).

## Checked

1187 tests (new: `delta.test.ts` 6, `lanDelta.test.ts` 13: the patch chain equals the host world through 20 s at 15 and 30 a second, key / patch rhythm and size, a missed patch -> one `resync` -> a whole world -> patches go on, a late joiner, dead reckoning and the standing still, teleport, the slow delay, the warm-up changes nothing; the old jitter test now keeps the TCP order), `tsc` (client and host), `npm run build`, `npm run build:test`; real host + headless Chrome (phone 844 x 390): lobby -> START -> 30 snapshots a second, 31 KB/s, 0 resyncs. Arena 90 min seed 5150 (the rules are untouched): see the reply.

## Not done (parked, see `world-ideas-lan-prediction-en.md`)

The own ship is still drawn 70-130 ms behind the host (the picture buffer): the real cure is to sail the own ship on the browser by the same rules and correct it by the host (client-side prediction). It needs the helm commands numbered and the collisions reconciled, so it is a step of its own and only if the new counters show that the rest is fine.
