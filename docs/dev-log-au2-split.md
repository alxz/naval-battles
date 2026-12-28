# AU2-2 .. AU2-13: tools, and big files into small ones

Night of 27 to 28 December 2026, decision D190. The second half of the second audit (`audit-2-aud-0-2026-12-27-en.md`, section 8). One step is one commit. **The game does not change:** both arenas give the same fingerprints after every step (5150 `68f9c9b947eeee26`, 777 `fa4aceb993e1fb14`).

## AU2-2: three tools
| Command | What it does |
|---|---|
| `npm run baseline` | builds the arena, plays seeds 5150 and 777 for 90 minutes and tells whether the play is the same. After a change made on purpose: `npm run baseline -- --write` |
| `npm run fuzz` | random orders for a LAN host with four captains and for a career; after every step the world must be whole. `-- --minutes 20 --seeds 7,8 --only career` |
| `noUncheckedIndexedAccess` | a switch of TypeScript: `list[5]` may be empty, so it asks what then. No error in the code today; it is there for tomorrow |

**A fingerprint** is a hash of the log without the lines that differ every time. One other letter in 9000 lines gives another number, so "the same number" means "the same battle". No new packages. A new LAN command needs a line in `fuzz/orders.ts`.

## AU2-3: one clock
`sim/time.ts`: `STEPS_PER_SECOND`, `STEP_SECONDS`, `STEPS_PER_MINUTE`, `worldSeconds(world)`, `onTheSecond(world)`. The number 30 stood bare in the rules and on the screen, and 11 files had a constant of their own under six names, because `sim/step.ts` imports them and they could not import it back. The new file imports nothing but a type, so everybody may ask it.

## AU2-4: one list of the windows
`scenes/sea/WindowManager.ts`. SeaScene asked "is a window open" in 32 places, each with its own hand-written list of up to eleven windows. Now `listWindows()` names each window once: its kind, how ESC closes it, its rectangle. A place asks for kinds: `windows.any('fight', 'house')`. The order of the list is the turn for ESC. A new window is one line there.

**How the scene steps are checked:** a script plays the game in Chrome (`tools/chat/play.py`): keys, clicks, every window, a boarding, a siege with a reload, a career that is ended and continued, the arena, a phone, an iPad, a LAN game with a lost line. It writes 157 states (open windows, modes, orders sent, frame errors). The code before AU2-4 gives the same 157 states twice in a row; every scene step must give them too.

## AU2-5: the news of the events
The loop over the events of a frame was 200 lines in the middle of `updateFrame`: words, goals, counters and cards mixed. Now:
| File | What |
|---|---|
| `view/eventNews.ts` | WHAT is said: a table of small functions; an event goes in, pieces of news come out (title, line, log line, how to show it) |
| `view/jobWords.ts` | the words of the jobs of the quest board |
| `view/goalEvents.ts`, `view/battleCounters.ts` | the goal and the counters of the battle |
| `scenes/sea/EventFeed.ts` | WHERE it shows: parchment, card, short words, bell |

The words have no Phaser in them, so tests can read them. New news: one function in the table. Checked by a run of the old loop beside the new one on 27 376 events of 174 types, made up and from an arena: the same words, cards, counters and goals.

## AU2-6: the battle and its goal
`scenes/sea/BattleSession.ts`: a battle begins (`restart`, `newShip`), is kept (`saveNow`), comes back (`restoreSession`), sleeps with the page, ends (`endGame`), and its log. `scenes/sea/GoalKeeper.ts`: the goal is drawn, watched, told and followed by the next one.

**How a part is made** (the same in the next steps): a part is a class with its own fields; the scene holds it (`this.session`) and gives itself to it. At the top of each part stands the list `Sea = Pick<SeaScene, ...>`: exactly what the part takes from the scene. TypeScript does not let it take more, so the list shows how much a part still leans on the scene.

**Found, not changed:** the first goal after the page is loaded is drawn before the seed of the battle is set, so it is drawn from seed 0: always "sink that pirate" (for a pirate: "capture a ship"). Since LIFE-1. One line to put right; it changes the game, so it waits for a yes.

## AU2-7: the LAN game of a page
`scenes/sea/LanSession.ts`: the lobby, the line to the host (lost and found again), our ship there, a new sloop after a loss, the log for the host, the watcher of the arena of the host. The LAN protocol (`net/`) is not touched. The scripted game joins a real host, loses the line and comes back.

## AU2-8: the guns, the joystick, the course
| File | What |
|---|---|
| `scenes/sea/AimControl.ts` | the aim by mouse and by tap, the double tap, the fire buttons, the settling of the gunners |
| `scenes/sea/StickControl.ts` | the fire joystick of a touch screen and the bosun who fires by himself |
| `scenes/sea/CourseControl.ts` | a click on the sea: what lies under it, a course, a chase, the long press |

`gunRange` moved to `view/gunRange.ts` and got a test.
