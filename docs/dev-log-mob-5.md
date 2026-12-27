# MOB-5: the network, guests from the internet, signs

26 December 2026, decision D176. How to set up the tunnel: `tailscale-funnel-ru.md`. `sim/` was not changed (one number of `data/net.json`: a whole world every 60 s, not 5).

## Safety
| Before | Now |
|---|---|
| A guest of a tunnel comes from 127.0.0.1, `/admin` let him in without a password | `host/visitor.ts` knows him by the headers of the tunnel and by the name of the site; admin, logs, restart and new sea are closed (403) |
| Anybody could join | From the internet an invite code of 6 signs; 10 wrong tries a minute from one address |
| A name gave the ship of that name | Every browser has a secret key. A guest without it does not get the name. At home a name may still move to another device |
| Any number of messages | 60 a second, 180 in store, then the line is cut |

The code stands in the link after the `#`: that part never goes to a server. The page takes it out of the address bar.

## Network
**Idea: the queue of a narrow line.** When the host sends more than fits, the rest waits and the picture falls behind more and more. The only cure is to send less and to notice the jam.

1. Every player has a chain of snapshots of his own.
2. Far ships (over 1500 m; nobody sees farther than 1350 m) go twice a second, not 30 times.
3. Packing for the internet only, one window for the whole line.
4. The pace follows the line: the page tells 4 times a second what it has got; more than 1 s behind: the host waits; a second jam within 15 s: a slower pace, down to 8 a second; later it goes up again.
5. The browser keeps the files of the game.

Measured through a made-up narrow line, 27 ships, 40 s:

| Line | Traffic | Usual lag | Worst |
|---|---|---|---|
| 50 KB/s, old host | 46 KB/s | 325 ms | 1607 ms |
| 50 KB/s, new | 4.4 KB/s | 11 ms | 34 ms |
| 12 KB/s, old | 12 KB/s | 20.9 s | 34 s |
| 12 KB/s, new | 4.4 KB/s | 11 ms | 108 ms |
| 3 KB/s, new | 2.5 KB/s | 46 ms | 806 ms |

The lag is on top of the way itself. The way there and back (ping) stays; prediction of your own ship hides it: `world-ideas-lan-prediction-en.md`.

## Signs
A bubble with `!` under the menu button, on a computer at the upper right or the key N. Only with a living captain of your side at sea. HIT HER (the target of the card), HELP, FOLLOW ME. The friend sees the words, hears a bell and gets a gold pin for 6 s. Rivals see nothing. Not more often than every 2 s.

## Found on the way
The first version of the pace stopped for ever after a break: the page did not confirm the last snapshot of a bunch. The measurement found it, not a test.

## Where in the code
`host/visitor.ts`, `invite.ts`, `files.ts`; `net/snapStream.ts`, `lineRate.ts`, `bucket.ts`, `nameKeys.ts`, `signs.ts`; `view/playerKey.ts`; `scenes/SignButton.ts`; numbers in `data/lanLine.json`.

## Not checked
The real Tailscale and real phones: a small program with 100 ms of delay and the header of a tunnel took its place. HIT HER is tested on the host, not pressed in a live fight. A guest still gets the far ships (twice a second): an honest player does not see them, a hacked page would.

## Next
MOB-6: prediction of your own ship, if the helm feels slow after the trial.
