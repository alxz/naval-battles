# Living Sea (milestone LS) — design and step plan

*17 Dec 2026, D110. The working plan for milestone LS. **Read this file at the start of every chat that works on LS**, together with `docs/project-summary.md`. The Russian copy is `living-sea-plan-ru.md`. When a step is done, mark it in section 9 and write its dev log (`dev-log-ls-N*.md`).*

## 0. Why and what

The developer's test of 17 Dec: Solo is boring between fights. The north of the map (Acklins with snow and penguins, the Caymans, the reefs) is hardly used. LS brings the world to life with **events, weather, night, secret places and a little legend**. The tone is chosen by the developer: **a historical base plus a light legend** (a ghost ship and a kraken as rare events; the whirlpool is half legend).

LS is the planned release R4 "Living Sea" (plan 4.16, D19, D20), moved earlier: the developer's complaint counts as fun check 2. It goes before O1 (Python backend) and before the open economy items.

## 1. Rules for every LS step

1. **Rules in `sim/`**, numbers in `data/*.json`, seeded random numbers (each system has its own generator from the seed, as `sim/fog.ts` does, so adding it changes no other dice). A test for every formula.
2. **Bots are honest.** A bot knows about an event only when its lookout sees it (or a rumour or map tells it, the same as for a human).
3. **LAN for free.** The host runs `sim/`, so every captain sees the same night, squall or kraken. The slim snapshot (`slimWorld`) must carry the new state. Check the patch size.
4. **Solo and LAN first; the arena gets everything too** (it is our test bench). The arena log counts each event; arena warnings stay 0.
5. **Simple first.** Each step has a "first version" and a "later" list. "Later" items go to section 8 (parking), not into the step.
6. **Log lines** for each event: `SEA EVENT:`, `WEATHER:`, `NIGHT:`, `TREASURE:`, `LEGEND:`. A summary block at the end of the log.
7. **Player messages** in the MESSAGES list ("LOOKOUT: wreckage two points off the starboard bow"), a chart mark where useful.
8. **Art by code** (Phaser Graphics or `tools/*.py`), pixel art, no downloads.
9. **Names**: `world.events` is already the list of this step's `SimEvent`s. The new world objects are called **happenings** (`world.happenings`, `sim/happenings.ts`).

## 2. LS-1 — The frame of sea events, plus the first three events

### 2.1 The frame (`sim/happenings.ts`, `data/seaEvents.json`)
```ts
interface Happening {
  id: number;
  kind: 'flotsam' | 'bottle' | 'castaways' | ... ; // grows in later steps
  x: number; y: number;      // metres
  radiusM: number;           // how near you must come to act
  bornTick: number; untilTick: number;
  gold?: number; men?: number; item?: string;  // what it holds
  takenBy?: number;          // ship id (then it goes away)
}
world.happenings?: Happening[]; world.happeningSeq?: number; world.happeningRng?: number;
```
- **The spawner** (`stepHappenings`, once a second): for each kind in `seaEvents.json` there is `maxAlive`, `perHour` (the mean rate, rolled each second), `lifeSeconds`, and placement rules: `minLandM`, `minPortM`, `nearCaptainM` [min, max] (so a human has a chance to find it: 900-2500 m away from a living captain; in the arena from a random ship), never inside anybody's sight when born (`notSeen`).
- **Sight**: a happening is seen like a ship at the level `contactM × sizeFactor` (flotsam 0.5, castaways with a fire 0.8 by day / 1.2 at night). A list per captain and per bot: `world.sight` grows a field `happenings: number[]` (ids seen), or `perception.ts` gets a small separate function `seesHappening`. On first sight: an event `happeningSeen` → a player message and a chart mark.
- **Taking**: no new command. A ship within `radiusM` going under `takeMps` (4 m/s, like lifeboats, M4-5) takes it. Event `happeningTaken {shipId, id, kind, gold, men}`.
- **Bots**: a warship or pirate on cruise that sees a happening it can use, with no enemy in view, sails to it (like `rescueSeekM` for lifeboats). Traders ignore it. So bots compete with the player.

