import Phaser from 'phaser';
import artJson from '../data/shipArt.json';
import { sideAngleRad } from '../sim/guns';
import { ballSpinTurnsPerSecond, ballTexture } from '../view/ballLook';
import { flotsamCount } from '../view/cargoLook';
import { SHIP_CLASSES } from '../sim/data';
import type { Ball, ShipState, SimEvent, WindNow } from '../sim/types';

/** Screen pixels up per metre of height: the same number the ship pictures were drawn with. */
const HEIGHT_SCALE = artJson.heightScale;

const SPLASH_SECONDS = 0.7;
const FLASH_SECONDS = 0.28; // M3b 3e (your test 29 Nov: no flashes, only smoke): longer, bigger, additive and above the smoke

const SMOKE_SECONDS = 7; // M3 step 8: black powder: thick white smoke that hangs (was 3.6 s)
const SMOKE_PUFFS = 3; // per gun (was 2)
const SMOKE_GROW = 3.5; // it spreads to 4.5 times its first size (was 3)
const MUZZLE_SECONDS = 0.3; // the tongue of fire out of the gun port
const SMOKE_DRIFT = 8; // m/s at full wind strength
const SMOKE_BLAST = 3; // m/s: the puff first leaves the gun port outward
const SMOKE_OUT = 4; // metres outside the hull where it starts
const BUBBLES = 10; // small splashes around a sinking ship
const FLOTSAM_SECONDS = 60; // M4-3: barrels and crates of jettisoned cargo float this long

/** A short effect: placed in game metres (so it stays put when the zoom changes), it may drift. */
interface Fading {
  image: Phaser.GameObjects.Image;
  x: number; // metres
  y: number;
  vx: number; // metres per second
  vy: number;
  age: number; // seconds; below 0 = waiting to start
  life: number;
  grow: number; // how much bigger it gets over its life
  alpha: number; // starting alpha
}

/**
 * Draws cannonballs with the "3D feel" (plan, confirmed decisions):
 * the shadow sits on the water at (x, y), the ball is drawn higher up the screen by its height z.
 * Also plays splashes and muzzle flashes from the simulation's events.
 */
