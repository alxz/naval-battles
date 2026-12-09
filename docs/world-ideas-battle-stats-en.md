# Parked idea: battle statistics sent to a server (9 Dec 2026, D37)
Status: idea, not scheduled. Proposed as a separate step (M4h) after Squadrons, earlier if hand-sending logs gets in the way.

## Why
The developer sends logs from the phone and the PC by hand. A server that receives them gives the assistant the version, seed, device and the log itself without that work.

## First version
- **Two levels.** (1) A small summary per battle, always: version, seed, side, goal and its result, length, device and screen size, text size (BIG / STD), counts of hangs and warnings. (2) The full text log (same as SAVE LOG) as `.gz`, sent only when something went wrong (a warning, a boarding hang / `WAIT_FAILSAFE`) or when the player presses a button.
- **Format.** JSON Lines for summaries (one JSON object per battle, easy to append, nested data, packs well); full logs stay text, gzipped. Not CSV (nested data).
- **Storage.** `logs/<version>/<date>/<client id>-<time>.json.gz` on the server (Ubuntu Linux, the machine that runs `scripts/run-linux.sh`). Kept 7 days; at most 10 MB a day: when the day is full, new full logs are dropped and summaries are still kept; a daily clean-up removes old files and empty folders.
- **Service.** A tiny service with `POST /api/battle-log` and a password-protected download of an archive; later it joins the FastAPI backend (M9, D15). Until then it can run beside the arena page (port 4180 style).
- **Client.** Send at the end of a battle and when the page is hidden (`navigator.sendBeacon`, iOS kills tabs); never block or slow the game; silent when there is no server. The arena is not sent (it writes local files). The dev build can switch it off.
- **Safety.** A random anonymous client id (no name, no email); a size limit per upload (about 300 KB); a rate limit per id; a key in a header; a line on the title screen and a switch in settings.
- **Privacy.** Before opening to the public, check the Canadian rules (PIPEDA), as planned for M9.

## Open questions
- Number of testers (one shared key, or one per tester).
- Whether the summary is also kept in the browser, for a table of own battles.
