// AUD-1a: the real host: built, started as its own program, asked over http and WebSocket. Until now only its parts had tests, and the
// errors that ended it lived between the parts.
import { spawn, spawnSync } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import { networkInterfaces, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'vite';
import { WebSocket } from 'ws';
import { LINE } from '../src/net/lineWatch';
import { isPrivate } from './visitor';

const outDir = resolve('node_modules/.cache/host-test'); // inside the project, so the built file finds `ws`
const dir = mkdtempSync(join(tmpdir(), 'host-live-'));
let port = 0;
let host: ChildProcess;
let base = '';

const freePort = (): Promise<number> =>
  new Promise((done) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port: p } = s.address() as AddressInfo;
      s.close(() => done(p));
    });
  });

const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
const status = async (): Promise<{ tick: number; phase: string; players: string[] }> => (await (await fetch(`${base}/status`)).json()) as { tick: number; phase: string; players: string[] };

/** One request written by hand (fetch would mend the address, and it may not set Origin). Gives the first line of the answer. */
const raw = (first: string, headers: string[] = []): Promise<string> =>
  new Promise((done, fail) => {
    let text = '';
    const s = connect(port, '127.0.0.1', () => s.write([`${first} HTTP/1.1`, `Host: 127.0.0.1:${port}`, 'Connection: close', 'Content-Length: 0', ...headers, '', ''].join('\r\n')));
    s.on('data', (d) => (text += d.toString()));
    s.on('end', () => done(text.split('\r\n')[0] ?? ''));
    s.on('error', fail);
  });

beforeAll(async () => {
  await build({ configFile: 'vite.host.config.ts', build: { outDir }, logLevel: 'error' });
  port = await freePort();
  base = `http://127.0.0.1:${port}`;
  writeFileSync(join(dir, 'host-settings.json'), JSON.stringify({ bots: 3, finance: true, speed: 99 })); // one bad field: the others count
  host = spawn(process.execPath, [join(outDir, 'lanHost.js'), '--port', String(port), '--seed', '5', '--dir', dir], { stdio: 'ignore' });
  for (let i = 0; i < 300; i++) {
    if (await status().then(() => true, () => false)) return;
    await wait(100);
  }
  throw new Error('the host did not start');
}, 300000);

afterAll(async () => {
  if (host && host.exitCode === null) {
    const ended = new Promise((done) => host.once('exit', done));
    host.kill();
    await ended;
  }
  rmSync(dir, { recursive: true, force: true });
  rmSync(outDir, { recursive: true, force: true });
});

