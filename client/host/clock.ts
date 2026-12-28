import type { WebSocket, WebSocketServer } from 'ws';
import { STEP_SECONDS } from '../src/sim/time';
import type { HostLog } from './hostLog';
import type { Room } from './room';

/** Bytes written to the sockets of the clients (after compression). */
export function wireBytes(wss: WebSocketServer): number {
  let sum = 0;
  for (const ws of wss.clients) sum += (ws as unknown as { _socket?: { bytesWritten?: number } })._socket?.bytesWritten ?? 0;
  return sum;
}

/**
 * MP-5: a heartbeat. A phone that went to sleep or a Wi-Fi that dropped leaves a socket the host would keep for minutes, with a ship that
 * nobody steers. Every 10 s each socket gets a ping (the browser answers by itself); one that did not answer since the last round is cut.
 */
export function heartbeat(wss: WebSocketServer): void {
  const alive = new WeakSet<WebSocket>();
  wss.on('connection', (ws) => {
    alive.add(ws);
    ws.on('pong', () => alive.add(ws));
  });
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
}

/** AU2-13: real time becomes steps of the world, each step goes to everybody aboard, and once a minute a line about it all. */
export function runClock(room: Room, wss: WebSocketServer, log: HostLog): void {
  let last = performance.now();
  let owed = 0; // seconds of real time not yet turned into steps
  let lagWorstMs = 0;
  let lastReportSteps = -1;
  let nextReport = performance.now() + 60000;
  let maxCatchUp = 0;

  const report = (): void => {
    const { core } = room;
    const s = core.stats;
    // E1-5c: with nobody on board and no new steps the line would only repeat itself every minute
    const quiet = core.players().length === 0 && s.steps === lastReportSteps;
    lastReportSteps = s.steps;
    if (!quiet) log.add(`STATUS: ${core.players().join(', ') || 'nobody'}; ${s.steps} steps, ${s.snapshots} snapshots, ${s.keySnapshots} whole (${s.snapshots ? Math.round(s.snapshotBytes / s.snapshots) : 0} bytes each), ${s.commands} commands, ${s.rejected} refused; slowest loop ${Math.round(lagWorstMs)} ms, most steps in one turn ${maxCatchUp}, lines: ${core.lineNotes()}; wire ${Math.round(wireBytes(wss) / 1024)} KB, ${room.begun ? 'running' : 'lobby'}`);
    lagWorstMs = 0;
    maxCatchUp = 0;
    log.save();
  };

  setInterval(() => {
    const now = performance.now();
    const frame = now - last;
    last = now;
    lagWorstMs = Math.max(lagWorstMs, frame);
    const { core } = room;
    owed += Math.min(frame / 1000, 0.5) * core.rate; // E2-1b: the arena's time speed
    let steps = 0;
    while (owed >= STEP_SECONDS && steps < 15 * core.rate) {
      owed -= STEP_SECONDS;
      if (!core.step()) {
        owed = 0; // nobody on board: the world stands still and does not save up time
        break;
      }
      steps += 1;
      for (const [id, ws] of room.sockets) {
        const text = core.snapshotFor(id);
        if (text !== null) room.sendText(ws, text);
      }
    }
    maxCatchUp = Math.max(maxCatchUp, steps);
    if (now >= nextReport) {
      nextReport = now + 60000;
      report();
    }
  }, 10);
}
