import { mkdirSync, mkdtempSync, readFileSync, readdirSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MAX_LOG_NAMES, cleanName, collectLogs, dateStamp, pruneLogs, startedOf } from './clientLogs';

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

  it('NET-1: the whole story of the sea has a page of its own and stands in the file with everything', () => {
    const logs = collectLogs(mkdtempSync(join(tmpdir(), 'logs-')));
    const sea = (): string => 'THE WHOLE STORY';
    expect(logs.page('/logs/sea', 'h', 0, false, sea)?.body).toBe('THE WHOLE STORY');
    expect(logs.page('/logs/all', 'h', 0, false, sea)?.body).toContain('THE WHOLE STORY');
    expect(logs.page('/logs', 'h', 0, false, sea)?.body).toContain('/logs/sea');
    expect(logs.page('/logs', 'h', 0)?.body).not.toContain('/logs/sea');
  });

  it('AU2-1a: there is an end to the names; who is known is still heard', () => {
    const logs = collectLogs(mkdtempSync(join(tmpdir(), 'logs-')));
    for (let i = 0; i < MAX_LOG_NAMES; i++) expect(logs.put(`N${i}`, 'x', i)).toBe(true);
    expect(logs.put('ONE MORE', 'x', 99)).toBe(false);
    expect(logs.put('N3', 'newer', 100)).toBe(true);
    expect(logs.names()).toHaveLength(MAX_LOG_NAMES);
  });

  it('a name with markup is cleaned before it reaches the list page', () => {
    const logs = collectLogs(mkdtempSync(join(tmpdir(), 'logs-')));
    logs.put('<script>A&B', 't', 0);
    const list = logs.page('/logs', 'h', 0)?.body ?? '';
    expect(list).not.toContain('<script>');
    expect(list).toContain('scriptAB');
  });
});

describe('MP-10: file names, the page, the removal of old logs', () => {
  it('names the saved files csgp-<who>-<date>.txt and sends "all" as an attachment', () => {
    const logs = collectLogs(mkdtempSync(join(tmpdir(), 'logs-')), '12/11/2026, 11:00:00 AM');
    logs.put('ANNA', 'Cane\nCane\nstarted 12/11/2026, 9:42:36 AM, game time now 09:39\nx', Date.UTC(2026, 11, 11, 16, 43));
    const stamp = dateStamp(Date.UTC(2026, 11, 11, 16, 43));
    expect(stamp).toMatch(/^2026-12-1[01]-\d\dh43$/);
    const all = logs.page('/logs/all', 'h', Date.UTC(2026, 11, 11, 16, 43));
    expect(all?.filename).toBe(`csgp-all-${stamp}.txt`);
    expect(all?.attachment).toBe(true);
    expect(logs.page('/logs/client/ANNA', 'h', 0, true)?.attachment).toBe(true);
    expect(logs.page('/logs/client/ANNA', 'h', 0)?.attachment).toBe(false);
    expect(logs.page('/logs/client/ANNA', 'h', Date.UTC(2026, 11, 11, 16, 43))?.filename).toBe(`csgp-ANNA-${stamp}.txt`);
    expect(logs.page('/logs/host', 'h', Date.UTC(2026, 11, 11, 16, 43))?.filename).toBe(`csgp-host-${stamp}.txt`);
  });

  it('the list shows the start of every session and has a light page', () => {
    const logs = collectLogs(mkdtempSync(join(tmpdir(), 'logs-')), '12/11/2026, 11:00:00 AM');
    logs.put('ANNA', 'a\nb\nstarted 12/11/2026, 9:42:36 AM, game time now 09:39\nx', 5000);
    const list = logs.page('/logs', 'h', 6000)?.body ?? '';
    expect(list).toContain('12/11/2026, 11:00:00 AM'); // the host
    expect(list).toContain('12/11/2026, 9:42:36 AM'); // the client
    expect(list).toContain('?dl=1');
    expect(list).toContain('background:#f4f1e8');
    expect(startedOf('nothing here')).toBe('');
  });

  it('removes old sessions and host logs, keeps the newest three and other files', () => {
    const dir = mkdtempSync(join(tmpdir(), 'prune-'));
    const day = 86400;
    const now = Date.now() / 1000;
    const make = (name: string, daysOld: number, folder = false): void => {
      const path = join(dir, name);
      if (folder) mkdirSync(path);
      else writeFileSync(path, 'x');
      utimesSync(path, now - daysOld * day, now - daysOld * day);
    };
    make('session-a', 30, true);
    make('session-b', 20, true);
    make('naval-host-log-1.txt', 12);
    make('naval-host-log-2.txt', 9);
    make('session-c', 6, true);
    make('naval-host-log-3.txt', 1);
    make('session-d', 0, true);
    make('notes.txt', 100); // not a log: never touched
    const gone = pruneLogs(dir, Date.now(), 5);
    expect(gone.sort()).toEqual(['naval-host-log-1.txt', 'naval-host-log-2.txt', 'session-a', 'session-b']);
    expect(readdirSync(dir).sort()).toEqual(['naval-host-log-3.txt', 'notes.txt', 'session-c', 'session-d']);
    // an idle host: everything is old, but the newest three stay
    const idle = mkdtempSync(join(tmpdir(), 'prune-'));
    for (const n of ['session-1', 'session-2', 'session-3', 'session-4']) {
      mkdirSync(join(idle, n));
      utimesSync(join(idle, n), now - 40 * day - Number(n.slice(-1)), now - 40 * day - Number(n.slice(-1)));
    }
    expect(pruneLogs(idle, Date.now(), 5)).toEqual(['session-4']);
  });
});
