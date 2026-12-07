# M4c-6: your friends come to your fight (7 Dec 2026, `M4c 6`)

Your note: friendly bots do not help in attacks; they acted only on what they had seen themselves (M4b).

- `sim/friends.ts`: `fightOf` (the nearest enemy you see within 1500 m), `canCome` (warship of your side, afloat, hull at least 45%, not boarding, within 5000 m), `callFriends` (every 5 s: the friend gets the enemy as its target and a contact at the place you saw it; a friend that already sees an enemy of its own keeps fighting that one). Called from `stepWorld` in battles with a player only; the arena is unchanged. No random numbers.
- Numbers: `data/friends.json`.
- Tests: `friends.test.ts` (4): fight choice, call, beat and range, and a friend in trade mode really closes 500 m+ in 90 s.
- Arena: no player there, so the 90 min arenas are the same as M4c-5c (warnings 0).
- Parked: friends covering a boarding, retreat orders, squadron commands (Squadrons step).
