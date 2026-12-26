import { PORTS } from '../sim/port';
import Phaser from 'phaser';
import { ISLANDS, WORLD } from '../sim/data';
import type { ShipState } from '../sim/types';
import { chartFit, fromChart, isKnown, toChart, viewFrame } from '../view/chart';
import { dashed } from './Chart';
import type { ChartState } from '../view/chart';
import { hudLayout, mapFrame, mapRect, panelCovers } from '../view/hudLayout';
import { drawMapScroll } from './mapScroll';
import type { MapForm, Rect } from '../view/hudLayout';
import type { TaskPin } from '../view/jobPins';

const COVERED_ALPHA = 0.25;

/**
 * The minimap: the whole sea in a small box, always on the screen (it can be switched off
 * in the tuning panel). It shows the same knowledge as the chart (view/chart.ts): the reef,
 * the islands you have seen, your ship (yellow, with a short line for its heading) and the
 * other ships where you saw them last (red, pale when out of sight).
 * Computer: bottom right. Touch screens: top right, left of the right column of buttons (M3 step 4b: bigger).
 * A click or tap on it opens the big chart; in the arena it moves the view to that place (M3 step 7c). Like the HUD panels it fades when a ship is under it.
 */
export class Minimap {
  private readonly g: Phaser.GameObjects.Graphics;
  /** The sea, the islands you know and the ports: drawn again only when they change (M3 step 6e). */
  private readonly base: Phaser.GameObjects.Graphics;
  private baseKey = '';
  private readonly scroll: Phaser.GameObjects.Graphics; // Squadrons 3: the old-map scroll frame (drawn outside the map)
  private readonly zone: Phaser.GameObjects.Zone;
  private readonly touch: boolean;
  private home: Rect = { x: 0, y: 0, w: 132, h: 88 };
  private box: Rect = { x: 0, y: 0, w: 132, h: 88 };
  private guns: Rect = { x: 0, y: 0, w: 0, h: 0 };
  private alpha = 1;
  private frameBox: Rect | null = null; // the sea's frame while the minimap is shown (the Christmas skin)

  bounds(): Rect | null {
    return this.frameBox;
  }


