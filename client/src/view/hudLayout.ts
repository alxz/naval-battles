// Where the HUD panels go (M2 step 5, the new HUD). Plain numbers, no Phaser, so it can be tested.
//
//   computer:  sound and chart buttons top left; target card top right; my ship bottom left; guns bottom centre
//              (a narrow, tall window: guns above my ship);
//              debug text top left under the sound button (hidden until H).
//   touch:     my ship top left (smaller on a phone); the zoom and sound buttons in the middle of the top
//              edge; under my ship, only in a fight, a short target card. The minimap (it is also the chart
//              button) at the right edge under the tuning gear. HC-8: the movement pad bottom left, the fire cross bottom right; it shows
//              the reload, so there is no guns panel; the elevation strip stands above the cross.
//              Debug text under the target card.

import { BIG_BUTTONS, touchSetup } from './touchSetup';
import { WORLD } from '../sim/data';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface HudLayout {
  ship: Rect;
  target: Rect;
  guns: Rect;
  /** Top left corner of the debug text. */
  debugX: number;
  debugY: number;
  /** The sound on/off button. */
  sound: Rect;
  /** The chart (sea map) button, right of the sound button. On touch screens at the right edge under the gear (shown when the minimap is off). */
  chart: Rect;
  /** The minimap: bottom right on a computer; on touch screens top right, left of the right column of buttons. */
  minimap: Rect;
  /** Squadrons 3: the time-speed clock: in the top row of icons on a computer; on touch screens at the right edge above the binoculars. */
  clock: Rect;
  /** Size of a touch button (0 on a computer). */
  buttonSize: number;
  /** 13c (your test 12 Dec): the ship card icon in the top row of a computer (a top-panel button on touch screens, b.ship). */
  shipCard: Rect;
  /** LS-3b (your wish 18 Dec): the lantern button, beside the binoculars (touch: left of them; computer: next in the top row). */
  lantern: Rect;
  /** The spyglass icon (computer; on touch screens the spyglass is a TouchControls button: same rect). */
  spyglass: Rect;
  /** The automatic combat zoom on / off: an icon on a computer, a small button on touch screens. */
  autoZoom: Rect;
  /** A phone: my ship panel is drawn smaller (see Hud.ts). */
  compact: boolean;
  /** My ship panel uses the small forms (compass, 8 px speed, small pips): a phone or, since M4b 5d, a computer. */
  shipSmall: boolean;
  /** A narrow computer window (portrait): the guns panel stands above my ship panel (M3 step 4c). */
  narrow: boolean;
  /** Where the status line (IN IRONS!, AGROUND) starts: just above the lowest panel on the left. */
  status: { x: number; y: number };
}

