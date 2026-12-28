import type { IncomingMessage } from 'node:http';
import type { WebSocket, WebSocketServer } from 'ws';
import { Bucket } from '../src/net/bucket';
import { LINE } from '../src/net/lineWatch';
import { parseClientMessage } from '../src/net/protocol';
import type { ClientMessage } from '../src/net/protocol';
import { NET } from '../src/sim/data';
import type { HostConfig } from './hostConfig';
import { sameSite } from './httpGuard';
import { InviteGate } from './invite';
import type { Room } from './room';
import { visitorOf, whoIs } from './visitor';

type Message<T extends ClientMessage['t']> = Extract<ClientMessage, { t: T }>;

/** AU2-13: the door of the host: every new line gets a number, a stranger has little time and few words. */
export class Door {
  readonly config: HostConfig;
  readonly room: Room;
  readonly log: (line: string) => void;
  readonly gate = new InviteGate();
  strangers = 0; // lines from the internet that have not said who they are
  private nextConn = 1;

  constructor(config: HostConfig, room: Room, log: (line: string) => void) {
    this.config = config;
    this.room = room;
    this.log = log;
  }

  listen(wss: WebSocketServer): void {
    wss.on('connection', (ws, req) => new Line(this, this.nextConn++, ws, req).open());
  }
}

/** One browser on the line: what it says, one function for each kind of message. */
class Line {
  private readonly door: Door;
  private readonly room: Room;
  private readonly id: number;
  private readonly ws: WebSocket;
  private readonly from: string;
  private readonly internet: boolean;
  private known = false; // he has said who he is, and may be here
  private readonly bucket = new Bucket(LINE.messagesPerSecond, LINE.messageBurst, performance.now());
  private resyncAt = -1e9;
  private sleeper: ReturnType<typeof setTimeout> | undefined; // MOB-4

  constructor(door: Door, id: number, ws: WebSocket, req: IncomingMessage) {
    this.door = door;
    this.room = door.room;
    this.id = id;
    this.ws = ws;
    this.from = whoIs(req.socket.remoteAddress, req.headers);
    // MOB-5: a page of another site that opens a line here is a stranger too, whatever computer it runs on
    this.internet = visitorOf(req.socket.remoteAddress, req.headers) === 'internet' || !sameSite(req.headers.origin, req.headers.host);
  }

  open(): void {
    const { door, ws, id } = this;
    this.log(`CONNECT: #${id} from ${this.from}${this.internet ? ' (internet)' : ''}`);
    if (this.internet) {
      this.room.guests.add(ws);
      door.strangers += 1;
      if (door.strangers > LINE.maxStrangers) {
        this.log(`REFUSED: #${id}: too many strangers at the door`);
        ws.close();
      }
    }
    const impatience = setTimeout(() => !this.known && ws.close(), LINE.helloSeconds * 1000);
    ws.on('message', (data) => this.hear(data));
    ws.on('close', () => {
      clearTimeout(impatience);
      this.closed();
    });
    ws.on('error', () => ws.close());
  }

  private log(line: string): void {
    this.door.log(line);
  }

  private reject(reason: string): void {
    this.room.sendTo(this.ws, { t: 'reject', reason });
  }

  /** He is no stranger any more (or he is gone). */
  private settle(): void {
    if (!this.known && this.internet) this.door.strangers -= 1;
    this.known = true;
  }

  private hear(data: unknown): void {
    const { bucket, id } = this;
    if (!bucket.take(performance.now())) {
      if (bucket.refused === 1) this.log(`FLOOD: #${id}: more than ${LINE.messagesPerSecond} messages a second; the rest is not read`);
      if (bucket.refused > LINE.floodStrikes) {
        this.log(`FLOOD: #${id}: cut off`);
        this.ws.terminate();
      }
      return;
    }
    try {
      const parsed = parseClientMessage(String(data));
      if (parsed.ok) return this.obey(parsed.message);
      this.log(`BAD MESSAGE: #${id}: ${parsed.reason}`);
      this.reject(parsed.reason);
    } catch (e) {
      this.log(`ERROR in a message of #${id}: ${e instanceof Error ? e.message : String(e)}`); // one bad message must not stop the host
    }
  }