  /** `onTap` gets the place in the sea under the finger (M3 step 7c: the arena moves its view there). */
  constructor(scene: Phaser.Scene, touch: boolean, onTap: (sea: { x: number; y: number }) => void) {
    this.touch = touch;
    // Depth 126 like the chart button: it stays on top of the open chart and closes it again.
    this.base = scene.add.graphics().setScrollFactor(0).setDepth(touch ? 126 : 105);
    this.scroll = scene.add.graphics().setScrollFactor(0).setDepth(touch ? 125 : 104);
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(touch ? 126 : 105);
    this.zone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(127).setInteractive();
    this.zone.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const b = this.box;
      onTap(fromChart(chartFit(WORLD, { x: b.x, y: b.y, w: b.w, h: b.h }), WORLD, { x: p.x, y: p.y }));
    });
  }

  /** The sea (a faint tint and a thin frame, so the ships show through), the islands you know, the ports. */
  private drawBase(at: (p: { x: number; y: number }) => { x: number; y: number }, known: readonly (typeof ISLANDS)[number][]): void {
    const g = this.base;
    g.clear();
    const nw = at({ x: WORLD.minX, y: WORLD.minY });
    const se = at({ x: WORLD.maxX, y: WORLD.maxY });
    this.frameBox = { x: nw.x, y: nw.y, w: se.x - nw.x, h: se.y - nw.y };
    g.fillStyle(0x0b2a44, this.form === 'big' ? 0.85 : 0.22); // MOB-2: the big map is read, the small ones let the sea through
    g.fillRect(nw.x, nw.y, se.x - nw.x, se.y - nw.y);
    g.lineStyle(1, 0xcfe6f7, 0.7); // the reef: the frame of the sea
    g.strokeRect(nw.x + 0.5, nw.y + 0.5, se.x - nw.x - 1, se.y - nw.y - 1);
    // Islands you have seen. Small ones are at least one pixel, so they do not vanish.
    g.fillStyle(0xe8d29a, 0.9);
    for (const island of known) {
      const points = island.points.map((p) => {
        const c = at(p);
        return new Phaser.Math.Vector2(c.x, c.y);
      });
      g.fillPoints(points, true);
      const first = points[0];
      if (first) g.fillRect(Math.round(first.x), Math.round(first.y), 1, 1);
    }
    // The port: a white dot with a red middle.
    for (const port of PORTS) {
      const c = at(port);
      g.fillStyle(0xffffff, 1);
      g.fillRect(Math.round(c.x) - 1, Math.round(c.y) - 1, 3, 3);
      g.fillStyle(0xe0533d, 1);
      g.fillRect(Math.round(c.x), Math.round(c.y), 1, 1);
    }
  }

  private pins: readonly TaskPin[] = [];
  /** JOB-1: the places of your tasks: small gold diamonds. */
  setPins(p: readonly TaskPin[]): void {
    this.pins = p;
  }

  private screenH = 400;
  private screenW = 520;
  private form: MapForm = 'plain';

  /** MOB-2: small, plain or big (a touch screen). */
  setForm(form: MapForm): void {
    if (form === this.form) return;
    this.form = form;
    this.baseKey = '';
    this.layout(this.screenW, this.screenH);
  }

  layout(width: number, height: number): void {
    this.screenH = height;
    this.screenW = width;
    const hud = hudLayout(width, height, this.touch);
    this.home = this.touch && this.form !== 'plain' ? mapRect(width, height, this.form) : hud.minimap;
    this.guns = hud.guns;
    this.place(0);
  }

  /** Computer: the open tuning panel covers the right edge, so the minimap moves left of it. */
  private place(coveredRightPx: number): void {
    const shift = this.touch || coveredRightPx <= 0 ? 0 : Math.ceil(coveredRightPx);
    const x = Math.max(0, this.home.x - shift);
    // Pushed onto the guns panel (a narrow window)? Then it sits just above that panel.
    const y = shift > 0 && x < this.guns.x + this.guns.w + 4 ? this.guns.y - this.home.h - 4 : this.home.y;
    if (x === this.box.x && y === this.box.y && this.home.w === this.box.w) return;
    this.box = { ...this.home, x, y };
    const more = this.touch && this.form === 'small' ? 8 : 0; // MOB-2: a small map still takes a thumb
    this.zone.setPosition(this.box.x - more, this.box.y).setSize(this.box.w + more, this.box.h + more);
    this.zone.input?.hitArea.setTo(0, 0, this.box.w + more, this.box.h + more);
  }

  /**
   * `view`: the part of the sea the camera shows (centre and half sizes in metres); a thin
   * white box on the map shows it (M3 step 4b).
   */
  update(
    visible: boolean,
    state: ChartState,
    me: ShipState,
    shipsOnScreen: readonly { x: number; y: number }[],
    seconds: number,
    coveredRightPx = 0,
    view?: { x: number; y: number; halfW: number; halfH: number },
    route: readonly { x: number; y: number }[] = [], // D73: your route
    legs: readonly { x: number; y: number }[] = [], // M4g: the helmsman's way to the next point (turning points, the point last)
    later: readonly (readonly { x: number; y: number }[])[] = [], // M4g: the turning points between the later points
  ): void {
    this.place(coveredRightPx);
    const g = this.g;
    g.clear();
    if (visible) this.zone.setInteractive();
    else this.zone.disableInteractive();
    this.base.setVisible(visible);
    this.scroll.setVisible(visible);
    if (!visible) {
      this.frameBox = null;
      return;
    }
    const b = this.box;
    const goal = this.form !== 'big' && panelCovers(b, shipsOnScreen) ? COVERED_ALPHA : 1;
    this.alpha += (goal - this.alpha) * Math.min(1, seconds * 6);
    g.setAlpha(this.alpha);
    this.base.setAlpha(this.alpha);
    this.scroll.setAlpha(this.alpha); // the frame is see-through too while a ship sails under it

    const fit = chartFit(WORLD, { x: b.x, y: b.y, w: b.w, h: b.h });
    const at = (p: { x: number; y: number }): { x: number; y: number } => toChart(fit, WORLD, p);
    // The still part (sea, known islands, ports) only when the box moves or a new island is known:
    // before, every island was cut into triangles again in every frame (M3 step 6e, speed).
    const known = ISLANDS.filter((island) => island.kind !== 'reef' && isKnown(state, island));
    const key = `${b.x},${b.y},${b.w},${b.h},${known.length}`;
    if (key !== this.baseKey) {
      this.baseKey = key;
      this.drawBase(at, known);
      this.scroll.clear();
      if (this.frameBox) drawMapScroll(this.scroll, this.frameBox, mapFrame(this.screenH));
    }

    // Other ships where you saw them last.
    for (const s of state.sightings) {
      if (s.sunk) continue;
      const c = at(s);
      g.fillStyle(s.friend ? 0x5ad65a : 0xff5040, s.inSight || s.friend ? 1 : 0.45); // M4e-5b: your prizes green
      g.fillRect(Math.round(c.x) - 1, Math.round(c.y) - 1, 3, 3);
    }

    // What the screen shows now: a thin white box.
    if (view) {
      const f = viewFrame(fit, WORLD, view, view.halfW, view.halfH);
      g.lineStyle(1, 0xffffff, 0.8);
      g.strokeRect(f.x + 0.5, f.y + 0.5, f.w - 1, f.h - 1);
    }

    // D73: your route, a dashed line through its points.
    let from = at(me);
    route.forEach((pt, i) => {
      for (const lp of i === 0 ? legs.slice(0, -1) : (later[i - 1] ?? [])) {
        const l = at(lp); // M4g: the turning points of the way round the land (no mark)
        g.lineStyle(1, 0xffe066, 0.8);
        dashed(g, from.x, from.y, l.x, l.y, 3, 2);
        from = l;
      }
      const p2 = at(pt);
      g.lineStyle(1, 0xffe066, 0.8);
      dashed(g, from.x, from.y, p2.x, p2.y, 3, 2);
      g.fillStyle(0xffe066, 1);
      g.fillRect(Math.round(p2.x) - 1, Math.round(p2.y) - 1, 3, 3);
      from = p2;
    });

    for (const p of this.pins) {
      const c = at(p);
      const x = Math.round(c.x);
      const y = Math.round(c.y);
      g.fillStyle(0x3a2208, 1).fillTriangle(x - 4, y, x + 1, y - 5, x + 5, y).fillTriangle(x - 4, y, x + 1, y + 5, x + 5, y);
      g.fillStyle(0xffd84a, 1).fillRect(x - 1, y - 2, 3, 5).fillRect(x - 2, y - 1, 5, 3);
    }

    // You: a yellow dot and a short line where the bow points.
    const c = at(me);
    const x = Math.round(c.x);
    const y = Math.round(c.y);
    g.lineStyle(1, 0xffe066, 1);
    g.lineBetween(x + 0.5, y + 0.5, x + 0.5 + Math.cos(me.headingRad) * 5, y + 0.5 + Math.sin(me.headingRad) * 5);
    g.fillStyle(0x000000, 1);
    g.fillRect(x - 2, y - 2, 5, 5);
    g.fillStyle(0xffe066, 1);
    g.fillRect(x - 1, y - 1, 3, 3);
  }
}
