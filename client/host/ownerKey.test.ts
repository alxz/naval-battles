import { describe, expect, it } from 'vitest';
import { forOwner, isOwner, ownerCookie, showsKey } from './ownerKey';

const KEY = '0123456789abcdef';
const kept = (token: string): string => ownerCookie(token).split(';')[0]!;

describe('NET-3: the owner of the host', () => {
  it('is this computer, or who shows the key or its cookie', () => {
    expect(isOwner('127.0.0.1', {}, KEY)).toBe(true);
    expect(isOwner('192.168.0.7', {}, KEY)).toBe(false);
    expect(isOwner('192.168.0.7', { 'x-admin-token': KEY }, KEY)).toBe(true);
    expect(isOwner('192.168.0.7', { cookie: `a=1; ${kept(KEY)}; b=2` }, KEY)).toBe(true);
    expect(isOwner('192.168.0.7', { cookie: kept('my key; =%') }, 'my key; =%')).toBe(true);
  });
  it('a wrong, an old or a broken key opens nothing', () => {
    for (const cookie of [kept('fedcba9876543210'), 'csgp-owner=', 'csgp-owner=%E0%A4%A', `other=${KEY}`]) expect(isOwner('192.168.0.7', { cookie }, KEY)).toBe(false);
    expect(showsKey({ 'x-admin-token': KEY.slice(1) }, KEY)).toBe(false);
    expect(showsKey({ 'x-admin-token': '' }, '')).toBe(false);
    expect(isOwner('192.168.0.7', { 'x-admin-token': 'short' }, 'short')).toBe(false);
  });
  it('the cookie is hidden from scripts and from other sites', () => {
    expect(ownerCookie(KEY)).toContain('HttpOnly');
    expect(ownerCookie(KEY)).toContain('SameSite=Lax');
  });
  it('logs, a restart and a new sea are his; the game and the log a captain sends are not', () => {
    for (const p of ['/log', '/logs', '/logs/sea', '/restart', '/new']) expect(forOwner(p)).toBe(true);
    for (const p of ['/', '/status', '/clientlog', '/admin', '/logo.png', '/newspaper.js']) expect(forOwner(p)).toBe(false);
  });
});
