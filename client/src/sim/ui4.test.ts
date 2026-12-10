import { describe, expect, it } from 'vitest';
import { createWorld } from './world';
import { PORTS } from './port';
import { DAMAGE, WAVE } from './data';
import { STEP_SECONDS } from './step';
import { inReborn, inTruce, startReborn, stepReborn } from './truce';
import { canBoard } from './boarding';

describe('UI 4: a re-born prize and her old captor leave each other alone', () => {
  function setup() {
    const w = createWorld(5, 3);
    const port = PORTS[0]!;
    const [a, b] = [w.ships[0]!, w.ships[1]!];
    a.team = 0;
    b.team = 1;
    b.x = port.x;
    b.y = port.y;
    a.x = port.x + 30;
    a.y = port.y;
    startReborn(w, b.id, a.id, 0);
    return { w, a, b, port };
  }

  it('forbids boarding both ways while she is near the port', () => {
    const { w, a, b } = setup();
    expect(inReborn(w, a.id, b.id)).toBe(true);
    expect(inReborn(w, b.id, a.id)).toBe(true);
    expect(inTruce(w, a.id, b.id)).toBe(true);
    expect(canBoard(w, a, b)).toBe(false);
    expect(inReborn(w, a.id, w.ships[2]!.id)).toBe(false);
  });

  it('ends when she is 2 safe zones from the port', () => {
    const { w, a, b, port } = setup();
    b.x = port.x + DAMAGE.port.safeRange * WAVE.rebornPortFactor + 5;
    stepReborn(w);
    expect(inReborn(w, a.id, b.id)).toBe(false);
  });

  it('ends after the seconds, or after another deed of the captor', () => {
    const s1 = setup();
    s1.w.tick += Math.round(WAVE.rebornSeconds / STEP_SECONDS) + 1;
    stepReborn(s1.w);
    expect(inReborn(s1.w, s1.a.id, s1.b.id)).toBe(false);
    const s2 = setup();
    stepReborn(s2.w);
    expect(inReborn(s2.w, s2.a.id, s2.b.id)).toBe(true);
    s2.w.events.push({ type: 'sunk', shipId: s2.w.ships[2]!.id, byShipId: s2.a.id, x: 0, y: 0 });
    stepReborn(s2.w);
    expect(inReborn(s2.w, s2.a.id, s2.b.id)).toBe(false);
  });
});
