// MOB-5: the invite code. At home everybody may play; from the internet only who has the code (it is in the link the owner sends to his friends).
// Six signs of 31 are 887 million codes; a stranger gets a few tries a minute, so he will not find it.
import { randomInt, timingSafeEqual } from 'node:crypto';
import { LINE } from '../src/net/lineWatch';

const SIGNS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no I L O 0 1: they look alike on a phone
export const INVITE_LENGTH = 6;

export function newInvite(): string {
  return Array.from({ length: INVITE_LENGTH }, () => SIGNS[randomInt(SIGNS.length)]).join('');
}

export function isInvite(text: string): boolean {
  return text.length === INVITE_LENGTH && [...text].every((c) => SIGNS.includes(c));
}

export type InviteAnswer = 'ok' | 'none' | 'wrong' | 'wait';

export class InviteGate {
  private readonly wrong = new Map<string, number[]>();

  /** `who`: the address the tries are counted for. */
  check(who: string, given: string | undefined, code: string, nowMs: number): InviteAnswer {
    const tries = (this.wrong.get(who) ?? []).filter((t) => nowMs - t < 60000);
    if (tries.length >= LINE.wrongInvitesPerMinute) return 'wait';
    if (given === undefined || given === '') return 'none';
    const a = Buffer.from(given.trim().toUpperCase());
    const b = Buffer.from(code);
    if (a.length === b.length && timingSafeEqual(a, b)) return 'ok';
    if (this.wrong.size > 5000) this.wrong.clear();
    this.wrong.set(who, [...tries, nowMs]);
    return 'wrong';
  }
}
