import { roughHull } from '../sim/perception';
import Phaser from 'phaser';
import { SHIP_CLASSES } from '../sim/data';
import type { ShipState } from '../sim/types';
import { barColour } from '../view/hudLayout';
import { BAR_HEIGHT_PX, shipBar } from '../view/shipBar';
import { paint, textStyle } from './text';
import { sailShare, crewShare } from '../sim/condition';
import { HAT_KEY, makeHatTexture } from './Christmas';
import { crateCount } from '../view/cargoLook';
import { FLAG_COLOURS, FLAG_KEYS, FLAGS, NATIONS } from '../view/flags';
import type { FlagKey } from '../view/flags';
import { BAR_ICONS } from '../view/barIcons';
import { LABEL_SLOTS } from '../view/labelSlots';
import type { CaravanMark } from '../sim/convoy';
import { markColour, markLabel } from '../view/caravanMark';

/** A label over a ship (M3 step 6c: "WANTED: ..." over an offender), or null for none. */
export type ShipLabel = { text: string; colour: string } | null;
const MAX_LABELS = LABEL_SLOTS; // 3q/3r: one slot per ship of the biggest arena
/** The arena's sails and crew bars are this many pixels high. */
const SMALL_BAR_PX = 2;

/**
 * A small hull bar over every floating ship, so you can see at a glance which enemy is hurt
 * (the bots already know). A picture only: one Graphics, cleared and redrawn every frame, above
 * the ships and below the HUD. Colours as in the HUD (green, yellow, red).
 */
