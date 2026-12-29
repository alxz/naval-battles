import { PORTS } from '../sim/port';
import Phaser from 'phaser';
import { compassPoint, headingRadToBearingDeg } from '../sim/angles';
import { ISLANDS, WORLD } from '../sim/data';
import { bounds } from '../sim/geometry';
import type { ShipState, Wind } from '../sim/types';
import { centreKeeping, CHART_ZOOMS, chartFit, clipPolygon, clipSegment, fromChart, insideRect, isKnown, placeLabel, pointAt, stepChartZoom, toChart, zoomedFit } from '../view/chart';
import { PinchTracker } from '../view/pinch';
import type { LabelBox } from '../view/chart';
import { ownerFlag } from '../view/portTown';
import type { ChartFit } from '../view/chart';
import type { ChartState } from '../view/chart';
import type { ChartVillage } from '../view/villageUi';
import type { TaskPin } from '../view/jobPins';
import { drawPin } from './TaskPins';
import { paint, textStyle } from './text';
import { shown as said, tr } from '../view/lang';

const PAPER = 0xe6d5a8;
const PAPER_EDGE = 0x5a4326;
const SEA = 0xd9dcc0;
const INK = 0x5a4326;
const LAND = 0xb99a5b;
const REEF = 0x9a8a68;
const GRID_METRES = 1000;
const PORT_GRAB_PX = 22; // UI-7: a tap this near a town on the chart opens its card (arena)
const POINT_GRAB_PX = 12; // a tap this near a route point picks it up (D73)
const NAME_MIN_METRES = 300; // only islands at least this wide get their name written
const LONG_PRESS_MS = 450; // touch: holding a finger this long on the chart turns route mode on
const CLOSE_BOX = 28; // touch: the cross at the top right, a big target
const DRAG_PX = 7; // M4d-3: a finger or mouse that moves this far on a zoomed chart drags it (it is not a tap)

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
  private readonly shipFlags: Phaser.GameObjects.Image[] = []; // M4c-2: the flag of a ship in sight, beside its mark
  private readonly villageFlags: Phaser.GameObjects.Image[] = []; // VIL-2: the flag your side last saw over a village
  private readonly villageMarks: Phaser.GameObjects.Text[] = []; // VIL-2: ? (never seen) or the garrison you know
  private pins: readonly TaskPin[] = []; // JOB-1: the places of your tasks
  private readonly pinG: Phaser.GameObjects.Graphics;
  private readonly pinTexts: { no: Phaser.GameObjects.Text; note: Phaser.GameObjects.Text }[] = [];
  private villages: readonly ChartVillage[] = [];
  private finds: readonly { x: number; y: number; kind: string }[] = []; // LS-1
  private treasure: { circles: readonly { cx: number; cy: number; r: number; x?: number; y?: number }[]; places: readonly { kind: string; name: string; x: number; y: number }[] } = { circles: [], places: [] }; // LS-4
  private legends: readonly { kind: string; x: number; y: number; active: boolean }[] = []; // LS-5b
  private weather: { cells: readonly { x: number; y: number; radiusM: number; kind: string }[]; spouts: readonly { x: number; y: number }[] } = { cells: [], spouts: [] }; // LS-3b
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
  private readonly ordersButton: Phaser.GameObjects.Text; // SO-1: the helmsman's standing orders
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
  // M4d-3 (your wish 4 Dec): zoom (pinch, wheel, [+] [-]) and drag.
  private zoomIndex = 0;
  private centre = { x: 0, y: 0 }; // the sea place in the middle of the panel
  private baseFit: ChartFit | null = null;
  private panel = { x: 0, y: 0, w: 1, h: 1 };
  private press: { x: number; y: number; dragged: boolean; longFired: boolean } | null = null;
  private readonly pinch = new PinchTracker();
  private readonly zoomInButton: Phaser.GameObjects.Text;
  private readonly zoomOutButton: Phaser.GameObjects.Text;

  constructor(
    scene: Phaser.Scene,
    touch: boolean,
    onClose: () => void,
    onRoutePoint: (sea: { x: number; y: number }) => void = () => {},
    onRouteClear: () => void = () => {},
    onRouteMove: (index: number, sea: { x: number; y: number }) => void = () => {},
    onPort: ((index: number) => void) | null = null,
    onOrders: () => void = () => {},
  ) {
    this.scene = scene;
    this.onRoutePoint = onRoutePoint;
    this.onRouteClear = onRouteClear;
    this.onRouteMove = onRouteMove;
    this.touch = touch;
    // Above the HUD and the touch buttons (100-111), below the end-of-duel banner (130).
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(120);
    this.pinG = scene.add.graphics().setScrollFactor(0).setDepth(122.5); // over the names and flags
    const text = (colour: string): Phaser.GameObjects.Text => scene.add.text(0, 0, '', textStyle('small', colour)).setScrollFactor(0).setDepth(122);
    this.title = scene.add.text(0, 0, 'CHART', textStyle('main', '#5a4326')).setScrollFactor(0).setDepth(122);
    this.foot = text('#5a4326').setText(tr(touch ? 'tap the chart to close' : 'C or click: close'));
    this.windText = text('#5a4326');
    this.scaleText = text('#5a4326').setText(tr('1 km'));
    // An island named like its port (Tortuga) shows only the port's name (the two would lie on each other).
    this.names = ISLANDS.map((island) => text('#3d2c17').setText(island.kind === 'reef' || PORTS.some((p) => p.name === island.name) ? '' : said(island.name)).setOrigin(0.5, 0.5));
    // M3b (review 28 Nov): every port with its name and its owner's flag (the flag pictures of scenes/ShipBars.ts).
    this.portNames = PORTS.map((port) => text('#7a2318').setText(said(port.name)).setOrigin(0, 0.5).setStroke('#ece3c6', 3));
    this.portFlags = PORTS.map((port) => {
      const nation = ownerFlag(port.owner);
      return nation ? scene.add.image(0, 0, `flag-${nation}`).setOrigin(0, 1).setScrollFactor(0).setDepth(122) : null;
    });
    // A click or tap anywhere on the chart closes it (the chart button stays on top and works too).
    this.closeZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(121).setInteractive();
    this.closeZone.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!this.open) return;
      this.press = { x: p.x, y: p.y, dragged: false, longFired: false };
      if (touch && !this.routeMode && this.routeAllowed) this.startLongPress();
    });
    // M4d-3: the tap itself is decided when the finger or button goes up, so a drag or a pinch is not taken for a tap.
    scene.input.on('pointerup', () => {
      this.stopLongPress();
      this.pinch.end();
      const press = this.press;
      this.press = null;
      if (!this.open || this.locked || !press || press.dragged || press.longFired) return;
      // M4-7 (your wish 3 Dec): on a computer a click sets or moves a route point even when the chart was opened with M.
      if (!this.routeMode && !touch && this.routeAllowed && this.fit) this.routeMode = true;
      if (this.routeMode && this.fit) this.routeTap(press.x, press.y); // D73
      else if (!this.routeAllowed && onPort && this.fit) {
        // UI-7 (your wish 17 Dec): in the arena a tap on a town of the chart opens its card; elsewhere the chart closes.
        const fit = this.fit;
        const hit = PORTS.findIndex((p) => Math.hypot(toChart(fit, WORLD, p).x - press.x, toChart(fit, WORLD, p).y - press.y) <= PORT_GRAB_PX);
        if (hit >= 0) onPort(hit);
        else onClose();
      } else if (!touch || !this.routeAllowed) onClose();
    });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.open || this.locked) return;
      const a = scene.input.pointer1;
      const b = scene.input.pointer2;
      if (a.isDown && b.isDown) {
        // Two fingers: pinch (a step in or out at the middle between them).
        this.press = null;
        this.stopLongPress();
        const step = this.pinch.move(Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y));
        if (step !== 0) this.zoomBy(step, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        return;
      }
      const press = this.press;
      if (!press || !p.isDown || this.zoomIndex === 0 || !this.baseFit) return;
      if (!press.dragged && Math.hypot(p.x - press.x, p.y - press.y) < DRAG_PX) return;
      press.dragged = true;
      this.stopLongPress();
      const scale = this.baseFit.scale * (CHART_ZOOMS[this.zoomIndex] ?? 1);
      this.centre = { x: this.centre.x - (p.x - p.prevPosition.x) / scale, y: this.centre.y - (p.y - p.prevPosition.y) / scale };
    });
    scene.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      if (!this.open || this.locked || !this.paperRect || dy === 0) return;
      if (!insideRect(p, this.paperRect)) return;
      this.zoomBy(dy < 0 ? 1 : -1, { x: p.x, y: p.y });
    });
    // D73: ROUTE (N) turns route mode on and off; CLEAR wipes the route.
    // On a touch screen the buttons are twice as big (Silkscreen 16) and stand at the sides of the chart (your test, 25 Nov).
    const button = (label: string): Phaser.GameObjects.Text => {
      const style = textStyle('small', '#fff4d6');
      if (touch) style.fontSize = '16px';
      const pad = touch ? 8 : 3;
      return scene.add.text(0, 0, label, style).setBackgroundColor('#5a4326').setPadding(pad, touch ? 6 : 2, pad, touch ? 6 : 2).setScrollFactor(0).setDepth(123).setInteractive();
    };
    this.routeButton = button(tr('ROUTE'));
    // DONE closes the chart (your test, 24 Nov); ROUTE turns route mode on.
    this.routeButton.on('pointerdown', () => (this.routeMode ? this.setOpen(false) : this.toggleRouteMode()));
    this.clearButton = button(tr('CLEAR'));
    this.clearButton.on('pointerdown', () => this.onRouteClear());
    this.ordersButton = button(tr('ORDERS'));
    this.ordersButton.on('pointerdown', () => onOrders());
    // Touch (your test, 29 Nov): the chart fills the screen; a cross at the top right closes it.
    this.closeButton = button('X');
    this.closeButton.on('pointerdown', () => onClose());
    // M4d-3: zoom buttons ([+] and [-]; a wheel or a pinch does the same).
    this.zoomInButton = button('+');
    this.zoomInButton.on('pointerdown', () => this.zoomBy(1));
    this.zoomOutButton = button('-');
    this.zoomOutButton.on('pointerdown', () => this.zoomBy(-1));
    for (let i = 0; i < 4; i++) this.pointLabels.push(scene.add.text(0, 0, `${i + 1}`, textStyle('small', '#3d2c17')).setScrollFactor(0).setDepth(122));
    this.setOpen(false);
  }

  /** A window lies over the chart (the orders, MESSAGES): the wheel, a drag and a pinch leave the chart alone. */
  locked = false;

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
      if (this.open && this.routeAllowed) {
        this.routeMode = true;
        if (this.press) this.press.longFired = true;
      }
    });
  }

  private stopLongPress(): void {
    this.longPress?.remove(false);
    this.longPress = null;
  }

  inRouteMode(): boolean {
    return this.open && this.routeMode;
  }

  /** One zoom step in (+1) or out (-1), around the screen point `at` (the middle of the chart when not given). */
  private zoomBy(dir: 1 | -1, at?: { x: number; y: number }): void {
    const next = stepChartZoom(this.zoomIndex, dir);
    if (next === this.zoomIndex || !this.fit || !this.baseFit) return;
    const point = at ?? { x: this.panel.x + this.panel.w / 2, y: this.panel.y + this.panel.h / 2 };
    const sea = fromChart(this.fit, WORLD, point);
    this.zoomIndex = next;
    this.centre = centreKeeping(sea, point, this.panel, this.baseFit.scale * (CHART_ZOOMS[next] ?? 1));
  }

  setOpen(open: boolean): void {
    this.open = open;
    if (open) {
      this.zoomIndex = 0;
      this.press = null;
    }
    if (!open) {
      this.stopLongPress();
      this.routeMode = false;
      this.picked = -1;
    }
    this.g.clear();
    this.pinG.clear();
    for (const t of this.pinTexts) [t.no, t.note].forEach((x) => x.setVisible(false));
    for (const t of [this.title, this.foot, this.windText, this.scaleText, this.routeButton, this.clearButton, this.ordersButton, this.closeButton, this.zoomInButton, this.zoomOutButton, ...this.names, ...this.portNames, ...this.marks, ...this.pointLabels]) t?.setVisible(false); // (`marks` has holes: a ship beyond the edge of the chart has no word yet)
    for (const f of [...this.portFlags, ...this.shipFlags, ...this.villageFlags, ...this.villageMarks]) f?.setVisible(false);
    if (open) this.closeZone.setInteractive();
    else this.closeZone.disableInteractive();
  }

  /** JOB-1: the pins of your goal and your job (view/jobPins.ts). */
  setPins(p: readonly TaskPin[]): void {
    this.pins = p;
  }

  /** LS-1: the finds at sea you know of (seen, or told of by a letter): a mark on the chart. */
  setFinds(f: readonly { x: number; y: number; kind: string }[]): void {
    this.finds = f;
  }

  /** LS-4: the circles of your treasure maps (the X once seen) and the secret places you found. */
  setTreasure(t: { circles: readonly { cx: number; cy: number; r: number; x?: number; y?: number }[]; places: readonly { kind: string; name: string; x: number; y: number }[] }): void {
    this.treasure = t;
  }

  /** LS-3b (your wish 18 Dec): the weather cells and waterspouts, drawn on the chart (the arena's watcher sees them all). */
  setWeather(cells: readonly { x: number; y: number; radiusM: number; kind: string }[], spouts: readonly { x: number; y: number }[]): void {
    this.weather = { cells, spouts };
  }

  /** LS-5b: the marks of the legends (whirlpool, kraken, the Dutchman) for the time they last. */
  setLegends(m: readonly { kind: string; x: number; y: number; active: boolean }[]): void {
    this.legends = m;
  }

  /** VIL-2: the villages as your side knows them (set before update). */
  setVillages(v: readonly ChartVillage[]): void {
    this.villages = v;
  }

  /** `route`: the points of your route still ahead (D73); `routeAllowed`: false in the arena (you have no ship there). */
  update(state: ChartState, me: ShipState, wind: Wind, route: readonly { x: number; y: number }[] = [], routeAllowed = true, legs: readonly { x: number; y: number }[] = [], later: readonly (readonly { x: number; y: number }[])[] = []): void {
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
    const area = this.touch
      ? { x: paper.x + 2, y: paper.y + 16, w: paper.w - 4, h: paper.h - 16 - 12 }
      : { x: paper.x + 8, y: paper.y + 20, w: paper.w - 16, h: paper.h - 38 };
    const baseFit = chartFit(WORLD, area);
    const zoom = CHART_ZOOMS[this.zoomIndex] ?? 1;
    const fit = zoomedFit(baseFit, WORLD, area, zoom, this.centre);
    // The centre follows what the fit allowed (the edges hold the picture back), so a drag never "winds up" beyond the sea.
    if (this.zoomIndex === 0) this.centre = { x: (WORLD.minX + WORLD.maxX) / 2, y: (WORLD.minY + WORLD.maxY) / 2 };
    else this.centre = { x: WORLD.minX + (area.x + area.w / 2 - fit.x) / fit.scale, y: WORLD.minY + (area.y + area.h / 2 - fit.y) / fit.scale };
    this.fit = fit;
    this.baseFit = baseFit;
    this.panel = area;
    const at = (p: { x: number; y: number }): { x: number; y: number } => toChart(fit, WORLD, p);
    const nw = at({ x: WORLD.minX, y: WORLD.minY });
    const se = at({ x: WORLD.maxX, y: WORLD.maxY });
    const clip = area;
    const sx0 = Math.max(nw.x, clip.x);
    const sy0 = Math.max(nw.y, clip.y);
    g.fillStyle(SEA, 1);
    g.fillRect(sx0, sy0, Math.min(se.x, clip.x + clip.w) - sx0, Math.min(se.y, clip.y + clip.h) - sy0);
    g.lineStyle(1, INK, 0.18);
    const line = (ax: number, ay: number, bx: number, by: number): void => {
      const c = clipSegment({ x: ax, y: ay }, { x: bx, y: by }, clip);
      if (c) g.lineBetween(c[0].x, c[0].y, c[1].x, c[1].y);
    };
    for (let x = Math.ceil(WORLD.minX / GRID_METRES) * GRID_METRES; x < WORLD.maxX; x += GRID_METRES) line(at({ x, y: 0 }).x, nw.y, at({ x, y: 0 }).x, se.y);
    for (let y = Math.ceil(WORLD.minY / GRID_METRES) * GRID_METRES; y < WORLD.maxY; y += GRID_METRES) line(nw.x, at({ x: 0, y }).y, se.x, at({ x: 0, y }).y);

    // Labels never lie on each other (M3b 3d): the ports' names are placed first, then the islands'.
    const placed: LabelBox[] = [];
    PORTS.forEach((port, i) => {
      const c = at(port);
      const label = this.portNames[i];
      if (!label || !insideRect(c, clip, 8)) return;
      label.setText(said(port.name));
      const x = Math.round(c.x);
      const y = Math.round(c.y);
      const w = label.width;
      const h = label.height;
      placed.push({ x: x - 6, y: y - 12, w: 12, h: 18 }); // the dot and its flag
      // E1-4: a name that would run off the paper (English Harbour at the east edge) goes to the other side of the dot
      const places = [{ x: x + 7, y: y - h / 2 }, { x: x - 7 - w, y: y - h / 2 }, { x: x - w / 2, y: y + 6 }, { x: x - w / 2, y: y - 12 - h }];
      const onPaper = places.filter((c) => c.x >= clip.x && c.x + w <= clip.x + clip.w);
      const box = placeLabel(placed, w, h, [...onPaper, ...places.filter((c) => !onPaper.includes(c))], true);
      if (box) label.setPosition(Math.round(box.x), Math.round(box.y + h / 2));
    });
    const islandNames: { name: Phaser.GameObjects.Text; cx: number; top: number; bottom: number }[] = [];

    // Land: the reef, and the islands you have seen.
    ISLANDS.forEach((island, i) => {
      const name = this.names[i];
      const known = isKnown(state, island);
      name?.setVisible(false);
      if (!known) return;
      const chartPoints = island.points.map((p) => at(p));
      const points = clipPolygon(chartPoints, clip).map((c) => new Phaser.Math.Vector2(c.x, c.y));
      if (points.length < 3) return;
      g.fillStyle(island.kind === 'reef' ? REEF : LAND, 1);
      g.fillPoints(points, true);
      if (island.kind === 'reef') return;
      g.lineStyle(1, INK, 0.9);
      chartPoints.forEach((c, k) => {
        const d = chartPoints[(k + 1) % chartPoints.length]!;
        const seg = clipSegment(c, d, clip);
        if (seg) g.lineBetween(seg[0].x, seg[0].y, seg[1].x, seg[1].y);
      });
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
      if (box && insideRect({ x: box.x, y: box.y }, clip) && insideRect({ x: box.x + w, y: box.y + h }, clip)) n.name.setPosition(Math.round(box.x + w / 2), Math.round(box.y + h / 2)).setVisible(true);
    }

    // The port (every captain knows where it is): an anchor-red square in a white ring.
    PORTS.forEach((port, i) => {
      const c = at(port);
      const shown = insideRect(c, clip, 8);
      this.portNames[i]?.setVisible(shown);
      const flag = this.portFlags[i];
      if (!shown) {
        flag?.setVisible(false);
        return;
      }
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

    // LS-1 (D110): finds at sea you know of: wreckage a brown cross, a bottle a green drop, castaways an orange fire with smoke.
    for (const f of this.finds) {
      const c = at(f);
      if (!insideRect(c, clip, 6)) continue;
      const x = Math.round(c.x);
      const y = Math.round(c.y);
      if (f.kind === 'castaways') {
        g.fillStyle(0xe8751a, 1);
        g.fillTriangle(x - 3, y + 2, x, y - 3, x + 3, y + 2);
        g.fillStyle(0x8a8a8a, 0.8);
        g.fillCircle(x + 1, y - 6, 2);
        g.fillCircle(x + 3, y - 9, 1.5);
      } else if (f.kind === 'bottle') {
        g.fillStyle(0x2f8f4e, 1);
        g.fillCircle(x, y, 2.5);
        g.lineStyle(1, 0x1d5a31, 1);
        g.strokeCircle(x, y, 4);
      } else {
        g.lineStyle(2, 0x6b4526, 1);
        g.lineBetween(x - 3, y - 3, x + 3, y + 3);
        g.lineBetween(x - 3, y + 3, x + 3, y - 3);
      }
    }

    // LS-4 (D110): treasure maps: a dashed brown circle (the chest is somewhere inside), a red X once your lookout saw the beach mark;
    // secret places you found: a cove = a small anchor mark, a wreck = a skull-less cross in a ring, the ice cove = a white star.
    for (const m of this.treasure.circles) {
      const c = at({ x: m.cx, y: m.cy });
      const r = Math.max(6, m.r * fit.scale);
      if (!insideRect(c, clip, r)) continue;
      g.lineStyle(1, 0x7a4a1c, 1);
      for (let k = 0; k < 16; k += 2) g.beginPath().arc(Math.round(c.x), Math.round(c.y), r, (k * Math.PI) / 8, ((k + 1) * Math.PI) / 8).strokePath();
      if (m.x !== undefined && m.y !== undefined) {
        const xc = at({ x: m.x, y: m.y });
        g.lineStyle(2, 0xc0392b, 1);
        g.lineBetween(Math.round(xc.x) - 3, Math.round(xc.y) - 3, Math.round(xc.x) + 3, Math.round(xc.y) + 3);
        g.lineBetween(Math.round(xc.x) - 3, Math.round(xc.y) + 3, Math.round(xc.x) + 3, Math.round(xc.y) - 3);
      }
    }
    for (const q of this.treasure.places) {
      const c = at(q);
      if (!insideRect(c, clip, 6)) continue;
      const x = Math.round(c.x);
      const y = Math.round(c.y);
      if (q.kind === 'ice') {
        g.lineStyle(1, 0x6a8caa, 1);
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI) / 3;
          g.lineBetween(x - Math.cos(a) * 4, y - Math.sin(a) * 4, x + Math.cos(a) * 4, y + Math.sin(a) * 4);
        }
      } else if (q.kind === 'isle') {
        g.fillStyle(0x4f8a3c, 1);
        g.fillCircle(x, y, 3);
        g.lineStyle(1, 0x5a3d1f, 1);
        g.lineBetween(x, y + 3, x, y - 3);
      } else if (q.kind === 'wreck') {
        g.lineStyle(1, 0x5a3d1f, 1);
        g.strokeCircle(x, y, 4);
        g.lineBetween(x - 2, y, x + 2, y);
        g.lineBetween(x, y - 2, x, y + 2);
      } else {
        g.lineStyle(1, INK, 1);
        g.strokeCircle(x, y - 2, 1.5);
        g.lineBetween(x, y - 0.5, x, y + 3);
        g.lineBetween(x - 3, y + 1, x - 2, y + 3);
        g.lineBetween(x + 3, y + 1, x + 2, y + 3);
        g.lineBetween(x - 2, y + 3, x + 2, y + 3);
      }
    }

    // LS-3b: weather: a tinted disc the size of the cell with a sign (rain: drops, squall: dark cloud and a bolt, snow: a star); a waterspout: a red swirl.
    for (const w of this.weather.cells) {
      const c = at(w);
      const r = Math.max(5, w.radiusM * fit.scale);
      if (!insideRect(c, clip, r)) continue;
      const x = Math.round(c.x);
      const y = Math.round(c.y);
      const tint = w.kind === 'squall' ? 0x3d4a66 : w.kind === 'snow' ? 0xffffff : 0x4a86c8;
      g.fillStyle(tint, w.kind === 'snow' ? 0.4 : 0.28);
      g.fillCircle(x, y, r);
      g.lineStyle(1, tint, 0.9);
      g.strokeCircle(x, y, r);
      if (w.kind === 'snow') {
        g.lineStyle(1, 0x6a8caa, 1);
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI) / 3;
          g.lineBetween(x - Math.cos(a) * 5, y - Math.sin(a) * 5, x + Math.cos(a) * 5, y + Math.sin(a) * 5);
        }
      } else if (w.kind === 'squall') {
        g.fillStyle(0x2c3550, 1);
        g.fillCircle(x - 3, y - 1, 3);
        g.fillCircle(x + 1, y - 3, 3.5);
        g.fillCircle(x + 4, y, 2.5);
        g.fillRect(x - 5, y - 1, 11, 3);
        g.lineStyle(2, 0xffd84a, 1);
        g.lineBetween(x + 1, y + 2, x - 1, y + 5);
        g.lineBetween(x - 1, y + 5, x + 2, y + 5);
        g.lineBetween(x + 2, y + 5, x, y + 9);
      } else {
        g.lineStyle(1, 0x2a62a8, 1);
        for (const dx of [-4, 0, 4]) g.lineBetween(x + dx, y - 3, x + dx - 1, y + 1);
        g.lineBetween(x - 2, y + 3, x - 3, y + 6);
        g.lineBetween(x + 2, y + 3, x + 1, y + 6);
      }
    }
    for (const sp of this.weather.spouts) {
      const c = at(sp);
      if (!insideRect(c, clip, 8)) continue;
      const x = Math.round(c.x);
      const y = Math.round(c.y);
      g.lineStyle(2, 0xc0392b, 1);
      g.strokeCircle(x, y, 3);
      g.lineBetween(x - 6, y - 5, x + 6, y - 5);
      g.lineBetween(x - 4, y - 2, x + 4, y - 2);
      g.lineBetween(x - 2, y + 1, x + 2, y + 1);
      g.lineBetween(x, y + 3, x, y + 7);
    }

    // LS-5b: legends: whirlpool (a spiral), kraken (a purple head with arms), the Dutchman (a pale green ship with a glow); dashed ring while only a warning.
    for (const m of this.legends) {
      const c = at(m);
      if (!insideRect(c, clip, 10)) continue;
      const x = Math.round(c.x);
      const y = Math.round(c.y);
      if (m.kind === 'whirlpool') {
        g.fillStyle(0x0b2a3a, m.active ? 0.8 : 0.4);
        g.fillCircle(x, y, 7);
        g.lineStyle(1, 0xdff4f7, 1);
        g.beginPath();
        g.arc(x, y, 3, 0, 4.4, false);
        g.strokePath();
        g.beginPath();
        g.arc(x, y, 6, 3.1, 7.3, false);
        g.strokePath();
      } else if (m.kind === 'kraken') {
        g.fillStyle(0x4a3166, m.active ? 1 : 0.5);
        g.fillCircle(x, y, 4);
        g.lineStyle(2, 0x6a4a8a, 1);
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + 0.3;
          g.lineBetween(x + Math.cos(a) * 4, y + Math.sin(a) * 4, x + Math.cos(a + 0.4) * 9, y + Math.sin(a + 0.4) * 9);
        }
        g.fillStyle(0xf2e8a0, 1);
        g.fillRect(x - 2, y - 1, 1, 1);
        g.fillRect(x + 1, y - 1, 1, 1);
      } else if (m.kind === 'hydra') {
        // HYD-1: three necks out of a dark patch
        g.fillStyle(0x0d2f45, 0.85);
        g.fillCircle(x, y, 8);
        g.lineStyle(2, m.active ? 0x3a9a6c : 0x9cc4cc, 1);
        for (const d of [-1, 0, 1]) {
          g.lineBetween(x + d * 4, y + 5, x + d * 5, y - 3 - (d === 0 ? 3 : 0));
          g.fillStyle(m.active ? 0xff8a2a : 0x9cc4cc, 1);
          g.fillRect(x + d * 5 - 1, y - 5 - (d === 0 ? 3 : 0), 3, 3);
        }
      } else if (m.kind === 'sirens') {
        // FUN-2: a note of a song
        g.fillStyle(0x123048, 0.8);
        g.fillCircle(x, y, 9);
        g.fillStyle(0xf2d878, 1);
        g.fillRect(x + 1, y - 6, 2, 10);
        g.fillRect(x + 1, y - 6, 5, 2);
        g.fillRect(x - 3, y + 1, 5, 4);
      } else if (m.kind === 'dutchman') {
        g.fillStyle(0x59ffc4, 0.3);
        g.fillCircle(x, y, 9);
        g.fillStyle(0x0a1014, 1);
        g.fillTriangle(x - 6, y + 2, x + 6, y + 2, x + 4, y + 5);
        g.fillRect(x - 4, y - 5, 1, 7);
        g.fillRect(x, y - 6, 1, 8);
        g.fillRect(x + 3, y - 5, 1, 7);
        g.lineStyle(1, 0x59ffc4, 1);
        g.strokeCircle(x, y, 8);
      } else {
        g.fillStyle(0x7dff9a, 0.25);
        g.fillCircle(x, y, 8);
        g.fillStyle(0xcdeed8, 1);
        g.fillTriangle(x - 5, y + 2, x + 5, y + 2, x + 3, y + 4);
        g.fillRect(x - 4, y - 4, 1, 6);
        g.fillRect(x, y - 5, 1, 7);
        g.fillRect(x + 3, y - 4, 1, 6);
      }
    }

    // VIL-2: the villages, as your side last saw them: a hut, the flag (none: no flag), ? if never seen, your garrison in green.
    this.villages.forEach((v, i) => {
      const c = at(v);
      const shown = insideRect(c, clip, 6);
      while (this.villageFlags.length <= i) this.villageFlags.push(this.scene.add.image(0, 0, 'flag-pirates').setOrigin(0, 1).setScrollFactor(0).setDepth(122).setVisible(false));
      while (this.villageMarks.length <= i) this.villageMarks.push(this.scene.add.text(0, 0, '', textStyle('small', '#3d2c17')).setOrigin(0, 0.5).setScrollFactor(0).setDepth(122).setVisible(false));
      const flag = this.villageFlags[i]!;
      const mark = this.villageMarks[i]!;
      if (!shown) {
        flag.setVisible(false);
        mark.setVisible(false);
        return;
      }
      const x = Math.round(c.x);
      const y = Math.round(c.y);
      g.fillStyle(v.own ? 0x2e9e3e : 0x8a6238, 1);
      g.fillRect(x - 2, y - 1, 5, 4);
      g.fillTriangle(x - 3, y - 1, x + 0.5, y - 4, x + 4, y - 1);
      const key = v.shown && v.shown !== 'none' ? `flag-${v.shown}` : null;
      if (key && this.scene.textures.exists(key)) {
        if (flag.texture.key !== key) flag.setTexture(key);
        flag.setPosition(x + 3, y - 3).setVisible(true);
      } else flag.setVisible(false);
      const words = v.shown === null ? '?' : [v.own && v.men !== undefined ? String(v.men) : '', v.captain ?? ''].filter((w) => w !== '').join(' ');
      if (mark.text !== said(words)) mark.setText(said(words)).setColor(v.own ? '#1f6e2a' : '#3d2c17');
      mark.setPosition(x + (key ? 16 : 5), y).setVisible(words !== '');
    });

    // The other ships, where you saw them last.
    state.sightings.forEach((s, i) => {
      const c = at(s);
      const colour = s.sunk ? 0x6b6b6b : s.friend ? 0x2e9e3e : 0xc0392b; // M4e-5b: your prizes green
      let mark = this.marks[i];
      if (!insideRect(c, clip, 8)) {
        mark?.setVisible(false);
        this.shipFlags[i]?.setVisible(false);
        return;
      }
      this.arrow(g, c.x, c.y, s.headingRad, 4, colour, s.inSight || s.friend ? 1 : 0.4);
      // M4c-2 (your note 7 Dec): a ship whose flag was seen carries it on the chart (more faintly when it is out of sight now).
      const key = s.nation && !s.sunk && this.scene.textures.exists(`flag-${s.nation}`) ? `flag-${s.nation}` : null;
      let fl = this.shipFlags[i];
      if (key) {
        if (!fl) {
          fl = this.scene.add.image(0, 0, key).setOrigin(0, 1).setScrollFactor(0).setDepth(122);
          this.shipFlags[i] = fl;
        }
        fl.setTexture(key).setPosition(Math.round(c.x) + 4, Math.round(c.y) - 4).setAlpha(s.inSight || s.friend ? 1 : 0.5).setVisible(true);
      } else fl?.setVisible(false);
      if (!mark) {
        mark = this.scene.add.text(0, 0, '', textStyle('small', '#8a2a20')).setScrollFactor(0).setDepth(122);
        this.marks[i] = mark;
      }
      mark.setText(said(s.sunk ? 'sunk' : s.friend ? (s.prize ? 'prize' : 'friend') : s.inSight ? '' : '?')).setPosition(Math.round(c.x) - 3, Math.round(c.y) - 14).setVisible(true);
    });
    for (let i = state.sightings.length; i < this.marks.length; i++) this.marks[i]?.setVisible(false);
    for (let i = state.sightings.length; i < this.shipFlags.length; i++) this.shipFlags[i]?.setVisible(false);

    // JOB-1: the pins of your tasks, over everything on the paper; the number is the task's in the GOALS page.
    this.pinG.clear();
    for (const t of this.pinTexts) [t.no, t.note].forEach((x) => x.setVisible(false));
    this.pins.forEach((p, i) => {
      const c = at(p);
      if (!insideRect(c, clip, 0)) return;
      const t = (this.pinTexts[i] ??= {
        no: this.scene.add.text(0, 0, '', textStyle('main', '#3a2208')).setOrigin(0.5).setScrollFactor(0).setDepth(122.6),
        note: this.scene.add.text(0, 0, '', textStyle('small', '#7a2318')).setOrigin(0, 0.5).setStroke('#ece3c6', 3).setScrollFactor(0).setDepth(122.6),
      });
      if (p.radiusM !== undefined && p.radiusM * fit.scale > 4) this.pinG.lineStyle(1, 0xa8321f, 0.9).strokeCircle(c.x, c.y, p.radiusM * fit.scale);
      drawPin(this.pinG, c.x, c.y);
      paint(t.no.setVisible(true), p.mark ?? String(p.no)).setPosition(Math.round(c.x) + 1, Math.round(c.y) - 10);
      paint(t.note.setVisible(p.note !== undefined), p.note ?? '');
      const left = c.x + 12 + t.note.width > clip.x + clip.w; // no room at the right edge of the paper
      t.note.setPosition(Math.round(left ? c.x - 12 - t.note.width : c.x + 11), Math.round(c.y) - 11);
    });

    // D73: your route, from the ship through the points, numbered.
    const mine = at(me);
    let prev = mine;
    route.forEach((pt, i) => {
      const c = at(pt);
      g.lineStyle(1, 0x8a2a20, 0.9);
      {
        // M4g: the helmsman's way to the next point, round the land he knows (its turning points; the point itself last),
        // and between the later points.
        for (const lp of i === 0 ? legs.slice(0, -1) : (later[i - 1] ?? [])) {
          const l = at(lp);
          const s0 = clipSegment(prev, l, clip);
          if (s0) dashed(g, s0[0].x, s0[0].y, s0[1].x, s0[1].y);
          prev = l;
        }
      }
      const seg = clipSegment(prev, c, clip);
      if (seg) dashed(g, seg[0].x, seg[0].y, seg[1].x, seg[1].y);
      prev = c;
      if (!insideRect(c, clip, 6)) {
        this.pointLabels[i]?.setVisible(false);
        return;
      }
      const lifted = i === this.picked; // the picked point is yellow and bigger
      g.fillStyle(lifted ? 0xffc21a : 0xffffff, 1);
      g.fillCircle(Math.round(c.x), Math.round(c.y), lifted ? 6 : 4);
      g.lineStyle(1, 0x8a2a20, 1);
      g.strokeCircle(Math.round(c.x), Math.round(c.y), lifted ? 6 : 4);
      this.pointLabels[i]?.setPosition(Math.round(c.x) + 5, Math.round(c.y) - 12).setVisible(true);
    });
    for (let i = route.length; i < this.pointLabels.length; i++) this.pointLabels[i]?.setVisible(false);

    // Your ship: a yellow arrow with a dark edge.
    if (insideRect(mine, clip, 8)) {
      this.arrow(g, mine.x, mine.y, me.headingRad, 6, 0x3d2c17, 1);
      this.arrow(g, mine.x, mine.y, me.headingRad, 4, 0xffc21a, 1);
    }

    // Notes: title, wind, scale bar, how to close.
    this.title.setPosition(paper.x + 8, paper.y + 7).setVisible(true);
    const from = headingRadToBearingDeg(wind.fromRad);
    this.windText.setText(said(`wind from ${compassPoint(from)}`)).setVisible(true);
    this.windText.setPosition(paper.x + paper.w - 8 - this.windText.width - (this.touch ? CLOSE_BOX + 6 : 26), paper.y + 7); // E1-4: the cross is on a computer too
    const barX = paper.x + 8;
    const barY = paper.y + paper.h - 9;
    const km = 1000 * fit.scale;
    g.lineStyle(1, INK, 1);
    g.lineBetween(barX, barY, barX + km, barY);
    g.lineBetween(barX, barY - 2, barX, barY + 2);
    g.lineBetween(barX + km, barY - 2, barX + km, barY + 2);
    const zoomNote = zoom > 1 ? `${tr('1 km')}  x${zoom}` : tr('1 km');
    if (this.scaleText.text !== zoomNote) this.scaleText.setText(zoomNote);
    this.scaleText.setPosition(Math.round(barX + km + 4), barY - 5).setVisible(true);
    // [+] and [-]: bottom left on a computer, the right edge on a touch screen.
    const zy = this.touch ? Math.round(paper.y + paper.h / 2 - 34) : Math.round(paper.y + paper.h - 36);
    const zx = this.touch ? Math.round(paper.x + paper.w - this.zoomInButton.width - 6) : paper.x + 8;
    this.zoomInButton.setPosition(zx, zy).setVisible(true).setAlpha(this.zoomIndex < CHART_ZOOMS.length - 1 ? 1 : 0.4);
    this.zoomOutButton.setPosition(this.touch ? zx : zx + this.zoomInButton.width + 4, this.touch ? zy + this.zoomInButton.height + 6 : zy).setVisible(true).setAlpha(this.zoomIndex > 0 ? 1 : 0.4);
    const verb = this.touch ? 'tap' : 'click';
    const closeHow = !routeAllowed ? 'tap to close' : 'hold: route';
    const howTo = this.routeMode ? (this.picked >= 0 ? `${verb} the new place for point ${this.picked + 1}` : this.touch ? 'tap: new point (4 max) or pick one up' : `${verb}: new point (4 max) or pick one up  M: done`) : this.touch ? closeHow : !routeAllowed ? 'M or click: close' : 'click: route point  M: close';
    if (this.foot.text !== said(howTo)) this.foot.setText(said(howTo));
    this.foot.setVisible(true);
    this.foot.setPosition(paper.x + paper.w - 8 - this.foot.width, paper.y + paper.h - (this.touch ? 11 : 14));
    this.title.setText(tr(this.routeMode ? 'CHART - ROUTE' : 'CHART'));
    // E1-4 (your wish 15 Dec): the cross is on a computer too (it was for touch only).
    this.closeButton.setVisible(true);
    this.closeButton.setPosition(Math.round(paper.x + paper.w - this.closeButton.width - 4), paper.y + 3);
    if (routeAllowed && !this.touch) {
      const does = this.routeMode ? tr('DONE') : tr('ROUTE');
      if (this.routeButton.text !== does) this.routeButton.setText(does);
      const bx = Math.round(paper.x + paper.w / 2 - 70);
      const by = Math.round(paper.y + paper.h - 16);
      this.routeButton.setPosition(bx, by).setVisible(true);
      this.ordersButton.setPosition(bx + this.routeButton.width + 6, by).setVisible(true);
      this.clearButton.setPosition(bx + this.routeButton.width + this.ordersButton.width + 12, by).setVisible(route.length > 0);
    } else {
      this.routeButton.setVisible(false);
      // Touch: CLEAR stands under the title, while there is a route.
      this.ordersButton.setPosition(paper.x + 6, paper.y + 24).setVisible(this.touch && routeAllowed);
      this.clearButton.setPosition(paper.x + 6, paper.y + 24 + this.ordersButton.height + 6).setVisible(this.touch && routeAllowed && route.length > 0);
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
