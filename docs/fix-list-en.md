# Fix list (anomalies and odd behaviour to correct later)

Rule (10 Dec): every anomaly or non-standard behaviour seen in a log or on screen is written here, with where it was seen. A fix is its own step; it never enters a milestone that has started (D37). Mark a line `[x]` and name the step when it is done.

| # | Seen | What | Where / evidence | Status |
|---|---|---|---|---|
| F1 | 10 Dec, Solo log `naval-battle-log-2026-12-10-1744` (MP 2) | A friendly bot dithers for minutes: `LEAVES ... the odds are poor` -> `flees` -> `sails to port for repairs` -> `MODE chase` -> `MODE engage` -> `LEAVES` again, every 5-15 s, 40+ times in 3 minutes (SLOOP 8 against FRIGATE 10, odds 0.10-0.23, hull 96%). It neither escapes nor fights. | log lines 02:39 - 05:33; not caused by the LAN rules | [ ] open |

Ideas to check for F1: a flee decision keeps its mode for a minimum time (hysteresis); `chase` must not start again against a foe whose odds are still poor; the same loop could be searched for in the arena logs (`LEAVES` repeated for one ship).
