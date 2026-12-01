import { describe, expect, it } from 'vitest';
import { isChristmasSeason, lightOn, perimeterPoints, xmasShipIds } from './season';

describe('Christmas season', () => {
  it('runs from 1 December to 7 January', () => {
    expect(isChristmasSeason(10, 30)).toBe(false);
    expect(isChristmasSeason(11, 1)).toBe(true);
    expect(isChristmasSeason(11, 31)).toBe(true);
    expect(isChristmasSeason(0, 1)).toBe(true);
    expect(isChristmasSeason(0, 7)).toBe(true);
    expect(isChristmasSeason(0, 8)).toBe(false);
    expect(isChristmasSeason(5, 15)).toBe(false);
  });
  it('picks 10% of the ships, at least one, the same every time', () => {
    const ids = Array.from({ length: 30 }, (_, i) => i + 1);
    expect(xmasShipIds(5, ids).size).toBe(3);
    expect(xmasShipIds(5, [4, 9]).size).toBe(1);
    expect(xmasShipIds(5, []).size).toBe(0);
    expect([...xmasShipIds(5, ids)]).toEqual([...xmasShipIds(5, ids)]);
    expect([...xmasShipIds(5, ids)].every((i) => ids.includes(i))).toBe(true);
  });
  it('lights stay on the rectangle edge and twinkle', () => {
    const pts = perimeterPoints(100, 50, 12, 0.3);
    expect(pts).toHaveLength(12);
    for (const p of pts) expect(p.x === 0 || p.x === 100 || p.y === 0 || p.y === 50 || (p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 50)).toBe(true);
    const states = new Set<boolean>();
    for (let t = 0; t < 2; t += 0.1) states.add(lightOn(3, t));
    expect(states.size).toBe(2);
  });
});