describe('AUD-1a: the running host', () => {
  it('answers strange addresses and lives on', async () => {
    expect(await raw('GET //')).toContain('404');
    expect(await raw('GET /%')).toContain('400');
    expect(await raw('GET *')).toContain('400');
    expect((await status()).phase).toBe('lobby');
  });

  it('does not obey a page of another site', async () => {
    for (const path of ['/admin/stop', '/restart', '/new', '/admin/new']) expect(await raw(`POST ${path}`, ['Origin: https://evil.example'])).toContain('403');
    await wait(600); // a stop would come after 0.4 s
    expect((await status()).phase).toBe('lobby');
  });

  it('keeps the good fields of a settings file with a bad one', async () => {
    const state = (await (await fetch(`${base}/admin/state`)).json()) as { settings: { bots: number; finance: boolean; speed: number | null } };
    expect(state.settings).toMatchObject({ bots: 3, finance: true, speed: null });
    expect(await (await fetch(`${base}/log`)).text()).toContain('NOT USED: ');
  });

  it('refuses a broken order over the wire; the sea goes on and the port money is shown', async () => {
    const got: string[] = [];
    const ws = new WebSocket(`ws://127.0.0.1:${port}`);
    ws.on('message', (d) => got.push(String(d)));
    await new Promise((done) => ws.once('open', done));
    const until = async (part: string): Promise<string> => {
      for (let i = 0; i < 100; i++) {
        const hit = got.find((t) => t.includes(part));
        if (hit) return hit;
        await wait(50);
      }
      throw new Error(`no message with ${part}`);
    };
    ws.send('{"t":"hello","name":"ANNA"}');
    await until('"t":"lobby"');
    ws.send('{"t":"start"}');
    await until('"t":"welcome"');
    await until('"world":');
    await until('"open":true'); // the economy with its money, once the first step has made it
    ws.send('{"t":"cmd","c":{"type":"setRoute","shipId":1}}');
    expect(await until('"t":"reject"')).toContain('points is not a list');
    const { tick } = await status();
    await wait(700);
    expect((await status()).tick).toBeGreaterThan(tick);
    // LAN-3: Bob comes into the running game by hand: he sees the sides, takes France and sets sail by himself
    const bobs: string[] = [];
    const bob = new WebSocket(`ws://127.0.0.1:${port}`);
    bob.on('message', (d) => bobs.push(String(d)));
    await new Promise((done) => bob.once('open', done));
    const seen = async (part: string): Promise<string> => {
      for (let i = 0; i < 100; i++) {
        const hit = bobs.find((t) => t.includes(part));
        if (hit) return hit;
        await wait(50);
      }
      throw new Error(`Bob got no ${part}`);
    };
    bob.send('{"t":"hello","name":"BOB","pick":true}');
    const first = JSON.parse(await seen('"t":"lobby"')) as { running?: boolean; people: { name: string; aboard?: boolean }[] };
    expect(first.running).toBe(true);
    expect(first.people[0]).toMatchObject({ name: 'ANNA', aboard: true });
    bob.send('{"t":"side","choice":"france"}');
    await seen('"choice":"france"');
    bob.send('{"t":"start"}');
    expect(JSON.parse(await seen('"t":"welcome"'))).toMatchObject({ side: 'navy', navyNation: 'france' });
    bob.close();
    await wait(200);
    // a page that comes back by itself goes straight to its ship, under the same flag
    bobs.length = 0;
    const again = new WebSocket(`ws://127.0.0.1:${port}`);
    again.on('message', (d) => bobs.push(String(d)));
    await new Promise((done) => again.once('open', done));
    again.send('{"t":"hello","name":"BOB"}');
    expect(JSON.parse(await seen('"t":"welcome"'))).toMatchObject({ navyNation: 'france' });
    expect(bobs.some((t) => t.includes('"t":"lobby"'))).toBe(false);
    // MOB-4: his phone goes to sleep: a short look away costs nothing, a longer one hands the ship to the crew at once; he comes back to her
    again.send('{"t":"away","on":true}');
    await wait(1500);
    again.send('{"t":"away","on":false}');
    await wait(LINE.awaySeconds * 1000 + 500);
    expect((await status()).players).toContain('BOB');
    const cut = new Promise((done) => again.once('close', done));
    again.send('{"t":"away","on":true}');
    await cut;
    expect((await status()).players).toEqual(['ANNA']);
    bobs.length = 0;
    const woke = new WebSocket(`ws://127.0.0.1:${port}`);
    woke.on('message', (d) => bobs.push(String(d)));
    await new Promise((done) => woke.once('open', done));
    woke.send('{"t":"hello","name":"BOB"}');
    expect(JSON.parse(await seen('"t":"welcome"'))).toMatchObject({ name: 'BOB', navyNation: 'france' });
    expect(await (await fetch(`${base}/log`)).text()).toContain('back on his own ship');
    woke.close();
    ws.close();
  });
});

/** This computer under its address in the home network: the host sees a caller from there as somebody at home, not as the owner. */
const homeAddress = Object.values(networkInterfaces()).flat().find((a) => a?.family === 'IPv4' && !a.internal && isPrivate(a.address))?.address;

