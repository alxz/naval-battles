# M4c-9: bounty and captives (D101, first version) (8 Dec 2026, `M4c 9`)

Small first versions of options 1 and 2 of `world-ideas-mercy-bounty-en.md`.

- **Bounty:** a prize whose first nation was `pirates` brings `bountyShare` (0.5) of its value more when it is sold in a port that has a nation as owner (a haven or an ownerless port pays none). `prizeBounty` in `sim/prize.ts`; the `prizeSold` event carries `bounty`; the arena log, the "PRIZE SOLD" message (`(BOUNTY n)`) show it. Navy bots and traders now have a reason to take pirates alive.
- **Captives:** `menWhoJoin` (`sim/boarding.ts`): besides `joinShare` (5%) a winner with less than `pressBelow` (70%) of its full crew presses `pressShare` (30%) of the beaten crew into service, never above its full crew (`crewCap`). A fight heals the winner's crew. The numbers are in `data/boarding.json`.
- Tests: `boarding.test.ts` (press), `prize.test.ts` (bounty); two older tests adjusted to the new formula.
- Parked: ransom of a struck ship, convoy (needs squadrons), a hanged-captives message, the rescued enemy sailors rule (B1).
