// The LAN host (MP-3, D107): `npm run host`.
//
// One Node process: it serves the built game (dist/) over http, keeps the one world of the battle (src/net/lanBattle.ts, the same
// src/sim rules as the game and the headless arena) and talks to the browsers over WebSocket on the same port. Only the host
// changes the world; the browsers send orders for their own ship and draw the snapshots they get.
//
//   npm run serve   builds the game and the host and keeps the host running: it starts again after the gears item "restart server" (exit code 42)
//   npm run host                                              port 4200, a random seed, the Spanish navy (the lobby leader may change the side)
//   npm run host -- --port 4200 --seed 5150 --side pirate (or --nation france|england|spain) --bots 10 --speed 1.5 --snap 2 --dir host-logs [--keep-days 5] [--deflate]
//
// Open  http://<this computer's address>:4200/?join  in the browsers (the addresses are printed at the start): a lobby asks the
// name, lists who is there and the first one presses START. A game already running takes new people at once.
// A new sea (a new seed, everybody back to the lobby):  curl -X POST http://<address>:4200/new   or the NEW SEA button of the lobby.
// NET-3: NEW SEA, /restart, /log and /logs obey only the owner: this computer, or a browser that has shown the key at /admin (ownerKey.ts).
// The log of this host is at  http://<address>:4200/log  and a short status at  /status.
// E1-5a: the admin page  http://<address>:4200/admin?token=<token>  (this computer needs no token; the token is printed at the start and kept in
// <dir>/admin-token.txt): bots, speed, seed, side, NEW SEA, restart, stop. The settings are kept in <dir>/host-settings.json, so the next start
// needs no options at all: `npm run serve`. Options on the command line still win over the file.
//
// AU2-13: this file only puts the host together:
//   hostConfig.ts  options, settings, token, invite      room.ts   the game, the lobby, everybody in it
//   hostLog.ts     the log                               door.ts   the lines of the browsers, message by message
//   pages.ts       http: files, logs, status, admin      clock.ts  the steps of the world, the heartbeat

import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { WebSocketServer } from 'ws';
import { warmUpHost } from '../src/net/lanBattle';
import { MAX_MESSAGE_BYTES } from '../src/net/protocol';
import { NET } from '../src/sim/data';
import { STEP_SECONDS } from '../src/sim/time';
import { setLogYou } from '../src/view/arenaLog';
import { BUILD_LABEL } from '../src/view/buildLabel';
import { heartbeat, runClock } from './clock';
import { Door } from './door';
import { HostConfig } from './hostConfig';
import { HostLog } from './hostLog';
import { Pages } from './pages';
import { Room } from './room';

setLogYou(-1); // NET-1: nobody is YOU in the log of the sea
const config = new HostConfig(process.argv.slice(2));
const log: HostLog = new HostLog(config.logFile, () => gameClock());
const say = (line: string): void => log.add(line);
const room = new Room(config, say);
const warmMs = warmUpHost(); // MP-8 (F3): node compiles the hot code now, not in the first seconds of the game

function gameClock(): string {
  const t = Math.floor(room.core.world.tick * STEP_SECONDS);
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

const { settings } = config;
log.lines.push(
  'Cane, Salt & Gunpowder: LAN host log (MP-3)',
  `started ${config.startedAt.toString()}`,
  `build: ${BUILD_LABEL.slice(0, 120)}`,
  `mode ${settings.mode}, seed ${room.seed}, side ${room.choice}, ${room.core.world.ships.length - 1} bots, ship speed x${settings.speed ?? NET.speedScale}, a snapshot every ${settings.snap ?? NET.snapshotEverySteps} steps, port ${config.port}`,
  `warm-up: ${warmMs} ms`,
);
for (const p of config.problems) {
  log.lines.push(`NOT USED: ${p}`);
  console.log(`NOT USED: ${p}`);
}
log.lines.push('');

const pages = new Pages(config, room, log, () => wss, finish);
const server = createServer((req, res) => pages.answer(req, res));
// D108: at home the snapshots go as they are: packing made their pace a little uneven and a home network has room to spare. MOB-5: for a guest from the
// internet they are packed (permessage-deflate, the browsers do it by themselves) with one window for the whole line: a patch looks like the patch
// before it, so 75 KB a second become about 10. `--deflate` packs for everybody.
const wss = new WebSocketServer({
  server,
  maxPayload: MAX_MESSAGE_BYTES,
  perMessageDeflate: { zlibDeflateOptions: { level: 3 }, serverNoContextTakeover: false, clientNoContextTakeover: true, threshold: 200, concurrencyLimit: 4 },
});
new Door(config, room, say).listen(wss);
heartbeat(wss);
runClock(room, wss, log);

pages.tidyLogs();
setInterval(() => pages.tidyLogs(), 3600000);

server.listen(config.port, '0.0.0.0', () => {
  const { port, dist } = config;
  console.log(`LAN host on port ${port}; the game files come from ${dist}${existsSync(join(dist, 'index.html')) ? '' : '  (NOT FOUND: run npm run build first)'}`);
  for (const list of Object.values(networkInterfaces())) {
    for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal) console.log(`  open  http://${a.address}:${port}/?join`);
  }
  console.log(`  admin http://localhost:${port}/admin   (from another computer: add  ?token=${config.token} )`);
  console.log(`  friends from the internet (a tunnel, see docs/tailscale-funnel-ru.md): https://<your public name>/?join#invite=${config.invite}`);
  console.log(`  log   http://localhost:${port}/log   (also written to ${log.file} every minute and on exit)`);
});

function finish(): void {
  say('HOST STOPPED');
  log.save();
  process.exit(0);
}
// MP-5: an error nobody expected: write it to the log file before the host stops (a log that ends in silence says nothing).
process.on('uncaughtException', (e) => {
  say(`HOST CRASHED: ${e instanceof Error ? (e.stack ?? e.message) : String(e)}`);
  log.save();
  process.exit(1);
});
process.on('SIGINT', finish);
process.on('SIGTERM', finish);
