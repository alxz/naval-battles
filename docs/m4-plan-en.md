# M4 "Boarding and Capture": implementation plan (2 Dec 2026)

Status: **confirmed 2 Dec 2026** (D92–D95 accepted; no "strike colours" key and no keeping the old ship for now). Progress: M4-7 (3 Dec, `docs/dev-log-m4-7.md`): sold-prize flag fix, prize shelling penalty, sink salvage, gold line, more Solo ships, toasts, chart click. M4-1, M4-2, M4-3, M4-4 done (M4-4: the player boards with G / BOARD, plunder window, take the ship). M4-6 (3 Dec): answers to fire, boarding messages, stern guns, speeds, pinch zoom, map on M (`docs/dev-log-m4-6.md`). M4-5 first part: lifeboats (3 Dec, `docs/dev-log-m4-5.md`). M4-4b (3 Dec polish): window with flags and OK message, sold ships renewed, final screens and rating with prizes. Idea D97 (Solo sides) is proposed in `docs/world-ideas-solo-scenarios-en.md`. Idea D96 (boarding parties and tactics, 3 Dec) is parked in `docs/world-ideas-m4-boarding-en.md` (D37).
Read with: plan v0.7 section 4.7 (capture and boarding), D64 (survivors join the winner), D84 (lifeboats), world-ideas section 8 (surrender after 60% losses).
Version labels: `M4 1`, `M4 2`, … one per step. Every step: Vitest, build, `build:test`, headless arena 90 min seed 5150, EN+RU dev log.

---

## 1. What the best games teach us

| Game | What works | What we take | What we skip |
|---|---|---|---|
| **Sid Meier's Pirates!** (1987 / 2004) | Merchants often give up without a fight; capture is the normal end of a fight, sinking is the loss of the prize; a beaten crew partly joins you; one short decisive scene | surrender is common for traders, especially before the black flag; men join the winner (D64); capture is always worth more than sinking | the fencing duel (a mini-game, too much work for the value) |
| **Assassin's Creed IV: Black Flag** | Disable → close in → board takes a few seconds with the ships locked; after capture a clear menu: repair your ship / lower wanted level / send to the fleet | the ships are *locked* for a few seconds of boarding (third ships can join or shoot); a clear 4-button menu after capture; a sinking ship gives only a part of the cargo | the on-foot fight |
| **Corsairs / Sea Dogs** | Prize choices: take the ship, send it, sink, release; your crew size decides the boarding | the four choices of plan 4.7; crew size is the main factor | crew classes (marines, gunners) |
| **Naval Action** | Crew loss before boarding matters (grape shot); a beaten ship can strike its colours; a prize must reach a port | grape shot is *the* way to prepare a boarding; a prize ship sails to port and can be **retaken** on the way | the boarding card game, durability system |
| **World of Sea Battle / Skull and Bones** | Boarding is open only when the target is weak; a clear on-screen "BOARD" prompt | a context button that appears only when boarding is possible | timed QTE |

**Five rules from this:**
1. **Capture pays more than sinking.** Otherwise nobody boards. Sinking gives the score for a ship sunk and nothing of the cargo (a floating crate later, M5).
2. **Surrender is normal, not rare.** A trader that cannot run from a pirate strikes. A warship fights longer.
3. **The player always sees why.** A log line and a label: "STRUCK (crew 18%)", "BOARDING 34 vs 12", "REPELLED".
4. **One decisive, short scene.** Boarding lasts a few seconds (2–12 s) with the ships locked, then a result. No mini-game.
5. **Bots follow the same rules** (architecture rule 3): the same `board` command, the same rolls, no cheating.

---

## 2. Design

### 2.1 Surrender (D92, proposed)

