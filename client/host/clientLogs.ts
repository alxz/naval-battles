/**
 * MP-9: the battle logs that the browsers post to the LAN host (`POST /clientlog?name=ANNA`) and the `/logs` pages that show them.
 * Plain Node code with no network in it, so a test can call it. The newest text per name is kept (and written to a file in `dir`);
 * `/logs` is a list, `/logs/host` the host log, `/logs/sea` the whole story of the sea (NET-1: a client log tells only what its captain saw), `/logs/client/ANNA` one client log, `/logs/all` everything in one text file.
 */
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export interface ClientLogs {
  /** Keep a log text for a captain; false for a name that cannot be used (empty, too long, only symbols). */
  put(name: string, text: string, nowMs: number): boolean;
  names(): string[];
  /** The answer for a /logs address, or null when there is no such page. */
  page(path: string, hostLog: string, nowMs: number, download?: boolean, seaLog?: () => string): LogPage | null;
}

/** A page of /logs: what to send, and (for a text) the name the browser saves it under. */
export interface LogPage {
  type: string;
  body: string;
  /** MP-10: set for a text: `csgp-all-2026-12-11-11h43.txt`; the host sends it in Content-Disposition. */
  filename?: string;
  /** MP-10: true when the browser should save the text (the "save" links, and "download all"), false when it may show it. */
  attachment?: boolean;
}

interface Entry {
  text: string;
  at: number;
  firstAt: number;
}

/** AU2-1a: the host keeps the logs of so many names in one run; anybody in the home network may post, so there must be an end. */
export const MAX_LOG_NAMES = 40;

/** A name safe for a file name and an address: letters, digits, space, dot, dash and underscore only (the game itself makes names upper case). */
export function cleanName(raw: string): string {
  const name = raw.replace(/[^\p{L}\p{N} ._-]/gu, '').trim();
  return name.length > 24 ? '' : name;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** MP-10: `2026-12-11-11h43` (local time of the host's computer). */
export function dateStamp(ms: number): string {
  const d = new Date(ms);
  const two = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}h${two(d.getMinutes())}`;
}

/** MP-10: the start of a battle log as the game wrote it in its third line (`started 12/11/2026, 9:42:36 AM, game time ...`). */
export function startedOf(text: string): string {
  const m = /^started (.*?), game time/m.exec(text.slice(0, 600));
  return m?.[1] ?? '';
}

/**
 * MP-10: the old logs of the host's log folder do not pile up: a `session-*` folder or a `naval-host-log-*.txt` file older than `keepDays`
 * is removed, but the newest `keepNewest` items always stay (a host that was idle for a week must not lose the logs it still has).
 * Returns the names removed. Only names of that pattern are touched.
 */
export function pruneLogs(dir: string, nowMs: number, keepDays: number, keepNewest = 3): string[] {
  if (!existsSync(dir)) return [];
  const items = readdirSync(dir)
    .filter((n) => /^session-/.test(n) || /^naval-host-log-.*\.txt$/.test(n))
    .map((n) => ({ n, at: statSync(join(dir, n)).mtimeMs }))
    .sort((a, b) => b.at - a.at);
  const removed: string[] = [];
  for (const item of items.slice(keepNewest)) {
    if (nowMs - item.at <= keepDays * 86400000) continue;
    try {
      rmSync(join(dir, item.n), { recursive: true, force: true });
      removed.push(item.n);
    } catch {
      // a file in use: the next round tries again
    }
  }
  return removed;
}

export function collectLogs(dir: string, hostStarted = ''): ClientLogs {
  const entries = new Map<string, Entry>();
  const age = (at: number, now: number): string => `${Math.max(0, Math.round((now - at) / 1000))} s ago`;
  return {
    put(rawName, text, nowMs) {
      const name = cleanName(rawName);
      if (name === '' || (!entries.has(name) && entries.size >= MAX_LOG_NAMES)) return false;
      entries.set(name, { text, at: nowMs, firstAt: entries.get(name)?.firstAt ?? nowMs });
      try {
        if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, `client-${name.replace(/ /g, '_')}.txt`), text);
      } catch {
        // a full disk must not stop the host: the text is still kept in memory
      }
      return true;
    },
    names() {
      return [...entries.keys()].sort();
    },
    page(path, hostLog, nowMs, download = false, seaLog = () => '') {
      const stamp = dateStamp(nowMs);
      const file = (what: string): string => `csgp-${what.replace(/ /g, '_')}-${stamp}.txt`;
      if (path === '/logs/host') return { type: 'text/plain; charset=utf-8', body: hostLog, filename: file('host'), attachment: download };
      if (path === '/logs/sea') return { type: 'text/plain; charset=utf-8', body: seaLog(), filename: file('sea'), attachment: download };
      if (path === '/logs/all') {
        const sea = seaLog();
        const parts = [`===== HOST =====\n${hostLog}`, ...(sea ? [`\n===== SEA (everything, as the host knows it) =====\n${sea}`] : [])];
        for (const name of [...entries.keys()].sort()) parts.push(`\n===== CLIENT ${name} (${age(entries.get(name)!.at, nowMs)}) =====\n${entries.get(name)!.text}`);
        return { type: 'text/plain; charset=utf-8', body: parts.join('\n'), filename: file('all'), attachment: true };
      }
      if (path.startsWith('/logs/client/')) {
        let wanted: string;
        try {
          wanted = decodeURIComponent(path.slice('/logs/client/'.length));
        } catch {
          return null;
        }
        const e = entries.get(wanted);
        return e ? { type: 'text/plain; charset=utf-8', body: e.text, filename: file(wanted), attachment: download } : null;
      }
      if (path !== '/logs' && path !== '/logs/') return null;
      const row = (label: string, view: string, started: string, size: number, ago: string): string =>
        `<li><a href="${view}"><b>${label}</b></a> &nbsp; <a href="${view}?dl=1">save</a><br><span>session started: ${escapeHtml(started || 'unknown')} &middot; ${Math.round(size / 1024)} KB &middot; updated ${ago}</span></li>`;
      const sea = seaLog();
      const rows = [row('host', '/logs/host', hostStarted, hostLog.length, 'now'), ...(sea ? [row('the sea (everything)', '/logs/sea', hostStarted, sea.length, 'now')] : [])];
      for (const name of [...entries.keys()].sort()) {
        const e = entries.get(name)!;
        rows.push(row(escapeHtml(name), `/logs/client/${encodeURIComponent(name)}`, startedOf(e.text) || new Date(e.firstAt).toLocaleString(), e.text.length, age(e.at, nowMs)));
      }
      const body = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>LAN logs</title>
<style>body{font:18px/1.4 sans-serif;margin:16px;background:#f4f1e8;color:#1b1b1b}a{color:#0b4f8a}li{margin-bottom:14px}span{font-size:15px;color:#444}.all{display:inline-block;padding:10px 14px;background:#0b4f8a;color:#fff;text-decoration:none;border-radius:4px}</style>
<body><h2>Logs of this test</h2><ul style="list-style:none;padding:0">${rows.join('')}</ul>
<p><a class="all" href="/logs/all"><b>download all</b></a> &nbsp; (<code>${file('all')}</code>)</p><p>Clients post their log every minute, when the page is hidden and by the SEND MY LOG NOW button. Reload this page to see the newest.</p></body>`;
      return { type: 'text/html; charset=utf-8', body };
    },
  };
}
