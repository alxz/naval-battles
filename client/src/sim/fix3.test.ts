// FIX-3 (log of 1 Jan 2027, the old F1 of 10 Dec): a sound ship with few men near a port fled, "sailed to port", chased and fled again every few seconds.
import { describe, expect, it } from 'vitest';
import { newBot, thinkBots } from './bot';
import { applyCommand } from './commands';
import { ISLANDS, SHIP_CLASSES } from './data';
import { PORTS } from './port';
import { stepWorld } from './step';
import { STEP_SECONDS } from './time';
import { createWorld } from './world';

/** A sloop with 44% of her men and a frigate beside her, near a port. Her modes in two minutes, one for each change. */
function modes(hullShare: number, seed = 5): string[] {
  const w = createWorld(seed, 2);
  const [her, foe] = w.ships as [(typeof w.ships)[number], (typeof w.ships)[number]];
  const port = PORTS[0]!;
  const sloop = SHIP_CLASSES['sloop']!;
  Object.assign(her, { shipClass: 'sloop', x: port.x + 900, y: port.y - 500, hull: sloop.hullPoints * hullShare, crew: Math.round(sloop.crew * 0.44), team: 1, speed: 5 });
  Object.assign(foe, { shipClass: 'frigate', hull: SHIP_CLASSES['frigate']!.hullPoints, x: her.x + 300, y: her.y, team: 2, speed: 0 });
  const bot = newBot(her.id, foe.id, w);
  bot.personality.courage = 0.9;
  w.bots = [bot];
  const out: string[] = [bot.mode];
  for (let i = 0; i < 120 / STEP_SECONDS; i++) {
    w.events = [];
    foe.x = her.x + 300; // the frigate stays upon her
    foe.y = her.y;
    for (const c of thinkBots(w, ISLANDS)) applyCommand(w, c);
    stepWorld(w, STEP_SECONDS, { speedScale: 1, windDrift: false }, ISLANDS);
    if (bot.mode !== out[out.length - 1]) out.push(bot.mode);
  }
  return out;
}

describe('FIX-3: a sound ship with few men runs, and goes on running', () => {
  it('one that a port cannot better does not flip between port, chase and flight', () => {
    for (const seed of [5, 6, 7]) {
      const m = modes(0.9, seed);
      expect(m, `${seed}`).toContain('flee');
      expect(m).not.toContain('port');
      expect(m.length, m.join(' ')).toBeLessThanOrEqual(5);
    }
  });

  it('a hurt one still makes for the port', () => {
    expect(modes(0.4)).toContain('port');
  });
});
