import type { WebSocket } from 'ws';
import type { HostCore } from '../src/net/lanBattle';
import { Lobby } from '../src/net/lobby';
import { NameKeys } from '../src/net/nameKeys';
import type { HostMessage } from '../src/net/protocol';
import { sideOfChoice } from '../src/net/sideChoice';
import type { SideChoice } from '../src/net/sideChoice';
import { NET } from '../src/sim/data';
import type { HostConfig } from './hostConfig';
import { makeGame } from './hostGame';

const newSeed = (): number => (Date.now() % 1000000) + 1;

/**
 * AU2-13: the one game of this host and everybody in it: the world (`core`), the lobby, who waits, who sails, over which line.
 * The pages (`pages.ts`), the door (`door.ts`) and the clock (`clock.ts`) ask the room; only the room makes a new sea.
 */
export class Room {
  readonly lobby = new Lobby(); // MP-4: people who wait for START
  readonly nameKeys = new NameKeys();
  readonly sockets = new Map<number, WebSocket>(); // connections aboard
  readonly waiting = new Map<number, WebSocket>(); // connections in the lobby (not yet on a ship)
  readonly guests = new Set<WebSocket>(); // MOB-5: the lines from the internet (packed, with an invite and a key)
  core: HostCore;
  seed: number;
  begun: boolean; // the game has started: new people join it at once (an arena always runs)
  /** MP-6: the side of the sea: the lobby leader chooses (Spanish navy first: four ports over the whole map); `--side pirate` or `--nation france` set the start. */
  choice: SideChoice;
  private builtChoice: SideChoice;
  private readonly config: HostConfig;
  private readonly log: (line: string) => void;

  constructor(config: HostConfig, log: (line: string) => void) {
    this.config = config;
    this.log = log;
    this.seed = config.settings.seed ?? newSeed();
    this.choice = config.settings.choice;
    this.builtChoice = this.choice;
    this.core = this.makeCore();
    this.begun = this.core.arenaMode;
  }

  private makeCore(): HostCore {
    this.builtChoice = this.choice;
    return makeGame(this.config.settings, this.seed, this.choice, this.log);
  }

  phase(): 'arena' | 'running' | 'lobby' {
    return this.core.arenaMode ? 'arena' : this.begun ? 'running' : 'lobby';
  }

  // --- words to the browsers ---

  sendText(ws: WebSocket, text: string): void {
    ws.send(text, { compress: this.config.deflate || this.guests.has(ws) });
  }

  sendTo(ws: WebSocket, message: HostMessage): void {
    this.sendText(ws, JSON.stringify(message));
  }

  /** E2-1b: everybody hears the arena's new time speed. */
  tellRate(who: string): void {
    this.log(`CLOCK: the arena runs at x${this.core.rate} (set by ${who})`);
    for (const ws of this.sockets.values()) this.sendTo(ws, { t: 'clock', rate: this.core.rate, who });
  }

  /** Tell everybody in the lobby who is there and who sails for whom (LAN-3). */
  tellLobby(): void {
    const { lobby } = this;
    const leader = lobby.leader()?.name ?? '';
    const people = [...(this.begun ? this.core.peopleAboard().map((p) => ({ ...p, aboard: true as const })) : []), ...lobby.people()];
    for (const [id, ws] of this.waiting) {
      const mine = lobby.choiceOf(id) ?? this.choice;
      this.sendTo(ws, { t: 'lobby', players: lobby.names(), leader, you: lobby.nameOf(id) ?? '', max: NET.maxHumans, seed: this.seed, side: sideOfChoice(mine).side, choice: mine, people, ...(this.begun ? { running: true as const } : {}), ...(this.guests.has(ws) ? { guest: true as const } : {}) });
    }
  }

  // --- people ---

  /** A person goes aboard: his ship, the welcome and the whole world at once. */
  join(id: number, ws: WebSocket, name: string, wanted?: SideChoice): void {
    const { core } = this;
    const r = core.join(id, name, wanted);
    if (!r.ok) {
      this.sendTo(ws, { t: 'reject', reason: r.reason });
      this.log(`JOIN REFUSED: #${id} ${name}: ${r.reason}`);
      ws.close();
      return;
    }
    this.sockets.set(id, ws);
    this.sendTo(ws, { ...core.welcome(r.shipId, r.name), ...(this.guests.has(ws) ? { guest: true as const } : {}) });
    if (core.arenaMode) this.sendTo(ws, { t: 'clock', rate: core.rate }); // E2-1b
    const first = core.firstSnapshot(id); // the whole world now, so the screen does not wait for the next snapshot
    if (first !== null) this.sendText(ws, first);
  }

  /** Drop a person's connection from the game (his ship goes on as a friendly bot) and close its socket. */
  drop(id: number, why: string): void {
    const old = this.sockets.get(id);
    this.sockets.delete(id);
    this.core.leave(id);
    this.log(`DROPPED: #${id}: ${why}`);
    old?.close();
  }

  /** The leader presses START: the sea is made for his side (LAN-3: the others bring their own) and everybody goes aboard. */
  start(leaderId: number): void {
    this.choice = this.lobby.choiceOf(leaderId) ?? this.choice;
    if (this.builtChoice !== this.choice) this.core = this.makeCore(); // the leader changed the side after the world was made: make it again (nobody is on board yet)
    this.begun = true;
    const people = this.lobby.takeAll();
    this.log(`START: ${people.map((p) => `${p.name} (${p.choice})`).join(', ')}; seed ${this.seed}`);
    for (const p of people) {
      const ws = this.waiting.get(p.id);
      this.waiting.delete(p.id);
      if (ws) this.join(p.id, ws, p.name, p.choice);
    }
  }

  /** A new sea: a new seed and world, everybody goes back to the lobby (the browsers load the page again). */
  newSea(): void {
    const { settings } = this.config;
    const old = this.core;
    const people = [...this.sockets].map(([id, ws]) => ({ id, ws, name: old.connectionName(id) ?? `CAPTAIN${id}`, wanted: old.choiceByName(old.connectionName(id) ?? '') ?? settings.choice }));
    for (const p of people) old.leave(p.id);
    this.sockets.clear();
    this.seed = settings.seed ?? newSeed();
    this.choice = settings.choice; // E1-5a: the admin's start side (the leader may change it again in the lobby)
    this.core = this.makeCore();
    this.begun = this.core.arenaMode;
    const names = people.map((p) => p.name).join(', ') || 'nobody';
    if (this.core.arenaMode) {
      // E1-5b: an arena has no lobby: everybody is cut off and their pages come back by themselves (3 s) as watchers of the new sea
      for (const [, ws] of this.waiting) ws.close();
      this.waiting.clear();
      this.lobby.takeAll();
      for (const p of people) p.ws.close();
      this.log(`NEW SEA (arena): seed ${this.seed}, ${this.core.world.ships.length} ships; the watchers come back by themselves: ${names}`);
      return;
    }
    this.log(`NEW SEA: seed ${this.seed}; back to the lobby: ${names}`);
    for (const p of people) {
      if (this.lobby.add(p.id, p.name, p.wanted).ok) this.waiting.set(p.id, p.ws); // LAN-3: everybody keeps his side
    }
    this.tellLobby();
  }
}
