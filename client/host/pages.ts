import type { IncomingMessage, ServerResponse } from 'node:http';
import { join, normalize } from 'node:path';
import { gunzipSync } from 'node:zlib';
import type { WebSocketServer } from 'ws';
import { cleanKey } from '../src/net/nameKeys';
import { cleanName } from '../src/net/protocol';
import { BUILD_LABEL } from '../src/view/buildLabel';
import { adminHtml } from './adminPage';
import { parseSettings } from './adminSettings';
import { collectLogs, pruneLogs, type ClientLogs } from './clientLogs';
import { wireBytes } from './clock';
import { GameFiles } from './files';
import type { HostConfig } from './hostConfig';
import type { HostLog } from './hostLog';
import { decodedPath, requestUrl, sameSite } from './httpGuard';
import { forOwner, isOwner, ownerCookie, showsKey } from './ownerKey';
import type { Room } from './room';
import { visitorOf, whoIs } from './visitor';

/** E1-4: the exit code that tells serve.mjs to start the host again. */
const RESTART_CODE = 42;
const CLIENT_LOG_MAX = 4 * 1024 * 1024;
const ADMIN_BODY_MAX = 4096;
/** MOB-5: only for people at home. */
const AT_HOME = ['/admin', '/log', '/logs', '/restart', '/new', '/clientlog'];

const TEXT = { 'content-type': 'text/plain' };
const FRESH = { 'cache-control': 'no-store' };
const ANY_SITE = { 'access-control-allow-origin': '*' }; // CORS: a page served by the dev server (?join=address:port) may ask too

type Headers = Record<string, string>;

/**
 * AU2-13: what the host answers over http: the built game, the logs, the status, the admin page.
 * First the guards (a guest from the internet, a page of another site), then one function for each address.
 */
export class Pages {
  private readonly config: HostConfig;
  private readonly room: Room;
  private readonly log: HostLog;
  private readonly wss: () => WebSocketServer;
  private readonly stop: () => void;
  private readonly files: GameFiles;
  private readonly clientLogs: ClientLogs; // MP-9: the newest log text of every captain's browser; each post is also written to <dir>/<session>/client-NAME.txt

  constructor(config: HostConfig, room: Room, log: HostLog, wss: () => WebSocketServer, stop: () => void) {
    this.config = config;
    this.room = room;
    this.log = log;
    this.wss = wss;
    this.stop = stop;
    this.files = new GameFiles(config.dist);
    const session = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
    this.clientLogs = collectLogs(join(config.dir, `session-${session}`), config.startedAt.toLocaleString());
  }

  /** MP-10: the log folder does not grow for ever: old sessions are removed at the start and every hour. */
  tidyLogs(): void {
    const { dir, keepDays } = this.config;
    const gone = pruneLogs(dir, Date.now(), keepDays);
    if (gone.length > 0) this.log.add(`old logs removed (older than ${keepDays} days): ${gone.join(', ')}`);
  }

  answer(req: IncomingMessage, res: ServerResponse): void {
    this.guarded(req, res, () => this.handle(req, res));
  }

  /** AUD-1a: an error while one request is answered costs that request, not the game of everybody. */
  private guarded(req: IncomingMessage, res: ServerResponse, answer: () => void): void {
    try {
      answer();
    } catch (e) {
      this.log.add(`ERROR in a request ${String(req.method)} ${String(req.url).slice(0, 200)}: ${e instanceof Error ? e.message : String(e)}`);
      if (!res.headersSent) res.writeHead(500, TEXT);
      res.end();
    }
  }

  private send(res: ServerResponse, code: number, headers: Headers, body: string | Buffer): void {
    res.writeHead(code, headers);
    res.end(body);
  }