A ship that **strikes its colours** (`struck`):
- lowers its sails (`sailLevel` 0), stops firing, shows a **white flag**, drifts;
- can be boarded with no fight (capture at once);
- can still be shot and sunk by anyone (then it counts as a sinking, the prize is lost);
- **re-hoists** its colours and sails on if no ship of the captor's team is within 500 m for 90 s (no ships parked forever in the arena);
- never strikes inside a port's safe water to an enemy outside it (it is safe there anyway).

**When does a ship strike?** Checked after every hit that kills men, and in every boarding round (with the "boarded" factor):

`c` = crew share left (1 = full)

```
base   = clamp((0.4 - c) / 0.2, 0, 1) ^ 1.5        // 0 above 40% crew, 1 at 20% and below
chance = base × factor  (clamped to 1)
factor = trader × 1.5  ·  enemy under the black flag × 1.3  ·  odds < 0.5 × 1.3
         · hull above 60% × 0.6  ·  being boarded × 1.5  ·  fear above courage × 1.3
```

**The hopeless trader** (Pirates! rule): a trader that is being chased by a ship under the black flag within 300 m, has fear above courage and odds below 0.4, strikes at a weighing (every 3–6 s) with chance 0.35, even with a full crew. A warning shot (near miss) adds fear, so the classic "shot across the bows" works.

**Sails at 20% or less**: the ship does *not* strike for that alone, but it cannot run; it can be boarded and its crew fights (plan 4.7).

**The player** never strikes by a roll (you decide). A voluntary "strike colours" key is **not** in M4 (D95 question 1).

### 2.2 Boarding (D93, proposed: short rounds instead of one roll)

**When:** hull gap ≤ 15 m and relative speed ≤ 5 m/s (plan 4.7 v0.6). Not while either ship is aground. Inside a port's safe water boarding is an offence (like firing).

**Command:** `{ type: 'board', shipId, targetId }`. The player: key **G** (grapple) or the **BOARD** touch button that appears only when boarding is possible. Bots send the same command.

**Grapple:** the two ships are locked (`grapple: { a, b, round, seconds }`): they drift together at the slower speed, neither fires its broadside at the other, other ships can still shoot either of them (and hit both crews: a ball into a locked pair kills men on the hull it hits).

**Struck target:** captured at once (no rounds).

**Fighting target:** rounds of 2 s, at most 6 (12 s):

```
power(ship)  = crew × (1 + 0.04 × Battle + 0.03 × Morale) × roll(0.8 … 1.2)
               × 1.1 if it is the defender  × 0.7 if its crew share < 0.4 (a beaten crew fights worse)
lossOfDefender = k × power(attacker)        k = 0.12 (data)
lossOfAttacker = k × power(defender)
```

After each round:
- the defender rolls surrender (2.1, with "being boarded" × 1.5); strike → **captured**;
- defender crew 0 → **captured**;
- the attacker's crew share below 0.25, or it lost more than half the men it had at the start → **repelled**: the grapple breaks, the attacker waits 30 s before a new try (plan 4.7);
- after round 6 with no result → **repelled** (the ships drift apart).

Why rounds and not one roll (plan 4.7 had one roll): the same formula terms, but (a) the scene takes a few seconds, so the player sees it and a third ship can join (AC4); (b) grape shot fired *before* matters more and more naturally; (c) still deterministic with the seeded RNG and easy to unit test. A tool `tools/boarding_table.py` prints the outcome table (win %, rounds, losses) for every class pair, like `hit_table.py`.

### 2.3 After a capture (D94, proposed)

**At once (everyone):**
- **plunder:** the captor takes the victim's **gold** and as much **cargo** as its hold takes;
- **men join** (D64): up to 5% of the victim's survivors, never above the captor's full crew; the log shows it;
- the captured ship flies the captor's flag (or white until a decision).

**Then the choice** (the player gets a window; bots a rule):

