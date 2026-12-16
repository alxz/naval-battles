// UI-6: the picture of a port is the same every time and different for every port.
import { describe, expect, it } from 'vitest';
import mapPicture from '../data/mapPicture.json';
import { PICTURE_H, PICTURE_W, hashOf, portPicture, rng, styleOf } from './portPicture';

const TOWNS = (mapPicture.towns ?? []).filter((t) => !t.village).map((t) => ({ name: t.port, nation: t.owner, size: t.size }));

function digest(rgba: Uint8ClampedArray): number {
  let h = 0;
  for (let i = 0; i < rgba.length; i++) h = (Math.imul(h, 31) + rgba[i]!) >>> 0;
  return h;
}

describe('UI-6: the port pictures', () => {
  it('a seeded random generator repeats itself', () => {
    const a = rng(7);
    const b = rng(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(hashOf('Havana')).not.toBe(hashOf('Santiago'));
  });

  it('the picture has the size and every pixel is opaque', () => {
    const p = portPicture({ name: 'Havana', nation: 'spain', size: 'large' });
    expect(p.width).toBe(PICTURE_W);
    expect(p.height).toBe(PICTURE_H);
    expect(p.rgba.length).toBe(PICTURE_W * PICTURE_H * 4);
    for (let i = 3; i < p.rgba.length; i += 4) expect(p.rgba[i]).toBe(255);
  });

  it('the same port gives the same picture', () => {
    const a = portPicture({ name: 'Tortuga', nation: 'france', size: 'medium' });
    const b = portPicture({ name: 'Tortuga', nation: 'france', size: 'medium' });
    expect(digest(a.rgba)).toBe(digest(b.rgba));
  });

  it('every port of the map has a picture of its own', () => {
    expect(TOWNS.length).toBeGreaterThanOrEqual(10);
    const seen = new Set<number>();
    for (const t of TOWNS) seen.add(digest(portPicture(t).rgba));
    expect(seen.size).toBe(TOWNS.length);
  });

  it('every port of the map has its own line in the style table', () => {
    for (const t of TOWNS) expect(styleOf(t.name).landmark, t.name).not.toBe('none');
  });

  it('a port the table does not know still gets a picture, always the same', () => {
    expect(styleOf('Nowhere')).toEqual(styleOf('Nowhere'));
    const p = portPicture({ name: 'Nowhere', nation: 'spain', size: 'small' });
    expect(p.rgba.length).toBeGreaterThan(0);
  });
});
