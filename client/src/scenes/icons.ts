import Phaser from 'phaser';

/** Size of the small HUD icons in logical pixels. Shown at x1 on a computer, x2 on touch buttons. */
export const ICON_SIZE = 16;

const DARK = 0x1b1b1b;
const IRON = 0x5d646b;
const IRON_LIGHT = 0x9aa3ab;
const WOOD = 0x8a5a2b;
const ARROW = 0xffe066;

/**
 * Draw the HUD icons once into textures (plain pixels, no text in between; see the
 * note about Text after Graphics in RangeRings.ts):
 *   icon-gun-up    a gun on its carriage, barrel raised, arrow up    (raise the guns)
 *   icon-gun-down  the same gun, barrel lowered, arrow down          (lower the guns)
 *   icon-sound-on  a speaker with sound waves                         (sound is on; tap to mute)
 *   icon-sound-off the speaker with a red cross                       (sound is off)
 *   icon-chart     a folded sea chart with an island and a red cross  (open the chart)
 *   icon-spyglass  binoculars (M4e-5c, your wish 6 Dec; the key keeps its old name) (look far: the view zooms out for a while)
 *   icon-lantern-on / -off  an old ship's lantern (a box with a turret roof and a thin handle), lit or dark (LS-3b: the lantern button)
 *   icon-gear      a cog                                              (the tuning panel; a top-panel button on touch screens)
 *   icon-call      a red signal flag on a staff                      (13c: call the friends, a top-panel button on touch screens, key C)
 *   icon-ship      a ship with a mast and a sail                     (M4c-5b: the ship card, a top-panel button on touch screens)
 *   icon-cannon-left / -right / -fwd / -back  a gun on its carriage seen from above, the muzzle toward its side
 *                  (the fire buttons on touch screens: port, starboard, bow chaser, stern chasers)
 *   icon-autozoom-on / -off  a magnifying glass with an "A" (the combat zoom is on) or crossed out (off)
 */
export function makeHudIcons(scene: Phaser.Scene): void {
  drawGun(scene, 'icon-gun-up', -35);
  drawGun(scene, 'icon-gun-down', 12);
  drawSpeaker(scene, 'icon-sound-on', true);
  drawSpeaker(scene, 'icon-sound-off', false);
  drawChart(scene, 'icon-chart');
  drawBinoculars(scene, 'icon-spyglass');
  drawGear(scene, 'icon-gear');
  drawLantern(scene, 'icon-lantern-on', true);
  drawLantern(scene, 'icon-lantern-off', false);
  drawShipCard(scene, 'icon-ship');
  drawCall(scene, 'icon-call');
  drawDice(scene, 'icon-dice');
  drawCannons(scene);
  drawSideGuns(scene);
  drawAutoZoom(scene, 'icon-autozoom-on', true);
  drawAutoZoom(scene, 'icon-autozoom-off', false);
  makeClockIcons(scene);
}

/**
 * Squadrons 3 / UI 2 (your idea 9-10 Dec): the time-speed clock. Not a number on the dial but ROWS of pocket watches on chains (UI 3): one watch at x1, two at x2, four at x4 (the arena's x8 also shows four, in a red case), so the speed reads at a glance
 * even on a phone. `icon-clock-<speed>` is the plain look (steel case, x1), `...r` the running one (gold case: time goes faster),
 * `...h` held back at x1 by a ship in view: the first watch runs, the others are struck through in red.
 */
