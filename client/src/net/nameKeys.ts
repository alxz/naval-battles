// MOB-5: whose name is it? Until now a name was enough: who typed ANNA got the ship of ANNA. Now every browser has a secret key of its own (made once,
// kept in it, never shown), and the host remembers which key took a name. At home people move from the phone to the computer, so a line from home may
// take any name, as before; a guest from the internet needs the key.
const MAX_NAMES = 500;

export class NameKeys {
  private readonly keys = new Map<string, string>();

  /** May this line sail as `name`? When it may, the name is his from now on. */
  take(name: string, key: string, trusted: boolean): boolean {
    const owner = this.keys.get(name);
    if (owner !== undefined && owner !== key && !trusted) return false;
    if (key === '' && !trusted) return false;
    if (owner === undefined && this.keys.size >= MAX_NAMES) return trusted;
    this.keys.set(name, key);
    return true;
  }

  owns(name: string, key: string): boolean {
    return key !== '' && this.keys.get(name) === key;
  }

  /** He left the lobby without a ship: the name is free again. */
  release(name: string): void {
    this.keys.delete(name);
  }
}

/** A key as the browser makes it: 32 signs of hex. */
export function cleanKey(raw: unknown): string {
  return typeof raw === 'string' && /^[0-9a-f]{32}$/.test(raw) ? raw : '';
}
