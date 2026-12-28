/**
 * MP-3 (D107): the browser's WebSocket to the LAN host. It joins with a name, feeds the snapshots to a `RemoteSimulation`, measures
 * the round trip and keeps a few counters for the battle log. The only file of the net layer that touches the browser's WebSocket.
 */
import type { AimAt } from './aimWatch';
import { createWorld } from '../sim/world';
import { parseHostMessage } from './protocol';
import { LINE } from './lineWatch';
import type { SideChoice } from './sideChoice';
import type { SeenSign, Sign } from './signs';
import { RemoteSimulation } from './remoteSimulation';

export type LanStatus = 'idle' | 'connecting' | 'lobby' | 'joined' | 'rejected' | 'closed';

/** MP-4: what the host says about the lobby. */
export interface LobbyInfo {
  players: string[];
  leader: string;
  max: number;
  /** LAN-3: my own side (a SideChoice word). */
  choice: string;
  /** LAN-3: everybody here and aboard, with his side; and whether the game has begun. */
  people: { name: string; choice: SideChoice; aboard?: true }[];
  running: boolean;
}

/** NET-1: an aim that moved less than this is the same aim. */
const AIM_STEP_M = 1.5;
const AIM_GAP_MS = 100;

export class LanClient {
  readonly sim: RemoteSimulation;
  status: LanStatus = 'idle';
  /** MP-4: the people waiting in the lobby (null before the host has said). */
  lobby: LobbyInfo | null = null;
  shipId = -1;
  name = '';
  reason = '';
  /** MOB-5: my secret key, the invite code, and what the host says: a code is needed; I am a guest from the internet. */
  key = '';
  invite = '';
  needInvite = false;
  guest = false;
  side = 'pirate';
  navyNation = 'england';
  /** E1-5b: the host runs a bots-only arena and this page only watches. */
  arena = false;
  seed = 0;
  /** Round trip in milliseconds (last, and the worst of the last minute). */
  rttMs = 0;
  worstRttMs = 0;
  bytesIn = 0;
  /** MP-9: the host's web address (the same place as the WebSocket), for the log post. */
  httpBase = '';
  /** MP-9: when the log was last sent (ms, performance.now) and how the last send ended. */
  lastLogSentAt = -1e9;
  logSendNote = '';
  /** MOB-4: when the host last said anything, and when the last try to connect began (ms, performance.now). */
  private heardAt = 0;
  private triedAt = 0;
  private gotTick = -1;
  private gotTimer: ReturnType<typeof setTimeout> | undefined;
  /** MOB-4: tries since the host was last on the line. */
  tries = 0;
  private socket: WebSocket | null = null;
  private pings = new Map<number, number>();
  private pingN = 0;
  private aimSaid: AimAt | null = null;
  private aimSaidAt = 0;
  private pingTimer: ReturnType<typeof setInterval> | undefined;
  private worstReset = 0;
  /** Called on a status change (joined, rejected, closed) and on a "players" change. */
  onChange: () => void = () => undefined;
  /** MOB-5: a sign of a captain of my side (my own comes back too). */
  onSign: (s: SeenSign) => void = () => undefined;

  constructor() {
    this.sim = new RemoteSimulation(createWorld(), (text) => this.sendText(text));
  }

