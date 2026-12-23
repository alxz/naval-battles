import { describe, expect, it } from 'vitest';
import { decodedPath, requestUrl, sameSite } from './httpGuard';

describe('AUD-1a: the address of a request', () => {
  it('reads what browsers and curl send', () => {
    expect(requestUrl('/admin/state?token=1')?.pathname).toBe('/admin/state');
    expect(requestUrl('/admin/state?token=1')?.searchParams.get('token')).toBe('1');
    expect(requestUrl(undefined)?.pathname).toBe('/');
    expect(requestUrl('http://host:4200/log')?.pathname).toBe('/log');
  });

  it('never throws, and a strange address does not become another one', () => {
    for (const bad of ['//', '///', '//x:y/', '*', '', '/%', '//admin/stop']) expect(() => requestUrl(bad)).not.toThrow();
    expect(requestUrl('*')).toBeNull();
    expect(requestUrl('//x/admin/stop')?.pathname).toBe('//x/admin/stop');
  });

  it('a broken %-code is null', () => {
    expect(decodedPath('/a%20b')).toBe('/a b');
    expect(decodedPath('/%')).toBeNull();
    expect(decodedPath('/%ff')).toBeNull();
  });
});

describe('AUD-1a: which pages may change something', () => {
  it('the pages of the host itself, the dev server on the same computer, and curl', () => {
    expect(sameSite('http://192.168.1.5:4200', '192.168.1.5:4200')).toBe(true);
    expect(sameSite('http://localhost:5173', 'localhost:4200')).toBe(true);
    expect(sameSite(undefined, '192.168.1.5:4200')).toBe(true);
  });

  it('no other site, no page without a site', () => {
    expect(sameSite('https://evil.example', 'localhost:4200')).toBe(false);
    expect(sameSite('http://localhost.evil.example', 'localhost:4200')).toBe(false);
    expect(sameSite('null', 'localhost:4200')).toBe(false);
    expect(sameSite('http://localhost:4200', undefined)).toBe(false);
  });
});
