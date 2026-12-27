// MOB-5: where does a request come from? A tunnel program (Tailscale Funnel, cloudflared) runs on this very computer, so a stranger from the internet
// arrives from 127.0.0.1 and looked like the owner: `/admin` would have opened for him without a password. Two signs give him away: the headers a
// tunnel adds, and the name the browser asked for (a public name, not "localhost"). One of the two is enough. Pure helpers.
import { isLoopback } from './adminSettings';

/** `here`: this computer; `home`: the home network (or a private network such as Tailscale's own); `internet`: everybody else, tunnels too. */
export type Visitor = 'here' | 'home' | 'internet';

export type Headers = Readonly<Record<string, string | string[] | undefined>>;

const TUNNEL_HEADERS = ['x-forwarded-for', 'x-forwarded-host', 'x-forwarded-proto', 'forwarded', 'via', 'x-real-ip', 'cf-connecting-ip', 'cf-ray', 'tailscale-funnel-request'];

export function isPrivate(address: string | undefined): boolean {
  const a = (address ?? '').replace(/^::ffff:/i, '');
  const m = /^(\d+)\.(\d+)\.\d+\.\d+$/.exec(a);
  if (!m) return /^(fe[89ab]|f[cd])/i.test(a);
  const [x, y] = [Number(m[1]), Number(m[2])];
  return x === 10 || (x === 192 && y === 168) || (x === 172 && y >= 16 && y <= 31) || (x === 169 && y === 254) || (x === 100 && y >= 64 && y <= 127);
}

function nameOf(host: string | undefined): string {
  try {
    return new URL(`http://${host ?? ''}`).hostname;
  } catch {
    return '';
  }
}

export function visitorOf(address: string | undefined, headers: Headers): Visitor {
  if (TUNNEL_HEADERS.some((h) => headers[h] !== undefined)) return 'internet';
  if (isLoopback(address)) {
    const name = nameOf(typeof headers.host === 'string' ? headers.host : undefined);
    return name === 'localhost' || name.endsWith('.localhost') || name === '127.0.0.1' || name === '[::1]' ? 'here' : 'internet';
  }
  return isPrivate(address) ? 'home' : 'internet';
}

/** Whose tries are counted together: the address the tunnel names (the last one: the earlier ones can be invented), else the address of the line. */
export function whoIs(address: string | undefined, headers: Headers): string {
  const f = headers['x-forwarded-for'];
  const last = (Array.isArray(f) ? f.join(',') : (f ?? '')).split(',').pop()?.trim();
  return (last || address || '?').slice(0, 64);
}
