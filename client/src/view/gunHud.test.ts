import { describe, expect, it } from 'vitest';
import { createWorld } from '../sim/world';
import { SHIP_CLASSES } from '../sim/data';
import { gunsLoading, newGunHud, restMix, stepGunHud, type GunHudConfig } from './gunHud';

const CFG: GunHudConfig = { hideAfterSeconds: 4, fadeSeconds: 0.4, restAmmoAlpha: 0.55, restStripAlpha: 0.35 };

describe('gunHud (GH-1)', () => {
  it('stays hidden with no reason, shows at once with one, and fades 4 s after the last reason', () => {
    const st = newGunHud();
    expect(stepGunHud(st, { nowS: 0, seconds: 0.1, busy: false, blocked: false }, CFG)).toBe(0);
    let a = 0;
    for (let i = 0; i < 5; i++) a = stepGunHud(st, { nowS: 1 + i * 0.1, seconds: 0.1, busy: true, blocked: false }, CFG);
    expect(a).toBe(1); // 0.4 s fade in
    // the reason ends at t = 1.4: still shown at 5.3, gone by 5.4 + 0.4
    expect(stepGunHud(st, { nowS: 5.3, seconds: 0.1, busy: false, blocked: false }, CFG)).toBe(1);
    expect(stepGunHud(st, { nowS: 5.5, seconds: 0.1, busy: false, blocked: false }, CFG)).toBeLessThan(1);
    let last = 1;
    for (let t = 5.6; t < 6.2; t += 0.1) last = stepGunHud(st, { nowS: t, seconds: 0.1, busy: false, blocked: false }, CFG);
    expect(last).toBe(0);
  });

  it('a blocked state (port water, a window) hides it and a new reason does not wake it', () => {
    const st = newGunHud();
    stepGunHud(st, { nowS: 0, seconds: 1, busy: true, blocked: false }, CFG);
    expect(stepGunHud(st, { nowS: 0.1, seconds: 1, busy: true, blocked: true }, CFG)).toBe(0);
  });

  it('a gun with no gunner never counts as loading', () => {
    const ship = createWorld(1).ships[0]!;
    const params = SHIP_CLASSES[ship.shipClass]!;
    expect(gunsLoading(ship, params)).toBe(false);
    ship.gunReload = { port: [3, 0, 0, 0], starboard: [0, 0, 0, 0], bow: [], stern: [] };
    expect(gunsLoading(ship, params)).toBe(true);
    // no crew at all: nobody loads, nothing to wait for
    ship.crew = 0;
    expect(gunsLoading(ship, params)).toBe(false);
  });

  it('restMix is the quiet alpha at 0 and solid at 1', () => {
    expect(restMix(0.55, 0)).toBe(0.55);
    expect(restMix(0.55, 1)).toBe(1);
    expect(restMix(0.35, 2)).toBe(1);
  });
});
