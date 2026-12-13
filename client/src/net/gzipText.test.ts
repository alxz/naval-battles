import { describe, expect, it } from 'vitest';
import { gzipText } from './lanClient';

describe('13d: the log goes to the host in gzip', () => {
  it('a text shrinks a lot and the host can read it back', async () => {
    const text = Array.from({ length: 400 }, (_, i) => `  ${i}:12  AIM: bow fired from ship 11 (team 0), cross at (4434, 1558), crosses alive 1`).join('\n');
    const gz = await gzipText(text);
    expect(gz).not.toBeNull();
    expect(gz!.byteLength).toBeLessThan(text.length / 5);
    const back = await new Response(new Blob([gz!]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    expect(back).toBe(text);
  });
});
