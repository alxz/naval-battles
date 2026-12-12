import Phaser from 'phaser';
import type { SimEvent } from '../sim/types';
import { MAX_FIGURES, boatsFor, figuresFor } from '../view/battlePicture';

/**
 * VIL-5: the living picture of a village on the village screen (your note of 12 Dec): the village seen more from above, the attackers'
 * boats (2-4 by the size of the party) rowing in and landing at the water's edge, the defenders behind small barricades with little
 * cannons, volleys with flashes and smoke at every wave, the dead falling, and at the end the winner's flag hoisted over the village.
 * Everything runs by the clock of the scene, apart from the decision clock of the window.
 *
 * Pure art + animation; it knows nothing of the rules: the screen gives it numbers (`sync`) and events (`wave`, `ended`).
 * Coordinates are "picture pixels" (BATTLE_W x BATTLE_H); `place` sets where and how large the picture is on the screen.
 */
export const BATTLE_W = 132;
export const BATTLE_H = 90;
export const STAFF = { x: 99, topY: 11, bottomY: 31 }; // the flag staff on the blockhouse

const EDGE_Y = 60; // the water's edge: the attackers stand here
const LINE_Y = 46; // the defenders' line
interface Actor {
  img: Phaser.GameObjects.Image;
  bx: number;
  by: number;
  alpha: number;
  ang: number;
  on: boolean; // a figure shown (alive)
  homeY: number;
}

export class VillageBattle {
  private readonly scene: Phaser.Scene;
  private readonly depth: number;
  private readonly boats: Actor[] = [];
  private readonly attackers: Actor[] = [];
  private readonly defenders: Actor[] = [];
  private readonly props: Actor[] = []; // barricades and cannons
  private readonly puffs: Actor[] = [];
  private readonly flashes: Actor[] = [];
  private ox = 0;
  private oy = 0;
  private sc = 1;
  private time = 0;
  private boatsN = 2;
  private landed = 0; // 0 = boats at sea .. 1 = at the water's edge (tweened)
  private away = 0; // 0 .. 1: the boats row off after a lost storm
  private shown = false;
  private ownMode = false;
  private lastDefTex = '';
  private nextPuff = 0;
  private nextFlash = 0;
  /** Where the flag stands on the staff: 0 = foot, 1 = top (tweened when a new flag goes up). */
  flagLift = 1;

  constructor(scene: Phaser.Scene, depth: number) {
    this.scene = scene;
    this.depth = depth;
    makeBattleSprites(scene);
    const actor = (tex: string, home = 0): Actor => {
      const img = scene.add.image(0, 0, tex).setOrigin(0.5, 1).setScrollFactor(0).setVisible(false);
      return { img, bx: 0, by: home, alpha: 1, ang: 0, on: false, homeY: home };
    };
    for (let i = 0; i < 4; i++) this.boats.push(actor('vb-boat'));
    for (let i = 0; i < MAX_FIGURES; i++) {
      this.attackers.push(actor('vb-man-b', EDGE_Y));
      this.defenders.push(actor('vb-man-r', LINE_Y));
    }
    for (const x of [30, 62, 90]) this.props.push({ ...actor('vb-barricade', LINE_Y + 3), bx: x });
    for (const x of [14, 118]) this.props.push({ ...actor('vb-cannon', LINE_Y + 4), bx: x });
    for (let i = 0; i < 24; i++) this.puffs.push(actor('vb-puff'));
    for (let i = 0; i < 10; i++) this.flashes.push(actor('vb-flash'));
    this.props.forEach((a) => (a.img.setFlipX(a.bx > 66 && a.img.texture.key === 'vb-cannon')));
  }

  /** The picture's place on the screen (top left, scale); call every frame. */
  place(x: number, y: number, scale: number): void {
    this.ox = x;
    this.oy = y;
    this.sc = scale;
  }

  setVisible(on: boolean): void {
    this.shown = on;
    if (!on) for (const a of this.all()) a.img.setVisible(false);
  }

  private all(): Actor[] {
    return [...this.boats, ...this.attackers, ...this.defenders, ...this.props, ...this.puffs, ...this.flashes];
  }

  /** A new window opens: boats row in from the sea and the men land at the water's edge (a foreign village), or lie moored (your own). */
  reset(own: boolean, men: number, defenders: number): void {
    this.scene.tweens.killTweensOf(this.all());
    this.scene.tweens.killTweensOf(this);
    for (const a of [...this.attackers, ...this.defenders]) {
      a.on = false;
      a.alpha = 1;
      a.ang = 0;
      a.by = a.homeY;
    }
    for (const a of [...this.puffs, ...this.flashes]) a.alpha = 0;
    this.ownMode = own;
    this.boatsN = boatsFor(men);
    this.away = 0;
    this.landed = own ? 1 : 0;
    this.flagLift = 1;
    if (!own) this.scene.tweens.add({ targets: this, landed: 1, duration: 1700, ease: 'Quad.easeOut' });
    this.layoutLines(men, defenders);
  }

