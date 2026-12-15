# E1-5a: the admin page of the host, one way to start (15 December 2026)

Your wish: start the server once and change the modes from an admin console; say how to start the game for tests on brainbox and on the local computer.

## What it is
The LAN host (`host/lanHost.ts`) has a page **`/admin`**. The program keeps running; the page changes the world without ending the process.
- **Now**: phase (lobby / running), captains, who waits, seed, ships, game time, the last 30 log lines (refreshed every 3 s).
- **Settings** (work from the next new sea): bots 0-40, ship speed x0.5-4, snapshot every 1-6 steps, seed (empty = random each new sea), start side (Spanish / French / English navy, pirates). Buttons SAVE and SAVE + NEW SEA (everybody goes back to the lobby).
- **Process**: RESTART HOST (exit code 42, `npm run serve` starts it again), STOP HOST.
- The settings are written to `host-logs/host-settings.json`: **the next start needs no options**. Typed options (`--bots 10`) still win over the file, so do not type them.
- Safety: the API answers to this computer itself; from another computer it needs the token (`?token=...` on the address, header `x-admin-token`). The token is made at the first start, printed with the addresses and kept in `host-logs/admin-token.txt`, so a bookmark keeps working; `--admin-token WORD` (8+ characters) sets your own. A refused call is written to the host log (`ADMIN REFUSED`).
- Fixed on the way: the option `--snap` was read but never given to the host core (only written to the log); now it works.

## How to start (one way)
Everything goes through `npm run serve` (`client/serve.mjs`): it builds the game and the host, runs the host, and starts it again after RESTART.

**Local computer** (Git Bash, from `client/`):
- `npm run serve` (the first time and after code changes: builds, about a minute), later `npm run serve -- --no-build` (quick).
- Open `http://localhost:4200/`: the start page with TO BATTLE! / ARENA / LAN, all three work; the admin page is `http://localhost:4200/admin` (no token on this computer). Other devices: `http://<address>:4200/?join` (the addresses are printed).
- `npm run dev` stays for coding with live reload (Solo and Arena only; no LAN, as the host is not in it).
- Ctrl+C stops everything.

**brainbox** (Linux, from the repository root, best inside `tmux new -s naval`):
- `bash scripts/run-linux.sh host` (the same as `serve`; the old `npm run host` is no longer needed). Open the port once: `sudo ufw allow 4200/tcp`.
- Players: `http://brainbox:4200/?join` (or the address). Admin from your PC: `http://brainbox:4200/admin?token=<token>`; the token is printed at the start and lies in `client/host-logs/admin-token.txt`.
- New code: `git pull`, then stop (Ctrl+C or STOP on the page) and start again.

No options are needed any more for tests: port 4200 is the default, and bots / speed / seed / side are set on the admin page.

## Not done (next)
- A host mode "arena": the server runs a bots-only arena and captains only watch (parked as E1-5b; needs a spectator in the protocol).
- `npm run dev` still has no LAN host (variant 2 of `world-ideas-one-server-*`).
- The admin page changes the settings of the next sea; the speed of the running sea is not changed live.

## Checks
`npm test` 1373 passed (185 files; 11 new in `host/adminSettings.test.ts`: validation, ranges, token rule, settings file, page ids), tsc (also the host files, checked apart), `npm run build`, `npm run build:test`, headless bundle rebuilt; the host was started with `npm run serve` and every call tried with curl: page, state, settings (good and bad), new sea (seed 777, pirate side kept), a call from another address with no token / a wrong token (403, logged) / the right token, restart (the settings stayed). One arena of 90 minutes (nothing in `sim/` changed).

## Minor decisions
Ranges: bots 0-40, speed 0.5-4, snap 1-6; the file `host-settings.json` and the token file live in `--dir` (default `host-logs`, not in git); the page is plain HTML, English words.
