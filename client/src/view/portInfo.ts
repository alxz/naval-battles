// MP 19 (your wish 14 Dec): the port counters under the port names are off by default. The key U (on a touch screen a tap on a
// port's name) shows them for half a minute; "always" keeps them on. The choice is kept in the browser (localStorage can throw
// in private windows: then it just stays in memory). Pure: no Phaser.

export const PORT_INFO_MS = 30000;

const KEY = 'naval.portInfoAlways';

let always: boolean | null = null;

export function portInfoAlways(): boolean {
  if (always !== null) return always;
  try {
    always = localStorage.getItem(KEY) === '1';
  } catch {
    always = false;
  }
  return always;
}

export function setPortInfoAlways(on: boolean): void {
  always = on;
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    // Not saved; the choice lasts until the page closes.
  }
}

/** The key or a tap: show for PORT_INFO_MS from now; pressed again while showing, hide at once. Returns the new end time. */
export function togglePortInfo(until: number, now: number): number {
  return until > now ? 0 : now + PORT_INFO_MS;
}

export function portInfoShown(alwaysOn: boolean, until: number, now: number): boolean {
  return alwaysOn || until > now;
}