  private sendText(text: string): void {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) this.socket.send(text);
  }

  /** E2-1b: a watcher alone in the host's arena asks for a time speed. */
  askRate(rate: number): void {
    this.sendText(JSON.stringify({ t: 'clock', rate }));
  }

  /** MP-4: ask the host to start the game (only the leader's request counts). */
  start(): void {
    this.sendText(JSON.stringify({ t: 'start' }));
  }

  /** MOB-5: give a sign to the captains of my side. */
  giveSign(sign: Sign, targetId?: number): void {
    this.sendText(JSON.stringify({ t: 'sign', sign, ...(targetId === undefined ? {} : { targetId }) }));
  }

  /** NET-1: where my guns aim (null: nowhere). Only a change goes out, at most ten times a second: the host counts how far they have settled. */
  aim(at: AimAt | null): void {
    const was = this.aimSaid;
    if (!at && !was) return;
    const moved = !at || !was || at.targetId !== was.targetId || (at.targetId === undefined && Math.hypot(at.x - was.x, at.y - was.y) > AIM_STEP_M);
    if (!moved || (at && was && performance.now() - this.aimSaidAt < AIM_GAP_MS)) return;
    this.aimSaid = at;
    this.aimSaidAt = performance.now();
    this.sendText(JSON.stringify({ t: 'aim', ...(at ? { x: Math.round(at.x * 10) / 10, y: Math.round(at.y * 10) / 10, ...(at.targetId === undefined ? {} : { targetId: at.targetId }) } : {}) }));
  }

  /** LAN-3: my own side. */
  chooseSide(choice: SideChoice): void {
    this.sendText(JSON.stringify({ t: 'side', choice }));
  }

  /** MOB-4: seconds since the host was heard, and since the last try. */
  get silentSeconds(): number {
    return (performance.now() - this.heardAt) / 1000;
  }

  get sinceTrySeconds(): number {
    return (performance.now() - this.triedAt) / 1000;
  }

  /** MOB-4: the phone goes to sleep: the host lets the crew sail in a few seconds, not in the 20 it needs to notice a dead line. */
  sleep(): void {
    this.sendText(JSON.stringify({ t: 'away', on: true }));
  }

  /** MOB-4: awake: tell the host and ask for a sign of life. The line may be dead without a word, so it gets only a moment to answer. */
  wake(): void {
    this.sendText(JSON.stringify({ t: 'away', on: false }));
    this.ping();
    this.heardAt = performance.now() - (LINE.silentSeconds - LINE.wakeSeconds) * 1000;
    if (this.status === 'closed' || this.status === 'rejected') this.tries = 0; // no long wait after a sleep
  }

  /** Connect to the host and say who I am. The host answers with the lobby (a game not begun) or the welcome (a game running). */
  connect(url: string, wantedName: string, pick = false, choice?: SideChoice): void {
    // A second connect (TRY AGAIN): drop the old socket for good (its late events must not touch the new state) and the old snapshots.
    if (this.pingTimer) clearInterval(this.pingTimer);
    const oldSocket = this.socket;
    this.socket = null;
    oldSocket?.close();
    clearTimeout(this.gotTimer);
    this.gotTimer = undefined;
    this.sim.reset();
    this.aimSaid = null;
    this.sim.onResync = (): void => this.sendText(JSON.stringify({ t: 'resync' })); // MP-8: a patch did not fit: ask for a whole world
    this.pings.clear();
    this.lobby = null;
    this.status = 'connecting';
    this.triedAt = performance.now();
    this.tries += 1;
    this.reason = '';
    this.httpBase = url.replace(/^ws/, 'http');
    const socket = new WebSocket(url);
    this.socket = socket;
    socket.onopen = (): void => {
      socket.send(JSON.stringify({ t: 'hello', name: wantedName, key: this.key, ...(this.invite ? { invite: this.invite } : {}), ...(pick ? { pick } : {}), ...(choice ? { choice } : {}) }));
      this.pingTimer = setInterval(() => this.ping(), 2000);
    };
    socket.onmessage = (e: MessageEvent): void => {
      if (this.socket !== socket) return;
      if (typeof e.data !== 'string') return;
      this.bytesIn += e.data.length;
      this.heardAt = performance.now();
      const m = parseHostMessage(e.data);
      if (!m) return;
      if (m.t === 'snap') {
        this.sim.receive(m);
        this.gotTick = m.tick;
        this.gotTimer ??= setTimeout(() => this.tellGot(), LINE.ackMs); // MOB-5: at the END of the quarter second: the last snapshot of a bunch counts, or the host waits for ever
      }
      else if (m.t === 'lobby') {
        this.name = m.you;
        this.side = m.side;
        this.seed = m.seed;
        this.guest = m.guest === true;
        this.needInvite = false;
        this.lobby = { players: m.players, leader: m.leader, max: m.max, choice: m.choice, people: m.people ?? [], running: m.running === true };
        this.reason = '';
        this.tries = 0;
        this.status = 'lobby'; // also after a joined game: a NEW SEA sent everybody back (the screen reloads)
        this.onChange();
      } else if (m.t === 'welcome') {
        this.sim.setGap(m.snapEverySteps);
        this.shipId = m.shipId;
        this.name = m.name;
        this.side = m.side;
        this.navyNation = m.navyNation;
        this.arena = m.arena === true;
        this.guest = m.guest === true;
        this.needInvite = false;
        this.seed = m.seed;
        this.tries = 0;
        this.status = 'joined';
        this.onChange();
      } else if (m.t === 'sign') {
        this.onSign(m);
      } else if (m.t === 'clock') {
        this.sim.setRate(m.rate); // E2-1b
        this.onChange();
      } else if (m.t === 'reject') {
        this.reason = m.reason;
        if (m.need === 'invite') this.needInvite = true;
        if (this.status === 'connecting') {
          this.status = 'rejected';
          this.onChange();
        }
      } else if (m.t === 'pong') {
        const sent = this.pings.get(m.n);
        if (sent !== undefined) {
          this.pings.delete(m.n);
          this.rttMs = Math.round(performance.now() - sent);
          if (performance.now() - this.worstReset > 60000) {
            this.worstReset = performance.now();
            this.worstRttMs = 0;
          }
          this.worstRttMs = Math.max(this.worstRttMs, this.rttMs);
        }
      }
    };
    const closed = (): void => {
      if (this.socket !== socket) return;
      if (this.pingTimer) clearInterval(this.pingTimer);
      if (this.status !== 'rejected') this.status = 'closed';
      this.lobby = null;
      this.onChange();
    };
    socket.onclose = closed;
    socket.onerror = closed;
  }

  /**
   * MP-9: post the battle log of this browser to the host (`POST /clientlog?name=`): the host keeps the newest text per captain and shows
   * all of them on /logs. Plain HTTP beside the WebSocket (the socket's limit of 16 KB stays). Never throws.
   */
  async sendLog(text: string): Promise<boolean> {
    if (this.httpBase === '' || this.name === '') return false;
    this.lastLogSentAt = performance.now();
    try {
      // 13d: a log is text and shrinks about 10 times in gzip; `gz=1` tells the host (content type stays text/plain: no CORS preflight)
      const gz = await gzipText(text);
      const q = `name=${encodeURIComponent(this.name)}${gz ? '&gz=1' : ''}`;
      const r = await fetch(`${this.httpBase}/clientlog?${q}`, { method: 'POST', body: gz ?? text, headers: { 'content-type': gz ? 'text/plain' : 'text/plain; charset=utf-8', ...(this.guest ? { 'x-player-key': this.key } : {}) } }); // MOB-5: a guest shows his key
      this.logSendNote = r.ok ? 'LOG SENT' : `LOG REFUSED (${r.status})`;
      return r.ok;
    } catch {
      this.logSendNote = 'LOG NOT SENT (no line)';
      return false;
    }
  }

  /** MOB-5: tell the host the newest snapshot that has arrived. */
  private tellGot(): void {
    this.gotTimer = undefined;
    this.sendText(JSON.stringify({ t: 'got', tick: this.gotTick }));
  }

  private ping(): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    this.pingN += 1;
    this.pings.set(this.pingN, performance.now());
    if (this.pings.size > 20) this.pings.clear();
    this.sendText(JSON.stringify({ t: 'ping', n: this.pingN }));
  }

  close(): void {
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.socket?.close();
  }
}

/** gzip of a text (null when this browser cannot, or on any error: the plain text is sent then). */
export async function gzipText(text: string): Promise<ArrayBuffer | null> {
  try {
    if (typeof CompressionStream === 'undefined') return null;
    const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
    return await new Response(stream).arrayBuffer();
  } catch {
    return null;
  }
}