export const CLOCK_SPEEDS: readonly number[] = [1, 2, 4, 8];
export function clockKey(speed: number, state: '' | 'r' | 'h' = ''): string {
  return `icon-clock-${speed}${state}`;
}
/** How many watches a speed shows (at most four). */
export function clockCount(speed: number): number {
  return Math.min(4, Math.max(1, Math.round(speed)));
}
/** The width in texture pixels of the row of a speed (a watch is 16 px, one pixel apart). */
export function clockWidth(speed: number): number {
  const n = clockCount(speed);
  return n * ICON_SIZE + (n - 1);
}
function makeClockIcons(scene: Phaser.Scene): void {
  for (const speed of CLOCK_SPEEDS) {
    drawClockRow(scene, clockKey(speed), speed, 0x9aa3ab);
    drawClockRow(scene, clockKey(speed, 'r'), speed, speed >= 8 ? 0xe0533d : 0xffd23f);
    drawClockRow(scene, clockKey(speed, 'h'), speed, 0x9aa3ab, true);
  }
}
function drawClockRow(scene: Phaser.Scene, key: string, speed: number, caseColour: number, held = false): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics(new Phaser.Math.Vector2(0, 0), false);
  // UI 3: held back at x1 by a ship in view: only the first watch runs, the others are struck through.
  for (let i = 0; i < clockCount(speed); i++) drawWatch(g, i * (ICON_SIZE + 1), held && i === 0 ? 0x9aa3ab : caseColour, held && i > 0);
  g.generateTexture(key, clockWidth(speed), ICON_SIZE);
  g.destroy();
}
/**
 * One old pocket watch (16 x 16) at `ox`: the ring (bow) and a bit of chain at the top, a round case, a cream dial and two hands.
 * `struck`: greyed and crossed out with a red slash.
 */
function drawWatch(g: Phaser.GameObjects.Graphics, ox: number, caseColour: number, struck = false): void {
  const gold = 0xe0b84a;
  g.fillStyle(DARK, 1).fillRect(ox + 6, 0, 4, 3); // the bow (ring)
  g.fillStyle(gold, 1).fillRect(ox + 7, 0, 2, 1);
  g.fillRect(ox + 6, 1, 1, 1);
  g.fillRect(ox + 9, 1, 1, 1);
  g.fillStyle(gold, 1).fillRect(ox + 10, 1, 1, 1); // the chain: a few links to the right
  g.fillRect(ox + 12, 1, 1, 1);
  g.fillRect(ox + 14, 1, 1, 1);
  g.fillStyle(DARK, 1).fillCircle(ox + 8, 9.5, 6.5); // the case: outline
  g.fillStyle(struck ? 0x5a636c : caseColour, 1).fillCircle(ox + 8, 9.5, 5.5);
  g.fillStyle(struck ? 0xa49f90 : 0xf4ead0, 1).fillCircle(ox + 8, 9.5, 4.5); // the dial
  g.fillStyle(DARK, 1); // the hands: a long one up, a short one to the right, from the pivot
  g.fillRect(ox + 8, 6, 1, 4);
  g.fillRect(ox + 8, 9, 3, 1);
  g.fillStyle(0xc0392b, 1).fillRect(ox + 8, 9, 1, 1);
  if (struck) {
    for (let t = 0; t < 14; t++) {
      g.fillStyle(DARK, 1).fillRect(ox + 1 + t, 14 - t, 3, 3); // the slash: dark edge, red core
    }
    for (let t = 0; t < 14; t++) g.fillStyle(0xff3b30, 1).fillRect(ox + 2 + t, 15 - t, 1, 1);
  }
}

/** A magnifying glass; "A" in the lens when the automatic combat zoom is on, a red slash when it is off. */
function drawAutoZoom(scene: Phaser.Scene, key: string, on: boolean): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics(new Phaser.Math.Vector2(0, 0), false);
  g.fillStyle(DARK, 1);
  g.fillCircle(6.5, 6.5, 6.5);
  for (let t = 0; t < 5; t++) g.fillRect(10 + t, 10 + t, 3, 3); // the handle, dark outline
  g.fillStyle(0xbfe3ff, 1);
  g.fillCircle(6.5, 6.5, 4.5);
  g.fillStyle(WOOD, 1);
  for (let t = 0; t < 4; t++) g.fillRect(11 + t, 11 + t, 2, 2);
  if (on) {
    g.fillStyle(DARK, 1); // a small "A"
    g.fillRect(6, 3, 2, 1);
    g.fillRect(5, 4, 1, 6);
    g.fillRect(8, 4, 1, 6);
    g.fillRect(5, 7, 4, 1);
  } else {
    g.fillStyle(0xe0533d, 1);
    for (let i = 0; i < 9; i++) g.fillRect(2 + i, 10 - i, 2, 2);
  }
  g.generateTexture(key, ICON_SIZE, ICON_SIZE);
  g.destroy();
}