  private handle(req: IncomingMessage, res: ServerResponse): void {
    const url = requestUrl(req.url);
    if (!url) return this.send(res, 400, TEXT, 'bad address');
    if (visitorOf(req.socket.remoteAddress, req.headers) === 'internet' && this.forGuest(req, res, url)) return;
    const post = req.method === 'POST';
    // AUD-1a: another site open in a browser may not stop or restart the host (the captains' logs, /clientlog, come from anywhere)
    if (post && url.pathname !== '/clientlog' && !sameSite(req.headers.origin, req.headers.host)) {
      this.log.add(`REFUSED: ${url.pathname.slice(0, 100)} from a page of another site (${String(req.headers.origin).slice(0, 100)})`);
      return this.send(res, 403, { ...TEXT, ...FRESH }, 'a page of another site may not do this');
    }
    if (forOwner(url.pathname) && !isOwner(req.socket.remoteAddress, req.headers, this.config.token)) return this.notOwner(req, res, url);
    if (url.pathname === '/log') return this.send(res, 200, { 'content-type': 'text/plain; charset=utf-8', ...FRESH }, this.log.text());
    if (url.pathname === '/clientlog' && post) return this.takeClientLog(req, res, url);
    if (url.pathname === '/logs' || url.pathname.startsWith('/logs/')) return this.showLogs(res, url);
    if (url.pathname === '/admin') return this.send(res, 200, { 'content-type': 'text/html; charset=utf-8', ...FRESH }, adminHtml()); // the page is inert: its calls need the token
    if (url.pathname.startsWith('/admin/')) return this.admin(req, res, url);
    if (url.pathname === '/status') return this.send(res, 200, { 'content-type': 'application/json', ...FRESH, ...ANY_SITE }, JSON.stringify(this.status()));
    if (url.pathname === '/restart' && post) {
      // the gears item "restart server": end with the code 42, `npm run serve` starts the host again (a new world, the lobby)
      this.log.add('restart asked: the host ends with the code 42');
      this.send(res, 200, { ...TEXT, ...FRESH, ...ANY_SITE }, 'restarting\n');
      setTimeout(() => process.exit(RESTART_CODE), 400);
      return;
    }
    if (url.pathname === '/new' && post) {
      this.room.newSea();
      return this.send(res, 200, { ...TEXT, ...FRESH, ...ANY_SITE }, `a new sea, seed ${this.room.seed}\n`);
    }
    this.gameFile(req, res, url);
  }

  /** NET-3: a captain at home (or a guest in the same Wi-Fi) who has not shown the key: a page sends him to type it, an order is refused. */
  private notOwner(req: IncomingMessage, res: ServerResponse, url: URL): void {
    if (req.method === 'GET') return this.send(res, 302, { ...FRESH, location: `/admin?next=${url.pathname === '/log' ? '/log' : '/logs'}` }, '');
    this.log.add(`REFUSED: ${String(req.method)} ${url.pathname.slice(0, 80)} from ${whoIs(req.socket.remoteAddress, req.headers)}: not the owner`);
    this.send(res, 403, { ...TEXT, ...FRESH, ...ANY_SITE }, 'only the owner of the host: type the key at /admin');
  }

  /** MOB-5: a guest through a tunnel gets the game and may send his log; the admin page, the logs, a restart and a new sea are not for him. True: he has his answer. */
  private forGuest(req: IncomingMessage, res: ServerResponse, url: URL): boolean {
    if (url.pathname === '/status') {
      this.send(res, 200, { 'content-type': 'application/json', ...FRESH }, JSON.stringify({ phase: this.room.phase() }));
      return true;
    }
    const key = req.headers['x-player-key'];
    const ownLog = url.pathname === '/clientlog' && req.method === 'POST' && sameSite(req.headers.origin, req.headers.host) && this.room.nameKeys.owns(cleanName(url.searchParams.get('name')), cleanKey(key));
    const closed = AT_HOME.some((q) => url.pathname === q || url.pathname.startsWith(`${q}/`));
    const reads = req.method === 'GET' || req.method === 'HEAD';
    if (ownLog || (!closed && reads)) return false;
    this.log.add(`REFUSED: ${String(req.method)} ${url.pathname.slice(0, 80)} from the internet (${whoIs(req.socket.remoteAddress, req.headers)})`);
    this.send(res, 403, { ...TEXT, ...FRESH }, 'only at home');
    return true;
  }

  private status(): Record<string, unknown> {
    const { room } = this;
    const { core } = room;
    return { mode: core.arenaMode ? 'arena' : 'battle', phase: room.phase(), lobby: room.lobby.names(), seed: room.seed, tick: core.world.tick, players: core.players(), ships: core.world.ships.length, stats: core.stats, wireKB: Math.round(wireBytes(this.wss()) / 1024) };
  }

