# LS-3: weather (17 Dec 2026, `LS-3`)

Third step of milestone LS (D110, `docs/living-sea-plan-en.md` section 4). Solo log of 17 Dec 22:36 (LS-2): night, dawn and lanterns work.

## Rules (`sim/weather.ts`, `data/weather.json`)
- `world.weather = { cells, spouts, seq, rngState, snow? }`, started by `startWeather(world, seed, snow)` in Solo, the arena, LAN battle and arena (snow = the Christmas season) and the headless arena (snow on); no field = fair weather. Tuning > View "weather (next sea)". Own seeded dice.
- **Cells** (rain 55%, squall 45%; snow instead in the north, `y < snowNorthOfY`, in the season): up to 3, about 5 an hour, born 1.5-3 km **upwind of a captain** (the arena: any ship) so the wind brings them on; radius 350-700 m, the outer quarter eases in; live 3-6 min; drift down the wind like the fog.
- **Sight** (`weatherVisibility`, in `stepPerception` at both ends, the lower counts): rain 0.7, squall 0.5, snow 0.4.
- **Wind** (`windAt`, used by `stepShip` and by your HUD): in a squall strength + 0.3 and the direction swings up to 25 deg in smooth gusts (period about 11 s) that everybody in the cell feels alike.
- **Damp powder** (`reloadWeatherFactor`): reload x1.25 in rain and squalls, not in dry snow.
- **Split sails**: every 10 s in a squall a ship under more than 75% sail has a 35% chance to lose 3-8% of her sail points (event `sailsSplit`, the bosun says SHORTEN SAIL).
- **Waterspout**: a squall of strength 0.8+ may raise one (35%): a column 25 m wide wandering at 6-10 m/s for 1-2 min; a ship it touches loses 25% of her sail points, 4% of her hull, 1-3 men, and is spun up to 60 deg; once per ship per spout.
- **Bots** (`weatherSeamanship` in `thinkBots`): at most 60% sail in a squall; a spout ahead within 225 m: helm hard over away from it.

## Screen and log
- `scenes/WeatherView.ts`: a darker patch under each cell, rain streaks slanting down the wind (more and longer in a squall), snow flakes drifting, a lightning flash now and then in a squall at night, a spout as turning grey rings with spray. Depth under the night veil.
- Messages: RAIN / SQUALL / SNOW when your ship sails in (`view/weather.ts`), `LOOKOUT: A WATERSPOUT, ON THE PORT BOW, 640 M! KEEP CLEAR`, BOSUN on a split, WATERSPOUT! on a hit.
- Log: `WEATHER:` lines (born, blows over, splits, spouts and their hits), summary `weather (LS-3): rain, squalls, snow; sails split; waterspouts, ships struck`.

## Tests
`sim/weather.test.ts` (9).

## Not done (later)
Rain and thunder sounds (`make_sounds.py`), a weather word by the wind arrow (the message says it), hurricanes (parked).

## Minor decisions (assistant)
Rates (5 cells an hour, 45% squalls, spouts from 35% of strong squalls); snow cells north of y -1700 (Acklins, the Turks, Caicos, the Inaguas, north Cuba); the headless arena always has snow so its log shows it.
