import { expect, it } from 'vitest';
import { createWorld } from './world';
import { newBot } from './bot';
import { strike } from './surrender';
import { applyCommand } from './commands';
import { thinkBots } from './bot';
import { stepWorld } from './step';
import { hullGap } from './collide';
import { SHIP_CLASSES } from './data';

const OX = -9000;
const OY = 0;
/** M4c-2 (arena log 7 Dec): a hunter coming from any side, upwind too, gets alongside two struck sloops and grapples. */
for (const approachDeg of [0, 120, 180, 300]) {
  it('bot boards struck ships when approaching from ' + approachDeg + ' deg', () => {
    const w = createWorld(5150, 2);
    const [me, a, b] = w.ships;
    for (const s of w.ships) { s.team = s.id; s.crew = 60; }
    me!.shipClass = 'brigantine'; me!.nation = 'pirates';
    a!.x = OX; a!.y = OY; b!.x = OX-75; b!.y = OY+30;
    for (const s of [a!, b!]) { s.speed = 0; s.sailLevel = 0; strike(w, s, 1, 'hopeless', 1); }
    const r = (approachDeg * Math.PI) / 180;
    me!.x = OX+Math.cos(r) * 600; me!.y = OY+Math.sin(r) * 600; me!.speed = 4; me!.sailLevel = 1; me!.headingRad = r + Math.PI;
    w.bots = [newBot(1, 2, w)]; w.bots[0]!.mode = 'board';
    let ok = -1; let minGap = 1e9;
    for (let t = 0; t < 30 * 600; t++) {
      for (const s of w.ships) if (s.struck) { s.hull = 100; s.sunk = false; s.struck.aloneSeconds = 0; s.struck.seconds = 0; }
      for (const c of thinkBots(w, [])) applyCommand(w, c);
      stepWorld(w, 1 / 30, undefined, []);
      for (const s of [a!, b!]) { s.hull = 100; s.sunk = false; }
      const pa = SHIP_CLASSES[me!.shipClass]!; const pb = SHIP_CLASSES[a!.shipClass]!;
      minGap = Math.min(minGap, hullGap(me!, pa, a!, pb));
      if (w.boardings?.length) { ok = t / 30; break; }
    }
    expect(ok).toBeGreaterThan(0);
    expect(ok).toBeLessThan(400);
    expect(minGap).toBeGreaterThanOrEqual(0);
  });
}
