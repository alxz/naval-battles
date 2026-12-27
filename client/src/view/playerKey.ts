// MOB-5: what a browser keeps for LAN games: its secret key (made once; it proves that a name is yours) and the invite code out of the link.
// The code stands in the link after the `#`: that part of an address is never sent to a server and never stands in its logs. Pure: storage passed in.
import type { StorageLike } from './sessionSave';

const KEY = 'naval.playerKey';
const INVITE = 'naval.invite';

export function playerKey(store: StorageLike | null, random: (bytes: Uint8Array<ArrayBuffer>) => Uint8Array = (b) => crypto.getRandomValues(b)): string {
  const fresh = (): string => [...random(new Uint8Array(16))].map((n) => n.toString(16).padStart(2, '0')).join('');
  try {
    const kept = store?.getItem(KEY);
    if (kept && /^[0-9a-f]{32}$/.test(kept)) return kept;
    const made = fresh();
    store?.setItem(KEY, made);
    return made;
  } catch {
    return fresh(); // storage refused: a key for this page only
  }
}

/** The code in `#invite=ABC234`, or ''. */
export function inviteIn(hash: string): string {
  return /[#&]invite=([A-Za-z0-9]{1,20})/.exec(hash)?.[1]?.toUpperCase() ?? '';
}

export function keptInvite(store: StorageLike | null): string {
  try {
    return store?.getItem(INVITE) ?? '';
  } catch {
    return '';
  }
}

export function keepInvite(store: StorageLike | null, code: string): void {
  try {
    store?.setItem(INVITE, code.trim().toUpperCase().slice(0, 20));
  } catch {
    // storage may be refused: it is typed again
  }
}
