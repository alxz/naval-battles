import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cleanName, collectLogs } from './clientLogs';

describe('MP-9: the logs that browsers post to the host', () => {
  it('cleans a name and refuses a bad one', () => {
    expect(cleanName('ANNA')).toBe('ANNA');
    expect(cleanName('../../etc/passwd')).toBe('....etcpasswd');
    expect(cleanName('<b>X</b>')).toBe('bXb');
    expect(cleanName('')).toBe('');
    expect(cleanName('x'.repeat(30))).toBe('');
  });

  it('keeps the newest text per name, writes a file, and lists them', () => {
    const dir = mkdtempSync(join(tmpdir(), 'logs-'));
    const logs = collectLogs(dir);
    expect(logs.put('ANNA', 'first', 1000)).toBe(true);
    expect(logs.put('ANNA', 'second', 2000)).toBe(true);
    expect(logs.put('BOB', 'bob log', 3000)).toBe(true);
    expect(logs.put('???', 'x', 3000)).toBe(false);
    expect(logs.names()).toEqual(['ANNA', 'BOB']);
    expect(readdirSync(dir).sort()).toEqual(['client-ANNA.txt', 'client-BOB.txt']);
    expect(readFileSync(join(dir, 'client-ANNA.txt'), 'utf8')).toBe('second');
    expect(logs.page('/logs/client/ANNA', 'host', 5000)?.body).toBe('second');
    expect(logs.page('/logs/client/NOBODY', 'host', 5000)).toBeNull();
    expect(logs.page('/logs/client/%E0%A4%A', 'host', 5000)).toBeNull(); // a broken %-escape
    expect(logs.page('/logs/host', 'HOST TEXT', 5000)?.body).toBe('HOST TEXT');
    const all = logs.page('/logs/all', 'HOST TEXT', 5000)?.body ?? '';
    expect(all.indexOf('HOST TEXT')).toBeGreaterThanOrEqual(0);
    expect(all).toContain('CLIENT ANNA (3 s ago)');
    expect(all.indexOf('CLIENT ANNA')).toBeLessThan(all.indexOf('CLIENT BOB'));
    const list = logs.page('/logs', 'h', 5000)?.body ?? '';
    expect(list).toContain('/logs/client/ANNA');
    expect(list).toContain('download all');
    expect(logs.page('/nothing', 'h', 0)).toBeNull();
  });

  it('a name with markup is cleaned before it reaches the list page', () => {
    const logs = collectLogs(mkdtempSync(join(tmpdir(), 'logs-')));
    logs.put('<script>A&B', 't', 0);
    const list = logs.page('/logs', 'h', 0)?.body ?? '';
    expect(list).not.toContain('<script>');
    expect(list).toContain('scriptAB');
  });
});
