# E1-5b: the host arena, watched by captains (15 December 2026)

Your wish: a server arena that the captains only watch.

## What it is
The admin page has a new setting **Mode**: `Battle` (captains, lobby: as before) or `Arena` (bots only, people watch). It works from the next new sea (SAVE + NEW SEA).
- In Arena mode the host plays the same arena as the headless one and the ARENA button: `createArenaWorld(seed, bots)` with fog, 30 Hz, speed x1 (the setting `speed` still works). Bots 0 = the arena's own number (`data/arena.json`).
- Everybody who opens `http://<host>:4200/?join` is a **watcher**: no lobby, no ship, no orders (the host answers "a watcher gives no orders"). The page shows the arena screen: NEXT, SEE ALL, LOG, LEAVE, the arena panel, the map. The clock is the host's: no pause, `x1` does nothing. LEAVE goes to the start page.
- The arena runs only while somebody watches (as a battle host does while captains are on). The host keeps goals, respawns and duties off in the arena: there are no captains.
- A new sea in Arena mode cuts the connections; the pages come back by themselves (3 s) as watchers of the new sea. `/status` shows `mode` and phase `arena`.
- Spectators get the sight lists of all ships (the host keeps them only for captains in a battle).

## In the code
- `net/lanBattle.ts`: `LanOptions.arena`, `HostCore.arenaMode`, watcher `join` (shipId -1), `leave`, `command` refusal, `step` skips goals, `welcome` has `arena: true`; `slimWorld` keeps `sight` for an arena.
- `net/protocol.ts` welcome `arena?`; `net/lanClient.ts` `arena`; `scenes/SeaScene.ts` `watchLanArena`, `watching()`.
- `host/adminSettings.ts` `mode`, `host/adminPage.ts` select, `host/lanHost.ts` (arena starts at once, new sea cuts sockets).
- Tests: `net/lanArena.test.ts` (6) and a `mode` test in `host/adminSettings.test.ts`: 1380 in all.

## Checked
Live host test with a browser (phone 844 x 390): the watcher joins, sees the arena at 00:20, ships sail; LEAVE and a second watcher with the same name are refused. One 90-minute headless arena (seed 5150): warnings 0.

## Not done (next)
- A phone/tablet UI test of many watchers at once; replay of the arena log from the host.
- E1-5 supplies in ports, convoys against the wind (see the plan).
