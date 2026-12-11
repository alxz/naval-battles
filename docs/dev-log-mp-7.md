# MP-7: ship speed in the LAN, the lobby on the splash sea (10 Dec 2026, `MP 7`)

Reason: the developer's second LAN test of 10 Dec (logs 2103 / 2105, the screenshot `CurrentLANGame.PNG`): "feels better, all works as expected", but the world feels slower than Solo (the LAN is always x1, Solo is played at x2) and the page behind the join / lobby panel was the whole world's sprites at once.

## Logs 2103 / 2105 (two PCs, seed 241040, Spanish navy, 5-8 minutes)

Frames 59-60 a second, the worst frame 17-30 ms, 0 frames slower than 50 ms; ping 4-11 ms; snapshots 7.9-8.9 KB; the picture 103-129 ms behind (it was 134-166 before MP 6: 15 snapshots a second). The first half minute still has one stall (worst ping 858 / 433 ms, clock reset once): F3 is shorter but not gone. A sunk captain got a new sloop after 30 s as designed.

## What changed

- **Ship speed in a LAN game: x1.5** (`data/net.json` `speedScale`; before it was Solo's 1.15). Host option `--speed 1.75` overrides it for a test; the host log line says `ship speed x1.5`. Only ship speed changes (all ships, bots too, so the balance between ships stays); the guns, reload, turning and the wind are as before. At x2 *time* (Solo) everything doubles, so the feel is not identical.
- **The LAN lobby stands on the splash sunset sea** (`TitleScene` in a `lan` mode: sky, sun, sea, the sloop, the far trader and the gulls, "A GAME BY AZAP" and the version; no title lines, no buttons, no input). `SeaScene` launches it behind the lobby panel and stops it when the world arrives. The panel got the name of the game over its heading.

## Checked

1169 tests, `tsc` clean (client and host), `npm run build`, `npm run build:test`; real host plus headless Chrome (PC 1100 x 640 and phone 844 x 390): the lobby on the sunset sea, START -> the battle (the Title scene is gone). Arena 90 min seed 5150: see the reply.

## Risks of x1.5 (why it is a number to tune, not a rule)

Collision damage grows with the square of the closing speed (still capped at 30% of a hull per collision); a cannon ball flies 2.7 s, so a ship covers ~90 m during it (aiming a moving target is harder; bots aim with a lead and do it too); turning circle radius = speed / turn rate grows by the same 30% against Solo; crossing the map is faster, so the enemy is met sooner. Try 1.5; if boarding or aiming feel wrong, `--speed 1.3`.