describe.skipIf(!homeAddress)('NET-3: a guest in the same Wi-Fi', () => {
  const at = (path: string, init: RequestInit = {}): Promise<Response> => fetch(`http://${homeAddress}:${port}${path}`, { redirect: 'manual', ...init });

  it('plays and sends his log, but reads no logs and ends no game', async () => {
    for (const path of ['/logs', '/logs/sea', '/logs/all', '/log']) {
      const r = await at(path);
      expect(r.status).toBe(302);
      expect(r.headers.get('location')).toBe(path === '/log' ? '/admin?next=/log' : '/admin?next=/logs');
    }
    for (const path of ['/new', '/restart', '/admin/stop', '/admin/invite']) expect((await at(path, { method: 'POST', body: '{}' })).status).toBe(403);
    expect((await at('/clientlog?name=ANNA', { method: 'POST', body: 'my log' })).status).toBe(200);
    expect((await at('/status')).status).toBe(200);
    expect((await at('/admin')).status).toBe(200); // the page that asks for the key
    await wait(600);
    expect((await status()).phase).toBeTruthy();
  });

  it('the owner types the key once: the browser keeps it as a cookie', async () => {
    const key = readFileSync(join(dir, 'admin-token.txt'), 'utf8').trim();
    const wrong = await at('/admin/state', { headers: { 'x-admin-token': 'f'.repeat(16) } });
    expect([wrong.status, wrong.headers.get('set-cookie')]).toEqual([403, null]);
    const right = await at('/admin/state', { headers: { 'x-admin-token': key } });
    const cookie = right.headers.get('set-cookie')!.split(';')[0]!;
    expect((await at('/logs', { headers: { cookie } })).status).toBe(200);
    expect((await at('/admin/state', { headers: { cookie } })).status).toBe(200);
    // through a tunnel even the key opens nothing
    expect((await at('/logs', { headers: { cookie, 'x-forwarded-for': '8.8.8.8' } })).status).toBe(403);
    expect((await at('/new', { method: 'POST', headers: { cookie } })).status).toBe(200);
  });
});

describe('AUD-1a: serve.mjs', () => {
  it('does not start a host again and again that ends at once with an error', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'serve-'));
    mkdirSync(join(cwd, 'dist'));
    mkdirSync(join(cwd, '.host'));
    writeFileSync(join(cwd, 'dist/index.html'), '');
    writeFileSync(join(cwd, '.host/lanHost.js'), 'console.log("RUN"); process.exit(1);');
    const r = spawnSync(process.execPath, [resolve('serve.mjs'), '--no-build'], { cwd, encoding: 'utf8', timeout: 15000 });
    expect(r.status).toBe(1);
    expect(r.stdout.match(/RUN/g)).toHaveLength(1);
    rmSync(cwd, { recursive: true, force: true });
  });

  it('MOB-5: a guest through a tunnel: no admin page, an invite code, a name of his own', async () => {
    const tunnel = { 'x-forwarded-for': '8.8.8.8' };
    for (const path of ['/admin', '/admin/state', '/log', '/logs', '/logs/all', '/logs/sea']) expect((await fetch(`${base}${path}`, { headers: tunnel })).status).toBe(403);
    for (const path of ['/admin/stop', '/admin/invite', '/restart', '/new', '/clientlog?name=ANNA']) expect((await fetch(`${base}${path}`, { method: 'POST', headers: tunnel, body: '{}' })).status).toBe(403);
    expect(Object.keys((await (await fetch(`${base}/status`, { headers: tunnel })).json()) as object)).toEqual(['phase']);
    const { invite } = (await (await fetch(`${base}/admin/state`)).json()) as { invite: string };
    const key = 'a'.repeat(32);
    /** Say hello and give the first answer of the host. */
    const hello = (m: object): Promise<{ ws: WebSocket; first: { t: string; need?: string; reason?: string; guest?: boolean } }> =>
      new Promise((done) => {
        const ws = new WebSocket(`ws://127.0.0.1:${port}`, { headers: tunnel });
        ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', ...m })));
        ws.once('message', (d) => done({ ws, first: JSON.parse(String(d)) as { t: string } }));
      });
    expect((await hello({ name: 'GUS', pick: true, key })).first).toMatchObject({ t: 'reject', need: 'invite' });
    expect((await hello({ name: 'GUS', pick: true, key, invite: 'WRONG2' })).first).toMatchObject({ t: 'reject', need: 'invite', reason: 'wrong invite code' });
    expect((await hello({ name: 'GUS', pick: true, invite })).first).toMatchObject({ t: 'reject' }); // no key
    const gus = await hello({ name: 'GUS', pick: true, key, invite });
    expect(gus.first).toMatchObject({ t: 'lobby', guest: true });
    expect((await hello({ name: 'GUS', pick: true, key: 'b'.repeat(32), invite })).first).toMatchObject({ t: 'reject', reason: 'GUS is another captain' });
    const post = (k: string): Promise<Response> => fetch(`${base}/clientlog?name=GUS`, { method: 'POST', headers: { ...tunnel, 'x-player-key': k }, body: 'my log' });
    expect((await post(key)).status).toBe(200);
    expect((await post('b'.repeat(32))).status).toBe(403);
    gus.ws.close();
  });
});
