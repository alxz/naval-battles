import Phaser from 'phaser';
import mapPicture from '../data/mapPicture.json';
import { dayClockS, DAYLIGHT, lanternsLit, lightNow, phaseAt } from '../sim/daylight';
import { SHIP_CLASSES } from '../sim/data';
import type { ShipState, World } from '../sim/types';
import { nightShade } from '../view/night';

interface Light {
  x: number;
  y: number;
  phase: number;
}

const LIGHTHOUSES = (mapPicture as { lighthouses?: { x: number; y: number }[] }).lighthouses ?? [];

/** Lit windows: about every third house of every town and village (fixed by its place), and a fire at each fort. */
function townLights(): Light[] {
  const out: Light[] = [];
  for (const t of mapPicture.towns as { houses?: (number | string)[][]; tower?: { x: number; y: number } }[]) {
    for (const h of t.houses ?? []) {
      const x = Number(h[0]);
      const y = Number(h[1]);
      const hash = (Math.imul(Math.round(x) * 73856093 ^ Math.round(y) * 19349663, 0x9e3779b1) >>> 0) / 4294967296;
      if (hash < 0.4) out.push({ x, y, phase: hash * 40 });
    }
    if (t.tower) out.push({ x: t.tower.x, y: t.tower.y, phase: 3 });
  }
  return out;
}

/**
 * LS-2 (D110): the night on the screen. A dark blue veil over the sea (its strength from view/night.ts nightShade), lit
 * lanterns of the ships the watcher knows (a warm glow at bow and stern), lit windows in the towns, the turning beam of the
 * lighthouses, and a small sun / moon at the top: at night a tap on it lights or puts out your lanterns (key K).
 * The rules of the night (who sees whom) are in sim/daylight.ts; this is the picture only.
 */
export class NightView {
  private readonly veil: Phaser.GameObjects.Rectangle;
  private readonly glow: Phaser.GameObjects.Graphics;
  private readonly icon: Phaser.GameObjects.Graphics;
  private readonly hit: Phaser.GameObjects.Zone;
  private readonly lights = townLights();
  private clock = 0;

  constructor(scene: Phaser.Scene, onIcon: () => void) {
    this.veil = scene.add.rectangle(0, 0, 10, 10, 0x0a1838, 1).setScrollFactor(0).setDepth(45).setData('world', true).setVisible(false);
    this.glow = scene.add.graphics().setDepth(46);
    this.icon = scene.add.graphics().setScrollFactor(0).setDepth(104);
    this.hit = scene.add.zone(0, 0, 22, 22).setOrigin(0, 0).setScrollFactor(0).setDepth(104).setInteractive();
    this.hit.on('pointerdown', () => onIcon());
  }

