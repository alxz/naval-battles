# "Solo depth" plan (proposal, 22 Dec 2026)

Status: **a proposal, waiting for the developer's decisions**; no code yet. Reason: the Solo test of 22 Dec (logs `naval-battle-log-2026-12-22-0926.txt` and `-1052.txt`: one battle, 80 game minutes, a sloop of the French navy) and the list of ideas after it. Russian copy: `solo-depth-plan-ru.md`.

## 1. What the logs show
- Besides the player only **one** ship of nine fired (BRIGANTINE 7, 16 balls); the other eight fired none. One ship was sunk in 80 minutes, by the player.
- **Cause 1, the bots' target.** In Solo every foreign bot gets one enemy, the player (`SeaScene.steerTarget`), and all foreigners are on one team (`applySide`: team 1). Spain, England and the pirates are no enemies of each other. LAN has the same rule (`lanBattle.duties`), the arena does not.
- **Cause 2, the port trap.** SLOOP 8, the only pirate of the world, lay in Santo Domingo from 23:00 to the end of the log (57 min, hull 86%). Her fee is paid, she has no gold for repairs in an enemy port, and the bot waits for a full repair (`paysAt` checks the fee only).
- Meanwhile the Dutchman's hunt called one hunter: that same ship. A hunt job could name only her too.
- A sunk bot is not replaced in Solo.
- The goal of the battle (VIP) was lost at 16:00 and no new one came: 64 minutes without a goal.
- Of 12 finds the player saw one and took none; 7 appeared while he lay in Leogane (3:51-34:12).
- 2 jobs done in 80 minutes; epics open after five.
- CARAVEL 2 and FLUYT 9 collided four times in the channel by Gonave; the caravel has 30% hull left.
- In all 16 villages with a chest it reached the cap of 800 (12,800 gold lies idle).
- The player's gunnery: 38 balls, 6 hull hits (16%); the brigantine 16 / 3 (19%). One fight of 2 min 21 s: too little to judge balance.

## 2. Prototype check (outside the repository, the same `sim/` rules, the player lies in port)
60 minutes, seeds 11, 222, 3333:

| | Today | Nations at war | + port trap fixed |
|---|---|---|---|
| Shots | 8 / 33 / 36 | 207 / 206 / 176 | 233 / 180 / 122 |
| Sunk | 0 / 1 / 1 | 3 / 2 / 3 | 3 / 1 / 2 |
| Captured | 0 / 1 / 1 | 6 / 5 / 0 | 10 / 4 / 1 |
| Stuck in port over 15 min | none | 1 / 1 / 2 | none |

The seed of the test, 503003829: 4 shots in 80 minutes today; 142 in 60 with the nations at war. Conclusion: both fixes are needed, and lost ships must be replaced, or the sea empties.

