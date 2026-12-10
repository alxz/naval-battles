// The LAN host (MP-3, D107): `npm run host`.
//
// One Node process: it serves the built game (dist/) over http, keeps the one world of the battle (src/net/lanBattle.ts, the same
// src/sim rules as the game and the headless arena) and talks to the browsers over WebSocket on the same port. Only the host
// changes the world; the browsers send orders for their own ship and draw the snapshots they get.
//
//   npm run host                                              port 4200, a random seed, the pirate side
//   npm run host -- --port 4200 --seed 5150 --side navy --bots 10 --dir host-logs
//
// Open  http://<this computer's address>:4200/?join&name=ANNA  in the browsers (the addresses are printed at the start).
// The log of this host is at  http://<address>:4200/log  and a short status at  /status.

import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { WebSocketServer } from 'ws';
import type { WebSocket } from 'ws';
import { HostCore } from '../src/net/lanBattle';
import { MAX_MESSAGE_BYTES, parseClientMessage } from '../src/net/protocol';
import type { HostMessage } from '../src/net/protocol';
import { SIDES } from '../src/sim/sides';
import type { PlayerSide } from '../src/sim/sides';
import { STEP_SECONDS } from '../src/sim/step';
import { BUILD_LABEL } from '../src/view/arenaLog';

interface Options {
  port: number;
  seed: number;
  side: PlayerSide;
  bots: number;
  dist: string;
  dir: string;
}

function options(argv: readonly string[]): Options {
  const get = (name: string, fallback: string): string => {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1]! : fallback;
  };
  const side = get('side', 'pirate');
  return {
    port: Number(get('port', '4200')),
    seed: Number(get('seed', String((Date.now() % 1000000) + 1))),
    side: (SIDES as readonly string[]).includes(side) ? (side as PlayerSide) : 'pirate',
    bots: Number(get('bots', '0')),
    dist: resolve(get('dist', 'dist')),
    dir: resolve(get('dir', 'host-logs')),
  };
}

const opt = options(process.argv.slice(2));
const startedAt = new Date();
const lines: string[] = [];
const two = (n: number): string => String(n).padStart(2, '0');
const stamp = `${startedAt.getFullYear()}-${two(startedAt.getMonth() + 1)}-${two(startedAt.getDate())}-${two(startedAt.getHours())}${two(startedAt.getMinutes())}`;
if (!existsSync(opt.dir)) mkdirSync(opt.dir, { recursive: true });
const logFile = join(opt.dir, `naval-host-log-${stamp}.txt`);

function clock(): string {
  const t = Math.floor(core.world.tick * STEP_SECONDS);
  return `${two(Math.floor(t / 60))}:${two(t % 60)}`;
}

function log(line: string): void {
  const text = `${clock()}  ${line}`;
  lines.push(text);
  if (lines.length > 20000) lines.splice(0, 1000);
  console.log(text);
}

const core = new HostCore({ seed: opt.seed, side: opt.side, bots: opt.bots }, (line) => log(line));
lines.push('Cane, Salt & Gunpowder: LAN host log (MP-3)');
lines.push(`started ${startedAt.toString()}`);
lines.push(`build: ${BUILD_LABEL.slice(0, 120)}`);
lines.push(`seed ${opt.seed}, side ${opt.side}, ${core.world.ships.length - 1} bots, port ${opt.port}`);
lines.push('');

// --- http: the built game, the log, the status --------------------------------------------------------------------------------

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.ico': 'image/x-icon' };

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  if (url.pathname === '/log') {
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
    res.end(lines.join('\n') + '\n');
    return;
  }
  if (url.pathname === '/status') {
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ tick: core.world.tick, players: core.players(), ships: core.world.ships.length, stats: core.stats }));
    return;
  }
  const rel = normalize(decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)).replace(/^([/\\])+/, '');
  const file = resolve(opt.dist, rel);
  if (!file.startsWith(opt.dist + sep) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(readFileSync(file));
});

// --- WebSocket ------------------------------------------------------------------------------------------------------------------

const wss = new WebSocketServer({ server, maxPayload: MAX_MESSAGE_BYTES });
let nextConn = 1;
const sockets = new Map<number, WebSocket>();
const SLOW_BYTES = 2_000_000; // a client that has this much waiting is skipped for a snapshot (a slow phone must not slow the host)
let slowSkips = 0;

