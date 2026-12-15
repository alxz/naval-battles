# Idea (parked, D37): village toll posts on the passages (VIL-8)

14 Dec, after the E1-2b test. Waiting for a decision.

## Today
- The arena has no villages at all: `createArenaWorld` does not call `makeVillages`.
- Experiment with villages switched on (30 bots, 90 min, two seeds): 2 and 1 storms, 0 warnings.
- Village guns do not fire at traders and a bot's garrison does not grow: a village gives no control of a passage.
- Direct port-to-port routes: 22 of 36 pass within 220 m of some village
  (mostly Ile-a-Vache north, Beata north, Hispaniola south, Juventud north). Computed on direct routes, not on the bots' real tracks.

## First version
1. Villages in the arena.
2. An order: one free warship bot of a side goes to take a "passage" village.
3. A bot's village garrison grows like a captain's.
4. Toll: a foreign merchant within gun range of a flagged village pays (say 80 gold, once per voyage per village) from the treasury of the cargo's port to a port of the owner nation. Empty treasury: the guns fire. Own flag passes free.
5. Toll counter in the port panel (U) and in the log.

## Later
Merchants steer round foreign posts; blockade instead of toll; inspection and seizure of cargo; the player sets the rate; garrison brought by ship.

## Decision (14 Dec)
The first version is built (VIL-8, `dev-log-vil-8.md`). "Later" stays parked.

## Idea: the Netherlands only trades (the developer's question, 14 Dec, waiting)
The Dutch have merchants only: no warships, no villages; they hire escorts. Later: neutrality and a port of their own.

**Decided 14 Dec, built in E1-3:** the Netherlands only trades; a few merchants keep other flags, smugglers stay (`dev-log-e1-3.md`).
