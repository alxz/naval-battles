# VB-2c: night, ambush, the burning field

25 December 2026, decision D168. Plan: `vb-2-plan-ru.md` (Russian).

## A new idea: a choice without a best button
Every new trick is good for something, costs something and has an answer.

## Night: lights
- **No lights**: the blows of the village are weaker in round 1, but 30% get lost and come a round late.
- **Torches**: all come together with +10 spirit, but seen; a party in the forest is noticed more often. Best when the village has been alarmed.
- **A bonfire** of the village lights one road (at the forest, else the bushes, else the gate): no darkness there, and you see who stands in the bushes. A burning field lights everybody.

## An ambush in the bushes
Half of a post (4 men or more) hides before its road and strikes once, in round 1, before the fight. RUSH loses most (x1.3), VOLLEY x1, HOLD x0.4; at night both sides miss (x0.7). If nobody comes that way, it sat for nothing and is a round late. A spy finds it. Before a first round through bushes the screen warns.

## The burning field
Only cane or wheat before an open gate burns: Jamaica north, Cuba south, Puerto Rico south, Antigua north, Monte Cristi. The wind of the map sends the smoke over the village (good for the attackers), over the beach (good for the village) or over one side (good for those who walk there). No wind, no fire; the village may light it too; WATER halves the smoke. The price: for 20 minutes the field is black, income and plunder are smaller.

## Who may do what
- The attacker: lights and field, two buttons over START.
- A captain on the walls: one of NONE, AMBUSH, BONFIRE, BURN; only those possible here and now are shown.
- Bots, bosun and elder try these in their heads (AI-1) and take what helps.
- A village without a captain: a bonfire on 40% of the nights, an ambush in 35% of the storms where there are bushes.

## LAN
An ambush and a planned fire are secret and never sent to the attacker; a bonfire is seen by all. A bot does not know of an ambush, only that bushes may hold one.

## Report
New lines: how they came at night, the bonfire, the smoke and who lit it, the ambush and whom it killed.

## Measured
Wins of the bosun in his head, 3000 battles each, a stockade, 30 men to 24: day 66%; night without lights 82%, with torches 68%; alarmed: without lights 48%, torches 64%; a bonfire at the gate: without lights 72%, torches 68%; by day, smoke over the village 81%, over the beach 51%. In a place with bushes: an ambush always 80%, never 91%.

Four arenas of 90 minutes (seeds 5150, 777, 42, 43): 60 storms by bots, 51 won (85%; before 24 of 28), warnings 0. At night 28 times without lights, once with torches; 12 bonfires, 7 ambushes (6 struck). **No bot burnt a field**: there are only five such villages, and the brain burns bread only when short of men (test: 26 against 24 more often than not, 40 against 24 hardly ever).

## Numbers
`client/src/data/assault.json`: `night`, `ambush`, `burn`. Rules: `setStage`, `inTheDark`, `smokeOn`, `ambushKills` in `sim/assault.ts`; `hasField`, `richesNow` in `sim/villageLand.ts`; `smokeNow`, `bonfireAt`, `tricksOpen` in `sim/villageAssault.ts`.
