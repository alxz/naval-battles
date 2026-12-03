# World idea D96 (proposed, 3 Dec 2026): boarding parties and boarding tactics

Your idea (3 Dec), recorded by D37: M4 has started, so it is not added to M4. M4 keeps the short automatic boarding (rounds, D93). This idea is a later deeper version on top of it, best before or with PvP.

## The idea
- **Before the attack** (or in a pause before the grapple) the player sets the **boarding party**: how many men go over, how many stay at the sails and guns.
- **Veterans:** men who have been in boardings gain experience; a party with veterans fights better (a bonus per veteran, capped).
- **At the start of the boarding** the player chooses **where to land**: the whole party in one place, or 2–3 groups at different places of the enemy ship (bow, waist, stern / quarterdeck).
- **The clash:** the defender also places its men (a bot by a simple rule; a human player in PvP); each place is fought out; the result shows whether the plan and the men's quality beat the defence.
- Useful against bots, best against live players (PvP).

## How it fits what we have
- M4-2 rounds already give the frame: `boardingPower` per side, losses per round, surrender check, repel. A "place" is the same fight with a part of each crew; the ship is taken when the defence breaks in the key place (the quarterdeck / the colours) or the defender strikes.
- Veterans: a per-crew number `veterans` (0..crew), grows by survivors of each won boarding, shrinks with losses; power × (1 + v × veteranBonus / crew).
- Party size: the men left aboard keep the ship sailing (`sailCrew`) and some guns manned; a large party is stronger but leaves the ship slow and silent.

## Small first version (when its time comes)
1. Party size slider (25 / 50 / 75 / 100% of the crew) before pressing BOARD; veterans as one number with a small bonus; the rest automatic.
2. Then landing places: 1 or 2 groups (bow / stern), the defender splits by a fixed rule; the fight per place in the same rounds.
3. Then 3 places, the quarterdeck rule, and the PvP side (needs the backend, M9+).

## Where it could go
After M4 and Squadrons, with M6 "Captain" (skills and crew experience live there), or as its own milestone before PvP. To be decided at the R2 schedule review (D36).
