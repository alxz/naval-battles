# AUD-0: code audit of "Cane, Salt & Gunpowder" (23 Dec 2026)

Code: `origin/main` `de81299`, version `UI-9`. No code was changed: this is a report only. Paths start at `client/`.

## 1. In short
- The architecture is healthy: `sim/` is pure, there is no `any`, one seed gives one result, the whole world fits into JSON.
- Found: **5 important bugs (A)**, **10 medium (B)**, **11 small (C)** and **7 suspicions (S)**.
- The one a player notices most: **a Solo battle is never restored** (A1). Reload the page and the battle is gone.
- The most dangerous one for LAN: **one message or one address stops the host** (A2, A3).
- Several silent bugs share one cause: the rules inside the world step **do not see the events of commands** (A5). So hunts and bounties go unpaid, and maps from villages never drop.

## 2. Baseline (taken before any change)
| Check | Result |
|---|---|
| `npm test` | 1779 tests in 236 files, all green |
| `tsc`, builds of the game, test page, host, headless | no errors |
| Arena 90 min, seed 5150 | 22 wins, 48 collisions, warnings 0, fingerprint `da162947b63a3b0f` |
| Arena 90 min, seed 777 | 44 collisions, warnings 0, fingerprint `09a19a9b0d6e21ba` |
| Screenshots | 9 screens on PC 1280x720 and 9 on a phone 844x390 |

A fingerprint is the start of the SHA-256 of the log without its `started` and `build:` lines. The same fingerprint after a refactor means the behaviour did not change.

## 3. Important bugs (A)

### A1. A Solo battle is not restored after a page reload
- **Where:** `src/scenes/SeaScene.ts:3455` writes `v: 1`; `src/view/sessionSave.ts:9, 67` accepts only `SESSION_VERSION = 2`.
- **What happens:** the phone drops the page, or you press F5. The game finds the save, takes it for an old one, deletes it and shows the title. The battle is lost. This dates from LIFE-1, when the version was raised on one side only.
- **Reproduce:** start Solo, wait 5 s, press F5. Checked in Chrome, as a PC and as a phone.
- **Why the tests are silent:** the test builds its own snapshot with the right version and never checks the scene.
- **Proposal:** `saveSession` sets the version itself; the scene does not pass one. A save-then-load test. The format stays.

### A2. One wrong message from a player stops the LAN host
- **Where:** `src/net/protocol.ts:66` checks only the command type and the ship number; `src/sim/commands.ts:76` and `:156` trust the content. The command runs in the host's clock, where only `uncaughtException` catches it (`host/lanHost.ts:586`), and that ends the process with code 1. `serve.mjs:39` does not restart after code 1.
- **What happens:** the game is over for everybody.
- **Reproduce:** send `{"t":"cmd","c":{"type":"setRoute","shipId":1}}`. Checked on a live host.
- **Proposal:** check the fields of every command before the queue (finite numbers, known words, an array of points), and catch an error of a step so that one command cannot end the host. The protocol stays: correct messages are the same.

### A3. One address in a browser stops the LAN host
- **Where:** `host/lanHost.ts:171`, `new URL(req.url, ...)` with no guard.
- **Reproduce:** `curl --path-as-is http://host:4200//`. Checked: `HOST CRASHED: TypeError: Invalid URL`.
- **Proposal:** answer 400 instead. The arena page has the same problem, see C3.

### A4. LAN commands can poison the whole world and skip the reload
- **Where:** `src/sim/commands.ts:72, 105, 134, 137, 201`.
- **What happens:**
  - `setRudder` with a string or `setSails` with no number gives `NaN`. Within 2 s the positions of other ships are `NaN` too.
  - `boardPlan` with a string for a number: both crews are `NaN` and the boarding never ends.
  - `fire` with an unknown side has no reload: 336 balls in 3 s instead of 4.
  - `setAmmo: "constructor"` is accepted as a shot kind.