export const HUD_MARGIN = 8;
/** Space between touch buttons and from the screen edge. */
export const BUTTON_MARGIN = 10;
const SHIP_W = 160; // room for the speed in the 16 px pixel font
const SHIP_H = 64;
/** Computer (M4b 5d): my ship panel in the small forms of the phone, a little roomier. */
const SHIP_W_PC = 120;
const SHIP_H_PC = 48;
const SHIP_W_COMPACT = 112; // phone: a small compass and the speed in the 8 px font
const SHIP_H_COMPACT = 44;
/** Phone, ship panel closed (M3 step 7e): a small compass, the speed and the hull bar; a tap on it opens the full panel. */
const SHIP_W_MINI = 104; // MOB-1: it was 84: a speed of 10 and more lay on the sail pips
const SHIP_H_MINI = 28;
/** Touch: the margin of the minimap from the right and top edges (it sits close to the corner). */
const MAP_EDGE = 4;
/** Squadrons 3 (UI): the minimap's old-map scroll frame stands this far outside the map: the sides, and the rolls above and below. */
export function mapFrame(height: number): { x: number; y: number } {
  return isCompact(height) ? { x: 2, y: 2 } : { x: 4, y: 6 }; // a compact phone has no room to spare
}
/** Touch: the map's top left stays this far from the top edge (the upper roll of the frame is above it). */
const TARGET_W = 124; // JOB-1 (your wish 22 Dec): the target card is small and light: a class, a flag, a name, thin bars
const TARGET_H = 29;
/** JOB-1: a phone's target card stands above the LAN button in the middle of the bottom edge (the button is about this high, with its gap). */
const LAN_BUTTON_H = 6; // MOB-1: the LAN button went into the menu: the card stands on the bottom edge (it was 22)
const GUNS_H = 30; // HC-6b: a thin strip (it was 46)
const MINIMAP_W = 108; // computer: 6 x 4 km at 18 px per km
/** The sea's width : height, so the map box has no empty bands and its frame stands where the layout puts it. */
const SEA_RATIO = (WORLD.maxX - WORLD.minX) / (WORLD.maxY - WORLD.minY);
// (GOALS_STRIP_PC went: the goals are an icon at the top left since M4g-5.)
/** Touch: the minimap is this many buttons wide (M3 step 4b: it was one, too small on a phone). */
const MINIMAP_TOUCH_SCALE = 2.4;
/** Touch: the target card shows only when the enemy is this close (metres); farther away the edge arrows tell the distance. */
export const TARGET_CARD_RANGE_TOUCH = 800; // JOB-1: it was 400; the card is out of the way now, and a far ship has her presumed class on it
const GUNS_W_COMPUTER = 210; // two batteries and the angle and range between them
export const GEAR_CSS_H = 32; // touch: the tuning gear in the top right corner is about this high
/** Computer: the row of ammunition icons with their counts above the guns panel (M3 step 4c). */
export const AMMO_ROW_H = 44; // GH-1: the key plate (12) + the 28 frame + gaps
/** Computer: a window narrower than this (a tall browser window) stacks the guns panel above my ship. */
export const NARROW_WIDTH = 520;
/** Computer: the target card sits at the top right, under the tuning panel's title bar. */
const TARGET_TOP_COMPUTER = 26;

/** Touch: the gap between the corner buttons and the screen edge (M4d-4: they are pressed into the corners). */
export const EDGE_GAP = 2;

/** HC-8: a round button of the fire cross on touch screens (logical px): at least 44 CSS px on a phone. */
export function crossButtonSize(height: number): number {
  return Math.round(Math.min(46, height * 0.128) * (touchSetup().size === 'big' ? BIG_BUTTONS : 1)); // MOB-3: BIG buttons
}
const CROSS_GAP = 2;
const CROSS_EDGE = 4; // the two crosses stand this far from the screen edges

/** HC-8 (your wish 22 Dec): the two crosses of a touch screen: the movement pad in the left bottom corner, the guns in the right one. Same size. */
export function crossRects(width: number, height: number): { move: Rect; fire: Rect } {
  const d = 3 * crossButtonSize(height) + 2 * CROSS_GAP;
  const y = height - CROSS_EDGE - d;
  const left = { x: CROSS_EDGE, y, w: d, h: d };
  const right = { x: width - CROSS_EDGE - d, y, w: d, h: d };
  return touchSetup().hand === 'left' ? { move: right, fire: left } : { move: left, fire: right }; // MOB-3: the left hand on the guns
}

/** MOB-3: the fire joystick in the place of the fire cross; over it the kind of shot (at the edge) and NEXT (another target). */
export function stickRects(width: number, height: number): { stick: Rect; ammo: Rect; next: Rect } {
  const { fire } = crossRects(width, height);
  const c = crossButtonSize(height);
  const y = fire.y - 5 - c;
  const a = { x: fire.x + 4, y, w: c, h: c };
  const b = { x: fire.x + fire.w - 4 - c, y, w: c, h: c };
  return touchSetup().hand === 'left' ? { stick: fire, ammo: a, next: b } : { stick: fire, ammo: b, next: a };
}