## 3. Steps
| Step | First version | Later |
|---|---|---|
| **LIFE-1 A living sea** (done 22 Dec, D123, `dev-log-life-1.md`) | bot targets by flag and the war of nations (Solo and LAN); a bot without money leaves the port; a new ship for a lost one sails from a port of her nation; at least 2 enemy warships afloat; a new goal after a done or lost one; no finds appear while the captain lies in port | bots plan together, ambushes |
| **JOB-1 Pins** (done 22 Dec, D124, `dev-log-job-1.md`) | port, village, the agent's circle; for a hunt the last known place, not a live mark; an arrow at the screen edge | several jobs at once |
| **HC-6b PC gun panel** (done 22 Dec, together with LIFE-1) | as proposed on 21 Dec | |
| **SO-1 Standing orders** (done 22 Dec, D126, `dev-log-so-1.md`) | the table of section 4: go on, evade, stop with an alarm; the "call friends" tick; speed without lanterns | SO-2 attack (done 22 Dec, D128, `dev-log-so-2.md`), SO-3 escort a merchant |
| **TAV-1 Tavern** (done 22 Dec, D129, `dev-log-tav-1.md`; the governor task is left for later) | a TAVERN tab: 2-3 people to talk to, lines in JSON; a rumour sets a pin, news for gold, the governor gives a task | reputation by nation |
| **TAV-2** (done 22 Dec, D130, `dev-log-tav-2.md`) | remarks on the tavern and the letters | |
| **TAV-3** (done 22 Dec, D131, `dev-log-tav-3.md`) | clickable tables, a passing guest, small fixes of the room | |
| **TAV-4** (done 23 Dec, D132, `dev-log-tav-4.md`) | fixes from your test: goals window, port button, tavern windows, zoom | hiring a new crew in the tavern (your ideas to come) |
| **UI-9** (done 23 Dec, D133, `dev-log-ui-9.md`) | keys, only important messages; proposals: `solo-career-plan-en.md`, `battle-brief-en.md` | your answers to their questions |
| **AUD-1a** (done 23 Dec, D134, `dev-log-aud-1a.md`) | fixes from the audit: the save, the host and the network | AUD-1b rules, AUD-1c pace of the bots, AUD-2... splitting files |
| **AUD-1b** (done 23 Dec, D135, `dev-log-aud-1b.md`) | rule errors in `sim/`, a new arena baseline | AUD-1c pace of the bots (B6) and bounties of bots (B11) |
| **AUD-1c** (done 23 Dec, D136, `dev-log-aud-1c.md`) | pace (B6) and bounties (B11) of the bots | linter, AUD-2... splitting files |
| **LAN-1** (done 23 Dec, D137, `dev-log-lan-1.md`) | the town on LAN: board, tavern, a race for jobs and rumours; guards pass straits | AUD-2 splitting files; question: should a merchant wait for her guard |
| **AUD-2** (done 23 Dec, D138, `dev-log-aud-2.md`) | the build label in its own file, the history of builds in the docs | AUD-3... splitting files |
| **CV-1** (done 23 Dec, D139, `dev-log-cv-1.md`) | on a LAN a merchant waits up to 3 minutes for her guard | |
| **AUD-3** (done 23 Dec, D140, `dev-log-aud-3.md`) | the types of `sim/` sorted by topic | boarding BS-1a..d, then the rest of the audit |
| **BS-1a** (done 24 Dec, D141, `dev-log-bs-1a.md`) | new rules of boarding | BS-1b: the new screen |
| **BS-1b** (done 24 Dec, D142, `dev-log-bs-1b.md`) | the new boarding screen | BS-1c: the full animation and the sounds |
| **BS-1c** (done 24 Dec, D143, `dev-log-bs-1c.md`) | the animation and sounds of boarding | BS-1d: the cry and bluff on a LAN |
| **BS-1d** (done 24 Dec, D144, `dev-log-bs-1d.md`) | the secret of the bot stays on the LAN host | VB-1: the village fight; the captains duel waits |
| **AG-1** (done 24 Dec, D145, `dev-log-ag-1.md`) | the boats pull a grounded captain off | VB-1: the village fight |
| **VB-1a** (done 24 Dec, D146, `dev-log-vb-1a.md`) | the rules of the village battle, bots and tests | VB-1b: the screen |
| **VB-1b** (done 24 Dec, D147, `dev-log-vb-1b.md`) | the battle screen, PC and phone | VB-1c: animation, smoke, fire, night, sounds |
| **VB-1c** (done 24 Dec, D148, `dev-log-vb-1c.md`) | the look of the sketch, the round acted out, sounds | VB-1d: LAN |
| **VB-1d** (done 24 Dec, D149, `dev-log-vb-1d.md`) | the guard, the alarm, the living answer to the terms | what comes next: `next-stages-plan-en.md` |
| **VB-1e** (done 24 Dec, D150, `dev-log-vb-1e.md`) | your own village on the field of the battle | |
| **VB-1f** (done 24 Dec, D151, `dev-log-vb-1f.md`) | iPad fixes, the defence plan, arms, AUTO | |
| **ST-1** (done 24 Dec, D152, `dev-log-st-1.md`) | raking fire, three characters of captains | |
| **LAN-2** (done 24 Dec, D153, `dev-log-lan-2.md`) | rivals over the network | |
| **ST-2** (done 25 Dec, D154, `dev-log-st-2.md`) | wounds of a ship | |
| **LAN-3** (done 25 Dec, D155, `dev-log-lan-3.md`) | own flag for every captain in LAN | |
| **LAN-4** (done 25 Dec, D156, `dev-log-lan-4.md`) | Kept settings, one captain for a village, the defence from the walls | |
| **CR-0** (done 25 Dec, D157, `dev-log-cr-0.md`) | The free captain and his save | |
| **MIS-1** (done 25 Dec, D158, `dev-log-mis-1.md`) | Three special jobs | |
| **CR-1** (done 25 Dec, D159, `dev-log-cr-1.md`) | Reputation with witnesses | |
| **SH-1** (done 25 Dec, D160, `dev-log-sh-1.md`) | The shipyard | |
| **CR-2** (done 25 Dec, D161, `dev-log-cr-2.md`) | Captain skills | |
| **VB-2a** (done 25 Dec, D162, `dev-log-vb-2a.md`) | Two tempos of a storm | |
| **LOG-1** (done 25 Dec, D163, `dev-log-log-1.md`) | A report of every fight, three northern villages | |
| **NAV-1** (done 25 Dec, D164, `dev-log-nav-1.md`) | The helmsman keeps clear of ships | |
| **UI-10** (done 25 Dec, D165, `dev-log-ui-10.md`) | The captain, the shipyard, the star, the letters | |
| **VB-2b** (done 25 Dec, D166, `dev-log-vb-2b.md`) | The land of the villages and the forest path | |
| **AI-1** (done 25 Dec, D167, `dev-log-ai-1.md`) | One brain for all computers | |
| **VB-2c** (done 25 Dec, D168, `dev-log-vb-2c.md`) | Night, ambush, burning field | |
| **FIX-1** (done 26 Dec, D169, `dev-log-fix-1.md`) | A captain in a taken merchant | |
| **VB-2d** (done 26 Dec, D170, `dev-log-vb-2d.md`) | Guns at a village | |
| **MOB-1** (done 26 Dec, D171, `dev-log-mob-1.md`) | Touch screen: modes, menu, short messages | |
| **MOB-2** (done 26 Dec, D172, `dev-log-mob-2.md`) | Touch screen: helm, fight camera, map, letters | |
| **MOB-3** (done 26 Dec, D173, `dev-log-mob-3.md`) | Touch screen: fire joystick, levels of help | |
| **MOB-3b** (done 26 Dec, D174, `dev-log-mob-3b.md`) | Touch screen: port squares, short battle buttons, closer look | |
| **MOB-4** (done 26 Dec, D175, `dev-log-mob-4.md`) | Phone: sleep and return | |
| **MOB-5** (done 26 Dec, D176, `dev-log-mob-5.md`) | Network: tunnel, safety, signs | Next: a trial, MOB-6 ship prediction |
| **VB-2e** (done 26 Dec, D177, `dev-log-vb-2e.md`) | Relief and siege | |
| **VB-2f** (done 26 Dec, D178, `dev-log-vb-2f.md`) | Spies and people | |
| **ST-3** (done 26 Dec, D179, `dev-log-st-3.md`) | Manoeuvres | |
| **UI-11** (done 26 Dec, D180, `dev-log-ui-11.md`) | One letter size | |
| **CR-3a** (done 27 Dec, D181, `dev-log-cr-3a.md`) | The governor | |
| **CR-3b** (done 27 Dec, D182, `dev-log-cr-3b.md`) | Hunt and guard | |
| **REP-1** (done 27 Dec, D183, `dev-log-rep-1.md`) | Reputation | |
| **FUN-1** (done 27 Dec, D184, `dev-log-fun-1.md`) | Life on board | |
| **FUN-2** (done 27 Dec, D185, `dev-log-fun-2.md`) | Sirens, St Elmo's fire, requests | |
| **HYD-1** (done 27 Dec, D186, `dev-log-hyd-1.md`) | The hydra | |
| **AU2-1a** (done 27 Dec, D187, `dev-log-au2-1a.md`) | Repairs after the second audit | |
| **AU2-1b** (done 27 Dec, D188, `dev-log-au2-1b.md`) | The shore and the purse | |
| **AU2-1c** (done 27 Dec, D189, `dev-log-au2-1c.md`) | A bot digs lying still | |
| **AU2-2 .. AU2-13** (done 28 Dec, D190, `dev-log-au2-split.md`) | Tools; the big files in parts | |
| **AU2-14** (done 28 Dec, D191, `dev-log-au2-14.md`) | Two old bugs | |
| **NET-1** (done 28 Dec, D192, `dev-log-net-1.md`) | Honest and thrifty snapshot | |
| **CR-4a** (done 28 Dec, D193, `dev-log-cr-4a.md`) | Squadron: one companion | |
| **NET-3** (done 28 Dec, D194, `dev-log-net-3.md`) | The key of the owner | |
| **CR-4b** (done 28 Dec, D195, `dev-log-cr-4b.md`) | Squadron: orders and port | |
| **L10N-1** (done 29 Dec, D196, `dev-log-l10n-1.md`) | Three languages: the base | |
| **L10N-2a** (done 29 Dec, D197, `dev-log-l10n-2a.md`) | Messages on their way to the screen | |
| **L10N-2b** (done 29 Dec, D198, `dev-log-l10n-2b.md`) | The sea in three languages | |
| **L10N-3** (done 29 Dec, D199, `dev-log-l10n-3.md`) | The shore in three languages | |
| **L10N-5** (done 29 Dec, D200, `dev-log-l10n-5.md`) | Fights, legends, gazette and LAN in three languages | |
| **KID-1** (done 29 Dec, D201, `dev-log-kid-1.md`) | Guide for young sailors | |
| **CR-4b2** (done 30 Dec, D202, `dev-log-cr-4b2.md`) | Companion: rest, repair, distance | |
| **UI-12** (done 30 Dec, D203, `dev-log-ui-12.md`) | A quiet screen | |
| **FLAG-1** (done 30 Dec, D204, `dev-log-flag-1.md`) | Flags on the ships | |
| **NAV-2** (done 30 Dec, D205, `dev-log-nav-2.md`) | The companion keeps up | |
| **NAV-3** (done 30 Dec, D206, `dev-log-nav-3.md`) | Every bot beats to windward the new way | |
| **CR-4b3** (done 30 Dec, D207, `dev-log-cr-4b3.md`) | The temper of the companion | |
| **NAV-4** (done 30 Dec, D208, `dev-log-nav-4.md`) | Ships give way | |
| **CR-4c** (done 31 Dec, D209, `dev-log-cr-4c.md`) | Change of ships | |
| **ECO-1a** (done 31 Dec, D210, `dev-log-eco-1a.md`) | Wages and food | |
| **EASY-1** (done 31 Dec, D211, `dev-log-easy-1.md`) | Rules of the cabin boy | |
| **ECO-1b** (done 31 Dec, D212, `dev-log-eco-1b.md`) | Sharing the plunder | |
| **ECO-1c** (done 1 Jan, D213, `dev-log-eco-1c.md`) | A village pays its guard | |
| **FIX-2** (done 1 Jan, D214, `dev-log-fix-2.md`) | No twin goals, an X on the card of a village | |
| **BT-1** (done 1 Jan, D215, `dev-log-bt-1.md`) | The parts of a ship | |
| **FIX-3** (done 1 Jan, D216, `dev-log-fix-3.md`) | A companion off a port, a bot that dithers | |
| **CR-5a** (done 1 Jan, D217, `dev-log-cr-5a.md`) | One target with the companion | |
| **VB-1 Village battle** | a full-screen window, three sectors (left, centre, right), men and a style for each | VB-2 defend your village, VB-3 storm a port |
| **E2-5 Villages and the Dutch** | supplies for gold, a limited stock; a boat carries the chest to the owner (prey); a Dutch trading post in every port of the nations: its own purse, it pays the insurance and the escorts | the E2 market |
| **NET-1 / PACK-1** | section 6 | O1 in Python |

