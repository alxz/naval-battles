# MP 15 (13 Dec 2026): upwind, second pirate haven, quay lane, small fixes

From the MP-14 test (log `csgp-all-2026-12-13-11h55`) and the developer's notes of 13 Dec. MP-16 (the NE pirate port) was merged into this step.

## What changed
- **Upwind (MP-15):** `data/upwind.json` `minMps` 3 -> 4, `edgeMps` 5 -> 6; `data/polars.json` fore-and-aft 50 deg 0.4 -> 0.5, mixed 50/70 deg 0.1/0.5 -> 0.2/0.55, square 70 deg 0.3 -> 0.4. A bow to the wind now makes 4 m/s for an average crew, so tacking is less boring. Tests with the old numbers were updated (the harbour tow speed is a floor now).
- **Second pirate haven (MP-16):** `Cutlass Cove` on a new islet `Silver Cay` (px 1392/452, 0.4 km2), same harbour rules as Pirate Haven (small town, fort, moat, 3 guns). `tools/maps/caribbean.json` + `build_map.py` + `make_islands.py` (islands.json is not delivered). Route stops pick the nearer haven (`sim/bot.ts`); respawn already picks the nearest pirate port. Tests now expect 9 ports.
- **Quay ships:** `sim/quay.ts`: ships stand in pairs on both sides of the pier line (bow leaning away), never on the line; `LANE_HALF_M` 48 m; a test checks the lane is free in every port. Ports with a bent shore get fewer ships (Port Royal 3, Havana 3, Santiago 3, Tortuga 1, Leogane 1, Santo Domingo 3, San Juan 2, both havens 1).
- **Ile-a-Vache:** the islet was shrunk and moved 4 px south (ellipse 10x3 at y 615): the strait to Hispaniola is wider (about 250 m). Village `Ile-a-Vache north` stayed.
- **LAN:** `boardPlanSeconds` 10 -> 30 (the wave plan wait); `GOAL:` battle-log line only written by the host (it was in the log three times); client logs are sent gzipped (`/clientlog?gz=1`, `gunzipSync` on the host, 4 MB cap); the log header prints a short build label (`shortBuildLabel`).

## Not done / parked
- Quay ships that move and anchor with boats: `docs/world-ideas-port-life-en.md`.
- Village guns, extended: `docs/world-ideas-village-guns-en.md`.
