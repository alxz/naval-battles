# Idea: credit for a sinking by contribution (11 Dec 2026, parked, D37)

## Developer's decisions (11 Dec, after reading this proposal)
1. At a sinking, find who contributed most by the damage done to the ship: **hull + crew + sails** all count. The last ball gives a small bonus. What is shared is **winning points** (score).
2. **No gold for a sinking**, except when the sinking fulfils a **contract** (the planned contracts, bounty hunters and privateers system).
3. The **battle statistics of every ship** count the points earned in the battle, beside the gold earned in the game. Every ship sunk and every ship captured in boarding adds points.
4. **Bots share the winning points too**; their names appear in the final table.
5. In multiplayer every player also gets a **goal** (earn points, sink enemies, find and capture a pirate or trader ship without sinking her, ...). The Solo goal mechanism (`view/goal.ts`) is moved to the multiplayer game. When one player reaches his goal, **every player online** is told: a message in the middle of the screen with the winner's name and the result, written to the game log, which goes away after 10 s or by a click on X.

**Built in MP 12 (points 1-4); MP-13 (12 Dec) built point 5 and the table: `docs/dev-log-mp-13.md`.**

Build order proposed: MP-12 = points by contribution (ledger of hull + crew + sails damage per ship, sharing, last-ball bonus, statistics and the final table with bots); MP-13 = goals in multiplayer with the announcement. The gold rule (2) needs no code now: the gold of a sinking stays 0 until contracts exist.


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
