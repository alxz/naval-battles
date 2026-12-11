# Fix list (anomalies and odd behaviour to correct later)

Rule (10 Dec): every anomaly or non-standard behaviour seen in a log or on screen is written here, with where it was seen. A fix is its own step; it never enters a milestone that has started (D37). Mark a line `[x]` and name the step when it is done.

| # | Seen | What | Where / evidence | Status |
|---|---|---|---|---|
| F1 | 10 Dec, Solo log `naval-battle-log-2026-12-10-1744` (MP 2) | A friendly bot dithers for minutes: `LEAVES ... the odds are poor` -> `flees` -> `sails to port for repairs` -> `MODE chase` -> `MODE engage` -> `LEAVES` again, every 5-15 s, 40+ times in 3 minutes (SLOOP 8 against FRIGATE 10, odds 0.10-0.23, hull 96%). It neither escapes nor fights. | log lines 02:39 - 05:33; not caused by the LAN rules | [ ] open |
| F2 | 10 Dec, LAN logs `1835` / `1839` (MP 3) | A SUNK line named another person's ship `killer: player` / `loser: player` (the word is for you). | log 1835 07:15 | [x] fixed in MP 4: `killer: captain NAME` |
| F3 | 10 Dec, LAN log `1835`, first minute | The first minute after the start is slow: ping up to 629 ms, and in a test the first snapshot after START came 0.4-2.8 s late (JIT warm-up of the host, or compression). Later all is steady (3-10 ms). | `LAN: ping 8 ms (worst of the last minute 629)` 00:28 | [ ] watch in MP-5; idea: the host runs some warm-up steps at the start |
| F4 | 10 Dec, code review (MP 5) | LAN: a reloaded page or a woken phone was refused ("name in use") by the host that still held the dead socket; a retry threw away every new snapshot as old; a broken URL stopped the host; a lost line stayed lost. | `dev-log-mp-5.md` table | [x] fixed in MP 5 |
| F5 | 10 Dec, code review (MP 5) | No place to press NEW SEA while a game is running (only in the lobby panel; `curl -X POST /new` works). | host `/new`, `LobbyPanel` | [ ] open; idea: a button in the pause window of a LAN client |

Ideas to check for F1: a flee decision keeps its mode for a minimum time (hysteresis); `chase` must not start again against a foe whose odds are still poor; the same loop could be searched for in the arena logs (`LEAVES` repeated for one ship).