export class ShipBars {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly labels: Phaser.GameObjects.Text[] = [];
  private readonly flags: Phaser.GameObjects.Image[] = [];
  private readonly badges: Phaser.GameObjects.Text[] = []; // Squadrons 3: the caravan number inside the badge circle
  private readonly hats: Phaser.GameObjects.Image[] = []; // 3m: the Santa hat that marks a decorated ship

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(2.5); // M4f-1: drawn in screen pixels (the poses it gets are screen places), so the bars stay upright when the world turns
    // The flags are drawn once into small pictures (M3 step 6e, speed: before, every pixel of every
    // flag was drawn again in every frame, about 2,900 drawing commands a frame in the arena).
    for (const nation of FLAG_KEYS) {
      const key = `flag-${nation}`;
      if (scene.textures.exists(key)) continue;
      const rows = FLAGS[nation];
      const w = (rows[0]?.length ?? 9) + 2;
      const h = rows.length + 2;
      const fg = scene.make.graphics({}, false);
      fg.fillStyle(FLAG_COLOURS['S'] ?? 0, 1).fillRect(0, 0, w, h);
      rows.forEach((row, r) => {
        for (let c = 0; c < row.length; c++) {
          const colour = FLAG_COLOURS[row[c] ?? '.'];
          if (colour !== undefined) fg.fillStyle(colour, 1).fillRect(1 + c, 1 + r, 1, 1);
        }
      });
      fg.generateTexture(key, w, h);
      fg.destroy();
    }
    for (let i = 0; i < MAX_LABELS; i++) this.flags.push(scene.add.image(0, 0, `flag-${NATIONS[0]}`).setOrigin(0, 0).setScrollFactor(0).setDepth(2.5).setVisible(false));
    makeHatTexture(scene);
    for (let i = 0; i < MAX_LABELS; i++) this.hats.push(scene.add.image(0, 0, HAT_KEY).setOrigin(0, 0).setScrollFactor(0).setDepth(2.5).setVisible(false));
    for (let i = 0; i < MAX_LABELS; i++) this.badges.push(scene.add.text(0, 0, '', textStyle('small', '#10161c')).setScrollFactor(0).setDepth(2.6).setVisible(false));
    for (let i = 0; i < MAX_LABELS; i++) this.labels.push(scene.add.text(0, 0, '', textStyle('small')).setScrollFactor(0).setDepth(3).setVisible(false));
  }

  /** `poses[i]` is where ship i is drawn ON THE SCREEN, in screen pixels / s (M4f-1); `hidden(i)` skips a ship (your own, which has its own panel). */
  update(
    ships: readonly ShipState[],
    poses: readonly ({ x: number; y: number; headingRad: number } | undefined)[],
    s: number,
    visible: boolean,
    hidden: (i: number) => boolean,
    label: (i: number) => ShipLabel = () => null,
    flag: (i: number) => FlagKey | null = () => null,
    detail: (i: number) => 0 | 1 | 2 = () => 1,
    dot: (i: number) => boolean = () => false,
    hat: (i: number) => boolean = () => false,
    caravan: (i: number) => CaravanMark | null = () => null,
  ): void {
    const g = this.g;
    g.clear();
    // M4b step 3: a ship at the edge of sight (level 1) is only a dark dot.
    ships.forEach((ship, i) => {
      const pose = poses[i];
      if (pose && !ship.sunk && dot(i)) g.fillStyle(0x0b1016, 0.9).fillRect(Math.round(pose.x * s) - 2, Math.round(pose.y * s) - 2, 4, 4);
    });
    // Labels (shown even with the bars switched off): on whole pixels, above the bar's place.
    this.labels.forEach((t, i) => {
      const ship = ships[i];
      const pose = poses[i];
      const params = ship ? SHIP_CLASSES[ship.shipClass] : undefined;
      const look = ship && !ship.sunk ? label(i) : null;
      if (!ship || !pose || !params || !look) {
        t.setVisible(false);
        return;
      }
      const bar = shipBar(params, pose.x, pose.y, pose.headingRad, 1, s, ship.shipClass);
      paint(t.setVisible(true), look.text, look.colour);
      t.setPosition(Math.round(bar.x + bar.width / 2 - t.width / 2), Math.round(bar.y - 3 - t.height));
    });
    for (const f of this.flags) f.setVisible(false);
    for (const h of this.hats) h.setVisible(false);
    for (const b of this.badges) b.setVisible(false);
    if (!visible) return;
    ships.forEach((ship, i) => {
      const pose = poses[i];
      const params = SHIP_CLASSES[ship.shipClass];
      // M3 step 7d (D41 numbers): 0 = too far to tell, 1 = only the hull bar, 2 = hull, sails and crew.
      const level = detail(i);
      if (!pose || !params || ship.sunk || hidden(i) || level === 0) return;
      // M4b step 5a: from 200-450 m only the overall look of the ship (quarters), as the bots see it.
      const share = level === 1 ? roughHull(ship.hull / params.hullPoints) : ship.hull / params.hullPoints;
      const bar = shipBar(params, pose.x, pose.y, pose.headingRad, share, s, ship.shipClass);
      g.fillStyle(0x10161c, 0.75).fillRect(bar.x - 1, bar.y - 1, bar.width + 2, BAR_HEIGHT_PX + 2);
      if (bar.filled > 0) g.fillStyle(barColour(share), 1).fillRect(bar.x, bar.y, bar.filled, BAR_HEIGHT_PX);
      if (level === 2) {
        // Close enough to see the rigging and the deck (the arena observer sees it everywhere, D47):
        // sails (canvas) and crew (blue) under the hull bar, half the width each.
        const half = Math.floor((bar.width - 1) / 2);
        const y2 = bar.y + BAR_HEIGHT_PX + 2;
        g.fillStyle(0x10161c, 0.75).fillRect(bar.x - 1, y2 - 1, bar.width + 2, SMALL_BAR_PX + 2);
        const sails = Math.round(half * Math.min(1, Math.max(0, sailShare(ship))));
        const crew = Math.round(half * Math.min(1, Math.max(0, crewShare(ship))));
        if (sails > 0) g.fillStyle(BAR_ICONS.sails.colour, 1).fillRect(bar.x, y2, sails, SMALL_BAR_PX);
        if (crew > 0) g.fillStyle(BAR_ICONS.crew.colour, 1).fillRect(bar.x + bar.width - half, y2, crew, SMALL_BAR_PX);
      }
      // 3m: a decorated ship wears a Santa hat to the right of its bars (shown whether or not its flag is known).
      if (hat(i)) this.hats[i]?.setPosition(bar.x + bar.width + 3, bar.y - 1).setVisible(true);
      // Squadrons 3 (your idea 9 Dec): the caravan badge right of the bars: a circle with the caravan's number, "?" while a trader
      // waits in port for an escort; no badge for a ship outside any caravan. It needs the flag to be seen (the same sight rule).
      const mark = flag(i) ? caravan(i) : null;
      if (mark) {
        const label = markLabel(mark);
        const r = label.length > 1 ? 7 : 6;
        const cx = bar.x + bar.width + 5 + r + (hat(i) ? 14 : 0);
        const cy = bar.y + 3;
        g.fillStyle(0x10161c, 0.9).fillCircle(cx, cy, r + 1);
        g.fillStyle(markColour(mark), 1).fillCircle(cx, cy, r);
        const t = this.badges[i];
        if (t) {
          paint(t.setVisible(true), label);
          t.setPosition(Math.round(cx - t.width / 2), Math.round(cy - t.height / 2));
        }
      }
      // The ship's flag to the left of the bars.
      const nation = flag(i);
      if (!nation) return;
      const rows = FLAGS[nation];
      const fx = bar.x - (rows[0]?.length ?? 9) - 4;
      const fy = bar.y - 3; // the 8-pixel flag stands beside the bars (M3 step 7a)
      this.flags[i]?.setTexture(`flag-${nation}`).setPosition(fx - 1, fy - 1).setVisible(true);
      // M4-3: a trader's cargo, seen at the flag's range: up to 3 small crates under the flag (none: the hold is empty).
      const crates = params.trader ? crateCount(ship.cargo) : 0;
      for (let k = 0; k < crates; k++) {
        const cx = fx - 1 + k * 4;
        const cy = fy + (rows.length + 2) + 1;
        g.fillStyle(0x3a2412, 1).fillRect(cx, cy, 4, 4);
        g.fillStyle(0xb07a3a, 1).fillRect(cx + 1, cy + 1, 2, 2);
      }
    });
  }
}