- **Proposal:** the check from A2 closes this too, plus one test per command.

### A5. The rules inside a step do not see the events of commands
- **Where:** `src/sim/simulation.ts:70-80` puts the events of commands aside, `src/sim/step.ts:184` starts the step with an empty list. Contracts, payouts, maps, lifeboats and convoy fights read the list inside the step.
- **What happens:**
  - **Hunt:** you catch the target, take her and choose SINK. The game says "THE HUNTED SHIP IS GONE" and the job fails.
  - **Bounty:** if the pirate struck first and was boarded afterwards, no bounty is paid. After a fought boarding it is paid.
  - **Insurance** of a merchant is lost in the same kind of capture.
  - **The map from a village (20%)** never drops: 200 storms through the game gave 0 maps; the same rule called directly gave 45 of 200.
- **Proposal:** the step receives the events of the commands at the start of its list. It is one place, but the arenas will change: bots begin to get that money and those maps.

## 4. Medium bugs (B)

| No. | Where | What happens | Reproduce | Proposal |
|---|---|---|---|---|
| B1 | `src/sim/villageGuns.ts:122` | Village guns cover 180° on one side instead of 75° (an arc of 150° is 75° each way): a signed angle is compared without its absolute value. Tolls are affected too | A ship 100 m away at -165° to -90° from seaward: the gun bears; at +75° and beyond it does not | `Math.abs`, a test round the circle. Villages get a little weaker |
| B2 | `src/sim/shore.ts:24`, `src/sim/prize.ts:145`, `src/sim/legends.ts:142, 289, 565` | One number means two things. `-2` is both "abandoned hull" and the guns of Santiago: a ship they sink gives no lifeboats, points or goal. The whirlpool, the ghost and the kraken (`-3, -4, -5`) appear as forts in the log and on the banner | Sink a ship with `byShipId = -2`: 0 lifeboats; with `-1` there is one | Separate constants for causes, outside the range of ports |
| B3 | `src/sim/prize.ts:98-121` | TAKE (moving into the prize) wipes your debt to the Crown, your bounty and your offences: they stay with the old hull. The old hull also loses `homeNation`, so that bot later comes back under your flag and the fleets drift | Debt 900, choose TAKE: no debt | Debt and bounty stay with the captain, the home flag with the ship number |
| B4 | `src/sim/prize.ts:345-346` | A poor port gets richer by buying a prize: the duty is taken on the full price, while the port pays what it has | Treasury 100, prize 6000: treasury 650. Treasury 500: 850 | Duty on the gold really paid. **Your decision is needed** |
| B5 | `src/scenes/SeaScene.ts:1963, 3503`, `src/net/lanBattle.ts:209` | You return to a LAN game: the ship keeps the bot's rudder and circles until you press A or D. After A1 the same will happen in Solo | Rudder -0.75 stays; one and a half turns in 20 s | Centre the rudder on return and on load |
| B6 | `src/sim/bot.ts:157, 168` | Bots work out their sails as if the speed factor were 1. In LAN (x1.5) they want 5 m/s and make 7.5; in Solo (x1.15) they make 5.75. Harbour entry, caravan stations and fights suffer | Measured on a straight run | Pass the factor into the formula. Changes the balance of Solo and LAN, not the arena |
| B7 | `src/sim/commands.ts:108`, `src/sim/condition.ts:143` | A new sloop in LAN keeps the rudder, reload times, "struck" and the boarding ban of the lost ship | `placeShip` after a loss | One list of "what a new life wipes" for players and bots. Gold and debt: **your decision** |
| B8 | `host/lanHost.ts:137, 460` | "Port money" from the settings is not applied after a host restart, and is lost when the leader changes the side | Tick it, SAVE, restart | One function: make the world and apply the settings |
| B9 | `host/lanHost.ts:285, 293`, `host/adminSettings.ts:89` | `/restart` and `/new` are open to the whole network without a token. And any website open on the host's computer can call `/admin/stop` | `curl -X POST` with a foreign `Origin`: the host stopped | Check `Origin`; `/restart` and `/new` only from the host's own pages |
| B10 | `src/net/remoteSimulation.ts:34, 200, 243` | In an x8 arena a "long break" comes after 0.19 s instead of 1.5 s: the clock is multiplied by the speed, the limit is not. The picture resets | A delay of 0.25 s: a reset each time | A limit in real seconds. A possible cause of the old observer freezes |

