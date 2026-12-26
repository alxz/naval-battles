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
// The log of this host is at  http://<address>:4200/log  and a short status at  /status.
// E1-5a: the admin page  http://<address>:4200/admin?token=<token>  (this computer needs no token; the token is printed at the start and kept in
// <dir>/admin-token.txt): bots, speed, seed, side, NEW SEA, restart, stop. The settings are kept in <dir>/host-settings.json, so the next start
// needs no options at all: `npm run serve`. Options on the command line still win over the file.

import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { gunzipSync } from 'node:zlib';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { collectLogs, pruneLogs, type ClientLogs, type LogPage } from './clientLogs';
import { adminAllowed, loadSettings, parseSettings, saveSettings, type HostSettings } from './adminSettings';
import { adminHtml } from './adminPage';
import { decodedPath, requestUrl, sameSite } from './httpGuard';
import { hostOptions } from './hostOptions';
import { makeGame } from './hostGame';
import { randomBytes } from 'node:crypto';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { WebSocketServer } from 'ws';
import type { WebSocket } from 'ws';
import { warmUpHost } from '../src/net/lanBattle';
import type { HostCore } from '../src/net/lanBattle';
import { Lobby } from '../src/net/lobby';
import { sideOfChoice } from '../src/net/sideChoice';
import type { SideChoice } from '../src/net/sideChoice';
import { LINE } from '../src/net/lineWatch';
import { NET } from '../src/sim/data';
import { MAX_MESSAGE_BYTES, parseClientMessage } from '../src/net/protocol';
import type { HostMessage } from '../src/net/protocol';
import { STEP_SECONDS } from '../src/sim/step';
import { BUILD_LABEL } from '../src/view/buildLabel';

const typed = hostOptions(process.argv.slice(2));
const opt = { ...typed, dist: resolve(typed.dist), dir: resolve(typed.dir) };
const startedAt = new Date();
const lines: string[] = [];
const two = (n: number): string => String(n).padStart(2, '0');
const stamp = `${startedAt.getFullYear()}-${two(startedAt.getMonth() + 1)}-${two(startedAt.getDate())}-${two(startedAt.getHours())}${two(startedAt.getMinutes())}`;
if (!existsSync(opt.dir)) mkdirSync(opt.dir, { recursive: true });
const logFile = join(opt.dir, `naval-host-log-${stamp}.txt`);

// E1-5a: the settings: the file of the last run, then the typed options on top; the admin page changes them while the host runs.
const settingsFile = join(opt.dir, 'host-settings.json');
const problems = [...opt.problems]; // AUD-1a: typed or kept values that could not be used
const saved = loadSettings(settingsFile, (why) => problems.push(`${settingsFile}: ${why}`));
const settings: HostSettings = {
  bots: opt.bots ?? saved.bots ?? 0,
  speed: opt.speed ?? saved.speed ?? null,
  snap: opt.snap ?? saved.snap ?? null,
  seed: opt.seed ?? saved.seed ?? null,
  mode: saved.mode ?? 'battle',
  rate: saved.rate ?? 1,
  finance: saved.finance ?? false,
  choice: opt.nation ?? (opt.side !== null ? (opt.side === 'navy' ? 'spain' : opt.side) : (saved.choice ?? 'spain')),
};
// The token of the admin page: typed, or the one in the file (made at the first start), so a bookmark keeps working.
const tokenFile = join(opt.dir, 'admin-token.txt');
const adminToken = opt.adminToken ?? (existsSync(tokenFile) ? readFileSync(tokenFile, 'utf8').trim() : '');
const token = adminToken.length >= 8 ? adminToken : randomBytes(8).toString('hex');
if (token !== adminToken && opt.adminToken === null) writeFileSync(tokenFile, token + '\n');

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

