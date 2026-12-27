import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { afterAll, describe, expect, it } from 'vitest';
import { LINE } from '../src/net/lineWatch';
import { GameFiles } from './files';
import { InviteGate, isInvite, newInvite } from './invite';
import { isPrivate, visitorOf, whoIs } from './visitor';

describe('MOB-5: who comes', () => {
  it('the owner at his computer, the home, and everybody else', () => {
    expect(visitorOf('127.0.0.1', { host: 'localhost:4200' })).toBe('here');
    expect(visitorOf('::ffff:127.0.0.1', { host: '127.0.0.1:4200' })).toBe('here');
    expect(visitorOf('192.168.0.7', { host: '192.168.0.208:4200' })).toBe('home');
    expect(visitorOf('100.101.5.6', { host: 'my-pc:4200' })).toBe('home'); // a friend in the private network of Tailscale
    expect(visitorOf('8.8.8.8', { host: 'x' })).toBe('internet');
  });
  it('a tunnel on this computer does not make a stranger the owner: either sign is enough', () => {
    expect(visitorOf('127.0.0.1', { host: 'localhost:4200', 'x-forwarded-for': '8.8.8.8' })).toBe('internet');
    expect(visitorOf('127.0.0.1', { host: 'my-pc.tail1234.ts.net' })).toBe('internet');
    expect(visitorOf('127.0.0.1', { host: 'evil.example:4200' })).toBe('internet'); // a site that points its name at 127.0.0.1
    expect(visitorOf('127.0.0.1', {})).toBe('internet');
    expect(visitorOf('192.168.0.7', { host: 'a', 'x-forwarded-for': '8.8.8.8' })).toBe('internet');
  });
  it('private networks', () => {
    for (const a of ['10.1.2.3', '172.16.0.1', '172.31.0.1', '192.168.1.1', '100.64.0.1', '169.254.1.1', 'fe80::1', 'fd7a:115c::1']) expect(isPrivate(a)).toBe(true);
    for (const a of ['172.32.0.1', '100.128.0.1', '11.0.0.1', '2001:db8::1', undefined]) expect(isPrivate(a)).toBe(false);
  });
  it('tries are counted by the last address (the first ones can be invented)', () => {
    expect(whoIs('127.0.0.1', { 'x-forwarded-for': '1.1.1.1, 8.8.8.8' })).toBe('8.8.8.8');
    expect(whoIs('192.168.0.7', {})).toBe('192.168.0.7');
  });
});

describe('MOB-5: the invite code', () => {
  it('is six signs without look-alikes', () => {
    for (let i = 0; i < 50; i++) expect(isInvite(newInvite())).toBe(true);
    expect(isInvite('ABC0DE')).toBe(false);
  });
  it('lets a friend in and stops a guesser, not the others', () => {
    const g = new InviteGate();
    expect(g.check('a', undefined, 'ABC234', 0)).toBe('none');
    expect(g.check('a', ' abc234', 'ABC234', 0)).toBe('ok');
    for (let i = 0; i < LINE.wrongInvitesPerMinute; i++) expect(g.check('b', 'XXXXXX', 'ABC234', i)).toBe('wrong');
    expect(g.check('b', 'ABC234', 'ABC234', 100)).toBe('wait');
    expect(g.check('a', 'ABC234', 'ABC234', 100)).toBe('ok');
    expect(g.check('b', 'ABC234', 'ABC234', 61000)).toBe('ok');
  });
});

describe('MOB-5: the files of the game', () => {
  const dir = mkdtempSync(join(tmpdir(), 'files-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'assets'));
  writeFileSync(join(dir, 'index.html'), '<html></html>');
  writeFileSync(join(dir, 'assets', 'index-alH39mEz.js'), 'let a = 1;\n'.repeat(500));
  const files = new GameFiles(dir);
  it('a hashed file is kept for ever and goes out packed', () => {
    const a = files.answer('assets/index-alH39mEz.js', undefined, 'gzip, br');
    expect(a.headers['cache-control']).toContain('immutable');
    expect(a.headers['content-encoding']).toBe('gzip');
    expect(gunzipSync(a.body as Buffer).toString()).toContain('let a = 1;');
    expect(files.answer('assets/index-alH39mEz.js', undefined, undefined).headers['content-encoding']).toBeUndefined();
  });
  it('any other file is asked about each time, and a file that did not change is not sent again', () => {
    const a = files.answer('index.html', undefined, 'gzip');
    expect(a.headers['cache-control']).toBe('no-cache');
    expect(files.answer('index.html', a.headers['etag'], 'gzip').code).toBe(304);
    writeFileSync(join(dir, 'index.html'), '<html>new</html>');
    expect(files.answer('index.html', a.headers['etag'], 'gzip').code).toBe(200);
  });
  it('nothing outside the folder', () => {
    expect(files.answer('../x', undefined, undefined).code).toBe(404);
    expect(files.answer('assets', undefined, undefined).code).toBe(404);
  });
});