  /**
   * `ships` with `seen(i)`: the ships the watcher may see (any level); `me`: your ship (its lanterns on the icon);
   * `view`: the centre of the view (metres) and half its size (metres), to draw only the lights on the screen.
   */
  update(world: World, ships: readonly ShipState[], seen: (i: number) => boolean, me: ShipState | undefined, s: number, dt: number, screen: { w: number; h: number }, view: { x: number; y: number; half: number }, iconAt: { x: number; y: number }): void {
    this.clock += dt;
    const light = lightNow(world);
    const shade = nightShade(light);
    const g = this.glow.clear();
    const diag = Math.hypot(screen.w, screen.h);
    this.veil.setPosition(screen.w / 2, screen.h / 2).setSize(diag, diag).setOrigin(0.5).setFillStyle(0x0a1838, shade).setVisible(shade > 0.01);
    if (shade > 0.05) {
      const k = Math.max(1, s);
      const near = (x: number, y: number): boolean => Math.abs(x - view.x) < view.half && Math.abs(y - view.y) < view.half;
      // lanterns: a warm glow at bow and stern of every lit ship the watcher sees
      ships.forEach((ship, i) => {
        if (!seen(i) || !lanternsLit(ship) || !near(ship.x, ship.y)) return;
        const len = (SHIP_CLASSES[ship.shipClass]?.length ?? 36) / 2;
        const cx = Math.cos(ship.headingRad);
        const cy = Math.sin(ship.headingRad);
        const flick = 0.85 + 0.15 * Math.sin(this.clock * 9 + ship.id);
        for (const f of [0.8, -0.85]) {
          const x = (ship.x + cx * len * f) * s;
          const y = (ship.y + cy * len * f) * s;
          g.fillStyle(0xffa030, 0.22 * shade * flick * 1.7);
          g.fillCircle(x, y, 9 * k);
          g.fillStyle(0xffc860, 0.45 * shade * flick * 1.7);
          g.fillCircle(x, y, 4 * k);
          g.fillStyle(0xfff0b0, Math.min(1, 1.6 * shade));
          g.fillCircle(x, y, 1.6 * k);
        }
      });
      // windows of the towns
      for (const l of this.lights) {
        if (!near(l.x, l.y)) continue;
        const on = 0.7 + 0.3 * Math.sin(this.clock * 0.7 + l.phase);
        g.fillStyle(0xffb040, 0.35 * shade * on);
        g.fillCircle(l.x * s, l.y * s, 6 * k);
        g.fillStyle(0xffe6a0, Math.min(1, 1.5 * shade * on));
        g.fillRect(l.x * s - k, l.y * s - k, 2 * k, 2 * k);
      }
      // the lighthouses: a lamp and a beam that turns
      for (const lh of LIGHTHOUSES) {
        if (Math.abs(lh.x - view.x) > view.half + 700 || Math.abs(lh.y - view.y) > view.half + 700) continue;
        const a = this.clock * 0.9;
        const x = lh.x * s;
        const y = lh.y * s;
        const r = DAYLIGHT.lighthouseLightM * s;
        g.fillStyle(0xfff2b0, 0.12 * shade);
        g.slice(x, y, r, a - 0.12, a + 0.12, false);
        g.fillPath();
        g.fillStyle(0xfff2b0, 0.08 * shade);
        g.slice(x, y, r, a + Math.PI - 0.12, a + Math.PI + 0.12, false);
        g.fillPath();
        g.fillStyle(0xffffff, 0.9 * shade);
        g.fillCircle(x, y, 3 * k);
      }
    }
    this.drawIcon(world, me, iconAt);
  }

  /** The sun by day, the moon at night (with your lantern beside it: lit or dark), a half sun at dawn and dusk. */
  private drawIcon(world: World, me: ShipState | undefined, at: { x: number; y: number }): void {
    const g = this.icon.clear();
    const show = !!world.daylight;
    this.hit.setPosition(at.x, at.y).setVisible(show);
    if (!show) return;
    const phase = phaseAt(dayClockS(world));
    const x = at.x + 11;
    const y = at.y + 11;
    g.fillStyle(0x10202e, 0.55);
    g.fillCircle(x, y, 11);
    if (phase === 'day') {
      g.fillStyle(0xffd84a, 1);
      g.fillCircle(x, y, 5);
      g.lineStyle(1, 0xffd84a, 1);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        g.lineBetween(x + Math.cos(a) * 7, y + Math.sin(a) * 7, x + Math.cos(a) * 9, y + Math.sin(a) * 9);
      }
    } else if (phase === 'night') {
      g.fillStyle(0xe8eef8, 1);
      g.fillCircle(x - 1, y, 6);
      g.fillStyle(0x10202e, 1);
      g.fillCircle(x + 2, y - 2, 5);
    } else {
      g.fillStyle(phase === 'morning' ? 0xffb060 : 0xff8a50, 1);
      g.slice(x, y + 2, 6, Math.PI, 0, false);
      g.fillPath();
      g.lineStyle(1, 0x8fb4d8, 1);
      g.lineBetween(x - 9, y + 2, x + 9, y + 2);
    }
    if (me && phase !== 'day') {
      // your lantern: a small lamp at the lower right, lit or dark
      const lit = lanternsLit(me);
      g.fillStyle(lit ? 0xffc040 : 0x3a3a3a, 1);
      g.fillRect(x + 6, y + 4, 4, 5);
      g.lineStyle(1, 0x1b1b1b, 1);
      g.strokeRect(x + 6, y + 4, 4, 5);
      if (!lit) g.lineBetween(x + 4, y + 11, x + 12, y + 2);
    }
  }
}