/**
 * M4f-1 (your note 6 Dec): binoculars turned half a turn, in the pseudo-3D look of the ships: the near barrel is bigger and
 * lower, the far one higher; brass rings; sea-green glass with a white glint. Light and dark outline, like the other pictures.
 */
function drawBinoculars(scene: Phaser.Scene, key: string): void {
  if (scene.textures.exists(key)) return;
  const rows = [
    '.........KKKK...',
    '..KKKK...KEEK...',
    '..KEEK...KSSK...',
    '..KSSK...KSTK...',
    '.KKSSTK..KSSTK..',
    '.KSSSTKBBKSSTK..',
    '.KSSTTKBBKSSTTK.',
    '.KSSSTTKKKSSTTK.',
    'KKSSSTTKKKSSTTK.',
    'KSSSSTTTKKBBBBBK',
    'KBBBBBBBKKBGGGGK',
    'KBGGGGGBKKBGggGK',
    'KBGggGGBKKBGGGGK',
    'KBGgWGGBK.KBGGBK',
    '.KBGGGBK...KKKK.',
    '..KKKKK.........',
  ];
  pixelIcon(scene, key, rows, { K: 0x1c242c, S: 0xd8dee4, T: 0x8a96a0, E: 0x4a5660, B: 0xd9a441, G: 0x2fa088, g: 0x7fe8c8, W: 0xffffff });
}

/** M4e-5c: a cog with eight teeth and a hole. */
/** M4c-5b (your wish 7 Dec): a ship (hull, mast, white sail), so the ship card's button is told apart from pause and the rest. */
function drawShipCard(scene: Phaser.Scene, key: string): void {
  if (scene.textures.exists(key)) return;
  const rows = [
    '................',
    '.......M........',
    '.......MS.......',
    '.......MSSS.....',
    '.......MSSSSS...',
    '.......MSSSSSS..',
    '.......MSSSSSS..',
    '.......MSSSSS...',
    '.......MSSSS....',
    '.......M........',
    '.BBBBBBMBBBBBB..',
    '.BBBBBBBBBBBBBB.',
    '..BBBBBBBBBBBB..',
    '...BBBBBBBBBB...',
    '................',
    '................',
  ];
  pixelIcon(scene, key, rows, { M: 0x7a4a22, S: 0xf4f0e0, B: 0xd89a4a });
}

/** FUN-1: two dice (the game with the crew). */
function drawDice(scene: Phaser.Scene, key: string): void {
  if (scene.textures.exists(key)) return;
  const rows = [
    '................',
    '.WWWWWWWW.......',
    '.WKWWWWKW.......',
    '.WWWWWWWG.......',
    '.WWWKKWWG.......',
    '.WWWKKWWG.......',
    '.WWWWWWWG.......',
    '.WKWWWWKGWWWWWW.',
    '.WGGGGGGGWWWWWG.',
    '.......WWWWWWWG.',
    '.......WWWRRWWG.',
    '.......WWWRRWWG.',
    '.......WWWWWWWG.',
    '.......WWWWWWWG.',
    '.......WGGGGGGG.',
    '................',
  ];
  pixelIcon(scene, key, rows, { W: 0xf4ecd2, G: 0xb9a878, K: 0x22160d, R: 0xc03024 });
}

