import Phaser from 'phaser';
import mapPicture from '../data/mapPicture.json';
import { QUAY_SHIPS, SHIP_CLASSES } from '../sim/data';
import { PORTS } from '../sim/port';
import { sailTint } from '../view/sailColour';
import { showShip, showSails } from './ShipArt';
import type { ArtChoice } from './ShipArt';
import { paint, paintRaw, textStyle, snap } from './text';
import { hash01 } from '../view/mapDetail';
import { showCannon } from './CannonArt';
import { boatsAt, gullAt, gullCount, gunBearing, houseOf, ownerFlag, ROOFS, sidePiers, storeysOf, townBox, wallHeightM } from '../view/portTown';
import type { Box, House, TownData } from '../view/portTown';

// M3b (review 28 Nov): the port towns of the Caribbean map, drawn once into one picture per town (the same
// way as the map tiles: Graphics, then generateTexture), and the owner's flag on a pole, drawn at screen size
// so it reads at any zoom. Where the houses stand is decided by tools/build_map.py (data/mapPicture.json).
// A picture only: the shore guns' rules are in sim/law.ts, the port's in sim/port.ts.

const PX = 2; // texture pixels per metre (houses of 6-12 m need more than one pixel a metre)
const ROAD = 0xc7a36a;
const PIER = 0x6f5233;
const PLANKS = 0x9a774a;
const TOWER = 0xcfc4a8;
const STONE = 0x8d8878;
const STONE_DARK = 0x5f5b50;
const FORT_WALL_M = 5; // the height of the fort walls (the guns on them are lifted by it)
const POLE = 0x3b2b1a;
const FLAG_SCALE = 2; // the flag pictures of scenes/ShipBars.ts (14 x 10) at twice their size
const POLE_PX = 26;
const BOX_MARGIN_M = 40; // room round the town for the fort, the boats at the piers and the shore guns
const YARD = 0xc9b48a;
const PATH = 0xb8945a;
const WALLS = [0xe4dac2, 0xe9d3a6, 0xd9c3b5, 0xcfd6c4] as const; // plaster: cream, ochre, pale pink, pale green
const HULL = 0x5a3a22;
const HULL_LIGHT = 0x8a5e38;
const SAIL = 0xf3ecd8;

interface Placed {
  image: Phaser.GameObjects.Image;
  box: Box;
  pole: Phaser.GameObjects.Graphics;
  flag: Phaser.GameObjects.Image | null;
  flagX: number;
  flagY: number;
  centre: { x: number; y: number };
  portX: number; // HC-4: the buoy
  portY: number;
  gulls: Phaser.GameObjects.Image[];
  label: Phaser.GameObjects.Text | null;
  portName: string | null; pier: readonly number[];
  cannons: { image: Phaser.GameObjects.Image; x: number; y: number; aim: number }[]; // MP 18
}

/** 3y: a ship lying still at a pier: the real ship picture (hull, cloth, a flag at the stern). */
interface QuayModel {
  hull: Phaser.GameObjects.Image;
  sails: Phaser.GameObjects.Image;
  flag: Phaser.GameObjects.Image | null;
  x: number;
  y: number;
  headingRad: number;
  shipClass: string;
  tint: number;
  length: number;
}

/** Where a shore gun stands in the town's picture (a gun in the fort is lifted onto the wall), in metres. */
function gunSpot(town: TownData, gun: { x: number; y: number }): { x: number; y: number; inFort: boolean } {
  const f = town.fort;
  const inFort = f !== undefined && Math.abs(gun.x - f.x) <= f.half + 4 && Math.abs(gun.y - f.y) <= f.half + 4;
  return { x: gun.x - (inFort ? FORT_WALL_M * 0.45 : 0), y: gun.y - (inFort ? FORT_WALL_M : 0) - 0.8, inFort };
}

export class PortTowns {
  private readonly placed: Placed[] = [];
  private readonly quay: QuayModel[] = [];

  /** Make it after scenes/ShipBars.ts: the flag pictures (`flag-<nation>`) are made there. */
  constructor(scene: Phaser.Scene, onName: (port: string) => void = () => undefined) {
    this.makeGullTextures(scene);
    const towns: readonly TownData[] = mapPicture.towns ?? [];
    for (const town of towns) {
      const found = PORTS.find((p) => p.name === town.port);
      if (!found && !town.village) continue; // the test sea (Vitest) has other ports
      // a village has no port: its "anchorage" is the sea end of its pier, and no guns
      const port = found ?? { x: town.pier[2] ?? town.flag.x, y: town.pier[3] ?? town.flag.y, guns: [] as { x: number; y: number }[] };
      const guns = port.guns ?? [];
      const box = townBox(town, guns, BOX_MARGIN_M);
      const key = `town-${town.port}`;
      if (!scene.textures.exists(key)) this.draw(scene, key, town, box, guns, port);
      const image = scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(0.55);
      const pole = scene.add.graphics().setDepth(0.95);
      if (!town.village) {
        pole.fillStyle(POLE, 1).fillRect(-1, -POLE_PX, 2, POLE_PX);
        pole.fillStyle(0x000000, 0.3).fillEllipse(0, 0, 8, 3);
      }
      const nation = town.village ? null : ownerFlag(town.owner);
      const flag = nation && scene.textures.exists(`flag-${nation}`) ? scene.add.image(0, 0, `flag-${nation}`).setOrigin(0, 0).setScale(FLAG_SCALE).setDepth(0.95) : null;
      const gulls: Phaser.GameObjects.Image[] = [];
      for (let k = 0; k < (town.village ? 2 : gullCount(town.size)); k++) gulls.push(scene.add.image(0, 0, 'gull-a').setDepth(4.2).setVisible(false));
      const sq = (town.plazas ?? [])[0] as number[] | undefined;
      const centre = { x: (sq?.[0] ?? town.flag.x) * 0.5 + port.x * 0.5, y: (sq?.[1] ?? town.flag.y) * 0.5 + port.y * 0.5 };
      // M3b 3i (your wish 30 Nov): the port's name in the world, small and clear, above the flag pole.
      const label = town.village ? null : scene.add.text(0, 0, town.port.toUpperCase(), { ...textStyle('small', '#ffffff'), stroke: '#10202c', strokeThickness: 3 }).setOrigin(0.5, 1).setDepth(0.97);
      label?.setInteractive().on('pointerdown', () => onName(town.port)); // UI-6: a tap on the name opens the port card
      if (!town.village) {
        // 13c: the same list as the solid hulls of the sim (sim/quay.ts, QUAY_SHIPS): two, three or four ships by the size of the port
        (QUAY_SHIPS[town.port] ?? []).forEach((q, k) => {
          const id = Math.round(Math.abs(q.x * 3 + q.y * 7)) + k * 13; // a number of its own for the sail colour lot
          const hull = scene.add.image(0, 0, `box-${q.shipClass}-enemy`).setDepth(0.9);
          const sails = scene.add.image(0, 0, `box-${q.shipClass}-enemy`).setDepth(0.91).setVisible(false);
          const flagKey = nation ? `flag-${nation}` : '';
          const qflag = flagKey && scene.textures.exists(flagKey) ? scene.add.image(0, 0, flagKey).setOrigin(0.5, 1).setScale(1).setDepth(0.96) : null;
          this.quay.push({ hull, sails, flag: qflag, x: q.x, y: q.y, headingRad: q.headingRad, shipClass: q.shipClass, tint: sailTint(7, id, true, false), length: SHIP_CLASSES[q.shipClass]?.length ?? 50 });
        });
      }
      const cannons = guns.map((gun, i) => ({ image: scene.add.image(0, 0, 'cannon_field_1x', 0).setDepth(0.57 + gun.y * 1e-7), ...gunSpot(town, gun), aim: gunBearing(town, i, gun, port) }));
      this.placed.push({ cannons, image, box, pole, flag, flagX: town.flag.x, flagY: town.flag.y, centre, portX: port.x, portY: port.y, gulls, label, portName: town.village ? null : town.port, pier: town.pier });
    }
  }

