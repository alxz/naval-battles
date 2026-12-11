# MP-10: a prize waits for her captor, a tidier logs page (11 Dec 2026, `MP 10`)

Reason: the developer's test of 11 Dec (host + PC + iPad + Android; all logs in one file `csgpd-all-2026-12-11-11h43.txt`, 321 KB, which MP-9 made possible).

## The strange prize (F9), found in the log
`24:01` a human captain wins the boarding against the pirate BRIGANTINE 13 (`CAPTURED ... taken by IPADUSER`, the plunder window opens, 20 s in a LAN game). `24:06` the friendly SLOOP 11 (a bot, same team) grapples the same ship (`struck: taken without a fight`, 0 rounds) and sends her to port as its own prize; `26:13` she is sold: 2625 gold to SLOOP 11. The human gets nothing. Cause: while the window is open the ship lies struck, and a bot hunts any struck enemy within range (`wantsToBoard`, `canBoard`). In Solo the game stops while the window is open, so nothing could interfere; in a LAN game the sea never stops (MP-2). A second case in the same log (SLOOP 4, 29:14) went right: nobody was near.
Fix: `inPlunderWindow(world, shipId)` (`sim/captains.ts`): a ship that a captain has won and not yet decided about is nobody else's. `canBoard` and `wantsToBoard` refuse her. Test `plunderWindow.test.ts`.

## Logs page and files
- The page is light (dark text on cream), every row shows the start of that session (the `started` line of the log; the host: when it started) and its size and age; each has a view link and a `save` link.
- Saved names: `csgp-all-2026-12-11-11h43.txt`, `csgp-NAME-<date>.txt`, `csgp-host-<date>.txt` (Content-Disposition; the date is the host computer's local time).
- The LAN menu folds 10 s after the last press.
- **Garbage collector** (`pruneLogs`): at start and every hour the host removes `session-*` folders and `naval-host-log-*.txt` files older than `--keep-days` (default 5); the newest three always stay (an idle host must not lose all it has); other files in the folder are never touched.

## Answers to the developer's questions (what the code does now)
- Boarding: the winner is the ship that boarded (the attacker, or the defender who wins the wave); the beaten ship takes the winner's team and flag and goes to port as his prize; the sale money goes to the winner (to the bot owner if a bot is the captor). The flag stays the old one only while the plunder window is open (the ship lies still, struck).
- Sunk by a ball: the `sunk` event names the ship that fired the last ball; the score goes to it. Nobody gets gold for a sinking by gunfire (only a captured ship that is then sunk on purpose pays a salvage share). The hits of other ships are not counted. Friendly fire does damage.
- Parked with designs: credit by contribution (`world-ideas-battle-credit-en.md`), bots that do not shoot through friends (`world-ideas-friendly-fire-en.md`, next step MP-11).

## Checks
Unit tests (host side: names, page, prune; sim: the plunder window). Two arenas of 90 min (a `sim/` rule changed).
