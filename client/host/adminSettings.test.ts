import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { adminAllowed, isLoopback, loadSettings, parseSettings, saveSettings } from './adminSettings';
import type { HostSettings } from './adminSettings';
import { adminHtml } from './adminPage';

const base: HostSettings = { bots: 10, speed: 1.5, snap: 2, seed: 5150, choice: 'spain', mode: 'battle', rate: 1, finance: false };

describe('E1-5a: the settings the admin page may change', () => {
  it('keeps what is not named and takes what is valid', () => {
    const r = parseSettings({ bots: '12', choice: 'pirate' }, base);
    expect(r).toEqual({ ok: true, settings: { ...base, bots: 12, choice: 'pirate' } });
  });

  it('an empty speed, snap or seed means default / random', () => {
    const r = parseSettings({ speed: '', snap: null, seed: '  ' }, base);
    expect(r).toEqual({ ok: true, settings: { ...base, speed: null, snap: null, seed: null } });
  });

  it('refuses numbers out of range, fractions where a whole number is needed, and unknown sides', () => {
    for (const bad of [{ bots: -1 }, { bots: 41 }, { bots: 2.5 }, { bots: 'many' }, { speed: 0.1 }, { speed: 9 }, { snap: 0 }, { snap: 1.5 }, { seed: 0 }, { seed: 'x' }, { choice: 'dutch' }, { mode: 'party' }, { rate: 3 }, { finance: 'yes' }]) {
      expect(parseSettings(bad, base).ok).toBe(false);
    }
    expect(parseSettings(null, base).ok).toBe(false);
    expect(parseSettings('bots', base).ok).toBe(false);
  });

  it('takes the arena time speed 1 / 2 / 4 / 8 (E2-1b)', () => {
    expect(parseSettings({ rate: 4 }, base)).toEqual({ ok: true, settings: { ...base, rate: 4 } });
  });

  it('takes the mode battle or arena (E1-5b)', () => {
    expect(parseSettings({ mode: 'arena' }, base)).toEqual({ ok: true, settings: { ...base, mode: 'arena' } });
  });

  it('does not change the old settings object', () => {
    const copy = { ...base };
    parseSettings({ bots: 3 }, copy);
    expect(copy).toEqual(base);
  });
});

describe('E1-5a: who may use the admin API', () => {
  it('this computer needs no token', () => {
    for (const a of ['127.0.0.1', '::1', '::ffff:127.0.0.1']) expect(isLoopback(a)).toBe(true);
    expect(adminAllowed('127.0.0.1', null, 'abcdef0123456789')).toBe(true);
  });

  it('another computer needs the right token', () => {
    const t = 'abcdef0123456789';
    expect(adminAllowed('192.168.1.7', null, t)).toBe(false);
    expect(adminAllowed('192.168.1.7', 'wrong', t)).toBe(false);
    expect(adminAllowed('192.168.1.7', t, t)).toBe(true);
    expect(adminAllowed(undefined, t, t)).toBe(true);
  });

  it('a short token never opens the door', () => {
    expect(adminAllowed('10.0.0.2', 'abc', 'abc')).toBe(false);
    expect(adminAllowed('10.0.0.2', '', '')).toBe(false);
  });
});

describe('E1-5a: the settings file', () => {
  it('is written and read again', () => {
    const dir = mkdtempSync(join(tmpdir(), 'admin-'));
    const file = join(dir, 'host-settings.json');
    saveSettings(file, base);
    expect(loadSettings(file)).toEqual(base);
  });

  it('a missing or broken file gives nothing, and a bad value is not trusted', () => {
    const dir = mkdtempSync(join(tmpdir(), 'admin-'));
    expect(loadSettings(join(dir, 'none.json'))).toEqual({});
    const broken = join(dir, 'broken.json');
    writeFileSync(broken, '{ nope');
    expect(loadSettings(broken)).toEqual({});
    const bad = join(dir, 'bad.json');
    writeFileSync(bad, JSON.stringify({ bots: 999 }));
    expect(loadSettings(bad)).toEqual({});
  });

  it('AUD-1a: one bad field does not throw the others away, and it is told', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'admin-')), 'mixed.json');
    writeFileSync(file, JSON.stringify({ ...base, bots: 999 }));
    const why: string[] = [];
    const { bots: _bad, ...rest } = base;
    expect(loadSettings(file, (w) => why.push(w))).toEqual(rest);
    expect(why).toEqual(['bots: a whole number 0-40']);
  });

  it('keeps only the fields that are in the file', () => {
    const dir = mkdtempSync(join(tmpdir(), 'admin-'));
    const file = join(dir, 'part.json');
    writeFileSync(file, JSON.stringify({ bots: 7 }));
    expect(loadSettings(file)).toEqual({ bots: 7 });
  });
});

describe('E1-5a: the page', () => {
  it('has the fields and the buttons the host answers to', () => {
    const html = adminHtml();
    for (const id of ['mode', 'bots', 'speed', 'snap', 'seed', 'choice', 'save', 'new', 'restart', 'stop']) expect(html).toContain(`id="${id}"`);
    for (const path of ['/admin/state', '/admin/settings', '/admin/new', '/admin/restart', '/admin/stop']) expect(html).toContain(path);
    expect(html).toContain('x-admin-token');
  });
});