## 5. Small (C)
- **C1.** `src/sim/weather.ts:188`: a waterspout takes hull points past the common function. A ship with hull 0 stays afloat.
- **C2.** `src/sim/goals.ts:64`: a new goal can name a ship that is already sunk.
- **C3.** `headless/arena.ts:111`: the address `/%` ends the log page together with the running arena. Checked.
- **C4.** `src/view/arenaLog.ts:48`: the `BUILD_LABEL` string has 34,706 characters. That is 27% of the file (not "most of it", as we thought). It goes into the game build and is printed in full on the console and on the arena page.
- **C5.** `tsconfig.json:25`: TypeScript does not check `host/` and `headless/`. I checked them separately: no errors now.
- **C6.** `src/sim/lanterns.ts:14`: a bot learns whether its enemy sees it. That breaks "bots do not cheat".
- **C7.** `src/sim/arena.ts:79-81`: if two ships sink in one step, only one "escaped" mark is cleared.
- **C8.** `src/scenes/SeaScene.ts:603, 2193`: two window listeners are never removed. Harmless now, because the scene is made once.
- **C9.** `tools/make_islands.py` has no Pillow version: running it changed 21 PNG files here. The version should be pinned.
- **C10.** `host/adminSettings.ts`: one wrong field in the settings file resets all of them; `--bots abc` gives `NaN`.
- **C11.** 10 unused exports (`isStruck`, `trueChance`, `setPortInfoAlways` and others) and 6 small code repeats.

## 6. Suspicions (not proven)
- **S1.** A phone held upright or a hidden tab in LAN: events pile up and are played all at once later (`remoteSimulation.receive`).
- **S2.** The autosave turns the whole world and up to 12,000 log lines into text every 4 s. An old phone may stutter.
- **S3.** The host at x8: a step takes about 1.6-3 ms, which is 40-70% of one core on my machine. A weak server may fall behind.
- **S4.** Boarding close to a shore: the defender is placed alongside with no land check and may end up on land.
- **S5.** If you are boarded while a party storms a village, the men ashore vanish. This may be intended.
- **S6.** `(ship.gold ?? 0) + ...` in rewards: a ship whose gold was not rolled yet loses her starting gold. Bots only.
- **S7.** After A1: the discovered chart and the message list are not in the save and are empty after a load.

## 7. Checked and in order
- **One seed, one result:** two arenas of 5 min ended in the same world.
- **The world is JSON:** a copy made through JSON went on in exactly the same way, 5 min of arena and 4 min of Solo (29 ships). There is no hidden state.
- `sim/` has no Phaser, `Math.random` or `Date`; `view/` and `net/` have no Phaser; no `any`, no `@ts-ignore`.
- LAN patches: a missed patch asks for a whole world; player names are cleaned; files and logs cannot be reached through `..`.
- ESLint rules for forgotten `await`, comparisons and `NaN`: 0 findings. `npm audit`: 0 vulnerabilities.

**How deep I looked.** I read the logic of most of `sim/`, `net/`, `host/`, the headless arena, `SeaScene.ts` and the fight flow of `BoardingScreen.ts`. The drawing in the other `scenes/`, most of `view/`, `helm.ts`, `path.ts` and the Python tools were checked by search, linter, tests and screenshots, not line by line. No real iPhone, iPad or Android was used.

**The gap in the tests:** `scenes/` has 20,584 lines and no test, and `lanHost.ts` has none either. That is where A1 and A3 lived. Most `sim/` tests run on the old test sea.

