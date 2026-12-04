import { PORTS } from '../sim/port';
import Phaser from 'phaser';
import { compassPoint, headingRadToBearingDeg } from '../sim/angles';
import { ISLANDS, WORLD } from '../sim/data';
import { bounds } from '../sim/geometry';
import type { ShipState, Wind } from '../sim/types';
import { chartFit, fromChart, isKnown, placeLabel, pointAt, toChart } from '../view/chart';
import type { LabelBox } from '../view/chart';
import { ownerFlag } from '../view/portTown';
import type { ChartFit } from '../view/chart';
import type { ChartState } from '../view/chart';
import { textStyle } from './text';

const PAPER = 0xe6d5a8;
const PAPER_EDGE = 0x5a4326;
const SEA = 0xd9dcc0;
const INK = 0x5a4326;
const LAND = 0xb99a5b;
const REEF = 0x9a8a68;
const GRID_METRES = 1000;
const POINT_GRAB_PX = 12; // a tap this near a route point picks it up (D73)
const NAME_MIN_METRES = 300; // only islands at least this wide get their name written
const LONG_PRESS_MS = 450; // touch: holding a finger this long on the chart turns route mode on
const CLOSE_BOX = 28; // touch: the cross at the top right, a big target

/**
 * The chart: a sea map on parchment, opened and closed with C or the chart button.
 * It shows what you have seen (view/chart.ts): the reef round the sea, the islands you have
 * discovered, your ship (yellow arrow), and the other ships where you saw them last: red
 * while they are on your screen, pale with a "?" once they have sailed out of sight.
 * The game goes on while the chart is open.
 */
export class Chart {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly foot: Phaser.GameObjects.Text;
  private readonly windText: Phaser.GameObjects.Text;
  private readonly scaleText: Phaser.GameObjects.Text;
  private readonly names: Phaser.GameObjects.Text[];
  private readonly portNames: Phaser.GameObjects.Text[];
  private readonly portFlags: (Phaser.GameObjects.Image | null)[];
  private readonly marks: Phaser.GameObjects.Text[] = [];
  private readonly closeZone: Phaser.GameObjects.Zone;
  private readonly scene: Phaser.Scene;
  private open = false;
  private paperRect: { x: number; y: number; w: number; h: number } | null = null;
  // D73: route mode: a click or tap on the chart sets a route point instead of closing it.
  private routeMode = false;
  private routeAllowed = true;
  private fit: ChartFit | null = null;
  // D73: the route point picked up with a tap (the next tap puts it down); the route length when it was picked, so a point crossed off meanwhile cancels it.
  private picked = -1;
  private pickedOf = 0;
  private route: readonly { x: number; y: number }[] = [];
  private readonly routeButton: Phaser.GameObjects.Text;
  private readonly clearButton: Phaser.GameObjects.Text;
  private readonly closeButton: Phaser.GameObjects.Text;
  private longPress: Phaser.Time.TimerEvent | null = null;
  private readonly pointLabels: Phaser.GameObjects.Text[] = [];
  private readonly touch: boolean;
  private readonly onRoutePoint: (sea: { x: number; y: number }) => void;
  private readonly onRouteClear: () => void;
  private readonly onRouteMove: (index: number, sea: { x: number; y: number }) => void;
  private width = 640;
  private height = 360;
  private top = 14; // the paper starts below the small buttons, so they stay visible