function sendTo(ws: WebSocket, message: HostMessage): void {
  ws.send(JSON.stringify(message));
}

wss.on('connection', (ws, req) => {
  const id = nextConn++;
  const from = req.socket.remoteAddress ?? '?';
  let joined = false;
  log(`CONNECT: #${id} from ${from}`);
  ws.on('message', (data) => {
    const parsed = parseClientMessage(String(data));
    if (!parsed.ok) {
      log(`BAD MESSAGE: #${id}: ${parsed.reason}`);
      sendTo(ws, { t: 'reject', reason: parsed.reason });
      return;
    }
    const m = parsed.message;
    if (m.t === 'hello') {
      const r = core.join(id, m.name);
      if (!r.ok) {
        sendTo(ws, { t: 'reject', reason: r.reason });
        log(`JOIN REFUSED: #${id} ${m.name}: ${r.reason}`);
        ws.close();
        return;
      }
      joined = true;
      sockets.set(id, ws);
      sendTo(ws, core.welcome(r.shipId, r.name));
      ws.send(core.fullSnapshot()); // the whole world now, so the screen does not wait for the next snapshot
    } else if (m.t === 'ping') {
      sendTo(ws, { t: 'pong', n: m.n });
    } else if (m.t === 'cmd') {
      const why = core.command(id, m.c);
      if (why) sendTo(ws, { t: 'reject', reason: why });
    }
  });
  ws.on('close', () => {
    sockets.delete(id);
    if (joined) core.leave(id);
    log(`DISCONNECT: #${id}`);
  });
  ws.on('error', () => ws.close());
});

// --- the clock ---------------------------------------------------------------------------------------------------------------

let last = performance.now();
let owed = 0; // seconds of real time not yet turned into steps
let lagWorstMs = 0;
let nextReport = performance.now() + 60000;
let maxCatchUp = 0;

setInterval(() => {
  const now = performance.now();
  const frame = now - last;
  last = now;
  lagWorstMs = Math.max(lagWorstMs, frame);
  owed += Math.min(frame / 1000, 0.5);
  let steps = 0;
  while (owed >= STEP_SECONDS && steps < 15) {
    owed -= STEP_SECONDS;
    if (!core.step()) {
      owed = 0; // nobody on board: the world stands still and does not save up time
      break;
    }
    steps += 1;
    if (core.snapshotDue()) {
      const text = core.snapshot();
      for (const ws of sockets.values()) {
        if (ws.bufferedAmount > SLOW_BYTES) slowSkips += 1;
        else ws.send(text);
      }
    }
  }
  maxCatchUp = Math.max(maxCatchUp, steps);
  if (now >= nextReport) {
    nextReport = now + 60000;
    const s = core.stats;
    log(`STATUS: ${core.players().join(', ') || 'nobody'}; ${s.steps} steps, ${s.snapshots} snapshots (${s.snapshots ? Math.round(s.snapshotBytes / s.snapshots) : 0} bytes each), ${s.commands} commands, ${s.rejected} refused; slowest loop ${Math.round(lagWorstMs)} ms, most steps in one turn ${maxCatchUp}, slow clients skipped ${slowSkips}`);
    lagWorstMs = 0;
    maxCatchUp = 0;
    writeFileSync(logFile, lines.join('\n') + '\n');
  }
}, 10);

server.listen(opt.port, '0.0.0.0', () => {
  console.log(`LAN host on port ${opt.port}; the game files come from ${opt.dist}${existsSync(join(opt.dist, 'index.html')) ? '' : '  (NOT FOUND: run npm run build first)'}`);
  for (const list of Object.values(networkInterfaces())) {
    for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal) console.log(`  open  http://${a.address}:${opt.port}/?join&name=YOURNAME`);
  }
  console.log(`  log   http://localhost:${opt.port}/log   (also written to ${logFile} every minute and on exit)`);
});

function finish(): void {
  log('HOST STOPPED');
  writeFileSync(logFile, lines.join('\n') + '\n');
  process.exit(0);
}
process.on('SIGINT', finish);
process.on('SIGTERM', finish);
