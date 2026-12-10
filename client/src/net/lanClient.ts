/**
 * MP-3 (D107): the browser's WebSocket to the LAN host. It joins with a name, feeds the snapshots to a `RemoteSimulation`, measures
 * the round trip and keeps a few counters for the battle log. The only file of the net layer that touches the browser's WebSocket.
 */
import { createWorld } from '../sim/world';
import { parseHostMessage } from './protocol';
import { RemoteSimulation } from './remoteSimulation';

export type LanStatus = 'connecting' | 'joined' | 'rejected' | 'closed';

export class LanClient {
  readonly sim: RemoteSimulation;
  status: LanStatus = 'connecting';
  shipId = -1;
  name = '';
  reason = '';
  side = 'pirate';
  navyNation = 'england';
  seed = 0;
  /** Round trip in milliseconds (last, and the worst of the last minute). */
  rttMs = 0;
  worstRttMs = 0;
  bytesIn = 0;
  private readonly socket: WebSocket;
  private pings = new Map<number, number>();
  private pingN = 0;
  private pingTimer: ReturnType<typeof setInterval> | undefined;
  private worstReset = 0;
  /** Called on a status change (joined, rejected, closed) and on a "players" change. */
  onChange: () => void = () => undefined;

  constructor(url: string, wantedName: string) {
    this.socket = new WebSocket(url);
    this.sim = new RemoteSimulation(createWorld(), (text) => {
      if (this.socket.readyState === WebSocket.OPEN) this.socket.send(text);
    });
    this.socket.onopen = (): void => {
      this.socket.send(JSON.stringify({ t: 'hello', name: wantedName }));
      this.pingTimer = setInterval(() => this.ping(), 2000);
    };
    this.socket.onmessage = (e: MessageEvent): void => {
      if (typeof e.data !== 'string') return;
      this.bytesIn += e.data.length;
      const m = parseHostMessage(e.data);
      if (!m) return;
      if (m.t === 'snap') this.sim.receive(m);
      else if (m.t === 'welcome') {
        this.shipId = m.shipId;
        this.name = m.name;
        this.side = m.side;
        this.navyNation = m.navyNation;
        this.seed = m.seed;
        this.status = 'joined';
        this.onChange();
      } else if (m.t === 'reject') {
        this.reason = m.reason;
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
      if (this.pingTimer) clearInterval(this.pingTimer);
      if (this.status !== 'rejected') this.status = 'closed';
      this.onChange();
    };
    this.socket.onclose = closed;
    this.socket.onerror = closed;
  }

  private ping(): void {
    if (this.socket.readyState !== WebSocket.OPEN) return;
    this.pingN += 1;
    this.pings.set(this.pingN, performance.now());
    if (this.pings.size > 20) this.pings.clear();
    this.socket.send(JSON.stringify({ t: 'ping', n: this.pingN }));
  }

  close(): void {
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.socket.close();
  }
}
