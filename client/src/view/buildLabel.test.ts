// AUD-2: the build label stays one short line, and the history has the note of this build on top.
import { describe, expect, it } from 'vitest';
import { BUILD_LABEL, BUILD_NOTE } from './buildLabel';
import { VERSION } from './version';
import history from '../../../docs/build-history.md?raw';

describe('AUD-2: the build label', () => {
  it('is one short line that begins with the version: old notes belong in docs/build-history.md', () => {
    expect(BUILD_LABEL.startsWith(`${VERSION}: `)).toBe(true);
    expect(BUILD_LABEL).not.toContain('\n');
    expect(BUILD_LABEL.length).toBeLessThan(400);
  });

  it('the newest line of the history is the note of this build', () => {
    expect(history.split('\n').find((l) => l.startsWith('- '))).toBe(`- ${VERSION}: ${BUILD_NOTE}`);
  });
});
