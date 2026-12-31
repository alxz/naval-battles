# ECO-1b: sharing the plunder

31 December 2026, decision D212. Plan: `upkeep-plan-ru.md`, section 2. A career by the captain's rules only. Picture: `art/eco-1b/eco-1b-screens.png`.

| Answer | To the crew | What follows |
|---|---|---|
| like brothers | a half | two days of good cheer (guns 10% faster, repairs too); once a day +1 with the Brotherhood |
| by the custom | a quarter | nothing; also when the card is shut |
| all mine | nothing | guns 15% slower for a day; the third time in a row 10% of the men leave in the next port |

A fourth button, ALWAYS BY THE CUSTOM, takes the card away; the button PLUNDER of the port card (REPAIR) brings it back.

## The heap
The gold is his at once; `CareerState.shares.heap` remembers what is not shared yet: sold prizes (after duty and the Crown), holds of taken ships, salvage, ransoms, chests, the galleon. Not: jobs, his own old ship, a retaken ship, bounties, finds. The card comes from `least` (100) gold on, in a quiet hour.

## How
`sim/shares.ts` `stepShares` (in `stepCareer`, after `stepCaptain`: the haggled part of a prize counts), command `shareOut` (`brothers`, `fair`, `mine`, `always`, `ask`; host only), events `shareOut`, `mutiny`, numbers `data/shares.json`. `ShipState.grim.greedy` is written by `stepUpkeep`. The card is `IncidentCard`, now generic (`AskView<K>`, `shut` = what closing means). Words `view/shares.ts`.

## Minor decisions
- The crews of companions share the same heap.
- Any share forgives earlier greed; anger from greed and from unpaid wages do not add up.
- A lost ship takes the unshared heap with it.

## Left out
- Solo: the plan had a silent quarter; the developer chose "career only" for wages, so not made.
- LAN: a prize shared between friends by what each did in the fight: a rule of its own, waits for a decision.
