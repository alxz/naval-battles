# MP-6: the lobby leader chooses the side; 15 snapshots a second (10 Dec 2026, `MP 6`)

Reason: the developer's LAN test of 10 Dec (2 PCs + iPhone, logs 1958 / 1959 / 2001). Everybody started as a pirate, and the only pirate port (Pirate Haven) lies in the far west corner, upwind on the way back. Also the picture felt slower than Solo.

## Why everybody was a pirate

D107 gives one side to all humans, and the host option `--side` defaulted to `pirate`. Not a rule of the game, just a default.

## What changed

- **Side choice (`net/sideChoice.ts`).** Four choices: Spanish navy, French navy, English navy, pirates (order of the button: spain -> france -> england -> pirate). A navy choice sets `side navy` and the nation of the navy (`LanOptions.nation`, before it the nation came from the seed); the Netherlands have only traders (D97), so they are not offered.
- **Lobby.** A button `SIDE: SPANISH NAVY (TAP TO CHANGE)`: the leader (first in the queue) taps and the choice goes round; the others see the same text without the hint. Protocol: client `{t:'side', choice}`, the `lobby` message carries `choice`. A non-leader or a late message gets a `reject`.
- **Host.** Default choice: Spanish navy (Spain has four ports over the whole map). `--side pirate` or `--nation france|england|spain` set the start choice. When the leader presses START and the choice differs from the one the world was made with, the host makes the world again (nobody is on board yet, same seed). NEW SEA keeps the choice. Log lines `SIDE: ...` and `START: ...; side ..., seed ...`.
- **Snapshots 15 a second** (`data/net.json`: `snapshotEverySteps` 3 -> 2; fog every 75 snapshots = still 5 s). The picture delay falls by about 33 ms.

## What the three logs said

Frames 59-60 per second, the worst frame 17-29 ms, no frame slower than 50 ms on all three devices; ping 4-9 ms (iPhone 17-20 ms); snapshots 8.6-10 KB (iPhone 12 KB); picture delay 134-166 ms. So network and drawing are fine. The feeling "slower than Solo" is the sum of the host tick wait, the snapshot interval and the interpolation delay (about 0.25-0.3 s from a tap to the picture), plus time x1 in LAN (Solo can run x2). A later step could predict the own ship on the client (parked in thought, not written yet).

Anomalies for the fix list: F3 (first-seconds stall, evidence added: ping 2.8-3.4 s at the join on both PCs; a scripted run shows a 1.5 s hole in snapshots right after START, so the host world needs warm-up), F6 (a pirate captain sunk by the shore guns of his own haven), F7 (this step).

## Checked

- 1169 tests (5 new), `tsc` clean (client and host), `npm run build`, `npm run build:test`, host and headless bundles rebuilt.
- Real host (port 4243) with scripted clients: default choice `spain`; BOB (not the leader) is refused (`only ANNA may choose the side`); ANNA sets `france`, both see it; START -> welcome `side navy`, nation `france`.
- Arena 90 min seed 5150: see the summary in the reply (`sim/` is untouched, only `net/`, `view/`, `scenes/`, `host/`).

## Parked

- A second pirate port in the NE (a map change, D88 harbour rules): `world-ideas-ne-pirate-port-en.md`.
- Per-captain side choice needs human-vs-human teams (not in D107).