let seed = settings.seed ?? (Date.now() % 1000000) + 1;
// MP-6: the side of the humans: the lobby leader chooses (Spanish navy first: four ports over the whole map); `--side pirate` or `--nation france` set the start.
let choice: SideChoice = settings.choice;
let builtChoice: SideChoice = choice;
/** E2-1b: everybody hears the arena's new time speed. */
function tellRate(who: string): void {
  log(`CLOCK: the arena runs at x${core.rate} (set by ${who})`);
  for (const ws of sockets.values()) sendTo(ws, { t: 'clock', rate: core.rate, who });
}

function makeCore(): HostCore {
  builtChoice = choice;
  return makeGame(settings, seed, choice, (line) => log(line));
}
let core = makeCore();
const warmMs = warmUpHost(); // MP-8 (F3): node compiles the hot code now, not in the first seconds of the game
const lobby = new Lobby(); // MP-4: people who wait for START
let begun = core.arenaMode; // the game has started: new people join it at once (an arena always runs)
lines.push('Cane, Salt & Gunpowder: LAN host log (MP-3)');
lines.push(`started ${startedAt.toString()}`);
lines.push(`build: ${BUILD_LABEL.slice(0, 120)}`);
lines.push(`mode ${settings.mode}, seed ${seed}, side ${choice}, ${core.world.ships.length - 1} bots, ship speed x${settings.speed ?? NET.speedScale}, a snapshot every ${settings.snap ?? NET.snapshotEverySteps} steps, port ${opt.port}`);
lines.push(`warm-up: ${warmMs} ms`);
for (const p of problems) {
  lines.push(`NOT USED: ${p}`);
  console.log(`NOT USED: ${p}`);
}
lines.push('');

// --- http: the built game, the log, the status --------------------------------------------------------------------------------

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.ico': 'image/x-icon' };

const CLIENT_LOG_MAX = 4 * 1024 * 1024;
// MP-9: the newest log text of every captain's browser; each post is also written to <dir>/<stamp>/client-NAME.txt.
const sessionStamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
const clientLogs: ClientLogs = collectLogs(join(opt.dir, `session-${sessionStamp}`), startedAt.toLocaleString());

function serveLogs(path: string, download: boolean): LogPage | null {
  return clientLogs.page(path, lines.join('\n') + '\n', Date.now(), download);
}

// MP-10: the log folder does not grow for ever: old sessions are removed at the start and every hour.
function tidyLogs(): void {
  const gone = pruneLogs(opt.dir, Date.now(), opt.keepDays);
  if (gone.length > 0) log(`old logs removed (older than ${opt.keepDays} days): ${gone.join(', ')}`);
}

/** E1-4: the exit code that tells serve.mjs to start the host again. */
const RESTART_CODE = 42;

/** AUD-1a: an error while one request is answered costs that request, not the game of everybody. */
function guarded(req: IncomingMessage, res: ServerResponse, answer: () => void): void {
  try {
    answer();
  } catch (e) {
    log(`ERROR in a request ${String(req.method)} ${String(req.url).slice(0, 200)}: ${e instanceof Error ? e.message : String(e)}`);
    if (!res.headersSent) res.writeHead(500, { 'content-type': 'text/plain' });
    res.end();
  }
}

const server = createServer((req, res) => guarded(req, res, () => handle(req, res)));

