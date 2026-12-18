# LS-3b: your remarks on LS-3 (18 Dec 2026, `LS-3b`)

Your logs of 18 Dec (arena 10:14, LAN 10:25): weather and night work; remarks on weather, messages, lanterns, lighthouses and the night interface.

## Weather
- Cells live **5-10 min** (`lifeMinS` 300 / `lifeMaxS` 600), bigger (450-850 m), born 1.2-2.4 km upwind, up to 4 at a time, 8 an hour; spouts live 4-8 min and wander slower (4-7 m/s); a strong squall raises one in half of the cases. All in `data/weather.json`.
- **Arena chart**: the watcher sees every cell and waterspout (`Chart.setWeather`): a tinted disc the size of the cell, a sign (rain: drops, squall: dark cloud and a bolt, snow: a star), a red swirl for a spout. A captain's chart shows none (his eyes are the first sign).

## Messages
- Every message near the ship stays **twice as long** (`view/toasts.ts`: `toastMs`, factor 2) on a surer panel (94% black, two-pixel edge, a coloured band under the title). They were and are written to the MESSAGES list when shown (`messageLog.add`), so you can read them again.

## Lanterns by class
- `data/daylight.json lanternsByClass`: sloop 2, brigantine / caravel / fluyt 3, frigate 4. Placing (`view/night.ts lanternSpots`): 2 = bow + stern; 3 = one forward, two in the rear third; 4 = bow, port, starboard, stern.
- Effect: the lantern ranges grow from 1100 / 500 to **1500 / 650 m** for a sloop, x1.2 for 3 lanterns, x1.4 for 4 (`lanternFactor`, `lanternLevel`). A ship with her lanterns out is seen only 0.7 of the night range (`darkShipMultiplier`), unless a lamp lights her water.

## Lamps of the coast (`sim/daylight.ts`, `world.lamps`, once a second)
- Lamps burn by themselves in the evening and at night (light below 0.75). Big town: burns unless the port is poor (< 400 gold). Middle town (and a pirate haven): full over 800 gold, dim (the night proper only, half the light) between 400 and 800, out if poor. Small town: none. Villages: none. A lighthouse belongs to the nearest port and goes out if that port is poor.
- A lit port keeps its water bright (visibility 0.9, dim 0.65); an unlit port is dark water.
- Screen: the lighthouse lamp and its turning beam are now at the **top of the tower** (`lanternAt` was 2.4 m low and the glow sat at the foot), burning only while the lamp is lit; a harbour light on the fort tower of each lit port.
- LAN: `world.lamps` is plain JSON in the host's snapshot, so a screen shows the host's lamps although the money is kept back.

## Night fighting
- The gunners of ports **and villages** see by night like ships (`portSees`): a lit ship at 650 m x count factor, a dark one hardly; a ship with lanterns out may pass a sleeping town close by.
- Shore gun reach (`shoreReachFactor`, factor on the law range, only where the world has daylight): by day big towns x1.15, middle x1.05; at night x0.9 with a full lamp, x0.8 dim, x0.6 lamp out.
- A village storm at night meets a garrison worth x0.85 (`nightStormFactor`, also in the village screen's estimate).

## Interface
- **Lantern button**: touch: left of the binoculars (a phone: the clock moves one place left and grows leftward); computer: in the top row after the binoculars. An old ship's lantern (turret roof, thin handle), lit or dark (`icon-lantern-on/off`). Key K as before. Shown only in a world with night and with your ship afloat.
- **Sky dial** (replaces the moon icon, tap says the ship's time): a round dial, the upper half the day (morning gold, day sky, evening red), the lower half the night with stars; the sun or the moon travels round (`view/night.ts skyDial`). It stands left of the minimap, clear of it.

## Tests
`sim/ls3b.test.ts` (8, on the real map), `view/night.test.ts` (+2), `view/toasts.test.ts` (1), `view/lighthouse.test.ts` and `sim/daylight.test.ts` adjusted.

## Minor decisions (assistant)
Lamp thresholds above; the port law (safe water) stays a fixed circle, only the shore guns' reach and their sight change; the tap on the dial tells the time instead of lighting lanterns; HOW line for K shortened to fit.

## Not done
Night aim penalty, weather sounds, a lighthouse picture for every big town (the harbour light stands on the fort tower).