| Choice | Result | Bot rule |
|---|---|---|
| **Take the ship** | you move to it with your crew, gold and cargo; your old ship is left as an empty hulk (gone after 60 s) | never (M4) |
| **Send as prize** | costs a prize crew (half the prize's sailing crew, at least 4); the prize becomes a ship of your team and sails to the nearest friendly port; on arrival you get 50% of its value; **it can be retaken** on the way | if the captor keeps its own sailing crew after the prize crew |
| **Sink (scuttle)** | counts as a ship sunk | warships of a nation with too few men for a prize crew |
| **Release** | it hoists its colours and sails on; nothing gained (reputation later, Stage 2) | traders taken by a nation's warship with too few men |

**Value and gold (placeholder until M5 economy):** `ships.json` gets `valueGold` and `goldMin/goldMax` (what a ship carries) and `holdT` (hold size). A trader carries more gold than a warship. The Solo score line shows gold from M4 on (D30 score = net gold + ships sunk/captured).

**Arena:** a capture counts as a win for the captor (1 point, like a sinking) and a loss for the victim. A prize that reaches port gives the captor +0.5. A captured bot comes back (respawn) when its prize is sold, sunk, released or after 10 min.

### 2.4 Bots

- **New mode `board`**: close in on the target, ease the sails inside 120 m to match its speed, aim the bow 20–30° off its side (alongside, not a ram), send `board` when allowed.
- **Who boards:**
  - any hunter whose target has **struck** (go and take it);
  - **pirates and renegades** also board a fighting target when their crew is ≥ 1.5× the target's and the target is slow (sails < 40% or speed < 2 m/s), after grape shot;
  - nation warships board a struck target only (they sink or capture fighting ones by gunfire).
- **Grape before boarding:** a pirate that plans to board loads grape inside its grape range (already in `bots.json`).
- **Never** a bot boards inside safe water unless it is already an offender.
- Bots stop firing at a struck ship unless it is their prize-to-be and it re-hoisted its colours.

### 2.5 Lifeboats (D84 first version, last step)

After a **sinking** (not a capture): one boat with up to 5% of the survivors rows away for 2 minutes. A ship that touches it takes the men (they join, D64) and a small score. Untouched, it vanishes. No choice, no reputation (later).

### 2.6 What is not in M4 (D37)

Melee mini-game, marines and crew classes, prisoners and ransom, reputation for release / scuttle, red flag "no quarter", the player's voluntary surrender, selling prizes on a market screen (M5), floating loot crates (M5), fleets of captured ships (Squadrons / Stage 2).

---

## 3. Internal critic: risks and answers

| Risk | Answer |
|---|---|
| Struck ships parked forever clutter the arena | re-hoist after 90 s with no captor near; respawn after 10 min |
| Bots cannot steer alongside a moving ship | first only struck or slow targets (a struck ship barely moves: like docking); active boarding only for pirates with slow targets |
| Rounds are harder to balance than one roll | one data file `boarding.json`, a Python table tool, unit tests for every formula, arena counters (boardings, captures, repelled) |
| "Take the ship" touches camera, HUD, Solo goal, player id | its own sub-step (M4-4b), after everything else works; the player's ship id becomes a world field, not a constant |
| Third ships sniping struck ships steal prizes | allowed (it is emergent play); the log says who sank it |
| Surrender too common → fights end too fast | the arena log counts strikes per class; target: traders strike in 40–60% of lost fights, warships in 10–25% |
| Gold without an economy is meaningless | it is only a score in M4; M5 gives it a use (repairs, crew, ships) |
| Scope creep | every extra idea goes to world-ideas (D37) |

---

## 4. Steps

Each step is one delivery (zip + dev log EN/RU + arena log). About one week each at 8–10 h/week.

### M4-1 Surrender (sim + a white flag)
- `data/boarding.json` (surrender curve, factors, re-hoist time, hopeless-trader chance); types in `types.ts`.
- `sim/surrender.ts`: `surrenderChance(...)`, `checkSurrender(world, ship, reason)`, `stepStruck(world)` (re-hoist timer), `isStruck(ship)`.
- Hooks: after a crew-killing hit (`guns.ts`), at a trader's weighing (`bot.ts`).
- Struck ship: sails 0, no fire (fire command ignored), bots skip it as a target to shoot (but remember it), not counted as a threat in `odds`.
- Events and log: `STRUCK: #7 Grey Shark (fluyt) strikes its colours to #2 Sea Wolf (crew 18%, hull 54%)`, `REHOISTS`. Arena summary: strikes per class.
- View: the flag of a struck ship is white; a "STRUCK" tag over it.
- Tests: the curve, the factors, hopeless trader, re-hoist, no fire while struck.

### M4-2 Boarding (sim)
- Command `board`, `canBoard(world, a, b)` (hull gap via `collide.ts`, relative speed), grapple state, rounds, outcomes, cooldown.
- Capture: plunder (gold, cargo, hold), D64 men join, `captured` event; arena win; captured bot → for now scuttled after plunder (choices come in M4-3).
- Bot mode `board` (struck targets for all hunters; slow targets for pirates), grape before boarding.
- `tools/boarding_table.py`; log `BOARDS`, `ROUND`, `CAPTURED`, `REPELLED`; arena counters.
- Data: `ships.json` gets `goldMin`, `goldMax`, `holdT`, `valueGold`.

### M4-3 Prizes (sim)
- Command `prizeDecision { shipId, prizeId, choice: 'take' | 'prize' | 'sink' | 'release' }` (take = player only, M4-4).
- Prize ship: team of the captor, bot mode `prize` (sails to the nearest friendly port, avoids fights, flees), sale on arrival (+50% value, +0.5 arena point), can be boarded and retaken.
- Bot choice rule (2.3); respawn of the original bot when its prize ends.
- Log `PRIZE`, `PRIZE SOLD`, `RETAKEN`, `SCUTTLED`, `RELEASED`.

### M4-4 The player's side
- a) Key G and the **BOARD** button (touch), a boarding bar "BOARDING 34 vs 12" over the locked pair, grapple lines, musket flashes, sounds (`make_sounds.py`: grapple, musket volley, cheer).
- a) **Plunder window** (pauses Solo): gold, cargo, men who join, the four choices (keys 1–4, big buttons on touch).
- a) Solo: a capture counts for the goal like a sinking; being captured = defeat (banner). Gold in the score line. Help (H) text.
- b) **Take the ship**: the player's ship id becomes a world field; camera, HUD, minimap, autopilot follow the new ship; the old hull drifts empty and fades.