  /** HC-4: the ports (not villages) as spots for portHitIndex, in the order of `names`. */
  spots(): { name: string; x: number; y: number; townX: number; townY: number }[] {
    return this.placed.filter((p) => p.portName).map((p) => ({ name: p.portName as string, x: p.portX, y: p.portY, townX: p.centre.x, townY: p.centre.y }));
  }

  /** TAV-4: the two ends of a port's main pier (world metres): [from the shore], [its head]. */
  pierOf(name: string): { foot: { x: number; y: number }; head: { x: number; y: number } } | null {
    const p = this.placed.find((q) => q.portName === name);
    if (!p) return null;
    const [x0, y0, x1, y1] = p.pier;
    return { foot: { x: x0 ?? p.portX, y: y0 ?? p.portY }, head: { x: x1 ?? p.portX, y: y1 ?? p.portY } };
  }

  /** 3t: the counters under a port's name (`notes` by port name), or none (null: the name only). */
  setNotes(notes: ReadonlyMap<string, string> | null): void {
    for (const p of this.placed) {
      if (!p.label || !p.portName) continue;
      const note = notes?.get(p.portName);
      paint(p.label, note ? `${p.portName.toUpperCase()}\n${note}` : p.portName.toUpperCase());
    }
  }

  /** UI-6: a poor port's name is written in a warm red (the one state sign left on the field; the rest is on the card). */
  setPoor(poor: ReadonlySet<string>): void {
    for (const p of this.placed) if (p.label && p.portName) paintRaw(p.label, p.label.text, poor.has(p.portName) ? '#ffb0a0' : '#ffffff'); // (paint: only when the colour changes)
  }

  /** Two tiny gull pictures (wings up, wings down), made once. */
  private makeGullTextures(scene: Phaser.Scene): void {
    if (scene.textures.exists('gull-a')) return;
    const g = scene.make.graphics(new Phaser.Math.Vector2(0, 0), false);
    g.fillStyle(0xffffff, 1).fillRect(0, 0, 2, 1).fillRect(3, 0, 2, 1).fillRect(2, 1, 1, 1);
    g.generateTexture('gull-a', 5, 2);
    g.clear();
    g.fillStyle(0xe8edf0, 1).fillRect(0, 1, 2, 1).fillRect(3, 1, 2, 1).fillRect(2, 0, 1, 2);
    g.generateTexture('gull-b', 5, 2);
    g.destroy();
  }

  /** s = screen pixels per metre; seconds = the clock of the world (the gulls fly by it). */
  update(s: number, seconds = 0, art: ArtChoice = 0, detailAtZoom = false, turnRad = 0): void {
    for (const m of this.quay) {
      showShip(m.hull, m.shipClass, 'enemy', art, detailAtZoom, m.x, m.y, m.headingRad, s, turnRad);
      showSails(m.sails, m.hull, m.shipClass, art, detailAtZoom, s, m.tint, false);
      if (m.flag) {
        // the flag at the stern, a little above the deck: stern = behind the middle along the heading
        const back = m.length * 0.42;
        m.flag.setPosition(Math.round((m.x - Math.cos(m.headingRad) * back) * s), Math.round((m.y - Math.sin(m.headingRad) * back) * s - 3 * s));
      }
    }
    for (const p of this.placed) {
      p.gulls.forEach((gull, k) => {
        const at = gullAt(p.centre, k, p.gulls.length, seconds);
        gull.setPosition(Math.round(at.x * s), Math.round(at.y * s)).setTexture(at.flap ? 'gull-a' : 'gull-b').setScale(Math.max(1, s)).setVisible(true);
      });
      p.image.setPosition(p.box.minX * s, p.box.minY * s).setScale(s / PX);
      for (const c of p.cannons) showCannon(c.image, 'field', c.x, c.y, c.aim, s, turnRad);
      const x = Math.round(p.flagX * s);
      const y = Math.round(p.flagY * s);
      p.pole.setPosition(x, y);
      p.flag?.setPosition(x + 1, y - POLE_PX);
      if (p.label) snap(p.label, x, y - POLE_PX - Math.round(5 * s) - 6);
    }
  }

