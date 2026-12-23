# UI-9: keys and only important messages (23 Dec 2026)

## Done
- **TAB** - current goals, **SHIFT+TAB** - messages. A second press closes. The keys are read by event, so a quick press is not lost.
- Help (H) and the how-to page updated.
- **MESSAGES** keeps only what matters. Pop-up cards are unchanged, and so is the battle log file.

| Class | Examples | Shown |
|---|---|---|
| Important | jobs, rumours, goals, gold / cargo / prizes, boarding results, BOARDED!, WANTED!, debts, villages, legends, maps and finds, damage | card and list |
| Passing | night, dawn, lanterns, ship clock, weather, ENEMY IN SIGHT, lookout, helmsman, port fee, "fires on you" | card only |

A new message not in the passing list is kept. The list: `view/messageLog.ts` (`PASSING_TITLES`).

## Checks
1779 tests, `tsc`, three builds; screens 1280x720 and 844x390. `sim/` unchanged, no arenas needed.

## Seen in your 12:45 log
One warning: at 1:09:03 your sloop was aground for over 20 s at Little Inagua.
