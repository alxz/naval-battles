// NET-3: who is the owner of the host? This computer itself, and any browser that has shown the key once (the admin token, printed at the start).
// The host then gives the browser a cookie: a small note the browser keeps and shows by itself with every request to this host. So the buttons of the
// game (LOGS, NEW SEA, restart server) go on working on the owner's own phone, and a guest in the same Wi-Fi is refused. Pure helpers.
import { timingSafeEqual } from 'node:crypto';
import { isLoopback } from './adminSettings';
import type { Headers } from './visitor';

const COOKIE = 'csgp-owner';
const YEAR_SECONDS = 365 * 24 * 3600;

/** What is only for the owner, besides the calls of the admin page: they read the whole sea or end the game of everybody. */
const OWNERS = ['/log', '/logs', '/restart', '/new'];

export function forOwner(path: string): boolean {
  return OWNERS.some((q) => path === q || path.startsWith(`${q}/`));
}

function same(given: string, token: string): boolean {
  const [a, b] = [Buffer.from(given), Buffer.from(token)];
  return token.length >= 8 && a.length === b.length && timingSafeEqual(a, b);
}

/** The key typed on the admin page (or in its address). */
export function showsKey(headers: Headers, token: string): boolean {
  const given = headers['x-admin-token'];
  return typeof given === 'string' && same(given, token);
}

function cookieOf(headers: Headers): string {
  const all = typeof headers['cookie'] === 'string' ? headers['cookie'] : '';
  const mine = all.split(';').map((c) => c.trim()).find((c) => c.startsWith(`${COOKIE}=`));
  try {
    return decodeURIComponent(mine?.slice(COOKIE.length + 1) ?? '');
  } catch {
    return ''; // a broken %-code
  }
}

export function isOwner(address: string | undefined, headers: Headers, token: string): boolean {
  return isLoopback(address) || showsKey(headers, token) || same(cookieOf(headers), token);
}

/** HttpOnly: no script can read it. SameSite: a page of another site cannot send an order with it. */
export function ownerCookie(token: string): string {
  return `${COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${YEAR_SECONDS}; HttpOnly; SameSite=Lax`;
}