  /** Every frame: the numbers (men of the party, defenders) set how many figures stand; the boats bob. */
  sync(seconds: number, men: number, defenders: number, own: boolean): void {
    this.time += seconds;
    if (own !== this.ownMode) {
      this.ownMode = own;
      this.lastDefTex = '';
    }
    this.layoutLines(men, defenders);
    this.render();
  }

  private layoutLines(men: number, defenders: number): void {
    const ashore = this.landed >= 0.98 && !this.ownMode;
    this.setFigures(this.attackers, ashore ? figuresFor(men) : 0, 22, 9.5, EDGE_Y);
    this.setFigures(this.defenders, figuresFor(defenders), 20, 10.2, LINE_Y);
    const tex = this.ownMode ? 'vb-man-b' : 'vb-man-r';
    if (tex !== this.lastDefTex) {
      this.lastDefTex = tex;
      for (const a of this.defenders) a.img.setTexture(tex);
    }
    this.boatsN = Math.max(this.boatsN, this.ownMode ? 2 : boatsFor(men));
  }

  /** Shows `n` figures; the ones that vanish fall (a short tween); new ones appear at once. */
  private setFigures(list: Actor[], n: number, x0: number, dx: number, y: number): void {
    list.forEach((a, i) => {
      a.bx = x0 + i * dx + (i % 2) * 2; // a ragged line
      if (i < n && !a.on) {
        a.on = true;
        this.scene.tweens.killTweensOf(a);
        a.alpha = 1;
        a.ang = 0;
        a.by = y + (i % 3) - 1;
        a.homeY = a.by;
      } else if (i >= n && a.on) {
        a.on = false;
        this.scene.tweens.add({ targets: a, ang: i % 2 ? 90 : -90, alpha: 0, by: a.by + 2, duration: 650, ease: 'Quad.easeIn' });
      }
    });
  }

  /** A wave: volleys from both lines (more from the style's side), the line moves up, smoke fills the shore. */
  wave(e: Extract<SimEvent, { type: 'villageWave' }>, first: boolean): void {
    const volleys = first ? 16 : 10;
    for (let k = 0; k < volleys; k++) {
      this.scene.time.delayedCall(k * 110, () => {
        const mine = k % 2 === 0 || e.aStyle === 'volley';
        const theirs = k % 2 === 1 || e.dStyle === 'hold' || e.dStyle === 'volley';
        if (mine) this.shot(22 + Math.random() * 90, EDGE_Y - 4);
        if (theirs) this.shot(18 + Math.random() * 96, LINE_Y - 4);
      });
    }
    if (e.aStyle === 'rush') {
      const up = this.attackers.filter((a) => a.on);
      this.scene.tweens.add({ targets: up, by: '-=7', duration: 700, yoyo: true, ease: 'Sine.easeInOut' });
    }
  }

  /** The storm is over: a win = a salute and the flag hoisted; a loss = the boats row away. */
  ended(won: boolean): void {
    if (won) {
      for (let k = 0; k < 8; k++) this.scene.time.delayedCall(k * 120, () => this.shot(20 + Math.random() * 92, LINE_Y - 6));
      this.flagLift = 0;
      this.scene.tweens.add({ targets: this, flagLift: 1, duration: 1800, delay: 500, ease: 'Sine.easeOut' });
    } else {
      this.scene.tweens.add({ targets: this, away: 1, duration: 1600, ease: 'Quad.easeIn' });
    }
  }

  /** One shot: a flash and a puff of smoke that drifts up and fades. */
  private shot(x: number, y: number): void {
    const f = this.flashes[this.nextFlash++ % this.flashes.length]!;
    f.bx = x;
    f.by = y;
    f.alpha = 1;
    this.scene.tweens.killTweensOf(f);
    this.scene.tweens.add({ targets: f, alpha: 0, duration: 160 });
    for (let i = 0; i < 2; i++) {
      const p = this.puffs[this.nextPuff++ % this.puffs.length]!;
      this.scene.tweens.killTweensOf(p);
      p.bx = x + (i ? 3 : -2);
      p.by = y + 1;
      p.alpha = 0.85;
      p.img.setScale(1);
      this.scene.tweens.add({ targets: p, bx: p.bx + (Math.random() - 0.4) * 9, by: p.by - 9 - Math.random() * 6, alpha: 0, duration: 1500 + Math.random() * 800, ease: 'Sine.easeOut' });
    }
  }