/** Touch button size: a bit under a fifth of the screen height, at most 48 logical pixels. */
export function touchButtonSize(height: number): number {
  return Math.round(Math.min(48, height * 0.17));
}

/** A phone (a low screen): the HUD uses its small forms. */
export function isCompact(height: number): boolean {
  return height < 300;
}

/** The zoom button (touch) sits to the right of my ship panel; its left edge. */
export function zoomButtonX(width: number, height: number): number {
  // Six small buttons in the middle of the top edge: gear, sound, auto zoom, pause (M3 step 7c), the ship card (M4c-5b), the call for help (13c).
  // (The time speed is a clock icon at the right edge above the binoculars since Squadrons 3.)
  return Math.round(width / 2 - smallButtonSize(height) * 3 - HUD_MARGIN * 2.5) + 4; // (+4: clear of a tablet's ship panel)
}

/** The small buttons at the top on touch screens (zoom, sound) are this big. */
export function smallButtonSize(height: number): number {
  return Math.round(touchButtonSize(height) * 0.75);
}

/** Computer: the sound icon (16 px) in the top left corner. */
const SOUND_ICON = 16;

export function hudLayout(width: number, height: number, touch: boolean, shipOpen = false): HudLayout {
  const m = HUD_MARGIN;
  const buttonSize = touch ? touchButtonSize(height) : 0;
  const gunsW = GUNS_W_COMPUTER;
  const compact = touch && isCompact(height);
  const narrow = !touch && width < NARROW_WIDTH;
  const ship: Rect = touch
    ? compact && !shipOpen
      ? { x: m, y: m, w: SHIP_W_MINI, h: SHIP_H_MINI }
      : { x: m, y: m, w: compact ? SHIP_W_COMPACT : SHIP_W, h: compact ? SHIP_H_COMPACT : SHIP_H }
    : { x: m, y: height - m - SHIP_H_PC, w: SHIP_W_PC, h: SHIP_H_PC };
  // Touch: the sound button sits right of the zoom button. Computer: a small icon in the corner.
  const z = smallButtonSize(height);
  const sound: Rect = touch ? { x: zoomButtonX(width, height) + z + m, y: m, w: z, h: z } : { x: m, y: m, w: SOUND_ICON, h: SOUND_ICON };
  // Touch: the minimap (the sea is 3 : 2) at the right edge, under the tuning gear.
  const b = touchButtonRects(width, height);
  // Touch, minimap off: the chart button sits at the right edge under the tuning gear.
  const chartButton: Rect = { x: width - m - buttonSize, y: MAP_EDGE, w: buttonSize, h: Math.round((buttonSize * 2) / 3) };
  const chart: Rect = touch ? chartButton : { x: sound.x + sound.w + 6, y: sound.y, w: sound.w, h: sound.h };
  const spyglass: Rect = touch ? b.zoom : { x: chart.x + chart.w + 6, y: chart.y, w: chart.w, h: chart.h };
  const lantern: Rect = touch ? b.lantern : { x: spyglass.x + spyglass.w + 6, y: chart.y, w: chart.w, h: chart.h };
  const autoZoom: Rect = touch ? { x: sound.x + sound.w + m, y: m, w: z, h: z } : { x: lantern.x + lantern.w + 6, y: chart.y, w: chart.w, h: chart.h };
  const shipCard: Rect = { x: autoZoom.x + autoZoom.w + 6, y: chart.y, w: chart.w, h: chart.h };
  // Touch (M3 step 4b): a big minimap at the top right, left of the right column of buttons;
  // as wide as MINIMAP_TOUCH_SCALE buttons, but never onto the small buttons in the top middle.
  const frame = mapFrame(height);
  const mapRight = width - MAP_EDGE - frame.x;
  const mapW = Math.max(buttonSize, Math.min(Math.round(buttonSize * MINIMAP_TOUCH_SCALE), mapRight - (b.ship.x + b.ship.w + m)));
  const minimap: Rect = touch
    ? { x: mapRight - mapW, y: MAP_EDGE + frame.y, w: mapW, h: Math.round(mapW / SEA_RATIO) }
    : { x: width - m - frame.x - MINIMAP_W, y: height - m - frame.y - Math.round(MINIMAP_W / SEA_RATIO), w: MINIMAP_W, h: Math.round(MINIMAP_W / SEA_RATIO) }; // Squadrons 3: the lower roll of the frame stands on the dashboard's line (the bottom edge less the margin)
  // Computer: the target card at the top right (M3 step 4c: in the middle it covered the key hints).
  const target: Rect = touch
    ? { x: Math.round(width / 2 - TARGET_W / 2), y: height - LAN_BUTTON_H - TARGET_H, w: TARGET_W, h: TARGET_H } // JOB-1 (your wish 22 Dec): in the middle of the bottom, over the LAN button (it stood under the compass)
    : { x: width - m - TARGET_W, y: TARGET_TOP_COMPUTER, w: TARGET_W, h: TARGET_H };
  // Computer: the guns panel in the bottom middle; in a narrow window above my ship panel,
  // with room for the ammunition row between them.
  // Touch (M4e-5c, your test 6 Dec): no guns panel any more (the gun strip shows the range); an empty rect off the screen.
  const guns: Rect = touch
    ? { x: 0, y: 0, w: 0, h: 0 }
    : narrow
      ? { x: m, y: ship.y - 6 - AMMO_ROW_H - GUNS_H, w: gunsW, h: GUNS_H }
      : { x: Math.round(width / 2 - gunsW / 2), y: height - m - GUNS_H, w: gunsW, h: GUNS_H };
  const status = touch ? { x: m + 2, y: ship.y + ship.h + 5 } : narrow ? { x: m + 2, y: guns.y - AMMO_ROW_H - 14 } : { x: ship.x + 2, y: Math.min(ship.y, guns.y - AMMO_ROW_H) - 14 };
  return {
    ship,
    target,
    guns,
    debugX: m,
    debugY: touch ? ship.y + ship.h + 44 : m + SOUND_ICON + 8,
    sound,
    chart,
    minimap,
    shipCard: touch ? b.ship : shipCard,
    clock: touch ? b.speed : { x: shipCard.x + shipCard.w + 6, y: chart.y, w: chart.w, h: chart.h },
    spyglass,
    lantern,
    autoZoom,
    buttonSize,
    compact,
    shipSmall: compact || !touch,
    narrow,
    status,
  };
}