function handle(req: IncomingMessage, res: ServerResponse): void {
  const url = requestUrl(req.url);
  if (!url) {
    res.writeHead(400, { 'content-type': 'text/plain' });
    res.end('bad address');
    return;
  }
  // AUD-1a: another site open in a browser may not stop or restart the host (the captains' logs, /clientlog, come from anywhere)
  if (req.method === 'POST' && url.pathname !== '/clientlog' && !sameSite(req.headers.origin, req.headers.host)) {
    log(`REFUSED: ${url.pathname.slice(0, 100)} from a page of another site (${String(req.headers.origin).slice(0, 100)})`);
    res.writeHead(403, { 'content-type': 'text/plain', 'cache-control': 'no-store' });
    res.end('a page of another site may not do this');
    return;
  }
  if (url.pathname === '/log') {
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
    res.end(lines.join('\n') + '\n');
    return;
  }
  if (url.pathname === '/clientlog' && req.method === 'POST') {
    const name = url.searchParams.get('name') ?? '';
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size <= CLIENT_LOG_MAX) chunks.push(c);
    });
    req.on('end', () => guarded(req, res, () => {
      let text = '';
      let ok = size <= CLIENT_LOG_MAX;
      if (ok) {
        try {
          const body = Buffer.concat(chunks);
          text = (url.searchParams.get('gz') === '1' ? gunzipSync(body, { maxOutputLength: CLIENT_LOG_MAX }) : body).toString('utf8'); // 13d: gzip from the browser
        } catch {
          ok = false;
        }
      }
      ok = ok && clientLogs.put(name, text, Date.now());
      res.writeHead(ok ? 200 : 413, { 'content-type': 'text/plain', 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
      res.end(ok ? 'ok' : 'refused');
    }));
    return;
  }
  if (url.pathname === '/logs' || url.pathname.startsWith('/logs/')) {
    const page = serveLogs(url.pathname, url.searchParams.get('dl') === '1');
    const disposition = page?.filename ? { 'content-disposition': `${page.attachment ? 'attachment' : 'inline'}; filename="${page.filename}"` } : {};
    res.writeHead(page ? 200 : 404, { 'content-type': page?.type ?? 'text/plain', 'cache-control': 'no-store', 'access-control-allow-origin': '*', ...disposition });
    res.end(page?.body ?? 'not found');
    return;
  }
  if (url.pathname === '/admin') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); // the page is inert: its calls need the token
    res.end(adminHtml());
    return;
  }
  if (url.pathname.startsWith('/admin/')) {
    const given = req.headers['x-admin-token'];
    const reply = (code: number, body: unknown): void => {
      res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(typeof body === 'string' ? body : JSON.stringify(body));
    };
    if (!adminAllowed(req.socket.remoteAddress, typeof given === 'string' ? given : null, token)) {
      log(`ADMIN REFUSED: ${url.pathname} from ${req.socket.remoteAddress ?? '?'}`);
      reply(403, 'the token is missing or wrong');
      return;
    }
    if (url.pathname === '/admin/state' && req.method === 'GET') {
      reply(200, { build: BUILD_LABEL.slice(0, 40), port: opt.port, uptimeMin: Math.round((Date.now() - startedAt.getTime()) / 60000), mode: settings.mode, rate: core.rate, phase: core.arenaMode ? 'arena' : begun ? 'running' : 'lobby', players: core.players(), lobby: lobby.names(), seed, tick: core.world.tick, ships: core.world.ships.length, settings, log: lines.slice(-30) });
      return;
    }
    if (req.method !== 'POST') {
      reply(404, 'not found');
      return;
    }
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size <= 4096) chunks.push(c);
    });
    req.on('end', () => guarded(req, res, () => {
      let body: unknown = {};
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        body = text ? (JSON.parse(text) as unknown) : {};
      } catch {
        reply(400, 'bad request');
        return;
      }
      if (size > 4096) {
        reply(413, 'too long');
        return;
      }
      if (url.pathname === '/admin/settings') {
        const r = parseSettings(body, settings);
        if (!r.ok) {
          reply(400, r.reason);
          return;
        }
        Object.assign(settings, r.settings);
        saveSettings(settingsFile, settings);
        log(`ADMIN: settings ${JSON.stringify(settings)}`);
        if (core.setRate(settings.rate)) tellRate('admin'); // E2-1b: the time speed works at once
        core.setFinance(settings.finance); // UI-6: so does the money on the port card
        reply(200, settings);
      } else if (url.pathname === '/admin/new') {
        log('ADMIN: a new sea');
        newSea();
        reply(200, { seed });
      } else if (url.pathname === '/admin/restart') {
        log('ADMIN: restart asked: the host ends with the code 42');
        reply(200, {});
        setTimeout(() => process.exit(RESTART_CODE), 400);
      } else if (url.pathname === '/admin/stop') {
        log('ADMIN: stop asked');
        reply(200, {});
        setTimeout(finish, 400);
      } else reply(404, 'not found');
    }));
    return;
  }
  if (url.pathname === '/status') {
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*' }); // CORS: a page served by the dev server (?join=address:port) may ask too
    res.end(JSON.stringify({ mode: core.arenaMode ? 'arena' : 'battle', phase: core.arenaMode ? 'arena' : begun ? 'running' : 'lobby', lobby: lobby.names(), seed, tick: core.world.tick, players: core.players(), ships: core.world.ships.length, stats: core.stats, wireKB: Math.round(wireBytes() / 1024) }));
    return;
  }
  if (url.pathname === '/restart' && req.method === 'POST') {
    // E1-4: the gears item "restart server": end with the code 42, `npm run serve` starts the host again (a new world, the lobby)
    log('restart asked: the host ends with the code 42');
    res.writeHead(200, { 'content-type': 'text/plain', 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
    res.end('restarting\n');
    setTimeout(() => process.exit(RESTART_CODE), 400);
    return;
  }
  if (url.pathname === '/new' && req.method === 'POST') {
    newSea();
    res.writeHead(200, { 'content-type': 'text/plain', 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
    res.end(`a new sea, seed ${seed}\n`);
    return;
  }
  const decoded = decodedPath(url.pathname === '/' ? '/index.html' : url.pathname);
  if (decoded === null) {
    res.writeHead(400, { 'content-type': 'text/plain' }); // a broken %-escape must not stop the host
    res.end('bad address');
    return;
  }
  const rel = normalize(decoded).replace(/^([/\\])+/, '');
  const file = resolve(opt.dist, rel);
  if (!file.startsWith(opt.dist + sep) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(readFileSync(file));
}

// --- WebSocket ------------------------------------------------------------------------------------------------------------------

// D108: permessage-deflate shrinks a snapshot about 5 times (14 KB -> 3 KB) for 0.2 ms of CPU, but in the measurement (12 s, 13 ships, localhost)
// the gaps between snapshots got a little more uneven (sd 29 against 20 ms) and the first one came late. A LAN has bandwidth to spare, so it is
// OFF; `--deflate` turns it on for a slow link (the internet later). Light settings: level 1, a new window for every message (no memory kept per
// client), small messages as they are. The browsers ask for it by themselves when the host offers it.
const wss = new WebSocketServer({
  server,
  maxPayload: MAX_MESSAGE_BYTES,
  perMessageDeflate: opt.deflate ? { zlibDeflateOptions: { level: 1 }, serverNoContextTakeover: true, clientNoContextTakeover: true, threshold: 512, concurrencyLimit: 4 } : false,
});
let nextConn = 1;
const sockets = new Map<number, WebSocket>();
const SLOW_BYTES = 2_000_000; // a client that has this much waiting is skipped for a snapshot (a slow phone must not slow the host)
let slowSkips = 0;

function sendTo(ws: WebSocket, message: HostMessage): void {
  ws.send(JSON.stringify(message));
}

const waiting = new Map<number, WebSocket>(); // connections in the lobby (not yet on a ship)

/** A person goes aboard: his ship, the welcome and the whole world at once. */
function joinGame(id: number, ws: WebSocket, name: string, wanted?: SideChoice): void {
  const r = core.join(id, name, wanted);
  if (!r.ok) {
    sendTo(ws, { t: 'reject', reason: r.reason });
    log(`JOIN REFUSED: #${id} ${name}: ${r.reason}`);
    ws.close();
    return;
  }
  sockets.set(id, ws);
  sendTo(ws, core.welcome(r.shipId, r.name));
  if (core.arenaMode) sendTo(ws, { t: 'clock', rate: core.rate }); // E2-1b
  ws.send(core.fullSnapshot()); // the whole world now, so the screen does not wait for the next snapshot
}

/** Drop a person's connection from the game (his ship goes on as a friendly bot) and close its socket. */
function dropConnection(id: number, why: string): void {
  const old = sockets.get(id);
  sockets.delete(id);
  core.leave(id);
  log(`DROPPED: #${id}: ${why}`);
  old?.close();
}

/** Tell everybody in the lobby who is there and who sails for whom (LAN-3). */
function tellLobby(): void {
  const leader = lobby.leader()?.name ?? '';
  const people = [...(begun ? core.peopleAboard().map((p) => ({ ...p, aboard: true as const })) : []), ...lobby.people()];
  for (const [id, ws] of waiting) {
    const mine = lobby.choiceOf(id) ?? choice;
    sendTo(ws, { t: 'lobby', players: lobby.names(), leader, you: lobby.nameOf(id) ?? '', max: NET.maxHumans, seed, side: sideOfChoice(mine).side, choice: mine, people, ...(begun ? { running: true as const } : {}) });
  }
}

/** A new sea: a new seed and world, everybody goes back to the lobby (the browsers load the page again). */
function newSea(): void {
  const people: { id: number; ws: WebSocket; name: string; wanted: SideChoice }[] = [];
  for (const [id, ws] of sockets) people.push({ id, ws, name: core.connectionName(id) ?? `CAPTAIN${id}`, wanted: core.choiceByName(core.connectionName(id) ?? '') ?? settings.choice });
  for (const p of people) core.leave(p.id);
  sockets.clear();
  seed = settings.seed ?? (Date.now() % 1000000) + 1;
  choice = settings.choice; // E1-5a: the admin's start side (the leader may change it again in the lobby)
  core = makeCore();
  begun = core.arenaMode;
  if (core.arenaMode) {
    // E1-5b: an arena has no lobby: everybody is cut off and their pages come back by themselves (3 s) as watchers of the new sea
    for (const [, ws] of waiting) ws.close();
    waiting.clear();
    lobby.takeAll();
    for (const p of people) p.ws.close();
    log(`NEW SEA (arena): seed ${seed}, ${core.world.ships.length} ships; the watchers come back by themselves: ${people.map((p) => p.name).join(', ') || 'nobody'}`);
    return;
  }
  log(`NEW SEA: seed ${seed}; back to the lobby: ${people.map((p) => p.name).join(', ') || 'nobody'}`);
  for (const p of people) {
    if (lobby.add(p.id, p.name, p.wanted).ok) waiting.set(p.id, p.ws); // LAN-3: everybody keeps his side
  }
  tellLobby();
}

/** Bytes written to the sockets of the clients (after compression). */
function wireBytes(): number {
  let sum = 0;
  for (const ws of wss.clients) sum += (ws as unknown as { _socket?: { bytesWritten?: number } })._socket?.bytesWritten ?? 0;
  return sum;
}

wss.on('connection', (ws, req) => {
  const id = nextConn++;
  const from = req.socket.remoteAddress ?? '?';
  log(`CONNECT: #${id} from ${from}`);
  ws.on('message', (data) => {
    try {
      onMessage(data);
    } catch (e) {
      log(`ERROR in a message of #${id}: ${e instanceof Error ? e.message : String(e)}`); // one bad message must not stop the host
    }
  });
  let sleeper: ReturnType<typeof setTimeout> | undefined; // MOB-4
  const onMessage = (data: unknown): void => {
    const parsed = parseClientMessage(String(data));
    if (!parsed.ok) {
      log(`BAD MESSAGE: #${id}: ${parsed.reason}`);
      sendTo(ws, { t: 'reject', reason: parsed.reason });
      return;
    }
    const m = parsed.message;
    if (m.t === 'hello') {
      if (core.hasConnection(id) || lobby.has(id)) return; // one hello per connection
      // MP-5: the same name on a new connection is the same person (a reloaded page, a phone that woke up): the old connection, which
      // may be a dead one the host has not noticed yet, is dropped and the newcomer takes its place (and its ship, in a running game).
      const oldBoard = core.idByName(m.name);
      if (oldBoard !== undefined) dropConnection(oldBoard, `${m.name} came again`);
      const oldLobby = lobby.idOf(m.name);
      if (oldLobby !== undefined) {
        lobby.takeOver(m.name, id);
        const oldSocket = waiting.get(oldLobby);
        waiting.delete(oldLobby);
        waiting.set(id, ws);
        oldSocket?.close();
        log(`LOBBY: ${m.name} came again (#${oldLobby} -> #${id})`);
        tellLobby();
        return;
      }
      // LAN-3: into a running game: who comes by hand sees the sides first; a page that came back by itself goes straight to its ship
      if (begun && (core.arenaMode || !m.pick)) joinGame(id, ws, m.name, core.choiceByName(m.name) ?? m.choice);
      else {
        const r = begun && core.people + lobby.size >= NET.maxHumans ? { ok: false as const, reason: `the host is full (${NET.maxHumans} captains)` } : lobby.add(id, m.name, core.choiceByName(m.name) ?? m.choice ?? lobby.choiceOf(lobby.leader()?.id ?? -1) ?? choice);
        if (!r.ok) {
          sendTo(ws, { t: 'reject', reason: r.reason });
          log(`LOBBY REFUSED: #${id} ${m.name}: ${r.reason}`);
          ws.close();
          return;
        }
        waiting.set(id, ws);
        log(`LOBBY: ${m.name} comes; waiting: ${lobby.names().join(', ')}`);
        tellLobby();
      }
    } else if (m.t === 'start') {
      if (!lobby.has(id)) return;
      if (begun) {
        const one = lobby.take(id)!;
        waiting.delete(id);
        joinGame(id, ws, one.name, one.choice);
        tellLobby();
        return;
      }
      if (!lobby.canStart(id)) {
        sendTo(ws, { t: 'reject', reason: `only ${lobby.leader()?.name ?? 'the leader'} may start` });
        return;
      }
      choice = lobby.choiceOf(id) ?? choice; // LAN-3: the sea is made for the leader's side; the others bring their own
      if (builtChoice !== choice) core = makeCore(); // the leader changed the side after the world was made: make it again (nobody is on board yet)
      begun = true;
      const people = lobby.takeAll();
      log(`START: ${people.map((p) => `${p.name} (${p.choice})`).join(', ')}; seed ${seed}`);
      for (const p of people) {
        const w = waiting.get(p.id);
        waiting.delete(p.id);
        if (w) joinGame(p.id, w, p.name, p.choice);
      }
    } else if (m.t === 'side') {
      if (!lobby.choose(id, m.choice)) return; // (he sails already)
      log(`SIDE: ${lobby.nameOf(id)} takes ${m.choice}`);
      tellLobby();
    } else if (m.t === 'resync') {
      if (core.hasConnection(id)) {
        core.requestKey(); // MP-8: the next snapshot is a whole world for everybody
        log(`RESYNC: #${id} ${core.connectionName(id) ?? ''} missed a patch; a whole world goes next`);
      }
    } else if (m.t === 'away') {
      // MOB-4: a phone went to sleep: a short look at another app costs nothing, then the crew sails on (as after a lost line)
      clearTimeout(sleeper);
      if (m.on && core.hasConnection(id)) sleeper = setTimeout(() => core.hasConnection(id) && dropConnection(id, `${core.connectionName(id) ?? ''} sleeps; the crew sails on`), LINE.awaySeconds * 1000);
    } else if (m.t === 'clock') {
      // E2-1b: a watcher alone in the arena may change its time speed (with more people only the admin page can)
      if (!core.arenaMode) sendTo(ws, { t: 'reject', reason: 'the time speed is for the arena only' });
      else if (core.people > 1) sendTo(ws, { t: 'reject', reason: 'more than one watcher: the time speed is set on the admin page' });
      else if (core.setRate(m.rate)) tellRate(core.connectionName(id) ?? 'a watcher');
    } else if (m.t === 'ping') {
      sendTo(ws, { t: 'pong', n: m.n });
    } else if (m.t === 'cmd') {
      const why = core.command(id, m.c);
      if (why) sendTo(ws, { t: 'reject', reason: why });
    }
  };
  ws.on('close', () => {
    clearTimeout(sleeper);
    sockets.delete(id);
    if (lobby.remove(id)) {
      waiting.delete(id);
      log(`LOBBY: #${id} left; waiting: ${lobby.names().join(', ') || 'nobody'}`);
      tellLobby();
    }
    if (core.hasConnection(id)) core.leave(id);
    log(`DISCONNECT: #${id}`);
  });
  ws.on('error', () => ws.close());
  alive.add(ws);
  ws.on('pong', () => alive.add(ws));
});

// MP-5: a heartbeat. A phone that went to sleep or a Wi-Fi that dropped leaves a socket the host would keep for minutes, with a ship that
// nobody steers. Every 10 s each socket gets a ping (the browser answers by itself); one that did not answer since the last round is cut.
const alive = new WeakSet<WebSocket>();
setInterval(() => {
  for (const ws of wss.clients) {
    if (!alive.has(ws)) {
      ws.terminate();
      continue;
    }
    alive.delete(ws);
    ws.ping();
  }
}, 10000);

// --- the clock ---------------------------------------------------------------------------------------------------------------

let last = performance.now();
let owed = 0; // seconds of real time not yet turned into steps
let lagWorstMs = 0;
let lastReportSteps = -1;
let nextReport = performance.now() + 60000;
let maxCatchUp = 0;

setInterval(() => {
  const now = performance.now();
  const frame = now - last;
  last = now;
  lagWorstMs = Math.max(lagWorstMs, frame);
  owed += Math.min(frame / 1000, 0.5) * core.rate; // E2-1b: the arena's time speed
  let steps = 0;
  while (owed >= STEP_SECONDS && steps < 15 * core.rate) {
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
    // E1-5c: with nobody on board and no new steps the line would only repeat itself every minute
    const quiet = core.players().length === 0 && s.steps === lastReportSteps;
    lastReportSteps = s.steps;
    if (!quiet) log(`STATUS: ${core.players().join(', ') || 'nobody'}; ${s.steps} steps, ${s.snapshots} snapshots, ${s.keySnapshots} whole (${s.snapshots ? Math.round(s.snapshotBytes / s.snapshots) : 0} bytes each), ${s.commands} commands, ${s.rejected} refused; slowest loop ${Math.round(lagWorstMs)} ms, most steps in one turn ${maxCatchUp}, slow clients skipped ${slowSkips}; wire ${Math.round(wireBytes() / 1024)} KB, ${begun ? 'running' : 'lobby'}`);
    lagWorstMs = 0;
    maxCatchUp = 0;
    writeFileSync(logFile, lines.join('\n') + '\n');
  }
}, 10);

tidyLogs();
setInterval(tidyLogs, 3600000);

server.listen(opt.port, '0.0.0.0', () => {
  console.log(`LAN host on port ${opt.port}; the game files come from ${opt.dist}${existsSync(join(opt.dist, 'index.html')) ? '' : '  (NOT FOUND: run npm run build first)'}`);
  for (const list of Object.values(networkInterfaces())) {
    for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal) console.log(`  open  http://${a.address}:${opt.port}/?join`);
  }
  console.log(`  admin http://localhost:${opt.port}/admin   (from another computer: add  ?token=${token} )`);
  console.log(`  log   http://localhost:${opt.port}/log   (also written to ${logFile} every minute and on exit)`);
});

function finish(): void {
  log('HOST STOPPED');
  writeFileSync(logFile, lines.join('\n') + '\n');
  process.exit(0);
}
// MP-5: an error nobody expected: write it to the log file before the host stops (a log that ends in silence says nothing).
process.on('uncaughtException', (e) => {
  log(`HOST CRASHED: ${e instanceof Error ? (e.stack ?? e.message) : String(e)}`);
  writeFileSync(logFile, lines.join('\n') + '\n');
  process.exit(1);
});
process.on('SIGINT', finish);
process.on('SIGTERM', finish);
