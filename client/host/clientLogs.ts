/**
 * MP-9: the battle logs that the browsers post to the LAN host (`POST /clientlog?name=ANNA`) and the `/logs` pages that show them.
 * Plain Node code with no network in it, so a test can call it. The newest text per name is kept (and written to a file in `dir`);
 * `/logs` is a list, `/logs/host` the host log, `/logs/client/ANNA` one client log, `/logs/all` everything in one text file.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export interface ClientLogs {
  /** Keep a log text for a captain; false for a name that cannot be used (empty, too long, only symbols). */
  put(name: string, text: string, nowMs: number): boolean;
  names(): string[];
  /** The answer for a /logs address, or null when there is no such page. */
  page(path: string, hostLog: string, nowMs: number): { type: string; body: string } | null;
}

interface Entry {
  text: string;
  at: number;
}

/** A name safe for a file name and an address: letters, digits, space, dot, dash and underscore only (the game itself makes names upper case). */
export function cleanName(raw: string): string {
  const name = raw.replace(/[^\p{L}\p{N} ._-]/gu, '').trim();
  return name.length > 24 ? '' : name;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function collectLogs(dir: string): ClientLogs {
  const entries = new Map<string, Entry>();
  const age = (at: number, now: number): string => `${Math.max(0, Math.round((now - at) / 1000))} s ago`;
  return {
    put(rawName, text, nowMs) {
      const name = cleanName(rawName);
      if (name === '') return false;
      entries.set(name, { text, at: nowMs });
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
    page(path, hostLog, nowMs) {
      if (path === '/logs/host') return { type: 'text/plain; charset=utf-8', body: hostLog };
      if (path === '/logs/all') {
        const parts = [`===== HOST =====\n${hostLog}`];
        for (const name of [...entries.keys()].sort()) parts.push(`\n===== CLIENT ${name} (${age(entries.get(name)!.at, nowMs)}) =====\n${entries.get(name)!.text}`);
        return { type: 'text/plain; charset=utf-8', body: parts.join('\n') };
      }
      if (path.startsWith('/logs/client/')) {
        let wanted: string;
        try {
          wanted = decodeURIComponent(path.slice('/logs/client/'.length));
        } catch {
          return null;
        }
        const e = entries.get(wanted);
        return e ? { type: 'text/plain; charset=utf-8', body: e.text } : null;
      }
      if (path !== '/logs' && path !== '/logs/') return null;
      const rows = [`<li><a href="/logs/host">host log</a> (${Math.round(hostLog.length / 1024)} KB)</li>`];
      for (const name of [...entries.keys()].sort()) {
        const e = entries.get(name)!;
        rows.push(`<li><a href="/logs/client/${encodeURIComponent(name)}">${escapeHtml(name)}</a> (${Math.round(e.text.length / 1024)} KB, ${age(e.at, nowMs)})</li>`);
      }
      const body = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>LAN logs</title>
<body style="font:18px sans-serif;margin:16px;background:#10202e;color:#d8e4ee"><h2>Logs of this test</h2><ul style="line-height:2">${rows.join('')}</ul>
<p><a style="color:#ffd36b" href="/logs/all"><b>download all (one text file)</b></a></p><p>Clients post their log every minute, when the page is hidden and by the SEND MY LOG NOW button. Reload this page to see the newest.</p></body>`;
      return { type: 'text/html; charset=utf-8', body };
    },
  };
}
