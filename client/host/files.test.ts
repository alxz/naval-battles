import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { GameFiles } from './files';

const dist = mkdtempSync(join(tmpdir(), 'csg-files-'));
mkdirSync(join(dist, 'kids-intro'));
writeFileSync(join(dist, 'index.html'), 'GAME');
writeFileSync(join(dist, 'kids-intro', 'index.html'), 'GUIDE');
afterAll(() => rmSync(dist, { recursive: true, force: true }));

describe('KID-1: the host gives the guide', () => {
  const files = new GameFiles(dist);
  for (const rel of ['kids-intro/index.html', 'kids-intro/', 'kids-intro']) {
    it(`by the address ${rel}`, () => {
      const a = files.answer(rel, undefined, undefined);
      expect(a.code).toBe(200);
      expect(String(a.body)).toBe('GUIDE');
      expect(a.headers['content-type']).toContain('text/html');
    });
  }

  it('gives nothing outside the folder of the game', () => {
    expect(files.answer('', undefined, undefined).code).toBe(404); // the root is not a folder of the game: `GET //` stays unknown
    expect(files.answer('..', undefined, undefined).code).toBe(404);
    expect(files.answer('nothing/', undefined, undefined).code).toBe(404);
  });
});