/** Do two rectangles overlap? (For tests and layout checks.) */
export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** Room around a ship's centre that counts as "the ship" when we check what a panel covers (logical px). */
export const SHIP_CLEARANCE_PX = 22; // ships are 1.2x bigger since M3 step 1 (D39)

/**
 * Is any of these points (ship centres on the screen, logical px) under this panel?
 * Then the HUD makes the panel see-through, so a panel never hides a ship.
 */
export function panelCovers(r: Rect, points: readonly { x: number; y: number }[], clearance = SHIP_CLEARANCE_PX): boolean {
  return points.some((p) => p.x > r.x - clearance && p.x < r.x + r.w + clearance && p.y > r.y - clearance && p.y < r.y + r.h + clearance);
}

/** MOB-2 (your test 26 Dec): the map of a touch screen: small in a fight, as it was on a quiet sea, big for a while after a tap on it. */
export type MapForm = 'small' | 'plain' | 'big';

export function mapRect(width: number, height: number, form: MapForm): Rect {
  const r = hudLayout(width, height, true).minimap;
  const right = r.x + r.w;
  const w = form === 'small' ? Math.round(r.w * 0.6) : form === 'big' ? Math.round(Math.min(width * 0.64, 420)) : r.w;
  return { x: right - w, y: r.y, w, h: Math.round(w / SEA_RATIO) };
}

