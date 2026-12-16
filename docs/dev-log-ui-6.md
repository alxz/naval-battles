# UI-6: the port card (16 December 2026)

Your idea of 16 Dec: the info under the port names covered the sea and spread over the screen. Now every port has a **card**: a framed window in the middle of the screen (up to 2/3 of the width), a picture of the port on the left, tabs with live numbers on the right, closed after 30 s. You chose: the ring tap on a phone only where it does not clash with the controls, pictures made by code (your own later), pictures and window in one step.

## How to open it
- a tap or a click on the **port name** (also on a phone),
- a tap or a click on the **inner ring** (the anchorage) of the port (a press and a release in one place, not a drag; the arena's watcher too),
- the **(i) button** at the left edge, shown while your ship is in a port's safe water,
- the key **U**: the card of the port nearest to the ship (the watcher of an arena: nearest to the middle of the view); U again, X or ESC closes it.
A touch of the card, a tab or the scroll starts the 30 s again; a thin bar at the foot shows what is left. The game does not stop. It closes by itself at a pause or the end of a battle.

## What it shows (`view/portCard.ts`, pure, tested)
- **Overview**: flag, kind (large / medium / small colonial port or pirate haven), how the port sees you (own / friend / neutral / ENEMY), whether you are its offender, purse (poor or sound), the safe water, the town (buildings, fort, tower).
- **Traffic**: berths taken, traders and fighting ships inside now, since the start: traders called (loaded), fighting ships, renegades (sunk).
- **Services**: your price list by your flag (entry fee, hull and sail repair a point, chain and grape shot, new hands; refused for an enemy), the free patch, credit and your debt; a watcher gets the table of factors.
- **Defence**: shore guns, the reach of the law, reload (slow when poor); a haven has no guns.
- **Trade**: what the port makes and buys, the colonial goods for Europe, how it pays for prizes (the fences of a haven 60%).
- **Finance** (the money of the port, the Crown or Brethren purse): only where it may be seen.

## Who sees the money
- **Arena** (the watcher): always.
- **Solo**: the gear (debug) switch "port money in the card".
- **LAN battle**: the host keeps the money back: `slimWorld` sends purses without numbers (`economy.hidden`, only `poor` true or false), no Crowns, no guild. The admin page has a tick box "Port money" (works at once, saved in `host-settings.json`); with it the host sends the money and marks it `economy.open`. The economy window P is shut when the money is hidden.

## The picture (`view/portPicture.ts`, `data/portPictures.json`)
Made by code, 160 x 120 pixels, once per port: a harbour seen from the sea with sky and sea in ordered dither, hills, the town in the style of the nation (Spanish tile roofs and arches, English brick and slate, French cream walls and blue mansards, pirate planks), the landmark of the port (Morro castle with a lamp, fort walls, cathedral, hill fort, sugar mill, dockyard with a hull on the slip, a wreck with stilt shacks, a cave cove), ships of several nations, palms, the light of the hour (day, dawn, dusk, overcast, night with stars and a moon). A port is always the same, no two are alike (a test). The window shows it by whole device pixels so that it fills the whole width of the left pane (the pane is sized to the picture), with a large name and nation under it. There is no day and night in the world yet, so every port is drawn in daylight (`fixedLight: "day"` in `portPictures.json`); the per-port hour is kept in the data for the day-night step, when the picture can follow the world clock.

## Tabs on a phone
The tabs are one compact row that scrolls sideways; the active tab is scrolled into view and the position survives the live refresh.

## The field
The name of a port is the only text on the field now; a poor port's name is written in a warm red. The counters (U before) stay as a debug item in the gears ("port counters on the field"); the PORTS button of the pause window is gone.

## Checks
`npm test` 1426 (new: `view/portCard.test.ts`, `view/portPicture.test.ts`, `net/portMoney.test.ts`, admin settings), tsc (also the host), builds (game, test, host, headless), screenshots of the card on a phone (844 x 390) and a computer, one 90-minute arena (seed 5150).

## Parked
`docs/world-ideas-port-card-en.md`: buttons (buy, sell, tavern, contract), a treasury graph for the watcher, a hand-drawn picture of each port, a different picture by the hour.