/** 13c: a signal flag on a staff (call the friends). */
function drawCall(scene: Phaser.Scene, key: string): void {
  if (scene.textures.exists(key)) return;
  const rows = [
    '................',
    '..M.............',
    '..MRRRRRRRR.....',
    '..MRRRRRRRRRR...',
    '..MRRWWWWRRRRR..',
    '..MRRWWWWRRRRR..',
    '..MRRRRRRRRRR...',
    '..MRRRRRRRR.....',
    '..M.............',
    '..M.............',
    '..M.............',
    '..M.............',
    '..M.............',
    '.MMM............',
    '................',
    '................',
  ];
  pixelIcon(scene, key, rows, { M: 0x7a4a22, R: 0xd8402e, W: 0xf4f0e0 });
}

/** LS-3b (your wish 18 Dec): an old ship's lantern: a thin handle, a turret roof, a box with glass, the light inside lit or dark. */
function drawLantern(scene: Phaser.Scene, key: string, lit: boolean): void {
  if (scene.textures.exists(key)) return;
  const rows = [
    '.......HH.......',
    '......H..H......',
    '.....H....H.....',
    '.......MM.......',
    '......MMMM......',
    '.....MMMMMM.....',
    '...MMMMMMMMMM...',
    '....MBBBBBBM....',
    '....MGFFFFGM....',
    '....MGFYYFGM....',
    '....MGFYYFGM....',
    '....MGFFFFGM....',
    '....MBBBBBBM....',
    '...MMMMMMMMMM...',
    '....MMMMMMMM....',
    '................',
  ];
  const palette = lit ? { H: 0xb4bcc4, M: 0x3a2f27, B: 0xb98a32, G: 0xffe08a, F: 0xffc23c, Y: 0xfff8d8 } : { H: 0x7d868e, M: 0x2b2420, B: 0x6b5624, G: 0x56626e, F: 0x44505b, Y: 0x39444e };
  pixelIcon(scene, key, rows, palette);
}

function drawGear(scene: Phaser.Scene, key: string): void {
  if (scene.textures.exists(key)) return;
  const rows = [
    '................',
    '.......WW.......',
    '...WW..WW..WW...',
    '...WWWWWWWWWW...',
    '....WWWWWWWW....',
    '...WWWW..WWWW...',
    '.WWWWW....WWWWW.',
    '.WWWW......WWWW.',
    '.WWWW......WWWW.',
    '.WWWWW....WWWWW.',
    '...WWWW..WWWW...',
    '....WWWWWWWW....',
    '...WWWWWWWWWW...',
    '...WW..WW..WW...',
    '.......WW.......',
    '................',
  ];
  pixelIcon(scene, key, rows, { W: 0xe8eef2 });
}

/**
 * M4e-5c (your wish 6 Dec): the fire buttons show a gun seen from above, its muzzle toward where it fires: left (port),
 * right (starboard), up (the bow chaser, drawn smaller by its button) and down (the stern chasers). One picture (pointing
 * left) turned four ways. White and grey, so the button can tint it (yellow when loaded).
 * MP 18: a ship's gun: the muzzle swell, the banded barrel, the knob behind the breech, the carriage and four trucks.
 */
const CANNON_LEFT = [
  '................',
  '................',
  '................',
  '.......WW..WW...',
  '.MM....WWGGWW...',
  '.MMh...GGMGGG...',
  '.MMIIIIIIMIIIIM.',
  '.MMhhhhhhMhhhhMK',
  '.MMIIIIIIMIIIIMK',
  '.MMh...GGMGGGIM.',
  '.MM....WWGGWW...',
  '.......WW..WW...',
  '................',
  '................',
  '................',
  '................',
];

/** JOB-1 (your test 22 Dec): a ship's gun from the side, for the gun strip of a computer: the barrel, the stepped carriage, two truck wheels. White, so it takes a tint. */
const SIDE_GUN = [
  '.MM.....................',
  '.MMM....MM..............',
  '.MMMMMMMMMMMMMMMMM......',
  '.MMMMMMMMMMMMMMMMMMM.MM.',
  '.MMMMMMMMMMMMMMMMMMMMMM.',
  '.MMM....MMMMMMMMMMMM.MM.',
  '.MM......CCCMMCCCCC.....',
  '........CCCCCCCCCCCCC...',
  '........CCCCCCCCCCCCCCC.',
  '.........WWW.....WWW....',
  '........WWWWW...WWWWW...',
  '.........WWW.....WWW....',
];

