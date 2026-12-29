// MOB-5: the files of the game for the browsers. Before, every start of the game fetched all of them again (`no-store`); through a tunnel that is
// megabytes on a phone line. Now the browser keeps them: a file with a hash in its name for ever (a new build has a new name), any other file with
// a mark (ETag): the browser asks "is it still this one?" and mostly gets a short "304 yes". Texts go out packed (gzip), about 3 times smaller.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { gzipSync } from 'node:zlib';

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.ico': 'image/x-icon' };
const PACKED = new Set(['.html', '.js', '.css', '.json', '.webmanifest', '.svg', '.wav', '.ttf']);

export interface FileAnswer {
  code: 200 | 304 | 404;
  headers: Record<string, string>;
  body: Buffer | string;
}

interface Kept {
  tag: string;
  body: Buffer;
  gz: Buffer | null;
}

export class GameFiles {
  private readonly dist: string;
  private readonly kept = new Map<string, Kept>();

  constructor(dist: string) {
    this.dist = dist;
  }

  answer(rel: string, ifNoneMatch: string | undefined, acceptEncoding: string | undefined): FileAnswer {
    let file = resolve(this.dist, rel);
    if (file !== resolve(this.dist) && existsSync(file) && statSync(file).isDirectory()) file = resolve(file, 'index.html'); // KID-1: a folder of the game (kids-intro/) gives its page
    if (!file.startsWith(this.dist + sep) || !existsSync(file) || !statSync(file).isFile()) return { code: 404, headers: { 'content-type': 'text/plain' }, body: 'not found' };
    const s = statSync(file);
    const tag = `"${s.size.toString(36)}-${Math.round(s.mtimeMs).toString(36)}"`;
    const ext = extname(file);
    const hashed = /^assets[/\\][^/\\]+-[\w-]{8}\.(js|css)$/.test(rel);
    const headers: Record<string, string> = {
      'content-type': TYPES[ext] ?? 'application/octet-stream',
      'cache-control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache', // no-cache = keep it, but ask each time
      etag: tag,
      vary: 'accept-encoding',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
    };
    if (ifNoneMatch === tag) return { code: 304, headers, body: '' };
    let k = this.kept.get(file);
    if (!k || k.tag !== tag) {
      const body = readFileSync(file);
      k = { tag, body, gz: PACKED.has(ext) && body.length > 1000 ? gzipSync(body, { level: 7 }) : null };
      this.kept.set(file, k);
    }
    if (k.gz && /\bgzip\b/.test(acceptEncoding ?? '')) return { code: 200, headers: { ...headers, 'content-encoding': 'gzip' }, body: k.gz };
    return { code: 200, headers, body: k.body };
  }
}