## 4. Standing orders for the helmsman and the bosun (SO)
A window of five rows, opened from the chart (M). On top three ready sets: CAREFUL / KEEP THE ROUTE / HUNTER. "Tell friends" is a tick beside any order, not an option of its own.

| Meeting | Orders | Default |
|---|---|---|
| Merchant | go on / attack (take or sink) / offer escort | go on |
| Warship of another nation | go on / evade / attack | evade |
| Pirate or renegade | go on / evade / attack | evade |
| Legend | go on / evade / stop with an alarm / attack with friends | evade |
| A village fires | **go round beyond 220 m** / go on / silence the guns / silence them and offer a landing | go round |

Rules: after the meeting the ship returns to the route; an attack breaks off below 60% hull; the player always decides the boarding and landing plan; the player's rudder cancels the order. Today the helmsman takes in 25% of the sails when an enemy is near (F13); when evading he sets them all.

Base in the code: `helmStep`, `fleeHeading`, `callForHelp`, `thinkBot` (in LAN a bot already sails the ship of an absent captain). New: circles to avoid in the helmsman's grid.

**Speed without lanterns:** at night a limit of x0.65, except in lit places (a port, 700 m from a lighthouse). One rule for all, so a fleeing bot puts out its lights only when the pursuer cannot see it.