function drawSideGuns(scene: Phaser.Scene): void {
  const colours: Record<string, number> = { M: 0xffffff, C: 0xc2b49c, W: 0xe6dcc8 };
  for (const [key, rows] of [['icon-gun-left', SIDE_GUN], ['icon-gun-right', SIDE_GUN.map((r) => [...r].reverse().join(''))]] as const) {
    if (scene.textures.exists(key)) continue;
    const g = scene.make.graphics(new Phaser.Math.Vector2(0, 0), false);
    rows.forEach((row, y) => [...row].forEach((c, x) => colours[c] !== undefined && g.fillStyle(colours[c], 1).fillRect(x, y, 1, 1)));
    g.generateTexture(key, SIDE_GUN[0]!.length, SIDE_GUN.length);
    g.destroy();
  }
}

function drawCannons(scene: Phaser.Scene): void {
  const turn = (rows: string[], times: number): string[] => {
    let out = rows;
    for (let t = 0; t < times; t++) out = out.map((_, y) => out.map((row) => row[y] ?? '.').reverse().join('')); // clockwise
    return out;
  };
  // Pointing left; turned clockwise once = pointing up; twice = right; three times = down.
  const colours = { I: 0xe8eef2, h: 0xffffff, M: 0xffffff, W: 0xb8c4cc, G: 0x8a96a0, K: 0xe8eef2 };
  const keys: [string, number][] = [['icon-cannon-left', 0], ['icon-cannon-fwd', 1], ['icon-cannon-right', 2], ['icon-cannon-back', 3]];
  for (const [key, times] of keys) if (!scene.textures.exists(key)) pixelIcon(scene, key, turn(CANNON_LEFT, times), colours);
}

/** An icon from rows of letters (one letter = one colour, '.' = empty), 16 x 16. */
function pixelIcon(scene: Phaser.Scene, key: string, rows: readonly string[], colours: Record<string, number>): void {
  const g = scene.make.graphics(new Phaser.Math.Vector2(0, 0), false);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = colours[row[x]!];
      if (c !== undefined) g.fillStyle(c, 1).fillRect(x, y, 1, 1);
    }
  });
  g.generateTexture(key, ICON_SIZE, ICON_SIZE);
  g.destroy();
}

/** A small sea chart: parchment, an island, a dotted course and a red cross. */
function drawChart(scene: Phaser.Scene, key: string): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics(new Phaser.Math.Vector2(0, 0), false);
  g.fillStyle(DARK, 1);
  g.fillRect(1, 2, 14, 12);
  g.fillStyle(0xe6d5a8, 1);
  g.fillRect(2, 3, 12, 10);
  g.fillStyle(0xcdb98a, 1); // two fold lines
  g.fillRect(6, 3, 1, 10);
  g.fillRect(10, 3, 1, 10);
  g.fillStyle(0x5f9e4b, 1); // an island
  g.fillRect(3, 5, 3, 2);
  g.fillRect(4, 7, 2, 1);
  g.fillStyle(0x5a4326, 1); // a dotted course
  g.fillRect(7, 9, 1, 1);
  g.fillRect(9, 8, 1, 1);
  g.fillRect(11, 7, 1, 1);
  g.fillStyle(0xe0533d, 1); // the cross
  g.fillRect(11, 10, 1, 1);
  g.fillRect(13, 10, 1, 1);
  g.fillRect(12, 11, 1, 1);
  g.fillRect(11, 12, 1, 1);
  g.fillRect(13, 12, 1, 1);
  g.generateTexture(key, ICON_SIZE, ICON_SIZE);
  g.destroy();
}