### M4-5 Lifeboats, tuning, closing M4
- D84 first version (2.5).
- Tuning by arena logs and `boarding_table.py`; your browser test on PC, iPad, iPhone.
- A 4 h arena (also closes the M3c check).
- Plan v0.7 updated (4.7, M4 checklist, D92–D95), project summary.

**M4 is done when:** in a 90-min arena traders strike in 40–60% of their lost fights, there are ≥ 10 captures and some repelled boardings, prizes reach port and some are retaken, warnings 0; in Solo you can take a fluyt with grape and boarding in under ~5 minutes, choose each of the four options, and a pirate bot can board and take your sloop.

---

## 5. Decisions to confirm

- **D92** Surrender rule 2.1 (curve 40%→20%, factors, hopeless trader, re-hoist after 90 s).
- **D93** Boarding in rounds of 2 s (up to 6), the formula of plan 4.7 kept as "power", k = 0.12.
- **D94** After capture: plunder + D64 at once, then the four choices; bot rule; prize ships can be retaken; gold/value/hold placeholders in `ships.json`.
- **D95** Not in M4: the player's voluntary surrender, melee mini-game, prisoners, reputation, loot crates.

Questions: (1) a voluntary "strike colours" key for the player, now or never? (proposal: later, Stage 2); (2) should "Take the ship" keep your old ship as a second ship following you? (proposal: no, that is Squadrons).
