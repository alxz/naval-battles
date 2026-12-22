# JOB-1: task pins, the target card, parchment pages (22 Dec 2026)

After your test of LIFE-1 (log `naval-battle-log-2026-12-22-1415.txt`) and your answers. Decision D124.

## What the log shows
8 minutes of play, no warnings. You fired 57 balls with 25 hits, took the sloop One Eyed Cat and sold her for 540. In that time 2 villages were taken and 1 ship was sunk and replaced. The new goal came after 20 s, as planned.

## Pins (`view/jobPins.ts`, `scenes/TaskPins.ts`)
- Gold pins with a number: 1 is the goal of the game, 2 the job from the board. The numbers are those of the CURRENT GOALS page.
- They show on the chart (M), the minimap, in the sea over the place itself, and as an arrow with the distance at the screen edge.
- Agent and scout: the circle you must enter is drawn.
- Hunt: first the place the port named (THE PORT'S TIP), then where you saw the ship last (LAST SEEN). There is no live mark.
- Epics open after **three** jobs.

## The target card
- Smaller (124 x 29) and lighter. It shows the ship you chase, else the one you aim at, else the nearest foe. Before, the nearest could be a friend.
- The class: `FRIGATE?` by the silhouette, `FRIGATE` from the flag distance, `LARGE SHIP?` for a dot on the horizon.
- A click opens a window: class, name, flag, guns, speed, hull, course, distance. What is not known is written so. At the foot `CHASE HER? [Y] [N]` (the keys Y and N too), during a chase `STOP CHASE?`.
- Phone: the card stands at the bottom over the LAN button, up to 800 m (it was 400).

## The pages MESSAGES and CURRENT GOALS (`scenes/PaperTable.ts`)
- MESSAGES: a big title and a table NO. / TIME / WHAT HAPPENED, the newest on top.
- CURRENT GOALS: only the current tasks on top, under them the details of each: pay, time, how, where.
- Solo waits while a page is open. Close it by the X, ESC or a press beside it. The small dark lists are gone.

## The rest
- The gun strip of the computer: guns from the side, on a carriage with wheels.
- Title screen: a wave at every choice, a ship's bell for the side, LAN and ARENA. The sounds are made by code: `make_sounds.py --title`.
- The hint "CLOSE IN" no longer lies on the open chart. The wind words on a phone no longer lie on the newspaper icon.

## Checks
1697 tests, tsc, 4 builds, arenas 5150 and 777 of 90 minutes: warnings 0. Screens 1280x720 and 844x390, a chase by Y and by touch, LAN with two clients (computer and phone): no page errors. Sounds: checked that they play at the right moment, not judged by ear.

## Limits / parked
- The fire buttons of the phone keep the gun seen from above.
- While the target window is open a game message is not shown, but it goes into MESSAGES.
- Dutch trading posts in every port: step E2-5. The "attack" order: SO-2.
