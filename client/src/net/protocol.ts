/**
 * MP-3 (D107): the messages between the LAN host and a browser, and the host's rule about which commands a client may send.
 * Pure TypeScript: no Phaser, no sockets. Messages are JSON text. The transport (WebSocket now, others later) only carries strings.
 */
import type { Command, SimEvent, World } from '../sim/types';
import { fieldProblem, isClientCommand } from './commandCheck';
import { isSideChoice } from './sideChoice';
import type { SideChoice } from './sideChoice';
import { cleanKey } from './nameKeys';
import { isSign } from './signs';
import type { SeenSign, Sign } from './signs';

/** Client -> host. */
/** E2-1b: the time speeds of the host's arena (the same as the ARENA screen's watches). */
export const ARENA_RATES: readonly number[] = [1, 2, 4, 8];

export type ClientMessage =
  | { t: 'hello'; name: string; pick?: true; choice?: SideChoice; key?: string; invite?: string } // first message: who I am. LAN-3: `pick`: show me the sides first, also in a running game; `choice`: what I chose last time
  | { t: 'start' } // MP-4: the leader of the lobby starts the game; LAN-3: in a running game: I am ready, take me aboard
  | { t: 'side'; choice: SideChoice } // LAN-3: everybody chooses his own side in the lobby
  | { t: 'cmd'; c: Command } // an order for my own ship
  | { t: 'resync' } // MP-8: a patch did not fit the world I have: send a whole world again
  | { t: 'clock'; rate: number } // E2-1b: a watcher alone in the host's arena asks for a time speed (1, 2, 4, 8)
  | { t: 'away'; on: boolean } // MOB-4: my phone goes to sleep (true) or is awake again (false)
  | { t: 'sign'; sign: Sign; targetId?: number } // MOB-5: a sign for the captains of my side
  | { t: 'aim'; x?: number; y?: number; targetId?: number } // NET-1: where my guns aim now (no place: nowhere): the host counts how far they have settled
  | { t: 'got'; tick: number } // MOB-5: the newest snapshot that has arrived (the host sees how full my line is)
  | { t: 'ping'; n: number }; // the client measures the round trip; the answer is a pong with the same n

/** Host -> client. */
export type HostMessage =
  | { t: 'lobby'; players: string[]; leader: string; you: string; max: number; seed: number; side: string; choice: string; people: { name: string; choice: SideChoice; aboard?: true }[]; running?: true; guest?: true } // MP-4: who waits in the lobby (the first one leads); LAN-3: `choice` is yours, `people` everybody with his side (`aboard`: he sails already), `running`: the game has begun
  | { t: 'welcome'; shipId: number; name: string; snapEverySteps: number; seed: number; side: string; navyNation: string; players: string[]; arena?: boolean; guest?: true } // E1-5b: `arena` = a bots-only arena, you only watch (shipId -1)
  | { t: 'snap'; tick: number; from?: number; gap?: number; fog?: World['fog']; world?: World; delta?: unknown; events: SimEvent[] } // MP-8: the whole world (a key snapshot) OR a patch on the world of snapshot `from`; and the events since the last snapshot
  | ({ t: 'sign' } & SeenSign) // MOB-5: a captain of my side gives a sign
  | { t: 'pong'; n: number }
  | { t: 'clock'; rate: number; who?: string } // E2-1b: the arena's time speed now (and who set it)
  | { t: 'reject'; reason: string; need?: 'invite' }; // a join or a command was refused (the host logs it too)

/** The longest message the host reads (bytes of text): a route of 5 points and a chart list are far smaller. */
export const MAX_MESSAGE_BYTES = 16384;

/** The longest captain name. */
export const MAX_NAME_LENGTH = 16;

/** Why a command is refused, or null when it is fine. `shipId` is the ship of the connection that sent it. */
export function commandProblem(command: unknown, shipId: number): string | null {
  if (typeof command !== 'object' || command === null) return 'not an object';
  const c = command as { type?: unknown; shipId?: unknown };
  if (typeof c.type !== 'string') return 'no type';
  if (!isClientCommand(c.type)) return `a client may not send ${c.type}`;
  if (c.shipId !== shipId) return `${c.type} for ship ${String(c.shipId)}, not yours (${shipId})`;
  const problem = fieldProblem(c.type, c); // AUD-1a: the fields too, not only the type
  return problem ? `${c.type}: ${problem}` : null;
}