/** MOB-1: the menu button of a touch screen: left of the minimap, always in the same place (also when a fight hides the map). At least 44 CSS px on a phone. */
export function menuButton(width: number, height: number): Rect {
  const map = hudLayout(width, height, true).minimap;
  const w = isCompact(height) ? 30 : 36;
  return { x: map.x - mapFrame(height).x - 6 - w, y: HUD_MARGIN, w, h: w - 3 };
}

/** MOB-1: the clock and the binoculars of a quiet sea stand in the right bottom corner, where the fire cross comes up in a fight. */
export function cornerTools(width: number, height: number): { clock: Rect; spyglass: Rect } {
  const d = Math.round(crossButtonSize(height) * 1.25);
  const x = touchSetup().hand === 'left' ? HUD_MARGIN : width - HUD_MARGIN - d;
  const y = height - HUD_MARGIN - d;
  return { clock: { x, y, w: d, h: d }, spyglass: { x, y: y - d - 6, w: d, h: d } };
}

/** MOB-5: the button of the captains' signs (under the menu button; on a computer at the right edge) and the three signs beside it. */
export function signRects(width: number, height: number, touch: boolean): { button: Rect; cells: Rect[] } {
  const menu = menuButton(width, height);
  const button = touch ? { ...menu, y: menu.y + menu.h + 6 } : { x: width - HUD_MARGIN - 30, y: 34, w: 30, h: 27 };
  const w = touch ? Math.max(76, Math.min(96, Math.round(width * 0.17))) : 88;
  const h = touch ? Math.max(44, Math.round(height * 0.2)) : 46;
  const right = button.x - 6;
  return { button, cells: [2, 1, 0].map((back) => ({ x: right - (back + 1) * w - back * 4, y: button.y, w, h })) };
}

/** MOB-1: the big round button for the one thing to do here (PORT, LAND, BOARD): in the corner on a quiet sea, left of the fire cross in a fight. */
export function actionButton(width: number, height: number, fight: boolean): Rect {
  const want = Math.round(Math.min(84, height * 0.31));
  const left = touchSetup().hand === 'left';
  if (!fight) return { x: left ? 6 : width - 6 - want, y: height - 6 - want, w: want, h: want };
  const l = hudLayout(width, height, true);
  const { fire } = crossRects(width, height);
  const overCard = { x: Math.round(width / 2) - 24, y: l.target.y - 52, w: 48, h: 48 }; // a narrow phone with big buttons: over the target card
  if (left) {
    const x = fire.x + fire.w + 6;
    const w = Math.min(want, l.target.x - 6 - x);
    if (w < 42) return overCard;
    return { x, y: height - 6 - w, w, h: w };
  }
  const right = fire.x - 6;
  const d = Math.min(want, right - (l.target.x + l.target.w + 6)); // never on the target card
  if (d < 42) return overCard;
  return { x: right - d, y: height - 6 - d, w: d, h: d };
}

/** MOB-1: the short message stands at the top between my ship panel (its right edge) and the menu button. */
export function messageStrip(width: number, height: number, shipRight: number): Rect {
  const x = shipRight + 6;
  return { x, y: HUD_MARGIN, w: Math.max(60, menuButton(width, height).x - 6 - x), h: 24 };
}

/** Colour of a hull bar: green above half, yellow above a quarter, red below. */
export function barColour(share: number): number {
  if (share > 0.5) return 0x5cc85a;
  if (share > 0.25) return 0xf2c94c;
  return 0xe0533d;
}

export type ButtonName =
  | 'move' // HC-8: the movement pad (left / right: rudder, up / down: sails)
  | 'firePort'
  | 'fireStarboard'
  | 'gunsDown'
  | 'gunsUp'
  | 'ammo'
  | 'zoom'
  | 'lantern' // LS-3b: light or put out your lanterns, left of the binoculars
  | 'fireBow'
  | 'fireStern'
  | 'pause'
  | 'speed'
  | 'ship' // M4c-5b: the ship card (what is aboard), a button of the top panel
  | 'call' // 13c: call the friends you see to your fight, a button of the top panel
  | 'gear';

