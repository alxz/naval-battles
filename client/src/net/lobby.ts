/**
 * MP-4 (D107): the lobby of the LAN host. People who open the page wait here with their names until the leader (the first one who came)
 * presses START; then the host gives each of them a ship (HostCore.join) and the sea begins. A game that is already running takes new
 * people at once (they do not wait). Pure TypeScript: no sockets, no Phaser; the host (host/lanHost.ts) calls it.
 */
import { NET } from '../sim/data';
import type { SideChoice } from './sideChoice';

export interface LobbyMember {
  id: number; // the connection
  name: string;
  choice: SideChoice; // LAN-3: the side he has chosen for himself
}

export type LobbyResult = { ok: true } | { ok: false; reason: string };

export class Lobby {
  private members: LobbyMember[] = [];

  /** A person comes into the lobby. Names are unique and at most NET.maxHumans may wait. */
  add(id: number, name: string, choice: SideChoice = 'spain'): LobbyResult {
    if (this.members.some((m) => m.id === id)) return { ok: false, reason: 'already in the lobby' };
    if (this.members.length >= NET.maxHumans) return { ok: false, reason: `the lobby is full (${NET.maxHumans} captains)` };
    if (this.members.some((m) => m.name === name)) return { ok: false, reason: `the name ${name} is in use` };
    this.members.push({ id, name, choice });
    return { ok: true };
  }

  /** A person leaves (or his connection drops). True when he was in the lobby. */
  remove(id: number): boolean {
    const before = this.members.length;
    this.members = this.members.filter((m) => m.id !== id);
    return this.members.length !== before;
  }

  /** The connection of a person with this name, if he waits here. */
  idOf(name: string): number | undefined {
    return this.members.find((m) => m.name === name)?.id;
  }

  /** The same person comes again on a new connection (a reloaded page, a phone that woke up): he keeps his place in the queue. Returns the old connection. */
  takeOver(name: string, newId: number): number | undefined {
    const m = this.members.find((x) => x.name === name);
    if (!m || m.id === newId) return undefined;
    const old = m.id;
    m.id = newId;
    return old;
  }

  has(id: number): boolean {
    return this.members.some((m) => m.id === id);
  }

  /** The names, in the order they came. */
  names(): string[] {
    return this.members.map((m) => m.name);
  }

  /** LAN-3: everybody chooses his own side. */
  choose(id: number, choice: SideChoice): boolean {
    const m = this.members.find((x) => x.id === id);
    if (m) m.choice = choice;
    return !!m;
  }

  choiceOf(id: number): SideChoice | undefined {
    return this.members.find((m) => m.id === id)?.choice;
  }

  people(): { name: string; choice: SideChoice }[] {
    return this.members.map((m) => ({ name: m.name, choice: m.choice }));
  }

  /** LAN-3: one person goes aboard a running game. */
  take(id: number): LobbyMember | undefined {
    const m = this.members.find((x) => x.id === id);
    if (m) this.remove(id);
    return m;
  }

  nameOf(id: number): string | undefined {
    return this.members.find((m) => m.id === id)?.name;
  }

  /** The leader: the first one who came (and is still here). */
  leader(): LobbyMember | undefined {
    return this.members[0];
  }

  /** May this connection start the game? Only the leader. */
  canStart(id: number): boolean {
    return this.members.length > 0 && this.members[0]!.id === id;
  }

  get size(): number {
    return this.members.length;
  }

  /** The game starts: everybody who waited, in order. The lobby is empty afterwards. */
  takeAll(): LobbyMember[] {
    const all = this.members;
    this.members = [];
    return all;
  }

  /** Put people back (a new sea): they wait again in the same order. */
  putBack(members: readonly LobbyMember[]): void {
    this.members = [...members];
  }
}