### 2.2 The first three events
| Event | Where | What it gives | First numbers |
|---|---|---|---|
| **Flotsam** (wreckage) | open water, 600 m+ from land | gold 20-80, sometimes 1 chain / grape broadside | perHour 6, maxAlive 4, life 8 min |
| **Bottle with a letter** | open water | a **rumour**: a chart mark of another happening (flotsam, castaways; from LS-4 a treasure). Without one: 10-30 gold of old coins | perHour 2, life 10 min |
| **Castaways** | a beach of a small island (a point 40-80 m off the shore) | 3-8 men join (above the full crew within `surplus`, M4c-4); one in five is a **veteran** (+0.05 veterancy) | perHour 1.5, life 12 min, a smoke column seen far |

### 2.3 Screen and log
- Pictures: planks and a barrel; a green bottle that bobs; castaways = 3 figures, a small fire and a smoke column (smoke drawn as for guns).
- Messages: `LOOKOUT: WRECKAGE AHEAD`, `FOUND: 45 GOLD IN THE WRECKAGE`, `A LETTER IN A BOTTLE: "...a sail seen burning off Little Cayman"` (and the chart mark), `CASTAWAYS: 5 MEN JOIN THE CREW`.
- Log summary: per kind born / seen / taken by the player / taken by bots / lost.
- **Goals**: a new goal kind `rescue` (pick up N castaways) for Solo and LAN (`sim/goals.ts`; seed mod gets one more kind).

### 2.4 Done when
In a 30 min Solo game there are 3+ things to find; bots take some of them in the arena; tests for the spawner (seeded, placement rules), sight, taking and the bot seek.

## 3. LS-2 — Night and day

### 3.1 The clock
- Day = **720 s** at x1 (D42): morning 10%, day 45%, evening 10%, night 35%. `world.clockStartS` from the seed (Solo starts in the morning or the day, never at night: `startPhase` in `data/daylight.json`).
- `light(t)` in 0..1: 1 by day, a smooth ramp in the morning and the evening, `nightLight` 0.15 at night. Pure function `sim/daylight.ts`.

### 3.2 Rules
- **Sight**: `visibility = lerp(nightVisibility 0.4, 1, light)` passed into the existing `visibility` parameter of `perception.ts` (fog multiplies on top).
- **Lanterns**: `ShipState.lanterns` (default on), command `setLanterns`. A lit ship at night is seen as a **contact** from `lanternContactM` 1100 m and as a **silhouette** from 500 m (so a lit ship is found far, but you still do not know its flag). A dark ship has only the night ranges. Key **K** / a button on the ship card; the HUD shows a lantern icon.
- **Bots**: traders and navy patrols keep lanterns lit; a pirate or renegade that hunts puts them out at night (`darkHunter` chance by courage); a runner puts them out to escape. A bot sees only what the rules let it see.
- **Gunfire at night**: the flash reveals the shooter from 1.3 × `revealM`. Gun errors beyond 150 m × 1.3 (`nightAimFactor`).
- **Ports and lighthouses**: within `lighthouseLightM` 700 m of a lighthouse and inside a port's safe water, the light is day-like (visibility 0.9): shore guns keep their eyes, a dark ship near a port is not invisible.
- **Time speed**: x2/x4 still allowed at night; holding at x1 by the same rule (an enemy in sight).

### 3.3 Screen
- The sea camera gets a dark blue tint by `light` (a full-screen rectangle in MULTIPLY on the sea camera, or `setTint` of the water and the land tiles; measure which is cheaper). The HUD stays bright.
- Lantern glows (a small additive yellow sprite at bow and stern), lit windows in the towns, a lighthouse beam that turns, a glowing wake at night (plankton), stars on the water near the moon's track (look only).
- HUD: a small sun / moon icon with the time of day by the clock; the port card picture uses a night palette (dark sky, lit windows: a palette change in `view/portPicture.ts`).
- Log: `NIGHT FALLS` / `DAWN` lines; sightings in the log get `(night)`.

### 3.4 Done when
A dark sloop can slip past a lit patrol at 600 m at night; the same in the arena logs (sightings by phase); the frame time does not grow more than 1 ms on the iPhone.

