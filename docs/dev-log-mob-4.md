# MOB-4: sleep and return

26 December 2026, decision D175. Plan: `mobile-ui-plan-ru.md`. `sim/` was not changed. The developer's choice: plain HTTP, the screen of a phone may go dark.

## LAN
| What happened | What the game does |
|---|---|
| A look at another app, up to 5 s | nothing, the ship is yours |
| The phone fell asleep | after 5 s the crew sails the ship (10-20 s before) |
| It woke up | the phone goes back to its own ship by itself; the page is not loaded again, the battle log is kept |
| The line died without a word | after 4 s of silence `LINE LOST / CONNECTING...`, tries after 0, 1, 2, 3 s |
| The phone threw the page out of memory | for 30 minutes a new page goes straight aboard, no question for the name |
| The host began a new sea | the page loads again and waits in the lobby |

After the return a green or red line: `BACK ABOARD. HULL -18%` or `BACK ABOARD. SET YOUR COURSE`. The full text is in the log.
The rule of 5 seconds is not for a computer: there another tab is often opened during a game.
With nobody else aboard in LAN the sea stands still while you sleep.

## Solo
As before: pause and save. New: a button held by a finger at the moment of the lock does not stay pressed.

## Home Screen
An icon of its own (a ship before the moon, `tools/make_icon.py`), the name `Cane & Salt`; on iPhone and iPad it starts without the bars of the browser. On an iPhone the icon has a memory apart from Safari: a career must be moved by its file.

## Idea: a silent line
A socket does not say that it is dead: on a woken phone it looks open for minutes. So the page **listens**: the host speaks 30 times a second, a few seconds of silence mean the line is gone.

## Where in the code
`net/lineWatch.ts` (pure rules, tested), numbers in `data/lanLine.json`; `LanClient.sleep`, `wake`; the message `away` in `net/protocol.ts` and `host/lanHost.ts`; `SeaScene.keepLine`, `lanBack`, `onShown`, `liftFingers`.

## Checked
The real host and two pages 844x390: a short look away, a sleep of 12 s, a frozen host, a host started again with the same seed, a page thrown away, the graphics memory lost. Solo with a finger on the pad. PC 1280x720. A test on the running host. No real phone: the sleep was played by browser events.

## Not done
- A course set before the sleep must be set again: the crew sailed its own way.
- Android over HTTP opens the icon in an ordinary tab with the address bar.
- The screen is not kept on: that needs HTTPS.

## Next
MOB-5: the player's key, the internet, quick signs in LAN.
