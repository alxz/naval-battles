// Your test 17 Dec (Cuba west): one of three village guns could never be hit: it stood 32 m up the slope, 12 m high, above the
// top of a sloop's arc. Now a gun stands no higher than maxGroundM, so a ship can always silence it. On the real map.
import { describe, expect, it, vi } from 'vitest';

describe('village guns can be reached from the sea (the map)', () => {
  it('every gun of every village stands on land no higher than maxGroundM', async () => {
    vi.resetModules();
    vi.stubEnv('VITE_SEA', 'map');
    const { ISLANDS } = await import('./data');
    const { distanceToLand } = await import('./land');
    const { terrainFor, landHeight } = await import('./terrain');
    const { makeVillages, VILLAGES } = await import('./villages');
    const { villageGunSpots } = await import('./villageGuns');
    const t = terrainFor(ISLANDS);
    const villages = makeVillages(1);
    expect(villages.length).toBeGreaterThan(20);
    for (const v of villages) {
      for (const s of villageGunSpots(v)) {
        expect(distanceToLand(s.x, s.y, ISLANDS).distance).toBe(0);
        expect(landHeight(t, s.x, s.y)).toBeLessThanOrEqual(VILLAGES.guns.maxGroundM);
      }
    }
    vi.unstubAllEnvs();
    vi.resetModules();
  }, 300000);
});
