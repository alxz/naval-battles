# AUD-1a: the save, the host and the network (23 Dec 2026)

The first delivery of fixes from the audit (`audit-aud-0-2026-12-23-en.md`). The rules of the game did not change; the arenas gave the same fingerprints.

## Done
| Finding | Now |
|---|---|
| A1 | A Solo battle comes back after the page is loaded again. Only `saveSession` writes the version; the scene does not pass it |
| S7 | The islands you found are kept too: optional field `scene.charted`. Older saves are still read |
| B5 | After a load, and on coming back to a LAN game, the rudder is amidships. A helmsman's route is not lost |
| A2, A4 | `net/commandCheck.ts`: every field of every command is checked before the queue. A new command without a check does not compile |
| A2 | An error inside a step costs the waiting orders, not the game. After 3 s of errors in a row the host writes its log and ends |
| A2 | `npm run serve` starts a crashed host again if it ran at least 30 s. One that ends at once is not started again: that would be an endless loop |
| A3, C3 | The addresses `//` and `/%` get an answer instead of a crash: the host and the arena page |
| B8 | `host/hostGame.ts`: one place where the host makes a sea. "Port money" works after a restart and after a change of side |
| B9 | A page of another site cannot stop or restart the host (the `Origin` check) |
| B10 | Watching an arena at x8, a broken line is counted after 1.5 real seconds, not 0.19 |
| C10 | One bad field in `host-settings.json` does not reset the others; `--bots abc` is not used. The log says `NOT USED` |
| C5 | `tsconfig.node.json`: `npm run build` checks the types in `host/` and `headless/` too |

## Checked
- 1806 tests (1779 before), `tsc`, the game, test, host and headless builds.
- A new test builds the real host, starts it and asks it over http and WebSocket.
- 90-minute arenas: 5150 `da162947b63a3b0f`, 777 `09a19a9b0d6e21ba`, warnings 0: the AUD-0 baseline.
- Chrome 1280x720 and 844x390: battle, reload, the same tick, goal, gold and chart; also with a boarding open.
- Chrome on LAN: 55 orders by keys and mouse, 0 refused; a reload gave the captain his own ship back.

## Limits
- Not checked on a real iPhone, iPad or Android.
- The battle lives as long as the tab. The message list and the summary counters start again after a load.
- NEW SEA from a dev-server page on another computer is now refused. It works from the host's own pages.
- `/restart` and `/new` still need no token for the host's pages and for `curl`.

## Proposal: where the game is kept (the developer decides)
1. Now: `sessionStorage`, as it is.
2. With the captain career: slots in IndexedDB (the database inside the browser), and export / import to a file.
3. SQLite: on the server only, from M9 (D5): LAN captains, high scores, cloud saves, statistics.

## Next
AUD-1b: rule errors in `sim/` (A5, B1-B4, B7, C1, C2, C6, C7). The arenas will change; a new baseline. Then AUD-1c: the pace of the bots (B6).
The linter is a step of its own: the ESLint plugin for TypeScript does not support our TypeScript 7 yet.