  private obey(m: ClientMessage): void {
    switch (m.t) {
      case 'hello':
        return this.hello(m);
      case 'start':
        return this.start();
      case 'side':
        return this.side(m);
      case 'resync':
        return this.resync();
      case 'away':
        return this.away(m);
      case 'clock':
        return this.clock(m);
      case 'sign':
        return this.sign(m);
      case 'aim':
        return this.room.core.aim(this.id, m.x === undefined || m.y === undefined ? null : { x: m.x, y: m.y, ...(m.targetId === undefined ? {} : { targetId: m.targetId }) });
      case 'got':
        this.room.core.got(this.id, m.tick);
        return;
      case 'ping':
        return this.room.sendTo(this.ws, { t: 'pong', n: m.n });
      case 'cmd': {
        const why = this.room.core.command(this.id, m.c);
        if (why) this.reject(why);
        return;
      }
    }
  }

  /** Who he is: the invite of a guest, his name and its key; then the lobby, or straight to his ship. */
  private hello(m: Message<'hello'>): void {
    if (this.known) return; // one hello per connection
    if (!this.mayComeIn(m)) return;
    this.settle();
    if (this.cameAgain(m.name)) return;
    const { room, id, ws } = this;
    const { core, lobby } = room;
    // LAN-3: into a running game: who comes by hand sees the sides first; a page that came back by itself goes straight to its ship
    if (room.begun && (core.arenaMode || !m.pick)) return room.join(id, ws, m.name, core.choiceByName(m.name) ?? m.choice);
    const full = room.begun && core.people + lobby.size >= NET.maxHumans;
    const r = full ? { ok: false as const, reason: `the host is full (${NET.maxHumans} captains)` } : lobby.add(id, m.name, core.choiceByName(m.name) ?? m.choice ?? lobby.choiceOf(lobby.leader()?.id ?? -1) ?? room.choice);
    if (!r.ok) {
      this.reject(r.reason);
      this.log(`LOBBY REFUSED: #${id} ${m.name}: ${r.reason}`);
      ws.close();
      return;
    }
    room.waiting.set(id, ws);
    this.log(`LOBBY: ${m.name} comes; waiting: ${lobby.names().join(', ')}`);
    room.tellLobby();
  }

  private mayComeIn(m: Message<'hello'>): boolean {
    const { id, ws, from } = this;
    if (this.internet) {
      const answer = this.door.gate.check(from, m.invite, this.door.config.invite, Date.now());
      if (answer !== 'ok') {
        this.log(`NO INVITE: #${id} ${m.name} from ${from}: ${answer}`);
        this.room.sendTo(ws, { t: 'reject', need: 'invite', reason: answer === 'none' ? 'type the invite code' : answer === 'wrong' ? 'wrong invite code' : 'too many tries: wait a minute' });
        ws.close();
        return false;
      }
    }
    if (this.room.nameKeys.take(m.name, m.key ?? '', !this.internet)) return true;
    this.log(`NAME REFUSED: #${id} from ${from}: ${m.name} belongs to somebody else`);
    this.reject(`${m.name} is another captain`);
    ws.close();
    return false;
  }

  /**
   * MP-5: the same name on a new connection is the same person (a reloaded page, a phone that woke up): the old connection, which
   * may be a dead one the host has not noticed yet, is dropped and the newcomer takes its place (and its ship, in a running game).
   * True: he stood in the lobby and stands there again.
   */
  private cameAgain(name: string): boolean {
    const { room, id, ws } = this;
    const aboard = room.core.idByName(name);
    if (aboard !== undefined) room.drop(aboard, `${name} came again`);
    const inLobby = room.lobby.idOf(name);
    if (inLobby === undefined) return false;
    room.lobby.takeOver(name, id);
    const old = room.waiting.get(inLobby);
    room.waiting.delete(inLobby);
    room.waiting.set(id, ws);
    old?.close();
    this.log(`LOBBY: ${name} came again (#${inLobby} -> #${id})`);
    room.tellLobby();
    return true;
  }

