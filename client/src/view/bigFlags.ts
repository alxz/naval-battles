// LAN-3 (your wish 25 Dec): the flags you choose your side by, 36 x 24 pixels, drawn by code in the colours of the small flags (view/flags.ts).
//   England  the red cross of St George            Spain   the ragged red Cross of Burgundy with a gold crown
//   France   the white flag with gold lilies       Pirates the Jolly Roger: skull and crossed bones on black
//   Renegade the bloody flag: skull and crossed sabres on red. A pirate who hoisted red gave no quarter to anybody; from afar red is
//            never taken for black (the old black-and-white one inside out was).
// Pure: numbers only; scenes/LobbyPanel.ts puts them on a canvas.
import type { SideChoice } from '../net/sideChoice';

export const BIG_FLAG_W = 36;
export const BIG_FLAG_H = 24;

const INK = { white: 0xf4f0e4, red: 0xc0242c, bright: 0xe0202a, black: 0x17171b, gold: 0xe0a92e, darkGold: 0x8a5a12, bone: 0xf6f1df, steel: 0xdfe6ea, hilt: 0xf0c040, blood: 0xb0161e };

const SKULL = ['...#######...', '..#########..', '.###########.', '.###########.', '.##ooo#ooo##.', '.##ooo#ooo##.', '.##oo###oo##.', '..####o####..', '...#######...', '...#o#o#o#...', '...#######...', '....#####....'];
const LILY = ['.....#.....', '....###....', '....###....', '.##.###.##.', '####.#.####', '##.#.#.#.##', '#...###...#', '..#######..', '....###....', '...#.#.#...', '..##.#.##..'];
const CROWN = ['#..#..#', '##.#.##', '#######', '#######', '.#####.'];

type Canvas = number[];

export function bigFlag(choice: SideChoice): Canvas {
  const field = choice === 'pirate' ? INK.black : choice === 'renegade' ? INK.blood : INK.white;
  const px: Canvas = new Array<number>(BIG_FLAG_W * BIG_FLAG_H).fill(field);
  const dot = (x: number, y: number, c: number): void => {
    const X = Math.round(x);
    const Y = Math.round(y);
    if (X >= 0 && X < BIG_FLAG_W && Y >= 0 && Y < BIG_FLAG_H) px[Y * BIG_FLAG_W + X] = c;
  };
  const box = (x: number, y: number, w: number, h: number, c: number): void => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(x + i, y + j, c);
  };
  const line = (x0: number, y0: number, x1: number, y1: number, thick: number, c: number): void => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2;
    for (let i = 0; i <= n; i++) box(Math.round(x0 + ((x1 - x0) * i) / n - (thick - 1) / 2), Math.round(y0 + ((y1 - y0) * i) / n - (thick - 1) / 2), thick, thick, c);
  };
  const stamp = (rows: readonly string[], x: number, y: number, ink: Readonly<Record<string, number>>): void =>
    rows.forEach((row, j) => [...row].forEach((ch, i) => ink[ch] !== undefined && dot(x + i, y + j, ink[ch]!)));

  if (choice === 'england') {
    box(15, 0, 6, BIG_FLAG_H, INK.red);
    box(0, 9, BIG_FLAG_W, 6, INK.red);
  } else if (choice === 'spain') {
    line(2, 1, 33, 22, 3, INK.bright);
    line(33, 1, 2, 22, 3, INK.bright);
    // the cut-off knots of the two rough branches: short stumps square to the wood, now on one side, now on the other
    for (const s of [1, -1]) {
      for (const [k, side] of [[0.1, 1], [0.2, -1], [0.3, 1], [0.7, -1], [0.8, 1], [0.9, -1]] as const) {
        const x = 2 + 31 * k;
        const y = s === 1 ? 1 + 21 * k : 22 - 21 * k;
        box(Math.round(x + side * s * 1.2) - 1, Math.round(y - side * 2.4) - 1, 2, 3, INK.bright);
      }
    }
    stamp(CROWN, 15, 9, { '#': INK.gold });
    box(15, 14, 7, 1, INK.darkGold);
  } else if (choice === 'france') {
    for (const [x, y] of [[3, 1], [23, 1], [13, 12]] as const) {
      stamp(LILY, x + 1, y, { '#': INK.darkGold });
      stamp(LILY, x, y, { '#': INK.gold });
    }
  } else {
    const skullY = 2;
    if (choice === 'pirate') {
      for (const s of [1, -1]) {
        const at = (x: number): number => (s === 1 ? x : BIG_FLAG_W - 1 - x);
        line(at(7), 12, at(28), 21, 2, INK.bone);
        for (const [x, y] of [[6, 11], [7, 13], [28, 20], [29, 22]] as const) box(at(x) - (s === 1 ? 0 : 1), y - 1, 2, 2, INK.bone);
      }
    } else {
      // two sabres: a bent blade, a gold guard and a dark grip
      for (const s of [1, -1]) {
        const at = (x: number): number => (s === 1 ? x : BIG_FLAG_W - 1 - x);
        for (let i = 0; i <= 40; i++) {
          const k = i / 40;
          const x = 5 + 20 * k;
          const y = 7 + 11 * k + 3 * Math.sin(k * Math.PI);
          dot(at(Math.round(x)), y, INK.steel);
          dot(at(Math.round(x)), y + 1, i < 6 ? INK.steel : 0x9fb0ba);
        }
        line(at(24), 21, at(27), 17, 1, INK.hilt);
        line(at(26), 20, at(29), 22, 2, INK.black);
      }
    }
    // a dark rim, so that the bones do not run into the skull
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1], [0, -1]] as const) stamp(SKULL, 12 + dx, skullY + dy, { '#': field, o: field });
    stamp(SKULL, 12, skullY, { '#': INK.bone, o: INK.black });
  }
  // the cloth waves: every column a little lighter or darker
  return px.map((c, i) => {
    const x = i % BIG_FLAG_W;
    const y = Math.floor(i / BIG_FLAG_W);
    const k = 1 + 0.11 * Math.sin((x / BIG_FLAG_W) * Math.PI * 3.2 + y * 0.12 + 0.6);
    const part = (sh: number): number => Math.min(255, Math.round(((c >> sh) & 255) * k + (field === INK.black ? 10 * (k - 1) * 8 : 0)));
    return (part(16) << 16) | (part(8) << 8) | part(0);
  });
}

/** The words of a side: over the flags when it is chosen, and under its flag. */
export const FLAG_WORDS: Record<SideChoice, { chosen: string; under: string }> = {
  spain: { chosen: 'SPAIN', under: 'SPAIN' },
  france: { chosen: 'FRANCE', under: 'FRANCE' },
  england: { chosen: 'ENGLAND', under: 'ENGLAND' },
  pirate: { chosen: 'PIRATES', under: 'JOLLY ROGER' },
  renegade: { chosen: 'RENEGADE: ALONE AGAINST ALL', under: 'BLOODY FLAG' },
};
