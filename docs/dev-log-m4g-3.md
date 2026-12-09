# M4g-3: more Solo goals, first part of D99 (8 Dec 2026, `M4g 3`)

Two new goals, small first versions (everything in `view/goal.ts`, pure; `sim/` unchanged).

## What you see
- **Earn gold:** "GOAL: EARN 2500 GOLD 900/2500". The purse is 1500, 2500 or 4000. Counted: plunder of a ship you board, a prize of yours sold, the old ship sold when you take a prize as your ship, salvage, a ransom paid to you (not one you pay). Done at the purse; it cannot be lost (it only stops mattering when you sink).
- **Reach a port:** "GOAL: REACH TORTUGA". A Pirate or a Renegade goes to the pirates' haven; the Navy to a port of its nation (not the one you start in; a nation without a port, e.g. the Netherlands, gets "sink N" instead). Done when you lie in the port's safe water and are no offender there.
- Both show the usual way: goals list, short line on the phone, 8 s result in the bosun's place, GOAL DONE! on the banner. The goal's end is also written to the battle log (new).

## The choice
`seed mod 4`: 0 the side's own (sink the named pirate, or take a prize for a Pirate), 1 sink N ships, 2 earn gold, 3 reach a port. A kind that cannot be had (no pirate, no port) becomes "sink N ships". The battle log line now says `seed mod 4 = N` (was even / odd).

## Decisions taken without asking (minor)
- Purses 1500 / 2500 / 4000: a plunder is 50..1200, a sold prize 2000+, so one prize or 2-3 boardings.
- "Earn gold" has no failure; "reach a port" none either.
- The Renegade also goes to the haven (his flag is black).
- Not done: a marker of the goal port on the chart / minimap (parked below).

## Checked
Tests 1065 (7 new in `goal.test.ts`), build, build:test, headless Chrome (PC 1000 x 500, phone 844 x 390) for each side and kind, 90-minute arena seed 5150 (arenas have no goals; this checks nothing else broke).

## Owed / next
- D99 still open: hunt a renegade, escort, survive, blockade. A chart mark for the goal port.
- Next in your order: Squadrons.
