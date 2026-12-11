# MP-9: the logs of every device on one page, a LAN menu with NEW SEA (11 Dec 2026, `MP 9`)

Reason: the developer's wish of 10 Dec (`world-ideas-lan-logs-en.md`): "an easier way to get the logs of the host AND of all clients" (an iPhone has no easy file access). The 11 Dec test (PC + iPhone + Android, PC log 0952) was fine: ping 3-17 ms, 60 frames a second, late snapshots 0-9 of 1800 frames, 0 whole worlds asked for, about 25 KB/s per device, "a bit better".

## What the log 0952 says

- Network and frames healthy; the new counters show that late snapshots are not the cause of the remaining jerks (0 of 1800 most minutes).
- The picture delay still wanders between 68 and 106 ms (about 25 ms either way within a minute): a slow drift, not a jump, but it moves every ship at once. Not changed in this step; if the feeling of jerks stays, the next thing to try is a fixed delay with a dead zone (parked, see below).
- The logs of the phones were not at hand: this is exactly what MP-9 fixes.

## What changed

1. **Clients post their log** (`LanClient.sendLog`): `POST /clientlog?name=NAME`, plain text up to 4 MB, every 60 s, when the page is hidden or closed, and by a button. Plain HTTP beside the WebSocket.
2. **The host keeps them** (`host/clientLogs.ts`, plain Node code with a test): the newest text per name, also written to `<dir>/session-<stamp>/client-NAME.txt`. Names are cleaned (letters, digits, space, . _ -).
3. **Pages of the host:** `/logs` (list with size and age, readable on a phone), `/logs/host`, `/logs/client/NAME`, `/logs/all` (host and all clients in one text file with header lines).
4. **A LAN menu** (`scenes/LanTools.ts`, HTML overlay): one small `LAN` button at the bottom edge in the middle (the corners hold the ship panel and the steering); it opens LOGS (opens `/logs`), SEND MY LOG NOW, NEW SEA (second tap within 3 s). F5 is fixed by it.

## Checks

- A unit test for the host side (`host/clientLogs.test.ts`): names, newest text wins, files, all pages, a broken %-escape, markup in a name.
- A real host and headless Chrome at 844 x 390: the menu fits between the steering pads, SEND MY LOG NOW gives `LOG SENT`, the text is at `/logs/client/ANNA`; 0 resyncs.
- Arena 90 min seed 5150: no `sim/` change, one arena.

## Not done / parked

- F6 (own haven shore guns): a `sim/` rule, needs two arenas: next step.
- A merged time line of the host and client lines, deleting old logs: still in `world-ideas-lan-logs-en.md` ("Later").
- A picture delay with a dead zone (holds still until the arrival pattern really changes) if the wobble of 68-106 ms is felt.