/** A captain name that is safe to show and log: letters, digits, space, - and _, at most MAX_NAME_LENGTH, never empty. */
export function cleanName(raw: unknown): string {
  const text = typeof raw === 'string' ? raw : '';
  const kept = text.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, MAX_NAME_LENGTH);
  return kept.length > 0 ? kept.toUpperCase() : 'CAPTAIN';
}

/** MOB-5: the secret key of the browser and the invite code of a guest. */
function keyAndInvite(m: object): { key?: string; invite?: string } {
  const { key, invite } = m as { key?: unknown; invite?: unknown };
  const k = cleanKey(key);
  return { ...(k ? { key: k } : {}), ...(typeof invite === 'string' ? { invite: invite.slice(0, 20) } : {}) };
}

/** Read one text message from a client: the message, or the reason it is refused. */
export function parseClientMessage(text: string): { ok: true; message: ClientMessage } | { ok: false; reason: string } {
  if (text.length > MAX_MESSAGE_BYTES) return { ok: false, reason: 'message too long' };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'not JSON' };
  }
  if (typeof raw !== 'object' || raw === null) return { ok: false, reason: 'not an object' };
  const m = raw as { t?: unknown; name?: unknown; c?: unknown; n?: unknown; choice?: unknown };
  if (m.t === 'hello') return { ok: true, message: { t: 'hello', name: cleanName(m.name), ...keyAndInvite(m), ...((m as { pick?: unknown }).pick === true ? { pick: true as const } : {}), ...(isSideChoice(m.choice) ? { choice: m.choice } : {}) } };
  if (m.t === 'start') return { ok: true, message: { t: 'start' } };
  if (m.t === 'away') return { ok: true, message: { t: 'away', on: (raw as { on?: unknown }).on === true } };
  if (m.t === 'sign') {
    const { sign, targetId } = raw as { sign?: unknown; targetId?: unknown };
    return isSign(sign) ? { ok: true, message: { t: 'sign', sign, ...(typeof targetId === 'number' && Number.isInteger(targetId) ? { targetId } : {}) } } : { ok: false, reason: 'unknown sign' };
  }
  if (m.t === 'got') {
    const tick = (raw as { tick?: unknown }).tick;
    return typeof tick === 'number' && Number.isInteger(tick) && tick >= 0 ? { ok: true, message: { t: 'got', tick } } : { ok: false, reason: 'no tick' };
  }
  if (m.t === 'aim') {
    const { x, y, targetId } = raw as { x?: unknown; y?: unknown; targetId?: unknown };
    if (x === undefined && y === undefined) return { ok: true, message: { t: 'aim' } };
    const place = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1e6;
    return place(x) && place(y) ? { ok: true, message: { t: 'aim', x, y, ...(typeof targetId === 'number' && Number.isInteger(targetId) ? { targetId } : {}) } } : { ok: false, reason: 'aim at no place' };
  }
  if (m.t === 'resync') return { ok: true, message: { t: 'resync' } };
  if (m.t === 'side') return isSideChoice(m.choice) ? { ok: true, message: { t: 'side', choice: m.choice } } : { ok: false, reason: 'unknown side' };
  if (m.t === 'cmd') return { ok: true, message: { t: 'cmd', c: m.c as Command } }; // the command itself is checked by commandProblem
  if (m.t === 'clock') {
    const rate = (raw as { rate?: unknown }).rate;
    return typeof rate === 'number' && ARENA_RATES.includes(rate) ? { ok: true, message: { t: 'clock', rate } } : { ok: false, reason: 'unknown time speed' };
  }
  if (m.t === 'ping' && typeof m.n === 'number') return { ok: true, message: { t: 'ping', n: m.n } };
  return { ok: false, reason: 'unknown message' };
}

/** Read one text message from the host (the browser side). Null when it is not one of ours. */
export function parseHostMessage(text: string): HostMessage | null {
  try {
    const raw = JSON.parse(text) as { t?: unknown };
    if (raw.t === 'welcome' || raw.t === 'lobby' || raw.t === 'snap' || raw.t === 'pong' || raw.t === 'sign' || raw.t === 'reject' || raw.t === 'clock') return raw as HostMessage;
  } catch {
    return null;
  }
  return null;
}
