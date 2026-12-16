# E2-2: nations and ports (16 December 2026)

Your answers of 16 Dec: option B for the ports, the model "Crown, port, captain", player credit and a free patch, the Crown's faucet from colonial goods. This step is the map part (option B); the Crown is E2-3.

## Ports
**Santo Domingo is French** (`tools/maps/caribbean.json`, `build_map.py` again: only the owner changed in `map.json` and `mapPicture.json`).

| Nation | Ports | Island | Colonial goods (sugar, coffee) |
|---|---|---|---|
| Spain | Havana, Santiago, San Juan | Cuba, Puerto Rico | Havana, San Juan |
| France | Leogane, Tortuga, Santo Domingo | Hispaniola (and Tortuga) | Santo Domingo |
| England | Port Royal, English Harbour | Jamaica, Antigua | English Harbour |
| Pirates | Pirate Haven, Cutlass Cove | | |

Every nation now has a port that makes colonial goods: this is where the Crown's money will come in (E2-3). England has 2 ports; the Crown makes it even by money, not by the number of ports.

## The build warning
`npm run serve` printed "Some chunks are larger than 1600 kB": the game and Phaser were one 2.2 MB file. Now Phaser is a file of its own (`vite.config.ts`, `rolldownOptions.output.codeSplitting`): Phaser 1.37 MB, the game 0.81 MB, no warning; the browser keeps Phaser in its cache when only the game changes. The one-file test build (`build:test`) is not affected.

## Checks
`npm test` 1401, builds (game, test, host, headless), the start page from the host opens without errors (screenshot). Arenas 5150 / 777 90 min: see the reply.