## 8. Plan for splitting the files

### New words
- **Barrel:** a file that only passes on the exports of other files. Old `import` lines keep working.
- **Composition:** a big class holds small ones and gives them the work. As in Java: one field `private aim: AimController` instead of 15 methods in one class.
- **Handler table:** an object "command name: function" instead of a 200-line `switch`.

### Order
Each row is one delivery. The arena fingerprints must stay the same.

| Step | File | Into | Risk |
|---|---|---|---|
| AUD-2 | `view/arenaLog.ts`: `BUILD_LABEL` | `view/buildLabel.ts` (a short string) and `docs/build-history.md`. `vite.test.config.ts` must follow, it searches the file for the string | small; changes delivery rule 2 |
| AUD-3 | `sim/types.ts` (2019) | `sim/types/`: ship, guns, bot, boarding, economy, village, orders, sea, events, world. `types.ts` stays as the barrel | almost none |
| AUD-4 | `STEP_SECONDS` and 8 copies of "30 a second" | `sim/time.ts`. The copies exist because of circular imports | small |
| AUD-5 | `sim/commands.ts` (`applyCommand`, 207 lines) | a handler table by subject, next to the checks from A2 | small |
| AUD-6 | `sim/bot.ts` (2123; `thinkBot` 545) | `sim/bot/`: steering, route, ports, unstick, gunnery, cruise, board, weather, think. `thinkBot` is cut into phases in the same order | medium, the arenas catch it |
| AUD-7…12 | `SeaScene.ts` (4217; `updateFrame` 755) | one at a time: BattleSession (start, load, save), EventFeed (events to messages), WindowManager, AimController, LanSession, ArenaController. Goal: a scene of about 1200 lines | medium |
| AUD-13 | `arenaLog.ts` (`record`, 542) | `view/log/`: counters and lines by subject | small |
| AUD-14 | `Chart.update` (451), `PortTowns.draw` (526), `Hud.update` (224) | methods by drawing layer | small |
| Waits | `BoardingScreen.ts` (1915) | fight flow, drawing, effects | **leave it for now:** the first chat is designing a new boarding screen, so the old one will be thrown away |

### Where OOP helps
**WindowManager** gives the most. In `SeaScene` 15 lines list the open windows by hand (`chart.isOpen() || messages.windowOpen() || ...`), and the lists already differ. Every window gets one interface, `isOpen / close / bounds / pausesSea`, and the manager answers "is anything open?", "what does ESC close?", "does the sea stand still?". The world stays plain JSON.

### New tools (proposed, not added)
1. **ESLint** with `typescript-eslint`, about 10 rules for bugs only, no style rules. It needs two dev dependencies.
2. A type check for `host/` and `headless/` (no dependencies).
3. `npm run baseline`: two arenas and a fingerprint comparison in one command (no dependencies).

## 9. Proposed order of fixes
- **AUD-1a, the arenas do not change:** A1, A2, A3, A4, B5, B8, B9, B10, C3, C5, C10.
- **AUD-1b, the arenas change and we take a new baseline:** A5, B1, B2, B3, B7, C1, C2, C6, C7, and B4 after your decision.
- **AUD-1c, balance:** B6. On its own, so that you can feel the difference in a fight.
- Then AUD-2 and on.

## 10. Questions for you
1. Which findings do we fix? I propose all of A and B, and all of C except C4 and C11 (they belong to the refactor).
2. **B4:** duty on the gold really paid (my proposal), or the port pays the full price and may end up empty?
3. **B3, B7:** what happens to debt, bounty and gold on TAKE and on a loss in LAN? My proposal: debt and bounty stay with the captain, gold goes down with the ship.
4. **B6:** do we fix the pace of the bots? They will be calmer in LAN.
5. **S7:** do we add the discovered chart to the save (a new optional field)?
6. ESLint: yes or no?