  private render(): void {
    if (!this.shown) return;
    const s = this.sc;
    const put = (a: Actor, vis: boolean, extra = 0): void => {
      a.img.setVisible(vis && a.alpha > 0.01).setPosition(Math.round(this.ox + a.bx * s), Math.round(this.oy + (a.by + extra) * s)).setScale(s).setAlpha(a.alpha).setAngle(a.ang);
      a.img.setDepth(this.depth + 0.12 + (a.by + extra) * 0.0002);
    };
    // Boats: rowing in from the sea (landed 0 -> 1), bobbing, rowing off after a loss.
    this.boats.forEach((a, j) => {
      const on = j < this.boatsN;
      a.bx = 66 + (j - (this.boatsN - 1) / 2) * 27 + (j % 2) * 3;
      const rest = 70 + (j % 2) * 3;
      a.by = Math.min(BATTLE_H - 1, rest + (1 - this.landed) * 18 + this.away * 18) + Math.sin(this.time * 2.1 + j * 1.7) * 0.9; // (never below the picture's edge)
      a.img.setFlipX(j % 2 === 1);
      put(a, on);
    });
    for (const a of this.attackers) put(a, a.on || a.alpha > 0.01 && a.ang !== 0);
    for (const a of this.defenders) put(a, a.on || a.alpha > 0.01 && a.ang !== 0);
    for (const a of this.props) put(a, true);
    for (const a of this.puffs) {
      a.img.setScale(s * (1 + (0.85 - a.alpha) * 1.2));
      a.img.setVisible(a.alpha > 0.01).setPosition(Math.round(this.ox + a.bx * s), Math.round(this.oy + a.by * s)).setAlpha(a.alpha).setDepth(this.depth + 0.15);
    }
    for (const a of this.flashes) {
      a.img.setVisible(a.alpha > 0.01).setPosition(Math.round(this.ox + a.bx * s), Math.round(this.oy + a.by * s)).setScale(s).setAlpha(a.alpha).setDepth(this.depth + 0.16);
    }
  }
}

/** The little pictures, drawn by code once (pixel art, 2.5D: a lit top, a darker front). */
export function makeBattleSprites(scene: Phaser.Scene): void {
  const make = (key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void): void => {
    if (scene.textures.exists(key)) return;
    const g = scene.add.graphics();
    draw(g);
    g.generateTexture(key, w, h);
    g.destroy();
  };
  const poly = (g: Phaser.GameObjects.Graphics, pts: number[][]): void => {
    g.fillPoints(pts.map(([x, y]) => new Phaser.Math.Vector2(x, y)), true);
  };
  // A rowing boat, half turned (bow up and to the left): hull side, a lighter inside, a seat and two oars.
  make('vb-boat', 22, 12, (g) => {
    g.fillStyle(0x4a2f18, 1);
    poly(g, [[1, 4], [18, 2], [21, 7], [17, 11], [4, 10]]); // hull
    g.fillStyle(0x8a5e34, 1);
    poly(g, [[3, 4], [17, 3], [19, 6], [16, 8], [5, 8]]); // inside
    g.fillStyle(0x5a3c22, 1).fillRect(9, 4, 1, 4).fillRect(13, 4, 1, 4); // seats
    g.fillStyle(0xd8c9a0, 1).fillRect(0, 3, 2, 1); // bow
    g.lineStyle(1, 0x3a2412, 1);
    g.lineBetween(8, 9, 5, 12).lineBetween(14, 9, 11, 12); // oars
    g.fillStyle(0xe8f4ff, 0.8).fillRect(2, 11, 3, 1).fillRect(15, 11, 3, 1); // foam
  });
  const man = (key: string, coat: number, hat: number): void =>
    make(key, 4, 8, (g) => {
      g.fillStyle(0x3a2a1a, 1).fillRect(0, 6, 1, 2).fillRect(3, 6, 1, 2); // legs
      g.fillStyle(coat, 1).fillRect(0, 3, 4, 3); // coat
      g.fillStyle(0xe0b48a, 1).fillRect(1, 1, 2, 2); // face
      g.fillStyle(hat, 1).fillRect(0, 0, 4, 1); // hat
    });
  man('vb-man-r', 0xb03a2a, 0x3a2a1a); // the garrison (red coats)
  man('vb-man-b', 0x2f55b0, 0x20202a); // your men
  // A barricade: sandbags / logs, a lit top and a darker front.
  make('vb-barricade', 18, 7, (g) => {
    g.fillStyle(0xb48a54, 1).fillRect(1, 0, 16, 2); // top
    g.fillStyle(0x7a5532, 1).fillRect(0, 2, 18, 5);
    g.fillStyle(0x5a3c22, 1);
    for (let x = 3; x < 18; x += 4) g.fillRect(x, 2, 1, 5);
    g.fillStyle(0x93673c, 1).fillRect(0, 4, 18, 1);
  });
  // A little cannon on a carriage (muzzle to the left; flipped on the right side).
  make('vb-cannon', 12, 8, (g) => {
    g.fillStyle(0x4f361e, 1).fillRect(2, 4, 8, 2); // carriage
    g.fillStyle(0x3a3a44, 1).fillRect(0, 2, 9, 3); // barrel
    g.fillStyle(0x6a6a78, 1).fillRect(0, 2, 9, 1);
    g.fillStyle(0x20202a, 1).fillRect(2, 5, 3, 3).fillRect(7, 5, 3, 3); // wheels
  });
  make('vb-puff', 10, 10, (g) => {
    g.fillStyle(0xdcdcdc, 1).fillCircle(5, 5, 4);
    g.fillStyle(0xf2f2f2, 1).fillCircle(4, 4, 2);
  });
  make('vb-flash', 9, 9, (g) => {
    g.fillStyle(0xff9a2a, 1).fillRect(3, 0, 3, 9).fillRect(0, 3, 9, 3);
    g.fillStyle(0xfff0a0, 1).fillRect(2, 2, 5, 5);
  });
}
