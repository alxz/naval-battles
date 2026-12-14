import { describe, expect, it } from 'vitest';
import { PORT_INFO_MS, portInfoShown, togglePortInfo } from './portInfo';

describe('the port counters (MP 19)', () => {
  it('are off until asked for, then show for half a minute', () => {
    expect(portInfoShown(false, 0, 1000)).toBe(false);
    const until = togglePortInfo(0, 1000);
    expect(portInfoShown(false, until, 1000 + PORT_INFO_MS - 1)).toBe(true);
    expect(portInfoShown(false, until, 1000 + PORT_INFO_MS)).toBe(false);
  });
  it('a second press hides them; "always" shows them', () => {
    expect(togglePortInfo(togglePortInfo(0, 0), 5000)).toBe(0);
    expect(portInfoShown(true, 0, 0)).toBe(true);
  });
});
