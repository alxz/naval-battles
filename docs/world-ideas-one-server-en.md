# One server for everything (idea, 15 Dec 2026, parked)

Your question: after `npm run dev` the LAN button says "NO LAN HOST HERE: RUN npm run serve". What is the button for, and can one server be started once and switched between modes from an admin console?

## Why it is so now
- `npm run dev` is only the **development server of Vite**: it serves the source files with hot reload while you code. It has no game server inside.
- The LAN host (`host/lanHost.ts`) is a separate Node program: it runs the sea (`sim/`), keeps the WebSockets of the captains and answers `/status`. `npm run serve` builds the game and the host and starts the host, which also serves the start page.
- A page in a browser cannot start a program on the computer. So the LAN button can only join a host that already runs on the same address; from the dev server it finds none and says so.

## Options (small to big)
1. **Plain rule**: `npm run dev` is for coding (Solo, Arena), `npm run serve` is for everything else. Cheap, but the note should say it earlier (a hint on the title screen).
2. **The host inside the dev server** (a Vite plugin, `configureServer`): `/status` and the WebSocket live in the same process as `npm run dev`; the LAN button works with hot reload. Medium work (the host code must load through Vite); a risk: a code change restarts the plugin and drops the captains.
3. **Admin console of the running server** (recommended): the host starts once (`npm run serve`) and keeps running; a page `/admin` (on this computer only, or with a token printed at the start) changes the world without ending the program: new sea / seed, the side, number of bots, speed, mode **lobby (LAN battle)** or **arena watched by captains** (the server runs a bots-only arena, anyone can look in), the economy window, the log. The restart code 42 stays for new code only. The sea is a "world factory" with options, so changing a mode builds a new world in the same process.
4. **A launcher** (a tiny program that starts and stops the host from a button): a step on the way to 3 if a button must start the server from the dev page; needs a second always-running process, so it is the least attractive.

## Done
Variant 3 is built in E1-5a (`docs/dev-log-e1-5a.md`): `/admin`, saved settings, one start `npm run serve`. Left: the host arena mode (E1-5b) and variant 2.

## Proposal
Do 3 as a step (E1-5a): `/admin` with the fields above and the current status, the gears item "restart server" becomes "new sea" (no restart of the process); then look at 2 if you still want LAN from `npm run dev`.