export class Cannonballs {
  private readonly scene: Phaser.Scene;
  private readonly balls = new Map<number, { ball: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image }>();
  private readonly fading: Fading[] = [];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.makeTextures();
  }

  /**
   * Start the effects of the simulation's events. x, y in metres; s = screen pixels per metre.
   *   gunFired  a flash, then two puffs of gun smoke that drift downwind and fade
   *   splash    a ring of water
   *   hit       brown splinters (hull) or a white puff of torn canvas (rigging), raised by the height of the hit
   *   sunk      a big ring and bubbles for two seconds
   * Random numbers here only change the picture, never the game, so Math.random is fine.
   */
  play(events: readonly SimEvent[], s: number, wind: WindNow, headingOf: (shipId: number) => number | undefined): void {
    const downwind = wind.fromRad + Math.PI;
    const drift = SMOKE_DRIFT * wind.strength;
    for (const e of events) {
      if (e.type === 'splash') this.addFading('splash', e.x, e.y, s, SPLASH_SECONDS, 2.5);
      // M3 step 7b: a ball that struck a hill or a cliff throws up dust and earth.
      if (e.type === 'landHit') this.addFading('dust', e.x, e.y - e.z * HEIGHT_SCALE, s, SPLASH_SECONDS * 1.5, 2);
      if (e.type === 'gunFired') {
        // The smoke leaves the gun port outward (a blast), then the wind carries it away.
        const heading = headingOf(e.shipId);
        const out = heading === undefined ? downwind : sideAngleRad(heading, e.side);
        // M3 step 8: a flash in the gun port and a tongue of fire out of it.
        this.addFading('flash', e.x, e.y, s, FLASH_SECONDS, 0.6);
        this.addFading('muzzle', e.x + Math.cos(out) * 6, e.y + Math.sin(out) * 6, s, MUZZLE_SECONDS, 0.25, { rotation: out });
        for (let i = 0; i < SMOKE_PUFFS; i++) {
          const jitter = (Math.random() - 0.5) * 0.8;
          const speed = drift * (0.7 + Math.random() * 0.6);
          const blast = SMOKE_BLAST * (0.6 + Math.random() * 0.8);
          this.addFading(
            'smoke',
            e.x + Math.cos(out) * SMOKE_OUT + (Math.random() - 0.5) * 3,
            e.y + Math.sin(out) * SMOKE_OUT - 2 + (Math.random() - 0.5) * 3,
            s,
            SMOKE_SECONDS * (0.8 + Math.random() * 0.4),
            SMOKE_GROW,
            {
              vx: Math.cos(downwind + jitter) * speed + Math.cos(out) * blast,
              vy: Math.sin(downwind + jitter) * speed + Math.sin(out) * blast - 0.6, // and it rises a little (up the screen)
              alpha: 0.6,
              delay: i * 0.05,
            },
          );
        }
      }
      if (e.type === 'shoreFired' || e.type === 'villageFired') {
        // A shore gun (a port's or a village's): a bigger flash and smoke that the wind takes.
        this.addFading('flash', e.x, e.y, s, FLASH_SECONDS * 1.5, 1.2);
        for (let i = 0; i < 3; i++) {
          const jitter = (Math.random() - 0.5) * 0.8;
          const speed = drift * (0.7 + Math.random() * 0.6);
          this.addFading('smoke', e.x + (Math.random() - 0.5) * 4, e.y - 3 + (Math.random() - 0.5) * 4, s, SMOKE_SECONDS * (0.9 + Math.random() * 0.5), SMOKE_GROW, {
            vx: Math.cos(downwind + jitter) * speed,
            vy: Math.sin(downwind + jitter) * speed - 0.6,
            alpha: 0.5,
            delay: i * 0.06,
          });
        }
      }
      // M4-3: cargo over the side: barrels and crates bob behind the trader and drift slowly downwind for a minute.
      if (e.type === 'jettison') {
        const n = flotsamCount(e.cargo);
        const back = (headingOf(e.shipId) ?? 0) + Math.PI;
        for (let k = 0; k < n; k++) {
          const along = 8 + Math.random() * 30;
          const side = (Math.random() - 0.5) * 16;
          const x = e.x + Math.cos(back) * along - Math.sin(back) * side;
          const y = e.y + Math.sin(back) * along + Math.cos(back) * side;
          this.addFading(k % 4 === 0 ? 'crate' : k % 4 === 2 ? (k % 8 === 2 ? 'crate-red' : 'crate-blue') : 'barrel', x, y, s, FLOTSAM_SECONDS, 1, {
            vx: Math.cos(downwind) * 0.4 * wind.strength,
            vy: Math.sin(downwind) * 0.4 * wind.strength,
            delay: k * 0.15,
          });
        }
      }
      if (e.type === 'hit') this.addFading(e.zone === 'hull' ? 'splinters' : 'canvas', e.x, e.y - e.z * HEIGHT_SCALE, s, 0.6, 2);
      if (e.type === 'sunk') {
        this.addFading('splash', e.x, e.y, s, 2.5, 8);
        for (let i = 0; i < BUBBLES; i++) {
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * 12;
          this.addFading('splash', e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, s, 0.6, 1.2, { delay: 0.2 + Math.random() * 2, alpha: 0.7 });
        }
      }
    }
  }

  /**
   * Draw the balls in flight. `ahead` = seconds since the last simulation step:
   * the ball is drawn a little further along its path, so it moves smoothly between steps.
   */
  update(balls: readonly Ball[], ahead: number, s: number, dt: number): void {
    const alive = new Set<number>();
    for (const b of balls) {
      alive.add(b.id);
      let pair = this.balls.get(b.id);
      if (!pair) {
        pair = {
          shadow: this.scene.add.image(0, 0, 'ball-shadow').setDepth(1.5).setAlpha(0.35),
          ball: this.scene.add.image(0, 0, ballTexture(b.ammo)).setDepth(4),
        };
        this.balls.set(b.id, pair);
      }
      const x = b.x + b.vx * ahead;
      const y = b.y + b.vy * ahead;
      const z = Math.max(0, b.z + b.vz * ahead);
      pair.shadow.setPosition(x * s, y * s).setScale(Math.max(1, s));
      pair.ball.setPosition(x * s, (y - z * HEIGHT_SCALE) * s).setScale(Math.max(1, s));
      const spin = ballSpinTurnsPerSecond(b.ammo);
      if (spin > 0) pair.ball.setRotation(2 * Math.PI * spin * (b.ageSeconds + ahead));
    }
    for (const [id, pair] of this.balls) {
      if (alive.has(id)) continue;
      pair.ball.destroy();
      pair.shadow.destroy();
      this.balls.delete(id);
    }

    for (const f of this.fading) {
      f.age += dt;
      if (f.age < 0) continue; // not started yet
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      const t = Math.min(1, f.age / f.life);
      f.image
        .setVisible(true)
        .setPosition(f.x * s, f.y * s)
        .setAlpha(f.alpha * (1 - t))
        .setScale(Math.max(1, s) * (1 + f.grow * t));
    }
    for (let i = this.fading.length - 1; i >= 0; i--) {
      const f = this.fading[i]!;
      if (f.age >= f.life) {
        f.image.destroy();
        this.fading.splice(i, 1);
      }
    }
  }

  /** ST-2: ships on fire: flames on the deck and dark smoke that the wind takes. More of both for a bigger fire. */
  burn(ships: readonly ShipState[], s: number, wind: { fromRad: number; strength: number }, dt: number): void {
    const downwind = wind.fromRad + Math.PI;
    for (const ship of ships) {
      const fire = ship.wounds?.fire ?? 0;
      const length = SHIP_CLASSES[ship.shipClass]?.length ?? 30;
      if (fire <= 0 || Math.random() > dt * (8 + 16 * fire)) continue;
      const along = (Math.random() - 0.5) * length * 0.6;
      const x = ship.x + Math.cos(ship.headingRad) * along;
      const y = ship.y + Math.sin(ship.headingRad) * along;
      this.addFading('flame', x, y - 2, s, 0.5 + Math.random() * 0.4, 0.4, { vx: Math.cos(downwind) * 2, vy: Math.sin(downwind) * 2 - 4, alpha: 0.95 });
      if (Math.random() < 0.45) this.addFading('soot', x, y - 5, s, 2.2 + Math.random(), 1.8, { vx: Math.cos(downwind) * (3 + 5 * wind.strength), vy: Math.sin(downwind) * (3 + 5 * wind.strength) - 1, alpha: 0.55, delay: 0.15 });
    }
  }

  private addFading(
    key: string,
    x: number,
    y: number,
    s: number,
    life: number,
    grow: number,
    more: { vx?: number; vy?: number; alpha?: number; delay?: number; rotation?: number } = {},
  ): void {
    const delay = more.delay ?? 0;
    const image = this.scene.add.image(x * s, y * s, key).setDepth(key === 'smoke' || key === 'soot' ? 3.5 : key === 'flame' ? 3.6 : key === 'flash' || key === 'muzzle' ? 4 : key === 'barrel' || key.startsWith('crate') ? 1 : 3).setScale(Math.max(1, s)).setVisible(delay <= 0).setRotation(more.rotation ?? 0);
    if (key === 'flash' || key === 'muzzle') image.setBlendMode(Phaser.BlendModes.ADD); // fire adds light to the sea
    this.fading.push({ image, x, y, vx: more.vx ?? 0, vy: more.vy ?? 0, age: -delay, life, grow, alpha: more.alpha ?? 1 });
  }

  private makeTextures(): void {
    if (this.scene.textures.exists('ball')) return;
    const g = this.scene.make.graphics(new Phaser.Math.Vector2(0, 0), false);
    g.fillStyle(0x1a1a1a, 1);
    g.fillRect(0, 0, 3, 3);
    g.generateTexture('ball', 3, 3);
    g.clear();
    // ST-2: a tongue of flame (5 x 7) and a puff of soot (7 x 7).
    g.fillStyle(0xe0402a, 1).fillRect(2, 0, 1, 2).fillRect(1, 2, 3, 2).fillRect(0, 4, 5, 3);
    g.fillStyle(0xff9a2e, 1).fillRect(2, 2, 1, 2).fillRect(1, 4, 3, 3);
    g.fillStyle(0xffe066, 1).fillRect(2, 4, 1, 3);
    g.generateTexture('flame', 5, 7);
    g.clear();
    g.fillStyle(0x2b2724, 1).fillRect(2, 0, 3, 7).fillRect(0, 2, 7, 3).fillRect(1, 1, 5, 5);
    g.generateTexture('soot', 7, 7);
    g.clear();
    // Chain shot: two brown half-balls joined by a chain (5 x 3), it tumbles in flight.
    g.fillStyle(0x8a5226, 1);
    g.fillRect(0, 0, 2, 3);
    g.fillRect(3, 0, 2, 3);
    g.fillStyle(0x3a2412, 1);
    g.fillRect(2, 1, 1, 1);
    g.generateTexture('ball-chain', 5, 3);
    g.clear();
    // Grape shot: a small red-and-black ball (2 x 2).
    g.fillStyle(0xd23a2a, 1);
    g.fillRect(0, 0, 2, 2);
    g.fillStyle(0x1a1a1a, 1);
    g.fillRect(1, 1, 1, 1);
    g.generateTexture('ball-grape', 2, 2);
    g.clear();
    g.fillStyle(0x000000, 1);
    g.fillRect(0, 0, 3, 2);
    g.generateTexture('ball-shadow', 3, 2);
    g.clear();
    // LS-5c (your wish 18 Dec: bigger and more colourful): flotsam of jettisoned cargo. A barrel 5 x 7 with bright hoops, three crates 7 x 7
    // (ochre, red, blue) with dark corners, planks and a pale cross, so they show on the green sea from a good way off.
    g.fillStyle(0x2a1a0c, 1).fillRect(0, 1, 5, 6).fillRect(1, 0, 3, 1);
    g.fillStyle(0xa8642c, 1).fillRect(1, 1, 3, 6);
    g.fillStyle(0xe8c070, 1).fillRect(2, 1, 1, 6);
    g.fillStyle(0xd8d0c0, 1).fillRect(0, 2, 5, 1).fillRect(0, 5, 5, 1);
    g.generateTexture('barrel', 5, 7);
    g.clear();
    const crate = (key: string, body: number, edge: number): void => {
      g.clear();
      g.fillStyle(0x24160a, 1).fillRect(0, 0, 7, 7);
      g.fillStyle(body, 1).fillRect(1, 1, 5, 5);
      g.fillStyle(edge, 1).fillRect(1, 1, 5, 1).fillRect(1, 3, 5, 1).fillRect(3, 1, 1, 5);
      g.fillStyle(0xf4ecd0, 1).fillRect(1, 1, 1, 1);
      g.generateTexture(key, 7, 7);
    };
    crate('crate', 0xc8883c, 0x8a5a26);
    crate('crate-red', 0xc03a2c, 0x7a1e16);
    crate('crate-blue', 0x3a78c0, 0x1e4678);
    g.clear();
    // M4-7 (your note 3 Dec: "I did not see the boats"): a bigger lifeboat (16 x 8), pointed at both ends, with oars and men.
    g.fillStyle(0x2a180a, 1);
    g.fillRect(2, 2, 12, 4); // the hull
    g.fillRect(1, 3, 1, 2).fillRect(14, 3, 1, 2); // the pointed ends
    g.fillStyle(0xc89a54, 1).fillRect(3, 3, 10, 2); // the planks inside
    g.fillStyle(0xf0d9a0, 1).fillRect(5, 3, 1, 2).fillRect(9, 3, 1, 2); // thwarts
    g.fillStyle(0xe8e0d0, 1).fillRect(4, 3, 1, 1).fillRect(7, 4, 1, 1).fillRect(11, 3, 1, 1); // heads of the men
    g.fillStyle(0x6a4a24, 1).fillRect(4, 0, 1, 2).fillRect(4, 6, 1, 2).fillRect(10, 0, 1, 2).fillRect(10, 6, 1, 2); // oars
    g.generateTexture('boat', 16, 8);
    g.clear();
    g.lineStyle(1, 0xffffff, 1);
    g.strokeCircle(4, 4, 3);
    g.fillStyle(0xffffff, 0.6);
    g.fillRect(3, 3, 3, 3);
    g.generateTexture('splash', 9, 9);
    g.clear();
    g.fillStyle(0x6b3f1d, 1);
    for (const [x, y] of [[0, 2], [3, 0], [6, 3], [2, 6], [5, 6], [3, 3]]) g.fillRect(x!, y!, 2, 2);
    g.generateTexture('splinters', 8, 8);
    g.clear();
    g.fillStyle(0x9a7b52, 1);
    g.fillCircle(4, 4, 3);
    g.fillStyle(0x5e4426, 1);
    for (const [x, y] of [[1, 1], [6, 2], [2, 6], [6, 6]]) g.fillRect(x!, y!, 1, 1);
    g.generateTexture('dust', 8, 8);
    g.clear();
    g.fillStyle(0xf5f0e0, 1);
    g.fillCircle(4, 4, 3);
    g.fillStyle(0xffffff, 1);
    g.fillRect(1, 1, 2, 2);
    g.generateTexture('canvas', 8, 8);
    g.clear();
    // The flash: a glow (orange edge, yellow, white heart), 19 px.
    g.fillStyle(0xff8a1f, 0.55);
    g.fillCircle(9, 9, 9);
    g.fillStyle(0xffc23a, 0.8);
    g.fillCircle(9, 9, 6);
    g.fillStyle(0xfff6c8, 1);
    g.fillCircle(9, 9, 3);
    g.generateTexture('flash', 19, 19);
    g.clear();
    // M3 step 8: the tongue of fire out of a gun port (points east; turned to the side that fired), 22 x 11.
    g.fillStyle(0xff6a10, 1);
    g.fillTriangle(0, 1, 0, 10, 22, 5.5);
    g.fillStyle(0xffc030, 1);
    g.fillTriangle(0, 2.5, 0, 8.5, 16, 5.5);
    g.fillStyle(0xfffbe0, 1);
    g.fillTriangle(0, 4, 0, 7, 8, 5.5);
    g.generateTexture('muzzle', 22, 11);
    g.clear();
    // Gun smoke: a soft grey puff (a darker edge, a lighter middle).
    g.fillStyle(0xbfc3c7, 1);
    g.fillCircle(7, 7, 7);
    g.fillStyle(0xdfe2e4, 1);
    g.fillCircle(6, 6, 5);
    g.fillStyle(0xf2f3f4, 1);
    g.fillCircle(5, 5, 2);
    g.generateTexture('smoke', 15, 15);
    g.destroy();
  }
}