  constructor(
    scene: Phaser.Scene,
    touch: boolean,
    onClose: () => void,
    onRoutePoint: (sea: { x: number; y: number }) => void = () => {},
    onRouteClear: () => void = () => {},
    onRouteMove: (index: number, sea: { x: number; y: number }) => void = () => {},
  ) {
    this.scene = scene;
    this.onRoutePoint = onRoutePoint;
    this.onRouteClear = onRouteClear;
    this.onRouteMove = onRouteMove;
    this.touch = touch;
    // Above the HUD and the touch buttons (100-111), below the end-of-duel banner (130).
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(120);
    const text = (colour: string): Phaser.GameObjects.Text => scene.add.text(0, 0, '', textStyle('small', colour)).setScrollFactor(0).setDepth(122);
    this.title = scene.add.text(0, 0, 'CHART', textStyle('main', '#5a4326')).setScrollFactor(0).setDepth(122);
    this.foot = text('#5a4326').setText(touch ? 'tap the chart to close' : 'C or click: close');
    this.windText = text('#5a4326');
    this.scaleText = text('#5a4326').setText('1 km');
    // An island named like its port (Tortuga) shows only the port's name (the two would lie on each other).
    this.names = ISLANDS.map((island) => text('#3d2c17').setText(island.kind === 'reef' || PORTS.some((p) => p.name === island.name) ? '' : island.name).setOrigin(0.5, 0.5));
    // M3b (review 28 Nov): every port with its name and its owner's flag (the flag pictures of scenes/ShipBars.ts).
    this.portNames = PORTS.map((port) => text('#7a2318').setText(port.name).setOrigin(0, 0.5).setStroke('#ece3c6', 3));
    this.portFlags = PORTS.map((port) => {
      const nation = ownerFlag(port.owner);
      return nation ? scene.add.image(0, 0, `flag-${nation}`).setOrigin(0, 1).setScrollFactor(0).setDepth(122) : null;
    });
    // A click or tap anywhere on the chart closes it (the chart button stays on top and works too).
    this.closeZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(121).setInteractive();
    this.closeZone.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!this.open) return;
      // M4-7 (your wish 3 Dec): on a computer a click sets or moves a route point even when the chart was opened with M.
      if (!this.routeMode && !touch && this.routeAllowed && this.fit) this.routeMode = true;
      if (this.routeMode && this.fit) this.routeTap(p.x, p.y); // D73
      else if (!touch || !this.routeAllowed) onClose();
      else this.startLongPress(); // touch: a tap does nothing (the cross closes), a long press starts the route
    });
    this.closeZone.on('pointerup', () => this.stopLongPress());
    this.closeZone.on('pointerout', () => this.stopLongPress());
    // D73: ROUTE (N) turns route mode on and off; CLEAR wipes the route.
    // On a touch screen the buttons are twice as big (Silkscreen 16) and stand at the sides of the chart (your test, 25 Nov).
    const button = (label: string): Phaser.GameObjects.Text => {
      const style = textStyle('small', '#fff4d6');
      if (touch) style.fontSize = '16px';
      const pad = touch ? 8 : 3;
      return scene.add.text(0, 0, label, style).setBackgroundColor('#5a4326').setPadding(pad, touch ? 6 : 2, pad, touch ? 6 : 2).setScrollFactor(0).setDepth(123).setInteractive();
    };
    this.routeButton = button('ROUTE');
    // DONE closes the chart (your test, 24 Nov); ROUTE turns route mode on.
    this.routeButton.on('pointerdown', () => (this.routeMode ? this.setOpen(false) : this.toggleRouteMode()));
    this.clearButton = button('CLEAR');
    this.clearButton.on('pointerdown', () => this.onRouteClear());
    // Touch (your test, 29 Nov): the chart fills the screen; a cross at the top right closes it.
    this.closeButton = button('X');
    this.closeButton.on('pointerdown', () => onClose());
    for (let i = 0; i < 4; i++) this.pointLabels.push(scene.add.text(0, 0, `${i + 1}`, textStyle('small', '#3d2c17')).setScrollFactor(0).setDepth(122));
    this.setOpen(false);
  }

  /** `top`: the first free pixel row under the sound and chart buttons. */
  layout(width: number, height: number, top: number): void {
    this.width = width;
    this.height = height;
    this.top = top;
  }

  /** The chart's paper while it is open (for the Christmas skin). */
  bounds(): { x: number; y: number; w: number; h: number } | null {
    return this.open ? this.paperRect : null;
  }

  isOpen(): boolean {
    return this.open;
  }

  /** D73: route mode on or off (key N, the ROUTE button). */
  toggleRouteMode(): void {
    this.routeMode = this.routeAllowed && !this.routeMode;
  }

  /**
   * D73: a tap in route mode. On a point: pick it up (a tap on the same point again puts it back); with a point in hand: put it
   * down here; elsewhere: a new point at the end.
   */
  private routeTap(px: number, py: number): void {
    const fit = this.fit;
    if (!fit) return;
    const sea = fromChart(fit, WORLD, { x: px, y: py });
    if (this.picked >= 0 && this.route.length === this.pickedOf) {
      const index = this.picked;
      this.picked = -1;
      const onSame = pointAt([toChart(fit, WORLD, this.route[index] ?? sea)], { x: px, y: py }, POINT_GRAB_PX) === 0;
      if (!onSame) this.onRouteMove(index, sea);
      return;
    }
    this.picked = -1;
    const grabbed = pointAt(this.route.map((pt) => toChart(fit, WORLD, pt)), { x: px, y: py }, POINT_GRAB_PX);
    if (grabbed >= 0) {
      this.picked = grabbed;
      this.pickedOf = this.route.length;
    } else {
      this.onRoutePoint(sea);
    }
  }

  private startLongPress(): void {
    this.stopLongPress();
    this.longPress = this.scene.time.delayedCall(LONG_PRESS_MS, () => {
      this.longPress = null;
      if (this.open && this.routeAllowed) this.routeMode = true;
    });
  }

  private stopLongPress(): void {
    this.longPress?.remove(false);
    this.longPress = null;
  }

  inRouteMode(): boolean {
    return this.open && this.routeMode;
  }

  setOpen(open: boolean): void {
    this.open = open;
    if (!open) {
      this.stopLongPress();
      this.routeMode = false;
      this.picked = -1;
    }
    this.g.clear();
    for (const t of [this.title, this.foot, this.windText, this.scaleText, this.routeButton, this.clearButton, this.closeButton, ...this.names, ...this.portNames, ...this.marks, ...this.pointLabels]) t.setVisible(false);
    for (const f of this.portFlags) f?.setVisible(false);
    if (open) this.closeZone.setInteractive();
    else this.closeZone.disableInteractive();
  }

  /** `route`: the points of your route still ahead (D73); `routeAllowed`: false in the arena (you have no ship there). */
  update(state: ChartState, me: ShipState, wind: Wind, route: readonly { x: number; y: number }[] = [], routeAllowed = true): void {
    if (!this.open) return;
    this.routeAllowed = routeAllowed;
    this.route = route;
    if (this.picked >= 0 && route.length !== this.pickedOf) this.picked = -1;
    if (!routeAllowed) this.routeMode = false;
    const g = this.g;
    g.clear();
    // Touch: the chart fills the whole screen (the buttons of the game lie under it and are not needed).
    const margin = this.touch ? 0 : 14;
    const top = this.touch ? 0 : this.top;
    const paper = { x: margin, y: top, w: this.width - 2 * margin, h: this.height - top - margin };
    this.closeZone.setPosition(paper.x, paper.y).setSize(paper.w, paper.h);
    this.closeZone.input?.hitArea.setTo(0, 0, paper.w, paper.h);
    this.paperRect = paper;
    g.fillStyle(PAPER, this.touch ? 1 : 0.96); // touch: opaque, the buttons under it do not show through
    g.fillRoundedRect(paper.x, paper.y, paper.w, paper.h, 6);
    g.lineStyle(2, PAPER_EDGE, 1);
    g.strokeRoundedRect(paper.x + 1, paper.y + 1, paper.w - 2, paper.h - 2, 6);

    // The sea, fitted into the paper with room for the title above and the notes below.
    // Touch: the sea takes all the width (a thin title row above, a thin notes row below).
    const fit = this.touch
      ? chartFit(WORLD, { x: paper.x + 2, y: paper.y + 16, w: paper.w - 4, h: paper.h - 16 - 12 })
      : chartFit(WORLD, { x: paper.x + 8, y: paper.y + 20, w: paper.w - 16, h: paper.h - 38 });
    this.fit = fit;
    const at = (p: { x: number; y: number }): { x: number; y: number } => toChart(fit, WORLD, p);
    const nw = at({ x: WORLD.minX, y: WORLD.minY });
    const se = at({ x: WORLD.maxX, y: WORLD.maxY });
    g.fillStyle(SEA, 1);
    g.fillRect(nw.x, nw.y, se.x - nw.x, se.y - nw.y);
    g.lineStyle(1, INK, 0.18);
    for (let x = Math.ceil(WORLD.minX / GRID_METRES) * GRID_METRES; x < WORLD.maxX; x += GRID_METRES) g.lineBetween(at({ x, y: 0 }).x, nw.y, at({ x, y: 0 }).x, se.y);
    for (let y = Math.ceil(WORLD.minY / GRID_METRES) * GRID_METRES; y < WORLD.maxY; y += GRID_METRES) g.lineBetween(nw.x, at({ x: 0, y }).y, se.x, at({ x: 0, y }).y);

    // Labels never lie on each other (M3b 3d): the ports' names are placed first, then the islands'.
    const placed: LabelBox[] = [];
    PORTS.forEach((port, i) => {
      const c = at(port);
      const label = this.portNames[i];
      if (!label) return;
      label.setText(port.name);
      const x = Math.round(c.x);
      const y = Math.round(c.y);
      const w = label.width;
      const h = label.height;
      placed.push({ x: x - 6, y: y - 12, w: 12, h: 18 }); // the dot and its flag
      const box = placeLabel(placed, w, h, [{ x: x + 7, y: y - h / 2 }, { x: x - 7 - w, y: y - h / 2 }, { x: x - w / 2, y: y + 6 }, { x: x - w / 2, y: y - 12 - h }], true);
      if (box) label.setPosition(Math.round(box.x), Math.round(box.y + h / 2));
    });
    const islandNames: { name: Phaser.GameObjects.Text; cx: number; top: number; bottom: number }[] = [];

    // Land: the reef, and the islands you have seen.
    ISLANDS.forEach((island, i) => {
      const name = this.names[i];
      const known = isKnown(state, island);
      name?.setVisible(false);
      if (!known) return;
      const points = island.points.map((p) => {
        const c = at(p);
        return new Phaser.Math.Vector2(c.x, c.y);
      });
      g.fillStyle(island.kind === 'reef' ? REEF : LAND, 1);
      g.fillPoints(points, true);
      if (island.kind === 'reef') return;
      g.lineStyle(1, INK, 0.9);
      g.strokePoints(points, true, true);
      const b = bounds(island.points);
      if (name && b.maxX - b.minX >= NAME_MIN_METRES) {
        const c = at({ x: (b.minX + b.maxX) / 2, y: b.maxY });
        islandNames.push({ name, cx: Math.round(c.x), top: Math.round(at({ x: 0, y: b.minY }).y), bottom: Math.round(c.y) });
      }
    });

    // The islands' names: under the island, else over it, else in the middle; left out when there is no free place.
    for (const n of islandNames) {
      const w = n.name.width;
      const h = n.name.height;
      const mid = Math.round((n.top + n.bottom) / 2);
      const box = placeLabel(placed, w, h, [{ x: n.cx - w / 2, y: n.bottom + 3 }, { x: n.cx - w / 2, y: n.top - 3 - h }, { x: n.cx - w / 2, y: mid - h / 2 }]);
      if (box) n.name.setPosition(Math.round(box.x + w / 2), Math.round(box.y + h / 2)).setVisible(true);
    }

    // The port (every captain knows where it is): an anchor-red square in a white ring.
    PORTS.forEach((port, i) => {
      const c = at(port);
      this.portNames[i]?.setVisible(true);
      const flag = this.portFlags[i];
      const nation = ownerFlag(port.owner);
      if (flag && nation && flag.texture.key !== `flag-${nation}`) flag.setTexture(`flag-${nation}`); // made by ShipBars, after the chart
      flag?.setPosition(Math.round(c.x) - 1, Math.round(c.y) - 5).setVisible(true);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(Math.round(c.x), Math.round(c.y), 4);
      g.lineStyle(1, INK, 1);
      g.strokeCircle(Math.round(c.x), Math.round(c.y), 4);
      g.fillStyle(0xc0392b, 1);
      g.fillRect(Math.round(c.x) - 2, Math.round(c.y) - 2, 4, 4);
    });

    // The other ships, where you saw them last.
    state.sightings.forEach((s, i) => {
      const c = at(s);
      const colour = s.sunk ? 0x6b6b6b : 0xc0392b;
      this.arrow(g, c.x, c.y, s.headingRad, 4, colour, s.inSight ? 1 : 0.4);
      let mark = this.marks[i];
      if (!mark) {
        mark = this.scene.add.text(0, 0, '', textStyle('small', '#8a2a20')).setScrollFactor(0).setDepth(122);
        this.marks[i] = mark;
      }
      mark.setText(s.sunk ? 'sunk' : s.inSight ? '' : '?').setPosition(Math.round(c.x) - 3, Math.round(c.y) - 14).setVisible(true);
    });
    for (let i = state.sightings.length; i < this.marks.length; i++) this.marks[i]?.setVisible(false);

    // D73: your route, from the ship through the points, numbered.
    const mine = at(me);
    let prev = mine;
    route.forEach((pt, i) => {
      const c = at(pt);
      g.lineStyle(1, 0x8a2a20, 0.9);
      dashed(g, prev.x, prev.y, c.x, c.y);
      const lifted = i === this.picked; // the picked point is yellow and bigger
      g.fillStyle(lifted ? 0xffc21a : 0xffffff, 1);
      g.fillCircle(Math.round(c.x), Math.round(c.y), lifted ? 6 : 4);
      g.lineStyle(1, 0x8a2a20, 1);
      g.strokeCircle(Math.round(c.x), Math.round(c.y), lifted ? 6 : 4);
      this.pointLabels[i]?.setPosition(Math.round(c.x) + 5, Math.round(c.y) - 12).setVisible(true);
      prev = c;
    });
    for (let i = route.length; i < this.pointLabels.length; i++) this.pointLabels[i]?.setVisible(false);

    // Your ship: a yellow arrow with a dark edge.
    this.arrow(g, mine.x, mine.y, me.headingRad, 6, 0x3d2c17, 1);
    this.arrow(g, mine.x, mine.y, me.headingRad, 4, 0xffc21a, 1);

    // Notes: title, wind, scale bar, how to close.
    this.title.setPosition(paper.x + 8, paper.y + 7).setVisible(true);
    const from = headingRadToBearingDeg(wind.fromRad);
    this.windText.setText(`wind from ${compassPoint(from)}`).setVisible(true);
    this.windText.setPosition(paper.x + paper.w - 8 - this.windText.width - (this.touch ? CLOSE_BOX + 6 : 0), paper.y + 7);
    const barX = paper.x + 8;
    const barY = paper.y + paper.h - 9;
    const km = 1000 * fit.scale;
    g.lineStyle(1, INK, 1);
    g.lineBetween(barX, barY, barX + km, barY);
    g.lineBetween(barX, barY - 2, barX, barY + 2);
    g.lineBetween(barX + km, barY - 2, barX + km, barY + 2);
    this.scaleText.setPosition(Math.round(barX + km + 4), barY - 5).setVisible(true);
    const verb = this.touch ? 'tap' : 'click';
    const closeHow = !routeAllowed ? 'tap to close' : 'hold: route';
    const howTo = this.routeMode ? (this.picked >= 0 ? `${verb} the new place for point ${this.picked + 1}` : this.touch ? 'tap: new point (4 max) or pick one up' : `${verb}: new point (4 max) or pick one up  N: done`) : this.touch ? closeHow : !routeAllowed ? 'C or click: close' : 'click: route point  M or C: close';
    if (this.foot.text !== howTo) this.foot.setText(howTo);
    this.foot.setVisible(true);
    this.foot.setPosition(paper.x + paper.w - 8 - this.foot.width, paper.y + paper.h - (this.touch ? 11 : 14));
    this.title.setText(this.routeMode ? 'CHART - ROUTE' : 'CHART');
    this.closeButton.setVisible(this.touch);
    if (this.touch) this.closeButton.setPosition(Math.round(paper.x + paper.w - this.closeButton.width - 4), paper.y + 3);
    if (routeAllowed && !this.touch) {
      if (this.routeButton.text !== (this.routeMode ? 'DONE' : 'ROUTE')) this.routeButton.setText(this.routeMode ? 'DONE' : 'ROUTE');
      const bx = Math.round(paper.x + paper.w / 2 - 40);
      const by = Math.round(paper.y + paper.h - 16);
      this.routeButton.setPosition(bx, by).setVisible(true);
      this.clearButton.setPosition(bx + this.routeButton.width + 6, by).setVisible(route.length > 0);
    } else {
      this.routeButton.setVisible(false);
      // Touch: CLEAR stands under the title, while there is a route.
      this.clearButton.setPosition(paper.x + 6, paper.y + 24).setVisible(this.touch && routeAllowed && route.length > 0);
    }
  }

  /** A small arrow head pointing along `headingRad`. */
  private arrow(g: Phaser.GameObjects.Graphics, x: number, y: number, headingRad: number, size: number, colour: number, alpha: number): void {
    const cos = Math.cos(headingRad);
    const sin = Math.sin(headingRad);
    g.fillStyle(colour, alpha);
    g.fillTriangle(
      x + cos * size * 1.6, y + sin * size * 1.6,
      x - cos * size + sin * size * 0.9, y - sin * size - cos * size * 0.9,
      x - cos * size - sin * size * 0.9, y - sin * size + cos * size * 0.9,
    );
  }
}

/** A dashed line (D73: the route on the chart and the minimap). */
export function dashed(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number, dash = 4, gap = 3): void {
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len < 0.5) return;
  const ux = (x1 - x0) / len;
  const uy = (y1 - y0) / len;
  for (let d = 0; d < len; d += dash + gap) {
    const e = Math.min(len, d + dash);
    g.lineBetween(x0 + ux * d, y0 + uy * d, x0 + ux * e, y0 + uy * e);
  }
}
