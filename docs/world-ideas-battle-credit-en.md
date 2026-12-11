# Idea: credit for a sinking by contribution (11 Dec 2026, parked, D37)

Developer's questions (11 Dec): when several players fight one bot, who is the winner and who is paid? Can the game see who contributed and reward each by his part?

## What the code does now
- A boarding: the winner is the ship that boarded and won; the beaten ship sails under his team and flag; the sale money is his.
- Gunfire: the `sunk` event names the ship that fired the last ball; the score goes to it; nobody is paid gold. The `hit` events already name every shooter (`byShipId`, hull and sails lost), but nothing adds them up.

## Small first version (proposal)
1. **A damage ledger per ship** in the world (`ShipState.damageBy: Record<shipId, hullPoints>`, plain numbers, cleared on respawn): each `hit` adds the hull points lost to the shooter. Hits of a friend do not count. A shared kill is the sum.
2. **At a sinking by gunfire** (and at a boarding win): every enemy shooter with at least 10% of the hull gets a share `damageBy / total` of a **sinking bounty** (a share of the ship's value, e.g. 25%, new number in `prize.json`) and of the score; the last ball gives a small bonus (10% of the pot) so that a finishing shot counts.
3. **A boarding is different:** the boarder takes the ship, but the ships that wore her down earlier get the same ledger share of the **capture price** (the ship's value) only if she is sold as a prize; the boarder keeps the plunder. Easy rule: the pot of a prize is split by the ledger at the moment of capture, the boarder at least 50%.
4. **Log:** `SHARE: SLOOP 11 40%, YOU 35%, IPADUSER 25% of BRIGANTINE 13 (pot 600 gold)`, and a message on the screen of every captain.

## Questions for the developer before it is built
- Is gold for a sinking wanted at all (today only the score moves)? A bounty makes sinking pay like a capture.
- Should the pot also go to bots (so that bots still earn, as they do now through prizes)?