## 5. Economy: what exists
- E1-5 is done in ports: chain, grape and hands are sold. Villages sell nothing for gold; your own village refills you for free.
- There is one Dutch purse for the whole world (4707 gold in the log). The decision of 16 Dec was "each Dutch town its own", but **the map has no Dutch port**. Option A: trading posts in three existing ports, the map stays. Option B: a new port (St Eustatius), the map is rebuilt. Recommended: A.

## 6. Network and portability (checked 22 Dec)
- Traffic today, 14 bots and 2 captains: 46 KB/s per player at 30 snapshots a second. 10 a second with compression: 8 KB/s. The price is a later picture, so prediction of your own ship comes first (`world-ideas-lan-prediction-*`).
- **The game host stays on Node**: it runs the same TypeScript `sim/`. Python is for accounts, saves and scores (plan 5.7).
- Solo without installing exists: one HTML from `npm run build:test` (10.7 MB).
- LAN without installing: the built host, `dist`, the `ws` package and one Node file ran from an empty folder without npm. Checked on Linux, not yet on Windows. It needs a packing script and `PLAY.bat`; guests join by browser.
- Friends over the internet: a tunnel (D3 in `world-ideas-distribution-*`).

## 7. Decided (22 Dec)
1. LIFE-1 first: done; JOB-1 done.
2. The "attack" order in the second delivery (SO-2): **yes**.
3. The Dutch: **a trading post in every port of the nations** (not in three). The posts pay the insurance of the traders and the reward of the escorts. Step E2-5.
4. Epics **after three jobs** (`EPIC_AFTER_JOBS`), it may change later.