  private start(): void {
    const { room, id, ws } = this;
    const { lobby } = room;
    if (!lobby.has(id)) return;
    if (room.begun) {
      const one = lobby.take(id)!;
      room.waiting.delete(id);
      room.join(id, ws, one.name, one.choice);
      room.tellLobby();
    } else if (lobby.canStart(id)) room.start(id);
    else this.reject(`only ${lobby.leader()?.name ?? 'the leader'} may start`);
  }

  private side(m: Message<'side'>): void {
    const { lobby } = this.room;
    if (!lobby.choose(this.id, m.choice)) return; // (he sails already)
    this.log(`SIDE: ${lobby.nameOf(this.id)} takes ${m.choice}`);
    this.room.tellLobby();
  }

  /** MP-8: the next snapshot is a whole world; MOB-5: only for him. */
  private resync(): void {
    const { core } = this.room;
    if (!core.hasConnection(this.id)) return;
    if (performance.now() - this.resyncAt < 1000) return; // (a whole world is big: once a second is enough)
    this.resyncAt = performance.now();
    core.resync(this.id);
    this.log(`RESYNC: #${this.id} ${core.connectionName(this.id) ?? ''} missed a patch; a whole world goes next`);
  }

  /** MOB-4: a phone went to sleep: a short look at another app costs nothing, then the crew sails on (as after a lost line). */
  private away(m: Message<'away'>): void {
    const { room, id } = this;
    clearTimeout(this.sleeper);
    if (!m.on || !room.core.hasConnection(id)) return;
    this.sleeper = setTimeout(() => {
      if (room.core.hasConnection(id)) room.drop(id, `${room.core.connectionName(id) ?? ''} sleeps; the crew sails on`);
    }, LINE.awaySeconds * 1000);
  }

  /** E2-1b: a watcher alone in the arena may change its time speed (with more people only the admin page can). */
  private clock(m: Message<'clock'>): void {
    const { core } = this.room;
    if (!core.arenaMode) this.reject('the time speed is for the arena only');
    else if (core.people > 1) this.reject('more than one watcher: the time speed is set on the admin page');
    else if (core.setRate(m.rate)) this.room.tellRate(core.connectionName(this.id) ?? 'a watcher');
  }

  private sign(m: Message<'sign'>): void {
    const r = this.room.core.sign(this.id, m.sign, m.targetId);
    if (typeof r === 'string') return; // (too soon, nobody there: no word about it)
    for (const to of r.to) {
      const line = this.room.sockets.get(to);
      if (line) this.room.sendTo(line, { t: 'sign', ...r.sign });
    }
    this.log(`SIGN: ${r.sign.name}: ${m.sign}${r.sign.targetId === undefined ? '' : ` ship ${r.sign.targetId}`}`);
  }

  private closed(): void {
    const { room, id } = this;
    const { core, lobby } = room;
    clearTimeout(this.sleeper);
    this.settle();
    room.guests.delete(this.ws);
    room.sockets.delete(id);
    const left = lobby.nameOf(id);
    if (lobby.remove(id)) {
      if (left !== undefined && core.choiceByName(left) === undefined) room.nameKeys.release(left); // (he has no ship: the name is free)
      room.waiting.delete(id);
      this.log(`LOBBY: #${id} left; waiting: ${lobby.names().join(', ') || 'nobody'}`);
      room.tellLobby();
    }
    if (core.hasConnection(id)) core.leave(id);
    this.log(`DISCONNECT: #${id}`);
  }
}