## 4. LS-3 — Weather: squalls, rain, waterspouts, snow

### 4.1 Squalls and rain (`sim/weather.ts`, `data/weather.json`)
- **Cells** like the fog banks: `WeatherCell {id, kind: 'rain' | 'squall' | 'snow', x, y, radiusM, vx, vy, bornTick, untilTick, strength}` drifting with the wind. 1-3 alive, life 3-6 min, radius 350-700 m. Their own seeded generator.
- **Rain** (light): visibility × 0.7.
- **Squall** (strong): visibility × 0.5; wind inside: strength + 0.3 (max 1) and the direction swings ± 25° in gusts every 8-15 s (a ship feels a real change of the polar); **wet powder**: reload × 1.25; **a sail split**: in a gust with sails above 75%, a roll per gust tears 3-8% of the sails (the player learns to shorten sail). Bots ease sail to 60% inside a squall (good seamen, D45).
- **Snow** (only in the Christmas season, `view/season.ts` dates, but decided in `sim/` by the world's date passed at creation): snow squalls north of `snowLatY` (the Acklins / northern islands band): visibility × 0.4, no wet powder, look of snow.

### 4.2 Waterspout (a real Caribbean sight)
- Born from a squall with strength ≥ 0.8 (chance `spoutChance` per squall), a column of radius 25 m that wanders 6-10 m/s for 60-120 s, seen from 1500 m (it is tall).
- Touch (hull within 25 m): sails − 25%, hull − 4%, 1-3 men lost, the heading is spun up to 60°. Once per ship per spout.
- Bots that see it keep `spoutAvoidM` 150 m away (a no-go circle in `avoid`).

### 4.3 Screen and log
- Rain streaks over the sea camera inside a cell (many 1-pixel lines, drawn into one texture and scrolled), a darker water patch under the cell, gust ripples (`cat's paws`), a lightning flash at night (screen flash + thunder sound from `tools/make_sounds.py`), a waterspout as a turning column with spray at its foot.
- HUD: a small weather word near the wind arrow (`SQUALL`, `RAIN`, `SNOW`), and the bosun's note on a sail split: `BOSUN: SAILS SPLIT IN THE GUST! SHORTEN SAIL`.
- Log: `WEATHER:` lines (born, ends), sail splits, spout touches.

### 4.4 Done when
A squall changes a fight (sight, reload, wind) and is visible from afar; the arena counts squall touches and spout hits; tests for the cells, the gust, the split roll, the spout touch.

## 5. LS-4 — Secret places and treasure; the north comes alive

### 5.1 Treasure maps and digging
- **Treasure spots**: a list in `data/secrets.json` (12-16 spots on beaches of small and northern islands; each: island, a shore point, a landing point in the water 60-90 m off). A tool or a test checks that each landing point is open water reachable by the route grid.
- **A map** (`world.treasureMaps: {captainOrShipId, spotIndex, fuzzM}`) comes from: plunder of a captured ship (15%), a stormed village (20%), a bottle (25%), later the quest board (buy one). The chart shows a circle of `fuzzM` 300 m; within 150 m the lookout sees the **X** (a cairn, a dead palm).
- **Dig**: at the landing point, speed under 1 m/s, a button / key G (the same key as villages) → `dig` command; a dig takes 40 s; it stops if the ship moves or an enemy warship comes within 700 m (then it can be resumed). The world counts a dig in progress (`world.digs`).
- **The chest**: gold 300-1200 (by the spot's `richness`), sometimes items for boarding (grenades, nets). 20% an **ambush**: a pirate sloop or brigantine is born out of sight 1200 m away and sails at you (`LEGEND:`/`TREASURE:` log). 10% **empty with a clue**: a new map to another spot.
- **Bots**: a pirate bot that took a map in plunder sails to dig it (honest: it holds the map). In the first version at most one bot treasure hunter at a time (`maxBotDiggers` 1).
- **Goal**: new kind `findTreasure` (Solo gives you a map at the start for this goal).

### 5.2 Secret places (found only by sailing near)
- Hidden on the chart until seen within `secretSeeM` 400 m; then marked for that captain (and his side in LAN).
- **Smugglers' cove** (1-2, on northern islets): free repair to 60%, powder and hands at fence prices, no port law, renegades welcome. A safe place to hide at night.
- **A sunken galleon** in the shallows of a reef: stop over it 60 s (`salvage`) → 400-900 gold, once per captain per game. Pictured as a dark hull shape under the water.
- **The Ice Cove of Acklins** (the north): penguins that waddle and run from gunfire (look only, `scenes/WinterIsland.ts`), small ice floes drifting along the north shore in the Christmas season (solid like rocks, little damage), a frozen-lake spot that always holds a chest (in the season: **"Santa's lost cargo"**, a seasonal goal and a festive chest: gold + a Santa hat mark on your ship).

### 5.3 Done when
A Solo game can be a treasure hunt (find a map, dig, fight the ambush); the north has 3 reasons to go there; tests for spot data, digging rules, interruption, the bot digger, secret sight.

## 6. LS-5 — Light legend: whirlpool, ghost ship, kraken

All three are **rare** (each at most once per 30-60 game minutes), announced before they act, and can be survived with seamanship.

### 6.1 Whirlpool
- Born in deep open water (not in a strait, not near a port), life 2-4 min, announced 20 s before by a ring of foam and a sound (`THE SEA TURNS!`).
- Pull zone radius 260 m: a current toward the centre growing to 3 m/s at the core edge, plus a swirl (a turn of the heading 6°/s); core radius 50 m: hull − 1.5%/s, sails − 1%/s, a man lost every 4 s. A ship at full sail on a reach gets out; a slow or struck ship may not.
- Bots treat a seen whirlpool as a no-go circle (`avoid`, the route grid by a temporary blocked area).

### 6.2 Ghost ship (night and fog only)
- A pale green frigate with torn sails, seen only at night or in fog, in the north or by the reefs. It does not fight; balls pass through it (no damage either way). Your crew is afraid: courage − 0.1 while it is within 300 m (bots' fear grows the same way, D55).
- If a captain **follows it for 3 minutes** within 500 m, it fades away at a spot and leaves a **treasure map** of that spot. In LAN the first follower gets the map, others see it vanish.

### 6.3 The kraken (a shared boss)
- Only in the deep water of the north (north of `krakenLatY`, near Acklins and the Caymans), at most one per game hour. 20 s before: the sea boils (bubbles, dark water), message `THE SEA BOILS...`.
- A body under water (radius 40 m, not a target) and **6 tentacles** (each a target: a hit circle of 10 m, 60 hit points; round shot full damage, grape half, chain a quarter). A tentacle grabs the nearest ship within 120 m: the ship is held (speed to 0, as a boarding lock), hull − 0.8%/s, a man snatched every 5 s. Two or more tentacles on one ship: double.
- **3 tentacles cut** → the kraken dives and leaves a floating **trophy** (a kraken's beak): 800 gold shared by the damage done (`sim/credit.ts` ledger, MP-12) and a log line. A ship whose hull goes to 0 sinks.
- **Bots**: warships within sight attack the tentacles (a new target kind for gunnery: a point at sea), traders flee. In LAN all humans can fight it together: the best co-op moment of the game.
- Art: tentacles as animated pixel segments (Graphics), ink and spray.

### 6.4 Done when
Each legend is seen in a 2-hour arena at most a few times, logs show how it ended, nobody gets stuck in a whirlpool forever; tests for pull, the ghost's follow rule, tentacle hits and the share.

## 7. LS-6 — The quest board in the port (contracts, D20)

- A new tab **BOARD** in the port card (`view/portCard.ts`, the `setActions` buttons of `scenes/PortCard.ts` already exist): 3 offers per port, new ones every 10 game minutes, from the port's needs (`data/contracts.json`).
- First kinds: **deliver** cargo or a passenger to port B in time (pay from port A's treasury); **escort** a trader of the port to port B; **hunt** a named outlaw with a price on his head (reads E2-4 `bounty`); **salvage** a known wreck; **rescue** castaways; **buy a treasure map**.
- One active contract per captain (first version); a chart mark and a goal line; ACCEPT / ABANDON; pay on success; the log writes `CONTRACT:` lines. LAN: per captain (`world.contracts` keyed like `world.goals`).
- Pay comes from the port's treasury (E2-1), so a poor port offers less.

## 8. Ambient life (look only; added along the way) and the parking lot

- **Ambient, in LS-2 / LS-3 as look tasks**: whales that blow and dive, dolphins at the bow, flying fish, gulls over the fishing villages, bioluminescent wake at night. Pure screen (`scenes/`), seeded by the time, no rules.
- **Parked (not in LS)**: hurricanes and the hurricane season, moon phases (brighter nights), seasons, the silver fleet (a Spanish galleon with a convoy; possible LS-7), a plague ship, mutiny, fire ship (`world-ideas-fire-ship-*`), sweeps (D81), diving bells, sea serpents and other legend beyond the three above.

## 9. Steps and status

| Step | Content | Status |
|---|---|---|
| LS-1 | The happenings frame; flotsam, bottle, castaways; goal `rescue` | **done 17 Dec** (`dev-log-ls-1.md`; finds born ahead of the captain, `aheadDeg` 70; rates 8 / 3 / 3 an hour) |
| LS-2 | Night and day: clock, sight, lanterns, lighthouses, night picture | **done 17 Dec** (`dev-log-ls-2.md`; night aim error left for later) |
| LS-3 | Weather: rain, squalls (wind, wet powder, split sails), waterspout, snow in season | **done 17 Dec** (`dev-log-ls-3.md`; sounds later) |
| LS-3b | Remarks on LS-3: longer weather and chart marks, longer messages, lanterns by class, lamps and lighthouses, night guns, lantern button, sky dial | **done 18 Dec** (`dev-log-ls-3b.md`) |
| LS-4 | Treasure maps and digging, smugglers' cove, sunken galleon, Ice Cove of Acklins, goal `findTreasure` | **done 18 Dec** (`dev-log-ls-4.md`) |
| LS-4b | Fixes from the 18 Dec logs: a bot no longer shoots a struck merchant, Ice Cove on the beach, Wandering Isle out of season | **done 18 Dec** (`dev-log-ls-5.md`) |
| LS-5 | Legend: whirlpool, the Flying Dutchman (omen / cursed), kraken (shared boss) | **done 18 Dec** (`dev-log-ls-5.md`; the ghost is an omen to follow 90 s or a cursed ship to sink, not a wall of fog) |
| LS-5b | Your test of LS-5: thick snow + ice floes + slower ship / guns in snow, wet sails in rain, rain rare in the north; place names instead of coordinates; legend icons on the chart; message scrolls (70% x 60%, [a: A]); sound samples; pirate census | **done 18 Dec** (`dev-log-ls-5b.md`; waiting for your choice of sounds, kraken beak goes to LS-6 quests) |
| LS-5c | The watcher frame guard (`FRAME ERROR` log), Solo start in the SE and LAN start in the easternmost port, MESSAGES / GOALS scrolls with `[a: A]`, carry goals (valuables, spy, VIP), bigger crates, legend sounds | done 18 Dec, `dev-log-ls-5c.md` |
| LS-6 | The quest board: BOARD tab in the port card, 3 carry jobs a port (valuables, spy, VIP), pay from the giving port | first version done 18 Dec, `dev-log-ls-6.md` (escort, hunt, salvage, rescue, map: parked) |
| LS-7 | Your test of LS-6: GOALS scroll fixed (no foes list unless a ship is named, shows the job), the old ghost renamed THE DROWNED, the real Flying Dutchman (empty black ship, 3 minutes to sink her for a map + grape x2 + chain + gold, else a 10-minute hunt by pirates and renegades), cards with the legend link, [a: A] and scroll | done 18 Dec, `dev-log-ls-7.md` |
| LS-8 | Your test of 19 Dec 21:15: X on every message window and one window at a time, mystic messages as neon cards, the Dutchman legend card with her captain's picture, shimmer and laugh, stronger hit flashes, a harbour shelters from waterspouts, lamps outside the hull | done 19 Dec, `dev-log-ls-8.md` (reefs: parked, `world-ideas-reefs-en.md`) |
| LS-8b | Port card from your test of 20 Dec: text size, jobs by a tap with YES / NO and a pile of doubloons, GAZETTE tab (news, rumours) | done 20 Dec, `dev-log-gn-2d.md` |
| QB-1 | Your test 21 Dec: quest board per game day with a counter and returning jobs, escrow of the job pay, the goal earn gold counts every gain, autopilot stops at the last point, lantern light at night, lightning | Done 21 Dec; QB-2 spies, QB-3 hunt, QB-4 epics follow (own go-ahead) |
| QB-2..4 | Your wish 21 Dec: agents and scouts (QB-2), hunt a named ship (QB-3), epics after five jobs: the pirates map and the kraken beak (QB-4) | Done 21 Dec (one delivery) |
| LIFE-1 | Your wish 22 Dec: 24-28 bots, nations at war, escorts in Solo, lost ships replaced, ship names, new goals; port card 90 / 95%, BOARD columns, PAUSED window; HC-6b the thin gun strip | Done 22 Dec, `dev-log-life-1.md` |
| JOB-1 | Your test 22 Dec: task pins, epics after three jobs, the small target card with a window, MESSAGES and CURRENT GOALS pages, side-view guns, title sounds | Done 22 Dec, `dev-log-job-1.md` |
| HC-8 | Your wish 22 Dec: two crosses on a phone, movement at the left, guns at the right | Done 22 Dec, `dev-log-hc-8.md` |
| SO-1 | Your idea 22 Dec: standing orders for the helmsman on a route; slower at night without lanterns | Done 22 Dec, `dev-log-so-1.md` |
| UI-8 | Your test 22 Dec: modal orders sheet, TAB for MESSAGES with pages, one parchment style, quieter title waves, fewer calls for help | Done 22 Dec, `dev-log-ui-8.md` |
| SO-2 | The order "attack": ships, legends, village guns | Done 22 Dec, `dev-log-so-2.md` |
| TAV-1 | The tavern: the room, free talk, rumours for gold as tasks with pins | Done 22 Dec, `dev-log-tav-1.md` |
| TAV-2 | Bigger, livelier tavern, bigger letters, night prices | Done 22 Dec, `dev-log-tav-2.md` |
| TAV-3 | Clickable tavern tables with rumours; nodding keeper, sleeping cat | Done 22 Dec, `dev-log-tav-3.md` |
| TAV-4 | Giving tasks up, port button at the pier, tavern windows and zoom | Done 23 Dec, `dev-log-tav-4.md` |
| UI-9 | TAB goals, SHIFT+TAB messages; MESSAGES keeps only the important | Done 23 Dec, `dev-log-ui-9.md` |
| AUD-1a | Fixes from the audit: the save, the host and the network | Done 23 Dec, `dev-log-aud-1a.md` |
| AUD-1b | Rule errors: events of commands, village guns, causes of loss, a new life of a ship | Done 23 Dec, `dev-log-aud-1b.md` |
| AUD-1c | Pace of the bots on LAN and in Solo, bounties of the bots | Done 23 Dec, `dev-log-aud-1c.md` |
| LAN-1 | The town on LAN, a race for jobs and rumours, guards in straits | Done 23 Dec, `dev-log-lan-1.md` |
| AUD-2 | The build label in its own file | Done 23 Dec, `dev-log-aud-2.md` |
| CV-1 | On a LAN a merchant waits for her guard | Done 23 Dec, `dev-log-cv-1.md` |
| AUD-3 | The types of `sim/` by topic | Done 23 Dec, `dev-log-aud-3.md` |
| BS-1a | New rules of boarding: the cry, mast tops, officers, pikes, the counter-sum | Done 24 Dec, `dev-log-bs-1a.md` |
| BS-1b | The new boarding screen: styles, posts, READY, a phone layout | Done 24 Dec, `dev-log-bs-1b.md` |
| BS-1c | The wave animation and the battle sounds | Done 24 Dec, `dev-log-bs-1c.md` |
| BS-1d | Boarding on a LAN: the secret of the bot stays on the host | Done 24 Dec, `dev-log-bs-1d.md` |
| AG-1 | A captain aground calls his boats | Done 24 Dec, `dev-log-ag-1.md` |
| VB-1a | The village battle: rules and bots | Done 24 Dec, `dev-log-vb-1a.md` |
| VB-1b | The village battle: the screen | Done 24 Dec, `dev-log-vb-1b.md` |
| VB-1c | The village battle: look, animation, sounds | Done 24 Dec, `dev-log-vb-1c.md` |
| VB-1d | A captain defends his village | Done 24 Dec, `dev-log-vb-1d.md` |
| VB-1e | A new window of your own village | Done 24 Dec, `dev-log-vb-1e.md` |
| VB-1f, ST-1 | No deadlock in a storm, CONTINUE, the elder; position in a sea fight | Done 24 Dec, `dev-log-vb-1f.md`, `dev-log-st-1.md` |
| LAN-2 | Rivals over the network: village, boarding, sea | Done 24 Dec, `dev-log-lan-2.md` |
| ST-2 | Wounds of a ship | Done 25 Dec, `dev-log-st-2.md` |
| LAN-3 | Own flag for every captain in LAN | Done 25 Dec, `dev-log-lan-3.md` |
| LAN-4 | Kept settings, one captain for a village, the defence from the walls | Done 25 Dec, `dev-log-lan-4.md` |
| CR-0 | The free captain and his save | Done 25 Dec, `dev-log-cr-0.md` |
| MIS-1 | Three special jobs | Done 25 Dec, `dev-log-mis-1.md` |
| CR-1 | Reputation with witnesses | Done 25 Dec, `dev-log-cr-1.md` |
| SH-1 | The shipyard | Done 25 Dec, `dev-log-sh-1.md` |
| CR-2 | Captain skills | Done 25 Dec, `dev-log-cr-2.md` |
| VB-2a | Two tempos of a storm | Done 25 Dec, `dev-log-vb-2a.md` |
| LOG-1 | A report of every fight, three northern villages | Done 25 Dec, `dev-log-log-1.md` |
| NAV-1 | The helmsman keeps clear of ships | Done 25 Dec, `dev-log-nav-1.md` |
| UI-10 | The captain, the shipyard, the star, the letters | Done 25 Dec, `dev-log-ui-10.md` |
| VB-2b | The land of the villages and the forest path | Done 25 Dec, `dev-log-vb-2b.md` |
| AI-1 | One brain for all computers | Done 25 Dec, `dev-log-ai-1.md` |
| VB-2c | Night, ambush, burning field | Done 25 Dec, `dev-log-vb-2c.md` |
| FIX-1 | A captain in a taken merchant | Done 26 Dec, `dev-log-fix-1.md` |
| VB-2d | Guns at a village | Done 26 Dec, `dev-log-vb-2d.md` |
| MOB-1 | Touch screen: modes, menu, short messages | Done 26 Dec, `dev-log-mob-1.md` |
| MOB-2 | Touch screen: helm, fight camera, map, letters | Done 26 Dec, `dev-log-mob-2.md` |
| MOB-3 | Touch screen: fire joystick, levels of help | Done 26 Dec, `dev-log-mob-3.md` |
| MOB-3b | Touch screen: port squares, short battle buttons, closer look | Done 26 Dec, `dev-log-mob-3b.md` |
| MOB-4 | Phone: sleep and return, an icon on the Home Screen | Done 26 Dec, `dev-log-mob-4.md` |
| MOB-5 | Network: tunnel, safety, a chain for each player, signs | Done 26 Dec, `dev-log-mob-5.md` |
| VB-2e | Relief and siege | Done 26 Dec, `dev-log-vb-2e.md` |
| VB-2f | Spies and people | Done 26 Dec, `dev-log-vb-2f.md` |
| ST-3 | Manoeuvres | Done 26 Dec, `dev-log-st-3.md` |
| UI-11 | One letter size | Done 26 Dec, `dev-log-ui-11.md` |
| CR-3a | The governor | Done 27 Dec, `dev-log-cr-3a.md` |
| CR-3b | Hunt and guard | Done 27 Dec, `dev-log-cr-3b.md` |
| REP-1 | Reputation | Done 27 Dec, `dev-log-rep-1.md` |
| FUN-1 | Life on board | Done 27 Dec, `dev-log-fun-1.md` |
| FUN-2 | Sirens, St Elmo's fire, requests | Done 27 Dec, `dev-log-fun-2.md` |
| HYD-1 | The hydra | Done 27 Dec, `dev-log-hyd-1.md` |
| AU2-1a | Repairs after the second audit | Done 27 Dec, `dev-log-au2-1a.md` |
| AU2-1b | The shore and the purse | Done 27 Dec, `dev-log-au2-1b.md` |
| AU2-1c | A bot digs lying still | Done 27 Dec, `dev-log-au2-1c.md` |
| AU2-2 .. AU2-13 | Tools; the big files in parts | Done 28 Dec, `dev-log-au2-split.md` |
| AU2-14 | Two old bugs | Done 28 Dec, `dev-log-au2-14.md` |
| NET-1 | Honest and thrifty snapshot | Done 28 Dec, `dev-log-net-1.md` |
| CR-4a | Squadron: one companion | Done 28 Dec, `dev-log-cr-4a.md` |
| NET-3 | The key of the owner | Done 28 Dec, `dev-log-net-3.md` |
| CR-4b | Squadron: orders and port | Done 28 Dec, `dev-log-cr-4b.md` |
| L10N-1 | Three languages: the base | Done 29 Dec, `dev-log-l10n-1.md` |
| L10N-2a | Messages on their way to the screen | Done 29 Dec, `dev-log-l10n-2a.md` |
| L10N-2b | The sea in three languages | Done 29 Dec, `dev-log-l10n-2b.md` |
| L10N-3 | The shore in three languages | Done 29 Dec, `dev-log-l10n-3.md` |
| L10N-5 | Fights, legends, gazette and LAN in three languages | Done 29 Dec, `dev-log-l10n-5.md` |
| KID-1 | Guide for young sailors | Done 29 Dec, `dev-log-kid-1.md` |
| CR-4b2 | Companion: rest, repair, distance | Done 30 Dec, `dev-log-cr-4b2.md` |
| UI-12 | A quiet screen | Done 30 Dec, `dev-log-ui-12.md` |
| FLAG-1 | Flags on the ships | Done 30 Dec, `dev-log-flag-1.md` |
| NAV-2 | The companion keeps up | Done 30 Dec, `dev-log-nav-2.md` |
| NAV-3 | Every bot beats to windward the new way | Done 30 Dec, `dev-log-nav-3.md` |
| CR-4b3 | The temper of the companion | Done 30 Dec, `dev-log-cr-4b3.md` |
| NAV-4 | Ships give way | Done 30 Dec, `dev-log-nav-4.md` |
| CR-4c | Change of ships | Done 31 Dec, `dev-log-cr-4c.md` |
| ECO-1a | Wages and food | Done 31 Dec, `dev-log-eco-1a.md` |
| EASY-1 | Rules of the cabin boy | Done 31 Dec, `dev-log-easy-1.md` |
| ECO-1b | Sharing the plunder | Done 31 Dec, `dev-log-eco-1b.md` |
| ECO-1c | A village pays its guard | Done 1 Jan, `dev-log-eco-1c.md` |
| FIX-2 | No twin goals, an X on the card of a village | Done 1 Jan, `dev-log-fix-2.md` |
| BT-1 | The parts of a ship | Done 1 Jan, `dev-log-bt-1.md` |
| FIX-3 | A companion off a port, a bot that dithers | Done 1 Jan, `dev-log-fix-3.md` |
| CR-5a | One target with the companion | Done 1 Jan, `dev-log-cr-5a.md` |

Each step: the usual rules of the Project (version bump, tests, two arenas, zip, Install and Commit, code of the day). After LS-6: a short review of LS with the developer (is Solo still boring? what to deepen), then the open economy items and O1.