  /** The body of a request, or null when it is longer than `max`. */
  private readBody(req: IncomingMessage, res: ServerResponse, max: number, then: (body: Buffer | null) => void): void {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size <= max) chunks.push(c);
    });
    req.on('end', () => this.guarded(req, res, () => then(size <= max ? Buffer.concat(chunks) : null)));
  }

  private takeClientLog(req: IncomingMessage, res: ServerResponse, url: URL): void {
    this.readBody(req, res, CLIENT_LOG_MAX, (body) => {
      let text: string | null = null;
      try {
        if (body) text = (url.searchParams.get('gz') === '1' ? gunzipSync(body, { maxOutputLength: CLIENT_LOG_MAX }) : body).toString('utf8'); // 13d: gzip from the browser
      } catch {
        text = null; // (not gzip, or it grows too long)
      }
      const ok = text !== null && this.clientLogs.put(url.searchParams.get('name') ?? '', text, Date.now());
      this.send(res, ok ? 200 : 413, { ...TEXT, ...FRESH, ...ANY_SITE }, ok ? 'ok' : 'refused');
    });
  }

  /** NET-1: the whole story of the sea. */
  seaText(): string {
    return this.room.core.seaText(this.config.startedAt.toLocaleString());
  }

  private showLogs(res: ServerResponse, url: URL): void {
    const page = this.clientLogs.page(url.pathname, this.log.text(), Date.now(), url.searchParams.get('dl') === '1', () => this.seaText());
    const disposition: Headers = page?.filename ? { 'content-disposition': `${page.attachment ? 'attachment' : 'inline'}; filename="${page.filename}"` } : {};
    this.send(res, page ? 200 : 404, { 'content-type': page?.type ?? 'text/plain', ...FRESH, ...disposition }, page?.body ?? 'not found');
  }

  // --- E1-5a: the admin page: every call needs the token (this computer does not) ---

  private admin(req: IncomingMessage, res: ServerResponse, url: URL): void {
    const { token } = this.config;
    const keep: Headers = showsKey(req.headers, token) ? { 'set-cookie': ownerCookie(token) } : {}; // NET-3: this browser need not type it again
    const reply = (code: number, body: unknown): void => this.send(res, code, { 'content-type': 'application/json', ...FRESH, ...keep }, typeof body === 'string' ? body : JSON.stringify(body));
    if (!isOwner(req.socket.remoteAddress, req.headers, token)) {
      this.log.add(`ADMIN REFUSED: ${url.pathname} from ${req.socket.remoteAddress ?? '?'}`);
      return reply(403, 'the token is missing or wrong');
    }
    if (url.pathname === '/admin/state' && req.method === 'GET') return reply(200, this.adminState());
    if (req.method !== 'POST') return reply(404, 'not found');
    this.readBody(req, res, ADMIN_BODY_MAX, (raw) => {
      if (!raw) return reply(413, 'too long');
      let body: unknown = {};
      try {
        const text = raw.toString('utf8');
        body = text ? (JSON.parse(text) as unknown) : {};
      } catch {
        return reply(400, 'bad request');
      }
      this.adminOrder(url.pathname, body, reply);
    });
  }

  private adminState(): Record<string, unknown> {
    const { config, room } = this;
    const { core } = room;
    return { build: BUILD_LABEL.slice(0, 40), port: config.port, uptimeMin: Math.round((Date.now() - config.startedAt.getTime()) / 60000), mode: config.settings.mode, rate: core.rate, phase: room.phase(), players: core.players(), lobby: room.lobby.names(), seed: room.seed, tick: core.world.tick, ships: core.world.ships.length, settings: config.settings, invite: config.invite, lines: core.lineNotes(), log: this.log.lines.slice(-30) };
  }

  private adminOrder(path: string, body: unknown, reply: (code: number, body: unknown) => void): void {
    const { config, room, log } = this;
    switch (path) {
      case '/admin/settings': {
        const r = parseSettings(body, config.settings);
        if (!r.ok) return reply(400, r.reason);
        config.change(r.settings);
        log.add(`ADMIN: settings ${JSON.stringify(config.settings)}`);
        if (room.core.setRate(config.settings.rate)) room.tellRate('admin'); // E2-1b: the time speed works at once
        room.core.setFinance(config.settings.finance); // UI-6: so does the money on the port card
        return reply(200, config.settings);
      }
      case '/admin/invite': {
        const invite = config.renewInvite();
        log.add('ADMIN: a new invite code; the old links do not work any more');
        return reply(200, { invite });
      }
      case '/admin/new':
        log.add('ADMIN: a new sea');
        room.newSea();
        return reply(200, { seed: room.seed });
      case '/admin/restart':
        log.add('ADMIN: restart asked: the host ends with the code 42');
        reply(200, {});
        setTimeout(() => process.exit(RESTART_CODE), 400);
        return;
      case '/admin/stop':
        log.add('ADMIN: stop asked');
        reply(200, {});
        setTimeout(this.stop, 400);
        return;
      default:
        reply(404, 'not found');
    }
  }

  private gameFile(req: IncomingMessage, res: ServerResponse, url: URL): void {
    const decoded = decodedPath(url.pathname === '/' ? '/index.html' : url.pathname);
    if (decoded === null) return this.send(res, 400, TEXT, 'bad address'); // a broken %-escape must not stop the host
    const rel = normalize(decoded).replace(/^([/\\])+/, '');
    const pick = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v.join(',') : v);
    const a = this.files.answer(rel, pick(req.headers['if-none-match']), pick(req.headers['accept-encoding']));
    res.writeHead(a.code, a.headers);
    res.end(req.method === 'HEAD' ? '' : a.body);
  }
}