/** A speaker; with two waves when the sound is on, with a red cross when it is off. */
function drawSpeaker(scene: Phaser.Scene, key: string, on: boolean): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics(new Phaser.Math.Vector2(0, 0), false);
  const white = 0xffffff;
  g.fillStyle(DARK, 1);
  g.fillRect(1, 5, 5, 7);
  g.fillTriangle(4, 8, 10, 1, 10, 15);
  g.fillStyle(white, 1);
  g.fillRect(2, 6, 3, 5);
  g.fillTriangle(5, 8, 9, 3, 9, 13);
  if (on) {
    g.fillStyle(white, 1);
    g.fillRect(12, 6, 1, 5);
    g.fillRect(14, 4, 1, 9);
    g.fillRect(13, 5, 1, 1);
    g.fillRect(13, 11, 1, 1);
  } else {
    g.fillStyle(0xe0533d, 1);
    for (let i = 0; i < 5; i++) {
      g.fillRect(11 + i, 5 + i, 1, 1);
      g.fillRect(11 + i, 9 - i, 1, 1);
    }
  }
  g.generateTexture(key, ICON_SIZE, ICON_SIZE);
  g.destroy();
}

/** One gun icon. `barrelDeg`: barrel angle on screen, negative = muzzle up. */
function drawGun(scene: Phaser.Scene, key: string, barrelDeg: number): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics(new Phaser.Math.Vector2(0, 0), false);
  const up = barrelDeg < 0;

  // Barrel: a thick line of 2x2 pixels from the breech (on the carriage) to the muzzle.
  const bx = 3;
  const by = 10;
  const a = (barrelDeg * Math.PI) / 180;
  const length = 9;
  for (let t = 0; t <= length; t += 0.5) {
    const x = Math.round(bx + Math.cos(a) * t);
    const y = Math.round(by + Math.sin(a) * t);
    g.fillStyle(DARK, 1);
    g.fillRect(x - 1, y - 1, 3, 3);
  }
  for (let t = 0; t <= length; t += 0.5) {
    const x = Math.round(bx + Math.cos(a) * t);
    const y = Math.round(by + Math.sin(a) * t);
    // MP 18: a thick breech, a thinner chase and the swelling muzzle.
    g.fillStyle(t > length - 1.5 ? IRON_LIGHT : IRON, 1);
    if (t < 3 || t > length - 1.5) g.fillRect(x, y - 1, 1, 3);
    else g.fillRect(x, y - 1, 1, 2);
    if (t === 3) g.fillStyle(IRON_LIGHT, 1).fillRect(x, y - 1, 1, 2); // a ring
  }
  // The knob behind the breech.
  const kx = Math.round(bx - Math.cos(a) * 2);
  const ky = Math.round(by - Math.sin(a) * 2);
  g.fillStyle(DARK, 1).fillRect(kx - 1, ky - 1, 2, 2);

  // Carriage and two wheels.
  g.fillStyle(DARK, 1);
  g.fillRect(0, 10, 9, 4);
  g.fillStyle(WOOD, 1);
  g.fillRect(1, 11, 7, 2);
  g.fillStyle(DARK, 1);
  g.fillRect(1, 13, 3, 3);
  g.fillRect(5, 13, 3, 3);

  // Arrow at the right: up or down.
  g.fillStyle(ARROW, 1);
  const ax = 13;
  if (up) {
    g.fillRect(ax - 2, 3, 5, 1);
    g.fillRect(ax - 1, 2, 3, 1);
    g.fillRect(ax, 1, 1, 1);
    g.fillRect(ax - 3, 4, 7, 1);
    g.fillRect(ax - 1, 5, 3, 5);
  } else {
    g.fillRect(ax - 1, 6, 3, 5);
    g.fillRect(ax - 3, 11, 7, 1);
    g.fillRect(ax - 2, 12, 5, 1);
    g.fillRect(ax - 1, 13, 3, 1);
    g.fillRect(ax, 14, 1, 1);
  }

  g.generateTexture(key, ICON_SIZE, ICON_SIZE);
  g.destroy();
}
