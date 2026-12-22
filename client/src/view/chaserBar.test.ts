import { describe, expect, it } from 'vitest';
import { chaserBars } from './chaserBar';

const panel = { x: 100, y: 300, w: 210, h: 30 };
const none = { guns: 0, left: 0, total: 15 };

describe('chaserBars', () => {
  it('draws no bar for a gun the ship does not have', () => {
    expect(chaserBars(panel, none, none)).toEqual([]);
    expect(chaserBars(panel, { guns: 1, left: 0, total: 15 }, none).map((b) => b.side)).toEqual(['bow']);
  });
  it('fits between the batteries, centred; bow at the top, stern at the very bottom', () => {
    const [bow, stern] = chaserBars(panel, { guns: 1, left: 0, total: 15 }, { guns: 2, left: 0, total: 15 });
    expect(bow?.track.w).toBe(79);
    expect(bow?.track.x).toBe(165);
    expect(bow?.track.y).toBe(302);
    expect(stern?.track.y).toBe(325); // 300 + 30 - 2 - 3
  });
  it('fills with the reload and is ready when loaded', () => {
    const [half] = chaserBars(panel, { guns: 1, left: 7.5, total: 15 }, none);
    expect(half?.fill.w).toBe(40);
    expect(half?.ready).toBe(false);
    const [full] = chaserBars(panel, { guns: 1, left: 0, total: 15 }, none);
    expect(full?.fill.w).toBe(79);
    expect(full?.ready).toBe(true);
  });
});
