import Phaser from 'phaser';
import mapPicture from '../data/mapPicture.json';
import { dayClockS, DAYLIGHT, lampsOf, lanternCount, lanternsLit, lightNow, phaseAt } from '../sim/daylight';
import { PORTS } from '../sim/port';
import { SHIP_CLASSES } from '../sim/data';
import type { ShipState, World } from '../sim/types';
import { lanternAt } from '../view/lighthouse';
import type { Lighthouse } from '../view/lighthouse';
import { lanternSpots, nightShade, skyDial } from '../view/night';

interface Light {
  x: number;
  y: number;
  phase: number;
}

const LIGHTHOUSES: readonly Lighthouse[] = (mapPicture as { lighthouses?: Lighthouse[] }).lighthouses ?? [];

/** LS-3b: the harbour light of each port town stands on its tower (the fort); `port` is the index in PORTS. */
function harbourLamps(): { x: number; y: number; port: number }[] {
  const out: { x: number; y: number; port: number }[] = [];
  for (const t of mapPicture.towns as { port?: string; tower?: { x: number; y: number } }[]) {
    if (!t.port || !t.tower) continue;
    const port = PORTS.findIndex((p) => p.name === t.port);
    if (port >= 0) out.push({ x: t.tower.x, y: t.tower.y - 6, port });
  }
  return out;
}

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
  private readonly harbour = harbourLamps();
  private clock = 0;

  constructor(scene: Phaser.Scene, onIcon: () => void) {
    this.veil = scene.add.rectangle(0, 0, 10, 10, 0x0a1838, 1).setScrollFactor(0).setDepth(45).setData('world', true).setVisible(false);
    this.glow = scene.add.graphics().setDepth(46);
    this.icon = scene.add.graphics().setScrollFactor(0).setDepth(104);
    this.hit = scene.add.zone(0, 0, 26, 26).setOrigin(0, 0).setScrollFactor(0).setDepth(104).setInteractive();
    this.hit.on('pointerdown', () => onIcon());
  }

  /**
   * `ships` with `seen(i)`: the ships the watcher may see (any level); `me`: your ship (its lanterns on the icon);
   * `view`: the centre of the view (metres) and half its size (metres), to draw only the lights on the screen.
   */
  update(world: World, ships: readonly ShipState[], seen: (i: number) => boolean, me: ShipState | undefined, s: number, dt: number, screen: { w: number; h: number }, view: { x: number; y: number; half: number }, iconAt: { x: number; y: number } | null): void {
    this.clock += dt;
    const light = lightNow(world);
    const shade = nightShade(light);
    // HC-5b (your wish 21 Dec): without your lanterns the night is darker round you (the sight is shorter in the sim too, sim/daylight.ts)
    const dark = me && !me.sunk && !lanternsLit(me) ? Math.min(0.8, shade * 1.35) : shade;
    const g = this.glow.clear();
    const diag = Math.hypot(screen.w, screen.h);
    this.veil.setPosition(screen.w / 2, screen.h / 2).setSize(diag, diag).setOrigin(0.5).setFillStyle(0x0a1838, dark).setVisible(dark > 0.01);
    if (shade > 0.05) {
      const k = Math.max(1, s);
      const near = (x: number, y: number): boolean => Math.abs(x - view.x) < view.half && Math.abs(y - view.y) < view.half;
      // lanterns: a warm glow at each lantern of every lit ship the watcher sees (LS-3b: 2 on a small ship, 3 on a middle one, 4 on a big one)
      ships.forEach((ship, i) => {
        if (!seen(i) || !lanternsLit(ship) || !near(ship.x, ship.y)) return;
        const params = SHIP_CLASSES[ship.shipClass];
        const len = (params?.length ?? 36) / 2;
        const beam = (params?.beam ?? 9) / 2;
        const cx = Math.cos(ship.headingRad);
        const cy = Math.sin(ship.headingRad);
        const flick = 0.85 + 0.15 * Math.sin(this.clock * 9 + ship.id);
        const poolM = Math.max(30, (params?.length ?? 36) * 0.95); // the light of a lamp reaches about a hull length round it
        for (const spot of lanternSpots(lanternCount(ship.shipClass))) {
          // LS-8: the lamp hangs on a short pole outside the hull (the bow and stern lamps past the tips, the side lamps past the rails)
          const f = spot.side === 0 ? spot.f * 1.18 : spot.f * 1.05;
          const sd = spot.side * 1.45;
          const x = (ship.x + cx * len * f - cy * beam * sd) * s;
          const y = (ship.y + cy * len * f + cx * beam * sd) * s;
          // a pool of warm light on the sea (and the hulls) round the lamp: only the bow and stern lamps throw a big one
          if (Math.abs(spot.f) >= 0.5) {
            g.setBlendMode(Phaser.BlendModes.ADD);
            for (const r of [1, 0.78, 0.58, 0.4, 0.24]) {
              g.fillStyle(0xff9a40, 0.05 * shade * flick);
              g.fillCircle(x, y, poolM * r * s);
            }
            g.setBlendMode(Phaser.BlendModes.NORMAL);
          }
          g.fillStyle(0xffa030, 0.26 * shade * flick * 1.7);
          g.fillCircle(x, y, 10 * k);
          g.fillStyle(0xffc860, 0.5 * shade * flick * 1.7);
          g.fillCircle(x, y, 4.5 * k);
          g.fillStyle(0xfff0b0, Math.min(1, 1.6 * shade));
          g.fillCircle(x, y, 1.8 * k);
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
      // LS-3b (your wish 18 Dec): the lamps burn by themselves in the evening and at night (world.lamps, sim/daylight.ts): a lighthouse
      // shines from the top of its tower with a beam that turns; a harbour light on the fort tower of a big or well-off port.
      const lamps = lampsOf(world);
      LIGHTHOUSES.forEach((lh, i) => {
        const level = lamps.houses[i] ?? 0;
        if (level <= 0 || Math.abs(lh.x - view.x) > view.half + 700 || Math.abs(lh.y - view.y) > view.half + 700 + lh.heightM) return;
        const top = lanternAt(lh);
        const a = this.clock * 0.9;
        const x = top.x * s;
        const y = top.y * s;
        const r = DAYLIGHT.lighthouseLightM * s;
        g.fillStyle(0xfff2b0, 0.14 * shade);
        g.slice(x, y, r, a - 0.12, a + 0.12, false);
        g.fillPath();
        g.fillStyle(0xfff2b0, 0.1 * shade);
        g.slice(x, y, r, a + Math.PI - 0.12, a + Math.PI + 0.12, false);
        g.fillPath();
        g.fillStyle(0xffe08a, 0.3 * shade);
        g.fillCircle(x, y, 12 * k);
        g.fillStyle(0xffffff, 0.95 * shade);
        g.fillCircle(x, y, 3 * k);
      });
      for (const h of this.harbour) {
        const level = lamps.ports[h.port] ?? 0;
        if (level <= 0 || !near(h.x, h.y)) continue;
        const x = h.x * s;
        const y = h.y * s;
        const flick = 0.9 + 0.1 * Math.sin(this.clock * 3 + h.port);
        g.fillStyle(0xffd070, 0.22 * shade * level * flick);
        g.fillCircle(x, y, 22 * k);
        g.fillStyle(0xffe49a, 0.5 * shade * level * flick);
        g.fillCircle(x, y, 8 * k);
        g.fillStyle(0xffffff, Math.min(1, 1.3 * shade * level));
        g.fillCircle(x, y, 2.2 * k);
      }
    }
    if (iconAt) this.drawIcon(world, iconAt);
    else {
      this.icon.clear(); // MOB-1: a touch screen has no sky dial: the night itself shows the hour
      this.hit.setVisible(false);
    }
  }

  /**
   * LS-3b: the sky dial (a day-night clock of 26 px): the upper half is the day (morning gold, day sky, evening red, from the left over
   * the top to the right), the lower half the night with stars; the sun (by day) or the moon (at night) travels round it. A tap says the
   * time. (The lantern has its own button now.)
   */
  private drawIcon(world: World, at: { x: number; y: number }): void {
    const g = this.icon.clear();
    const show = !!world.daylight;
    this.hit.setPosition(at.x, at.y).setVisible(show);
    if (!show) return;
    const clockS = dayClockS(world);
    const dial = skyDial(clockS);
    const phase = phaseAt(clockS);
    const x = at.x + 13;
    const y = at.y + 13;
    const R = 12;
    g.fillStyle(0x0b1628, 0.85);
    g.fillCircle(x, y, R + 1);
    const wedge = (from: number, to: number, colour: number): void => {
      g.fillStyle(colour, 1);
      g.slice(x, y, R - 1, from, to, false);
      g.fillPath();
    };
    wedge(dial.edges.morning, dial.edges.day, 0xe89a4a);
    wedge(dial.edges.day, dial.edges.evening, 0x5aa8e0);
    wedge(dial.edges.evening, dial.edges.night, 0xd2573e);
    wedge(0, Math.PI, 0x16264a);
    g.fillStyle(0xdfe8f5, 1);
    for (const [sx, sy] of [[-5, 5], [2, 7], [6, 4], [-1, 3]] as const) g.fillRect(x + sx, y + sy, 1, 1); // stars
    g.lineStyle(1, 0xf4efe2, 0.9);
    g.lineBetween(x - R + 1, y, x + R - 1, y); // the horizon
    g.lineStyle(1, 0xf4efe2, 1);
    g.strokeCircle(x, y, R);
    const mx = x + Math.cos(dial.angle) * (R - 4.5);
    const my = y + Math.sin(dial.angle) * (R - 4.5);
    if (phase === 'night') {
      g.fillStyle(0xf4f7ff, 1);
      g.fillCircle(mx, my, 3.2);
      g.fillStyle(0x16264a, 1);
      g.fillCircle(mx + 1.4, my - 1, 2.6);
    } else {
      g.fillStyle(0xfff1a0, 0.5);
      g.fillCircle(mx, my, 4.4);
      g.fillStyle(0xffd23a, 1);
      g.fillCircle(mx, my, 2.8);
    }
  }
}