  private draw(scene: Phaser.Scene, key: string, town: TownData, box: Box, guns: readonly { x: number; y: number }[], anchorage: { x: number; y: number }): void {
    const g = scene.make.graphics(new Phaser.Math.Vector2(0, 0), false);
    const X = (x: number): number => (x - box.minX) * PX;
    const Y = (y: number): number => (y - box.minY) * PX;
    const V = (p: { x: number; y: number }): Phaser.Math.Vector2 => new Phaser.Math.Vector2(X(p.x), Y(p.y));
    const circle = (x: number, y: number, r: number, colour: number, alpha = 1): void => {
      g.fillStyle(colour, alpha).fillCircle(X(x), Y(y), r * PX);
    };
    const rect = (x: number, y: number, w: number, h: number, colour: number, alpha = 1): void => {
      g.fillStyle(colour, alpha).fillRect(X(x), Y(y), w * PX, h * PX);
    };
    const poly = (pts: readonly { x: number; y: number }[], colour: number, alpha = 1): void => {
      g.fillStyle(colour, alpha).fillPoints(pts.map(V), true);
    };
    const P = (x: number, y: number): { x: number; y: number } => ({ x, y });
    // A tree in the three-quarter view: a shadow, a trunk, a round crown with a lit side.
    const tree = (x: number, y: number, r: number, crown = 0x3d7a2c, lit = 0x6fb04a): void => {
      g.fillStyle(0x000000, 0.25).fillEllipse(X(x + r * 0.4), Y(y), r * 2.2 * PX, r * 0.8 * PX);
      rect(x - 0.4, y - r * 1.3, 0.8, r * 1.3, 0x6b4a2a);
      circle(x, y - r * 1.9, r, crown);
      circle(x - r * 0.35, y - r * 2.25, r * 0.5, lit);
    };
    // A coconut palm: a leaning trunk and drooping fronds.
    const palm = (x: number, y: number, h: number): void => {
      g.fillStyle(0x000000, 0.22).fillEllipse(X(x + 1.5), Y(y), 5 * PX, 1.6 * PX);
      const topX = x + 1.2;
      const topY = y - h;
      g.lineStyle(1.1 * PX, 0x8a6a3c, 1).lineBetween(X(x), Y(y), X(topX), Y(topY));
      for (let k = 0; k < 7; k++) {
        const a = -Math.PI + (k / 6) * Math.PI; // from the left, over the top, to the right
        const len = 3.6 + (k % 2) * 0.8;
        const ex = topX + Math.cos(a) * len;
        const ey = topY + Math.sin(a) * len * 0.55 + len * 0.45; // the tips droop
        g.lineStyle(1 * PX, k % 2 === 0 ? 0x6fb04a : 0x3d7a2c, 1).lineBetween(X(topX), Y(topY), X(ex), Y(ey));
      }
      circle(topX, topY + 0.5, 0.7, 0x5b3d1d);
    };
    // ---- Buildings in one view: from above and a little from the south-east. A body is a prism: its top is lifted (and shifted
    // west) by its height, so its south and east walls show as strips; roofs are drawn from above with the ridge lifted.
    const mix = (c: number, f: number): number => {
      const r = Math.min(255, Math.round(((c >> 16) & 255) * f));
      const gr = Math.min(255, Math.round(((c >> 8) & 255) * f));
      const b = Math.min(255, Math.round((c & 255) * f));
      return (r << 16) | (gr << 8) | b;
    };
    const plasterOf = (h: House): number => WALLS[Math.floor(hash01(Math.round(h.x), Math.round(h.y), 7) * WALLS.length) % WALLS.length]!;
    // A prism: footprint (x0, y0, w, h), height `lift`; returns where its top rectangle is.
    const prism = (x0: number, y0: number, w: number, h: number, lift: number, wall: number): { tx: number; ty: number; ox: number } => {
      const ox = lift * 0.45;
      poly([P(x0 - ox, y0 + h - lift), P(x0 + w - ox, y0 + h - lift), P(x0 + w, y0 + h), P(x0, y0 + h)], mix(wall, 0.86)); // the south wall
      poly([P(x0 + w - ox, y0 - lift), P(x0 + w - ox, y0 + h - lift), P(x0 + w, y0 + h), P(x0 + w, y0)], mix(wall, 0.64)); // the east wall
      rect(x0, y0 + h - 0.7, w, 0.7, 0x4b4538, 0.5); // the foot of the south wall
      return { tx: x0 - ox, ty: y0 - lift, ox };
    };
    const groundShadow = (x0: number, y0: number, w: number, h: number, lift: number): void => {
      const dx = lift * 1.0 + 1.5;
      const dy = lift * 0.7 + 1;
      poly([P(x0 + 1, y0 + h), P(x0 + w, y0 + h), P(x0 + w, y0 + 2), P(x0 + w + dx, y0 + 2 + dy), P(x0 + w + dx, y0 + h + dy), P(x0 + dx, y0 + h + dy)], 0x000000, 0.26);
    };
    // A hip roof from above: four slopes, the ridge lifted by `rise` (so the north slope looks short and lit, the south one long).
    const hipRoof = (rx: number, ry: number, rw: number, rh: number, colour: number, rise: number): void => {
      const ex = rx - 0.8;
      const ey = ry - 0.8;
      const ew = rw + 1.6;
      const eh = rh + 1.6;
      const lit = mix(colour, 1.22);
      const mid = colour;
      const dark = mix(colour, 0.7);
      if (ew >= eh) {
        const inset = eh * 0.42;
        const r1 = P(ex + inset, ey + eh / 2 - rise);
        const r2 = P(ex + ew - inset, ey + eh / 2 - rise);
        poly([P(ex, ey), P(ex + ew, ey), r2, r1], lit); // north
        poly([P(ex, ey + eh), P(ex + ew, ey + eh), r2, r1], mid); // south
        poly([P(ex, ey), P(ex, ey + eh), r1], mix(colour, 1.08)); // west hip
        poly([P(ex + ew, ey), P(ex + ew, ey + eh), r2], dark); // east hip
        for (let k = 1; k < 4; k++) {
          const t = k / 4;
          g.lineStyle(0.18 * PX, 0x000000, 0.22).lineBetween(X(r1.x + (ex - r1.x) * t * 0.9), Y(r1.y + (ey + eh - r1.y) * t), X(r2.x + (ex + ew - r2.x) * t * 0.9), Y(r2.y + (ey + eh - r2.y) * t)); // tile courses
        }
        g.lineStyle(0.5 * PX, 0x3a2418, 0.8).lineBetween(X(r1.x), Y(r1.y), X(r2.x), Y(r2.y)); // the ridge
      } else {
        const inset = ew * 0.42;
        const r1 = P(ex + ew / 2, ey + inset - rise);
        const r2 = P(ex + ew / 2, ey + eh - inset - rise);
        poly([P(ex, ey), P(ex, ey + eh), r2, r1], lit); // west
        poly([P(ex + ew, ey), P(ex + ew, ey + eh), r2, r1], dark); // east
        poly([P(ex, ey), P(ex + ew, ey), r1], mix(colour, 1.12)); // north hip
        poly([P(ex, ey + eh), P(ex + ew, ey + eh), r2], mid); // south hip
        g.lineStyle(0.5 * PX, 0x3a2418, 0.8).lineBetween(X(r1.x), Y(r1.y), X(r2.x), Y(r2.y));
      }
      g.lineStyle(0.3 * PX, 0x000000, 0.35).strokeRect(X(ex), Y(ey), ew * PX, eh * PX); // the eaves line
    };
    const windowsOn = (x0: number, y0: number, w: number, h: number, lift: number, ox: number, count: number, storeys: number): void => {
      for (let st = 0; st < storeys; st++) {
        for (let k = 0; k < count; k++) {
          const t = (k + 0.5) / count;
          const wx = x0 + t * w - ox * (0.35 + st * 0.3);
          const wy = y0 + h - lift * (0.38 + st * 0.42) - 0.4;
          rect(wx - 0.5, wy - 0.5, 1, 1, 0x2f3b46);
          rect(wx - 0.5, wy - 0.5, 0.4, 0.4, 0x7ea0b8);
        }
      }
    };
    const doorOn = (x0: number, y0: number, w: number, h: number, ox: number, lift: number, width: number): void => {
      const dxm = x0 + w / 2 - ox * 0.3;
      rect(dxm - width / 2, y0 + h - Math.min(2.2, lift * 0.8), width, Math.min(2.2, lift * 0.8), 0x4a3020);
    };
    // A house (or a hut in a village): a body, a hip roof, a door and windows on the south wall, perhaps a chimney.
    const drawHouse = (h: House, village: boolean): void => {
      const r1 = hash01(Math.round(h.x), Math.round(h.y), 7);
      const storeys = village ? 1 : storeysOf(h, hash01(Math.round(h.x), Math.round(h.y), 9));
      const lift = wallHeightM(h, storeys) * 0.55;
      const x0 = h.x - h.w / 2;
      const y0 = h.y - h.h / 2;
      const wall = village ? 0xd7c49a : plasterOf(h);
      const roof = village ? 0xc9a45a : (ROOFS[h.roof] ?? 0xa4532f);
      groundShadow(x0, y0, h.w, h.h, lift);
      const { tx, ty, ox } = prism(x0, y0, h.w, h.h, lift, wall);
      doorOn(x0, y0, h.w, h.h, ox, lift, 1.5);
      windowsOn(x0, y0, h.w, h.h, lift, ox, Math.max(1, Math.floor(h.w / 4)), storeys);
      rect(x0 + h.w - ox, y0 + h.h * 0.4 - lift * 0.5, ox, 0.9, 0x2f3b46, 0.8); // a window in the east wall
      hipRoof(tx, ty, h.w, h.h, roof, Math.min(3.4, 1.2 + Math.min(h.w, h.h) * 0.22));
      if (r1 < 0.3 && !village) {
        rect(tx + h.w * 0.62, ty + h.h * 0.25, 1.6, 1.6, 0x6f6a5f); // a chimney
        rect(tx + h.w * 0.62, ty + h.h * 0.25 + 1.6, 1.6, 0.6, 0x3a3a35);
      }
    };
    // A warehouse on the quay: long, low, dark roof, big doors on the south wall, crates and barrels in front.
    const drawWarehouse = (h: House): void => {
      const x0 = h.x - h.w / 2;
      const y0 = h.y - h.h / 2;
      const lift = 3.4;
      groundShadow(x0, y0, h.w, h.h, lift);
      const { tx, ty, ox } = prism(x0, y0, h.w, h.h, lift, 0xcdbd98);
      for (let k = 0; k < 2; k++) rect(x0 + h.w * (0.22 + k * 0.4) - ox * 0.2, y0 + h.h - 2.3, 3.2, 2.3, 0x4a3020); // big doors
      hipRoof(tx, ty, h.w, h.h, 0x6b5a48, 1.1);
      rect(x0 + h.w + 0.6, y0 + h.h - 2.4, 1.8, 1.8, 0x8a5e38); // crates
      rect(x0 + h.w + 0.6, y0 + h.h - 2.4, 1.8, 0.5, 0xb28450);
      circle(x0 + h.w * 0.5, y0 + h.h + 1.6, 0.9, 0x6b4a2a); // barrels
      circle(x0 + h.w * 0.5 + 2, y0 + h.h + 1.9, 0.9, 0x5a3d22);
    };
    // M3b 3ad: a barracks: a long low whitewashed house, a slate-brown roof, a door and a row of windows, a flag on a short pole.
    const drawBarracks = (h: House): void => {
      const x0 = h.x - h.w / 2;
      const y0 = h.y - h.h / 2;
      const lift = 3.2;
      groundShadow(x0, y0, h.w, h.h, lift);
      const { tx, ty, ox } = prism(x0, y0, h.w, h.h, lift, 0xe0d8c0);
      doorOn(x0, y0, h.w, h.h, ox, lift, 1.5);
      windowsOn(x0, y0, h.w, h.h, lift, ox, Math.max(2, Math.floor(h.w / 3.5)), 1);
      hipRoof(tx, ty, h.w, h.h, 0x7a4a3a, 1.4);
      rect(tx + h.w * 0.5 - 0.2, ty - 3, 0.4, 3, 0x3a2a18); // a flag pole
      rect(tx + h.w * 0.5 + 0.2, ty - 3, 2.2, 1.3, 0xd8d0b8);
    };
    // A house of the nobility: two storeys, cream walls, dark tiles, a balcony on the south wall, a walled garden in front.
    const drawNoble = (h: House): void => {
      const bh = h.h - 5;
      const x0 = h.x - h.w / 2;
      const y0 = h.y - h.h / 2;
      const lift = 4.8;
      const gy = y0 + bh;
      rect(x0 - 0.5, gy, h.w + 1, 5.2, 0x5f8a45); // the garden: lawn, hedge, a path, two trees
      rect(x0 - 0.5, gy + 4.6, h.w + 1, 0.6, 0x3c6b2c);
      rect(x0 - 0.5, gy, 0.6, 5.2, 0x3c6b2c);
      rect(x0 + h.w - 0.1, gy, 0.6, 5.2, 0x3c6b2c);
      rect(x0 + h.w / 2 - 0.7, gy, 1.4, 4.6, 0xd8cdb0);
      groundShadow(x0, y0, h.w, bh, lift);
      const { tx, ty, ox } = prism(x0, y0, h.w, bh, lift, 0xf0dfb4);
      rect(x0 - ox * 0.5 + 0.8, y0 + bh - lift * 0.5 - 0.4, h.w - 1.6, 0.8, 0x6b4a2a); // the balcony
      for (let k = 0; k < 6; k++) rect(x0 - ox * 0.5 + 1 + k * ((h.w - 2.2) / 5), y0 + bh - lift * 0.5 + 0.2, 0.4, 0.9, 0x3b2b1a);
      doorOn(x0, y0, h.w, bh, ox, lift, 1.8);
      windowsOn(x0, y0, h.w, bh, lift, ox, 3, 2);
      hipRoof(tx, ty, h.w, bh, 0x8a3f2a, 3);
      extra.push({ y: gy + 3.6, draw: () => { tree(x0 + 1.8, gy + 3.2, 1.5, 0x3f7d3a, 0x6aa84f); tree(x0 + h.w - 1.8, gy + 3.2, 1.5, 0x3f7d3a, 0x6aa84f); } });
    };
    // The town hall: wide, two storeys, an arcade on the south wall, a clock tower with a dome on the roof and a flag.
    const drawHall = (h: House, owner: string): void => {
      const x0 = h.x - h.w / 2;
      const y0 = h.y - h.h / 2;
      const lift = 5.8;
      rect(x0 - 3, y0 + h.h + 0.5, h.w + 6, 7, 0xd8cdb0, 0.95); // the paved square in front
      for (let k = 0; k < 3; k++) rect(x0 + h.w / 2 - 5 + k * 0.1, y0 + h.h + 0.6 + k * 0.5, 10 - k * 0.2, 0.3, 0xb8ac90); // steps
      groundShadow(x0, y0, h.w, h.h, lift);
      const { tx, ty, ox } = prism(x0, y0, h.w, h.h, lift, 0xe8dcc0);
      for (let k = 0; k < 5; k++) {
        const ax = x0 + 2.2 + k * ((h.w - 4.4) / 4) - ox * 0.18;
        rect(ax - 0.7, y0 + h.h - 2.8, 1.4, 2.8, 0x2f2a24); // the arcade
        circle(ax, y0 + h.h - 2.8, 0.7, 0x2f2a24);
      }
      windowsOn(x0, y0, h.w, h.h, lift, ox, 5, 1);
      hipRoof(tx, ty, h.w, h.h, 0x8a3f2a, 3.4);
      const cx0 = h.x - 2.6 - ox;
      const cy0 = ty + h.h * 0.34;
      const t = prism(cx0, cy0, 5.2, 5, 4.4, 0xe8dcc0); // the clock tower on the roof
      rect(t.tx, t.ty, 5.2, 5, 0xefe4c8);
      circle(cx0 + 2.6 - t.ox * 0.4, cy0 + 5 - 2.3, 1.1, 0xf8f4e8); // the clock
      g.lineStyle(0.25 * PX, 0x1a1a1a, 1).lineBetween(X(cx0 + 2.6 - t.ox * 0.4), Y(cy0 + 2.7), X(cx0 + 2.6 - t.ox * 0.4), Y(cy0 + 1.9)).lineBetween(X(cx0 + 2.6 - t.ox * 0.4), Y(cy0 + 2.7), X(cx0 + 3.3 - t.ox * 0.4), Y(cy0 + 2.9));
      circle(t.tx + 2.6, t.ty + 2.4, 2.9, 0xa4532f); // the dome
      circle(t.tx + 2.1, t.ty + 1.8, 1.2, 0xc9714a);
      rect(t.tx + 2.5, t.ty - 5, 0.4, 5, 0x3b2b1a); // flagstaff and flag
      rect(t.tx + 2.9, t.ty - 5, 3, 1.8, owner === 'spain' ? 0xd8a31a : owner === 'france' ? 0xf2f2f2 : 0xe8e8e8);
      if (owner === 'spain') rect(t.tx + 2.9, t.ty - 4.5, 3, 0.7, 0xc4262e);
      if (owner === 'england') rect(t.tx + 4.1, t.ty - 5, 0.7, 1.8, 0xc4262e);
      if (owner === 'france') rect(t.tx + 2.9, t.ty - 5, 1, 1.8, 0x2f5fa8);
    };
    // The church: a cross-shaped plan from above: a nave, a transept, a round apse at the back and a bell tower in front with a spire and a cross.
    const drawChurch = (h: House): void => {
      const cx = h.x;
      const y0 = h.y - h.h / 2;
      const base = y0 + h.h;
      const wall = 0xf1e9d6;
      const roof = ROOFS[h.roof] ?? 0x7f3f2a;
      const lift = 5.4;
      rect(cx - 6.5, base + 0.4, 13, 5, 0xd8cdb0, 0.95); // the paved front and steps
      rect(cx - 3.5, base + 0.4, 7, 0.6, 0xb8ac90);
      g.fillStyle(0x000000, 0.26).fillEllipse(X(cx + 5), Y(base + 2), (h.w + 10) * PX, (h.h * 0.55) * PX);
      // the apse: a half drum with a half cone
      circle(cx, y0 + 4.6, 3.6, mix(wall, 0.8));
      circle(cx - 1.2, y0 + 4.6 - lift, 3.6, mix(roof, 1.1));
      circle(cx - 2, y0 + 4.6 - lift - 0.6, 1.4, mix(roof, 1.4));
      // the nave
      const nv = prism(cx - 3.5, y0 + 4.6, 7, h.h - 4.6 - 5.4, lift, wall);
      hipRoof(nv.tx, nv.ty, 7, h.h - 4.6 - 5.4, roof, 2.6);
      // the transept, across the nave
      const trY = y0 + 5.8;
      const tr = prism(cx - h.w / 2, trY, h.w, 6, lift, wall);
      hipRoof(tr.tx, tr.ty, h.w, 6, roof, 2.4);
      rect(cx - h.w / 2 + 0.6 - tr.ox * 0.4, trY + 6 - lift * 0.55, 1, 1.8, 0x4a78b8); // stained glass
      rect(cx + h.w / 2 - 1.6 - tr.ox * 0.4, trY + 6 - lift * 0.55, 1, 1.8, 0xb8483c);
      // the bell tower in front
      const tH = 10.5;
      const tw = 6;
      const tx0 = cx - tw / 2;
      const ty0 = base - tw;
      groundShadow(tx0, ty0, tw, tw, tH);
      const tp = prism(tx0, ty0, tw, tw, tH, 0xd9d0b9);
      rect(tp.tx, tp.ty, tw, tw, 0xe6dcc4);
      rect(cx - 1 - tp.ox * 0.3, base - 2.9, 2, 2.9, 0x3a2f25); // the door
      circle(cx - 1 + 1 - tp.ox * 0.3, base - 2.9, 1, 0x3a2f25);
      circle(cx - tp.ox * 0.55, base - tH * 0.55, 0.95, 0x5b7c93); // a round window
      rect(cx - 0.9 - tp.ox * 0.85, base - tH * 0.9, 1.8, 2.1, 0x2a2018); // the belfry opening
      const ap = P(tp.tx + tw / 2, tp.ty + tw / 2 - 5.8); // the spire: a four-sided pyramid
      poly([P(tp.tx - 0.4, tp.ty - 0.4), P(tp.tx + tw + 0.4, tp.ty - 0.4), ap], mix(roof, 1.15));
      poly([P(tp.tx - 0.4, tp.ty - 0.4), P(tp.tx - 0.4, tp.ty + tw + 0.4), ap], mix(roof, 1.3));
      poly([P(tp.tx + tw + 0.4, tp.ty - 0.4), P(tp.tx + tw + 0.4, tp.ty + tw + 0.4), ap], mix(roof, 0.66));
      poly([P(tp.tx - 0.4, tp.ty + tw + 0.4), P(tp.tx + tw + 0.4, tp.ty + tw + 0.4), ap], roof);
      rect(ap.x - 0.25, ap.y - 2.8, 0.5, 2.8, 0x2a2018); // the cross
      rect(ap.x - 0.9, ap.y - 2.1, 1.8, 0.5, 0x2a2018);
    };
    // A round stone watch tower from above: a drum, a ring of merlons, a cone roof.
    const drawTower = (t: { x: number; y: number }): void => {
      const lift = 9;
      g.fillStyle(0x000000, 0.3).fillEllipse(X(t.x + 6), Y(t.y + 4), 14 * PX, 6 * PX);
      circle(t.x, t.y, 4.6, mix(TOWER, 0.66));
      const tx = t.x - lift * 0.45;
      const ty = t.y - lift;
      poly([P(t.x - 4.6, t.y), P(t.x + 4.6, t.y), P(tx + 4.6, ty), P(tx - 4.6, ty)], mix(TOWER, 0.8)); // the drum
      poly([P(t.x + 1.2, t.y + 0.1), P(t.x + 4.6, t.y), P(tx + 4.6, ty), P(tx + 1.2, ty)], mix(TOWER, 0.6));
      rect(tx - 0.3, ty + 3.6, 0.7, 1.8, 0x2a2018, 0.9); // slits
      rect(tx - 0.3, ty + 6.6, 0.7, 1.8, 0x2a2018, 0.9);
      circle(tx, ty, 4.6, TOWER);
      for (let k = 0; k < 8; k++) circle(tx + Math.cos((k / 8) * Math.PI * 2) * 3.9, ty + Math.sin((k / 8) * Math.PI * 2) * 3.9, 0.9, 0xb4ac96); // merlons
      const apex = P(tx, ty - 4.2);
      for (let k = 0; k < 8; k++) {
        const a0 = (k / 8) * Math.PI * 2;
        const a1 = ((k + 1) / 8) * Math.PI * 2;
        poly([P(tx + Math.cos(a0) * 3.6, ty + Math.sin(a0) * 3.6), P(tx + Math.cos(a1) * 3.6, ty + Math.sin(a1) * 3.6), apex], mix(0xa4532f, k < 4 ? 1.2 - k * 0.04 : 0.7 + (k - 4) * 0.05));
      }
      rect(apex.x - 0.2, apex.y - 2.4, 0.4, 2.4, 0x3b2b1a);
    };
    // A fort from above: a walled square with a bastion on each corner (diamonds), a yard with two barracks, a gate in the south wall.
    const drawFort = (f: { x: number; y: number; half: number; face: string; moat?: boolean }, owner: string): void => {
      const Hw = 5;
      const hf = f.half;
      const T = 5;
      const WALL_TOP = 0xb9b19b;
      rect(f.x - hf - 7, f.y - hf - 7, hf * 2 + 14, hf * 2 + 14, 0xcdb98c, 0.6); // the cleared ground round it
      if (f.moat) {
        // 3ab: the moat: a ditch of water 6 m wide round the walls (4 strips), a light edge on the land side, an earth causeway to the gate in the south wall
        const w0 = hf + 2;
        const w1 = hf + 8;
        rect(f.x - w1, f.y - w1, (w1 - w0) * 2 + hf * 2 + 4, w1 - w0, 0x2b6a92); // north
        rect(f.x - w1, f.y + w0, (w1 - w0) * 2 + hf * 2 + 4, w1 - w0, 0x2b6a92); // south
        rect(f.x - w1, f.y - w0, w1 - w0, w0 * 2, 0x2b6a92); // west
        rect(f.x + w0, f.y - w0, w1 - w0, w0 * 2, 0x2b6a92); // east
        rect(f.x - w1, f.y - w1, (w1 - w0) * 2 + hf * 2 + 4, 0.8, 0x8fc2dc, 0.7);
        rect(f.x - w1, f.y + w1 - 0.8, (w1 - w0) * 2 + hf * 2 + 4, 0.8, 0x8fc2dc, 0.7);
        rect(f.x - 4, f.y + w0, 8, w1 - w0, 0x8a6a3c); // the causeway
        rect(f.x - 4, f.y + w0, 8, 0.8, 0x6b4f2a);
      }
      g.fillStyle(0x000000, 0.25).fillRect(X(f.x - hf + 6), Y(f.y + hf), (hf * 2 + 8) * PX, 7 * PX);
      rect(f.x - hf + T, f.y - hf + T, hf * 2 - 2 * T, hf * 2 - 2 * T, YARD); // the yard
      rect(f.x - hf + T, f.y - hf + T, hf * 2 - 2 * T, 2.4, 0x000000, 0.14);
      const bastion = (bx: number, by: number): void => {
        const r = 11;
        const ox = Hw * 0.45;
        const B = [P(bx - r, by), P(bx, by - r), P(bx + r, by), P(bx, by + r)];
        const Tp = B.map((q) => P(q.x - ox, q.y - Hw));
        poly([B[3]!, B[2]!, Tp[2]!, Tp[3]!], mix(STONE, 0.78)); // the south-east face
        poly([B[0]!, B[3]!, Tp[3]!, Tp[0]!], mix(STONE, 0.62)); // the south-west face (turned from the sun)
        poly([B[2]!, B[1]!, Tp[1]!, Tp[2]!], mix(STONE, 0.7)); // the north-east face
        poly(Tp, WALL_TOP);
        poly([Tp[0]!, Tp[1]!, P((Tp[0]!.x + Tp[2]!.x) / 2, (Tp[1]!.y + Tp[3]!.y) / 2)], 0xffffff, 0.12);
        circle(bx - ox, by - Hw, 3.4, mix(STONE, 0.9)); // the gun platform on top
      };
      const wallBar = (x0: number, y0: number, w: number, h: number): void => {
        const p = prism(x0, y0, w, h, Hw, STONE);
        rect(p.tx, p.ty, w, h, WALL_TOP);
        if (w > h) for (let x = x0 + 2; x < x0 + w - 2; x += 4) rect(x - p.ox, p.ty - 0.9, 1.8, 0.9, mix(WALL_TOP, 1.1)); // merlons
      };
      wallBar(f.x - hf, f.y - hf, hf * 2, T); // north
      for (const sx of [-1, 1]) bastion(f.x + sx * hf, f.y - hf);
      wallBar(f.x - hf, f.y - hf + T, T, hf * 2 - 2 * T); // west
      wallBar(f.x + hf - T, f.y - hf + T, T, hf * 2 - 2 * T); // east
      for (const [bx, by, bw] of [[f.x - hf + T + 3, f.y - hf + T + 8, 15], [f.x + hf - T - 18, f.y - hf + T + 8, 15]] as const) {
        groundShadow(bx, by - 6, bw, 6, 3);
        const b = prism(bx, by - 6, bw, 6, 3, 0xe4dac2);
        hipRoof(b.tx, b.ty, bw, 6, 0x8a3f2a, 1.8);
      }
      rect(f.x - 0.4, f.y - 12, 0.8, 11, 0x3b2b1a); // the flagstaff
      const flag = owner === 'spain' ? 0xd8a31a : owner === 'france' ? 0xf2f2f2 : owner === 'pirates' ? 0x151515 : 0xe8e8e8;
      rect(f.x + 0.4, f.y - 12, 5, 3.2, flag);
      if (owner === 'pirates') rect(f.x + 2.2, f.y - 11.2, 1.2, 1.2, 0xf2f2f2); // a white skull dot
      if (owner === 'england') rect(f.x + 2.4, f.y - 12, 1, 3.2, 0xc4262e);
      if (owner === 'spain') rect(f.x + 0.4, f.y - 11.1, 5, 1.2, 0xc4262e);
      if (owner === 'france') rect(f.x + 0.4, f.y - 12, 1.7, 3.2, 0x2f5fa8);
      wallBar(f.x - hf, f.y + hf - T, hf * 2, T); // south: the front wall with the gate
      rect(f.x - 3 - Hw * 0.2, f.y + hf - 3.8, 6, 3.8, 0x2a2018);
      circle(f.x - Hw * 0.2, f.y + hf - 3.8, 3, 0x2a2018);
      for (const sx of [-1, 1]) bastion(f.x + sx * hf, f.y + hf);
    };
    // A shore gun from above, aimed at the way in: an earth bank with turf, a stone parapet round its back, the gun on its
    // carriage with trucks and a trail, balls and a powder barrel. (No crew: at this scale they would be as big as the gun.)
    const drawGun = (gun: { x: number; y: number }, aim: number, inFort: boolean, works = 0): void => {
      const ax = Math.cos(aim);
      const ay = Math.sin(aim);
      const { x: gx, y: gy } = gunSpot(town, gun);
      const loc = (u: number, v: number): { x: number; y: number } => ({ x: gx + ax * u - ay * v, y: gy + ay * u + ax * v });
      const ringR = works === 2 ? 13.4 : 10.4;
      if (!inFort && works > 0) {
        // M3b 3ad (your note 2 Dec): a closed breastwork round the gun. 1 = a ring of sandbags and stones; 2 = a mighty wall of cut stone with an earth fill.
        circle(gun.x + 1.6, gun.y + 1.8, ringR + 2.4, 0x000000, 0.28); // shadow on the ground
        circle(gun.x, gun.y - 0.8, ringR + 1.2, works === 2 ? 0x6f6a5c : 0x7a6a48); // the footing
        circle(gun.x, gun.y - 0.8, ringR - 2.6, 0x8c7850); // earth inside
        const n = works === 2 ? 30 : 22;
        for (let k = 0; k < n; k++) {
          const t = (k / n) * Math.PI * 2 + 0.2;
          const rr = ringR - 0.6;
          const cx = gun.x + Math.cos(t) * rr;
          const cy = gun.y - 0.8 + Math.sin(t) * rr;
          if (works === 2) {
            circle(cx + 0.7, cy + 1.2, 2.5, STONE_DARK); // a block: dark face, light top
            circle(cx, cy - 0.6, 2.5, k % 2 === 0 ? 0xb4ac96 : STONE);
          } else {
            circle(cx + 0.5, cy + 0.9, 1.9, k % 3 === 0 ? STONE_DARK : 0x8a7646); // a sandbag or a stone, shaded
            circle(cx, cy - 0.4, 1.9, k % 3 === 0 ? STONE : 0xcdb77c);
          }
        }
        if (works === 2) for (let k = 0; k < 15; k++) { // a second, inner course with merlons
          const t = (k / 15) * Math.PI * 2;
          circle(gun.x + Math.cos(t) * (ringR - 3.4), gun.y - 1.6 + Math.sin(t) * (ringR - 3.4), 1.4, k % 2 === 0 ? 0xc4bda8 : STONE);
        }
      }
      if (!inFort && works === 0) {
        circle(gun.x + 1.4, gun.y + 1.6, 11.4, 0x5c4d30); // the bank's shaded south-east side
        circle(gun.x, gun.y - 0.8, 10.6, 0x8c7850);
        circle(gun.x - 1.6, gun.y - 2.2, 6.2, 0xa28c5e, 0.5); // lit north-west slope
        for (let k = 0; k < 16; k++) {
          const t = (k / 16) * Math.PI * 2;
          circle(gun.x + Math.cos(t) * 9, gun.y - 0.8 + Math.sin(t) * 9, 0.9, k % 2 === 0 ? 0x5f7d3a : 0x7a6a45); // turf and fascines
        }
      }
      circle(gx, gy, 7.2, inFort ? 0x7e7a6c : 0x5c4a30); // the platform
      circle(gx, gy, 6.4, 0x7a5a38);
      for (let k = -2; k <= 2; k++) g.lineStyle(0.2 * PX, 0x3a2a18, 0.4).lineBetween(X(loc(-6, k * 2.4).x), Y(loc(-6, k * 2.4).y), X(loc(6, k * 2.4).x), Y(loc(6, k * 2.4).y)); // planks
      if (!inFort && works === 0) {
        // the stone parapet: an arc round the back, a dark outer face and a light top, with merlons
        for (let k = 0; k <= 14; k++) {
          const t = aim + Math.PI * (0.62 + (0.76 * k) / 14);
          circle(gx + Math.cos(t) * 8.6 + 0.9, gy + Math.sin(t) * 8.6 + 1.3, 1.7, STONE_DARK);
        }
        for (let k = 0; k <= 14; k++) {
          const t = aim + Math.PI * (0.62 + (0.76 * k) / 14);
          circle(gx + Math.cos(t) * 8.6, gy + Math.sin(t) * 8.6 - 0.7, 1.7, k % 2 === 0 ? 0xb4ac96 : STONE);
        }
      }
      // MP 18: the gun itself is a picture (CannonArt), laid on the platform; here only its balls and powder.
      for (const [u, v] of [[-7, 5.2], [-5.8, 5.6], [-6.4, 6.4]] as const) circle(loc(u, v).x, loc(u, v).y, 0.8, 0x1c1c1c); // balls
      const pb = loc(-5.5, -5.6); // a powder barrel
      circle(pb.x + 0.4, pb.y + 0.6, 1.5, 0x3a2412);
      circle(pb.x, pb.y, 1.5, 0x6b4a2a);
      g.lineStyle(0.25 * PX, 0x2a1a0c, 1).strokeCircle(X(pb.x), Y(pb.y), 0.9 * PX);
    };
    const extra: { y: number; draw: () => void }[] = [];
    const plazas = (town.plazas ?? []) as [number, number, number, number, string][];
    const squareAt = plazas.find((q) => q[4] === 'square');
    // 1. Streets (an earth road with a lighter middle and a dark edge), squares (paved, with a well and palms) and churchyards.
    for (const [x0, y0, x1, y1, wd] of town.streets ?? []) {
      g.lineStyle((wd! + 1.2) * PX, STONE_DARK, 0.45).lineBetween(X(x0!), Y(y0!), X(x1!), Y(y1!));
      g.lineStyle(wd! * PX, ROAD, 1).lineBetween(X(x0!), Y(y0!), X(x1!), Y(y1!));
      g.lineStyle((wd! - 2.2) * PX, PATH, 0.7).lineBetween(X(x0!), Y(y0!), X(x1!), Y(y1!));
    }
    for (const [px, py, pw, ph, kind] of plazas) {
      if (kind === 'yard') {
        g.fillStyle(0x6f9a4c, 1).fillRect(X(px - pw / 2), Y(py - ph / 2), pw * PX, ph * PX); // grass inside a low stone wall
        g.lineStyle(0.9 * PX, 0xb4ac96, 1).strokeRect(X(px - pw / 2), Y(py - ph / 2), pw * PX, ph * PX);
        rect(px - 1.2, py + 4, 2.4, ph / 2 - 4, 0xd8cdb0); // the path to the door
        for (const [dx, dy] of [[-12, -12], [12, -12], [-12, 12], [12, 12], [-13.5, 0], [13.5, 0]] as const) {
          const tx = px + dx;
          const ty = py + dy;
          extra.push({ y: ty, draw: () => tree(tx, ty, 1.8, 0x3f7d3a, 0x6aa84f) });
        }
        continue;
      }
      g.fillStyle(ROAD, 1).fillRect(X(px - pw / 2), Y(py - ph / 2), pw * PX, ph * PX);
      g.lineStyle(0.6 * PX, 0xb8ac90, 1).strokeRect(X(px - pw / 2 + 1), Y(py - ph / 2 + 1), (pw - 2) * PX, (ph - 2) * PX);
      if (kind === 'market') {
        // 3ac: a market: two rows of stalls (a plank table under a striped awning) with a gap between them for the crowd
        const colours = [0xc8553d, 0xe3b34a, 0x4f86b8, 0x5f9a54];
        const stallW = 6;
        const n = Math.max(2, Math.floor((pw - 4) / (stallW + 1.5)));
        for (let row = 0; row < 2; row++) {
          for (let k = 0; k < n; k++) {
            const sx = px - pw / 2 + 3 + k * ((pw - 6 - stallW) / Math.max(1, n - 1));
            const sy = py + (row === 0 ? -ph / 2 + 4.5 : ph / 2 - 3);
            const c = colours[(k + row * 2) % colours.length]!;
            extra.push({
              y: sy + 2,
              draw: () => {
                rect(sx, sy - 0.5, stallW, 2.6, 0x6a4a2a); // the table
                rect(sx + 0.4, sy - 4.6, stallW - 0.8, 3, c); // the awning
                rect(sx + 0.4, sy - 4.6, stallW - 0.8, 0.7, 0xf2ead2);
                rect(sx + 0.3, sy - 1.6, 0.5, 3.4, 0x3b2b1a); // two posts
                rect(sx + stallW - 0.8, sy - 1.6, 0.5, 3.4, 0x3b2b1a);
                rect(sx + 1.5, sy + 0.2, 1.6, 1.2, 0xd9a441); // goods
                rect(sx + 3.6, sy + 0.2, 1.4, 1.2, 0x7aa84a);
              },
            });
          }
        }
        continue;
      }
      circle(px, py, 2.8, STONE_DARK);
      circle(px, py, 2, 0x4f86b8); // the well
      for (const [dx, dy] of [[-pw / 2 + 2.5, -ph / 2 + 2.5], [pw / 2 - 2.5, -ph / 2 + 2.5], [-pw / 2 + 2.5, ph / 2 - 2.5], [pw / 2 - 2.5, ph / 2 - 2.5]] as const) {
        const x = px + dx;
        const y = py + dy;
        extra.push({ y, draw: () => palm(x, y, 7) });
      }
    }
    void squareAt;
    // 3. Piers (wharves) in the same side view as the houses: a deck of planks, its front face and piles under it, a stack of crates at the root.
    const piers = [town.pier, ...sidePiers(town.pier, town.size), ...(town.extraPiers ?? [])];
    piers.forEach((p, i) => {
      const [px0, py0, px1, py1] = p;
      if (px0 === undefined || py0 === undefined || px1 === undefined || py1 === undefined) return;
      const w = i === 0 ? 4.4 : 3.4;
      const len = Math.hypot(px1 - px0, py1 - py0) || 1;
      g.fillStyle(0x000000, 0.22).fillEllipse(X((px0 + px1) / 2 + 1.5), Y((py0 + py1) / 2 + 2.6), (Math.abs(px1 - px0) + w + 2) * PX, (Math.abs(py1 - py0) + 3) * PX); // shadow on the water
      for (let m = 2; m < len; m += 4.5) {
        const qx = px0 + ((px1 - px0) * m) / len;
        const qy = py0 + ((py1 - py0) * m) / len;
        rect(qx - 0.5, qy + w / 2 - 0.4, 1, 3.4, 0x2c1f12); // piles
      }
      g.lineStyle(w * PX, 0x4a3520, 1).lineBetween(X(px0), Y(py0 + 1.8), X(px1), Y(py1 + 1.8)); // the deck's front face
      g.lineStyle(w * PX, PIER, 1).lineBetween(X(px0), Y(py0), X(px1), Y(py1));
      g.lineStyle((w - 1.2) * PX, PLANKS, 1).lineBetween(X(px0), Y(py0 - 0.2), X(px1), Y(py1 - 0.2));
      rect(px0 - 2.2, py0 - 3.6, 4.4, 3.6, 0x8a5e38); // crates: a front, a top and a lit corner
      rect(px0 - 2.2, py0 - 3.6, 4.4, 1, 0xb28450);
      rect(px0 - 0.2, py0 - 3.6, 0.4, 3.6, 0x4a3520);
    });
    // 4. Boats along the piers, always upright: seen from the side, bow to the left or the right, a ripple under the keel.
    boatsAt(town.pier, town.size).forEach((b, k) => {
      const face = hash01(Math.round(b.x), Math.round(b.y), 31 + k) < 0.5 ? -1 : 1; // which way the bow points on the screen
      const bx = b.x;
      const by = b.y;
      extra.push({
        y: by + 1,
        draw: () => {
          g.fillStyle(0x16324a, 0.4).fillEllipse(X(bx), Y(by + 0.6), 12 * PX, 2.2 * PX); // the water under it
          g.fillStyle(0xffffff, 0.3).fillRect(X(bx - face * 7), Y(by + 1.2), 4 * PX, 0.4 * PX); // a ripple
          const pt = (u: number, v: number): { x: number; y: number } => ({ x: bx + face * u, y: by + v });
            poly([pt(-4.6, -2.3), pt(5.4, -2.9), pt(3.6, 0.2), pt(-3.4, 0.2)], HULL); // the hull: a rising bow, a low stern
            poly([pt(-4.4, -2.1), pt(5.1, -2.7), pt(4.7, -1.8), pt(-4.1, -1.2)], HULL_LIGHT); // the strake in the light
            rect(bx - 0.4 + face * -0.5, by - 9, 0.8, 7, 0x3b2b1a); // the mast
            poly([pt(-0.5, -8.6), pt(-0.5, -2.8), pt(4.4, -2.9)], SAIL); // a lug sail
            poly([pt(-0.5, -8.6), pt(-0.5, -2.8), pt(0.7, -2.8)], 0x000000, 0.1);
        },
      });
    });
    // 5. Everything with a height is drawn in a three-quarter view (the front wall and the roof above it), back to front:
    //    houses, the church, the town hall, trees, the watch tower and the fort.
    const items: { y: number; draw: () => void }[] = [...extra];
    if (town.village) {
      for (let k = 0; k < 6; k++) {
        const hh = houseOf(town.houses[k % town.houses.length]!);
        if (!hh) continue;
        const px = hh.x + (hash01(Math.round(hh.x), k, 21) - 0.5) * 22;
        const py = hh.y + hh.h / 2 + 2 + hash01(Math.round(hh.y), k, 22) * 4;
        items.push({ y: py, draw: () => palm(px, py, 7 + hash01(k, Math.round(hh.y), 23) * 3) });
      }
    }
    const houses = town.houses.map((row) => houseOf(row)).filter((h): h is House => h !== undefined);
    houses.forEach((h) => {
      items.push({ y: h.y + h.h / 2, draw: () => (h.kind === 'church' ? drawChurch(h) : h.kind === 'hall' ? drawHall(h, town.owner) : h.kind === 'noble' ? drawNoble(h) : h.kind === 'warehouse' ? drawWarehouse(h) : h.kind === 'barracks' ? drawBarracks(h) : drawHouse(h, Boolean(town.village))) });
    });
    const tower = town.tower;
    if (tower) items.push({ y: tower.y + 4, draw: () => drawTower(tower) });
    if (town.fort) {
      const f = town.fort;
      items.push({ y: f.y + f.half, draw: () => drawFort(f, town.owner) });
    }
    // Shore guns from above, aimed along the longest open water towards the anchorage (the map tool's gunAim).
    guns.forEach((gun, i) => {
      const { inFort } = gunSpot(town, gun);
      const a = gunBearing(town, i, gun, anchorage);
      items.push({ y: inFort && town.fort ? town.fort.y + town.fort.half + 0.5 : gun.y + 4, draw: () => drawGun(gun, a, inFort, town.gunWorks?.[i] ?? 0) });
    });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.draw();
    g.generateTexture(key, Math.ceil((box.maxX - box.minX) * PX), Math.ceil((box.maxY - box.minY) * PX));
    g.destroy();
  }
}