/**
 * Touch buttons (their top left corners and sizes). HC-8 (your wish 22 Dec):
 *   left bottom corner:  the movement pad (scenes/MovePad.ts)
 *   right bottom corner: the fire cross: port guns, shot kind (the middle), starboard guns; the bow guns on top, the stern guns below
 *   right edge above the cross: the gun elevation strip; over it the binoculars, the lantern and the clock; gear, pause, ship: the top panel
 */
export function touchButtonRects(width: number, height: number): Record<ButtonName, Rect> {
  const s = touchButtonSize(height);
  const m = BUTTON_MARGIN;
  const e = EDGE_GAP;
  const z = smallButtonSize(height);
  const at = (x: number, y: number, size = s): Rect => ({ x, y, w: size, h: size });
  const { move, fire } = crossRects(width, height);
  const c = crossButtonSize(height);
  const cell = (col: number, row: number): Rect => at(fire.x + col * (c + CROSS_GAP), fire.y + row * (c + CROSS_GAP), c);
  // The strip goes down beside the bow button: the corner cell of the cross is free. It is one cell wide.
  const stripBottom = fire.y - 2; // the top of its lowest cell
  // M4e-5c (your test 6 Dec): the spyglass (binoculars) stands at the right edge above the gun strip, always at hand; under
  // the minimap at least. Where that leaves too little room (a phone), the gun strip starts lower.
  const mapBottom = MAP_EDGE + mapFrame(height).y * 2 + Math.round(Math.round(s * MINIMAP_TOUCH_SCALE) / SEA_RATIO);
  let gunsUpY = stripBottom + c - 2 * s - m;
  const spyS = isCompact(height) ? Math.round(z * 0.85) : z; // a phone: a little smaller, so the gun strip stays tall
  // Squadrons 3: the time-speed clock stands right above the binoculars (it was a button of the top row). A compact phone has no room
  // for a second icon in the column: there the clock stands left of the binoculars.
  const stacked = !isCompact(height);
  const spyY = Math.max(stacked ? mapBottom + 2 + spyS + 3 : mapBottom + 2, gunsUpY - m - spyS);
  gunsUpY = Math.max(gunsUpY, spyY + spyS + 2);
  const top = zoomButtonX(width, height);
  return {
    move,
    firePort: cell(0, 1),
    ammo: cell(1, 1),
    fireStarboard: cell(2, 1),
    fireBow: cell(1, 0),
    fireStern: cell(1, 2),
    gunsDown: at(width - e - c, stripBottom, c),
    gunsUp: { x: width - e - c, y: gunsUpY, w: c, h: Math.max(1, stripBottom - 1 - gunsUpY) }, // (the strip's top; never over gun down)
    zoom: at(width - e - spyS, spyY, spyS),
    gear: at(top, HUD_MARGIN, z), // M4e-5c: the tuning gear is a button of the top panel (it was a page element at the edge)
    pause: at(top + 3 * (z + HUD_MARGIN), HUD_MARGIN, z),
    lantern: at(width - e - 2 * spyS - 3, spyY, spyS), // LS-3b: beside the binoculars (a phone: the clock moves one place left, it grows leftward)
    speed: stacked ? at(width - e - spyS, spyY - 3 - spyS, spyS) : at(width - e - 3 * spyS - 6, spyY, spyS), // M4b 5b-2: time x1 / x2 / x4 in Solo; Squadrons 3: a clock above the binoculars
    ship: at(top + 4 * (z + HUD_MARGIN), HUD_MARGIN, z), // M4c-5b (your iPhone test): opens the ship card
    call: at(top + 5 * (z + HUD_MARGIN), HUD_MARGIN, z), // 13c: call the friends
  };
}
