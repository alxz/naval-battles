# E1-4: a second English port, how a port sees a ship, the economy window, the LAN start (15 December 2026)

Your questions of 15 Dec (ports, free supplies, dues by nation), the logs 0941 / 1054 / 1104 and the fix list.

## The map (`tools/maps/caribbean.json`, `tools/build_map.py`)
- **English Harbour** on a new island **Antigua** at the east end (the real English Harbour lies on the south of Antigua). Antigua is a stand-in moved west to fit: the open sea grew 1.2 km to the east (sea x up to 9.6 km); the old islet at the edge keeps the name Vieques with its village. A village "Antigua north" was added. England now has two ports (Port Royal, English Harbour); Spain four, France two, the pirates two.
- **San Juan** moved to the north coast of Puerto Rico (the real side).
- **A canal** 160 m wide joins the harbour of Leogane to the south sea: the gulf of Gonave was a dead end where ships got stuck (logs 14 and 15 Dec); now there is a way through. (An arena bay next to Leogane is no longer a "near only over the hills" place: the old test now says Leogane is chosen.)
- A trap that cost an hour: a wider open area changed the shape of the random numbers and moved every coast and reef of the map by 40-150 m (the Tortuga pier among them). The generator now draws the old columns exactly as before (`noiseRefCols` 2000 in the map file): only Hispaniola (canal), Puerto Rico and the east changed.
- English Harbour makes sugar (`economy.json produces`).

## The rules (`sim/relations.ts`, `data/relations.json`)
A port sees every ship by her flag:

| Flag in the port | Dues | Services |
|---|---|---|
| own nation | x0.5 | all |
| Dutch (friends of all) | x1 | all |
| neutral (a pair not at war; no such pair yet) | x1.5 | all |
| enemy (a nation at war; pirates in a nation's port) | x3 | hull and sails mended, no powder, no new hands |
| a pirate haven: pirates own, others neutral | | |

- The fee is the base 20 gold times the class (sloop 1, brigantine and caravel 1.5, fluyt 2, frigate 3) times the factor.
- Merchants choose a port to sail to by the cargo price divided by the dues factor: they like their own ports.
- All three nations are at war with each other in `data/relations.json`; a treaty is one line there (the Peace of Ryswick, 1697).
- The log line PORT FEE says how the port saw her (own / friend / neutral / enemy).

## The bug of the Solo and LAN logs: no Dutch merchants
The host makes its world before the bots are written down, so the flag settling skipped everybody. `settleTraderPirates` takes the list of human ships when asked. A test makes a LAN world and counts the Dutch.

## Tools
- **Economy window** (key P, or the gears item "economy window, 30 s (P)"): money per nation and per port, the Dutch guild, ships afloat by flag; live twice a second, closes itself after 30 s; Solo, LAN and arena (`view/economyReport.ts`, `scenes/EconomyWindow.ts`).
- **The chart**: a cross closes it on a computer too (it was on a touch screen only); a port name that would run off the paper stands on the other side of its dot.
- **One start for the server side:** `npm run serve [-- host options] [--rebuild]` builds the game and the LAN host and runs the host; the host serves the start page. The start page has a **LAN** button beside ARENA (it joins the host that served the page; from the dev server it says to run `npm run serve`). The gears item **restart server (LAN host)** ends the host with the code 42, `serve.mjs` starts it again (a new world, the lobby) and the page reloads when the host is back; with `--rebuild` the code is built again first.
- **A last resort for the arena:** a bot aground for 90 s in a row is towed to open water by the harbour boats (`sim/towFree.ts`, a TOWED FREE log line). It is only the net under the real trap; the pier of Tortuga was one.

## Decisions I made
English Harbour on Antigua (not Vieques, not a real Barbados); San Juan north; canal 160 m; dues table above; class factors; services refused to an enemy are powder and hands, not repair; trade weight by dues; window font 7 px monospace; the gears item shows the window for 30 s (a button, not a switch); tow after 90 s.

## Not done (parked in `world-ideas-economy-*.md`)
Priced supplies in villages and ports (E1-5); reputation, contracts, trade routes for the player; treaties; Dutch neutrality in fights; where the guilds' purse goes (it grows to 8000-15000 in 90 minutes).

## Checks
`npm test` 1354 passed (183 files), `npm run build`, `npm run build:test`, headless bundle rebuilt. Two 90-minute arenas, 30 bots:

| | seed 5150 | seed 777 |
|---|---|---|
| warnings | 0 | 0 |
| villages taken | 7 | 10 |
| tolls paid | 32 (2560 gold) | 22 (1760 gold) |
| Dutch guild purse | 9227 | 11524 |
| fees by relation (enemy / friend / neutral / own) | 35 / 38 / 10 / 31 | 29 / 41 / 9 / 18 |
| merchants at the end by flag | NL 10, EN 4, ES 2, FR 4 | NL 15, EN 2, pirates 2, FR 1 |
| TOWED FREE | none needed | none needed |

English Harbour took 4870 / 2154 gold into the treasury, so the second English port lives. Not tried on a phone or an iPad; the LAN button and `npm run serve` were tried in the sandbox (the host came up, the restart gave a new world).
