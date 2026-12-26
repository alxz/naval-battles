// VB-2b: what stands round a village on the battlefield, by the kind of its land and by what it lives on: a forest or bushes at a
// side, cliffs, a lake, a field, an orchard, sheep, fish on the racks. Pure: a list of pictures and places (scenes/AssaultField.ts
// draws them); the same village always looks the same. The sheet of pictures: tools/make_village_field.py.
import fieldJson from '../data/villageField.json';
import { hashUnit } from '../sim/renegade';
import type { AssaultKind, LandKind, Riches, VillageLand } from '../sim/types';

/** A picture at x, y; things with a bigger `base` stand nearer and cover the others. `shadow`: the game draws a round shadow under it. */
export interface Prop {
  name: string;
  x: number;
  y: number;
  base: number;
  shadow: boolean;
}

const KINDS = fieldJson.kinds as unknown as Record<AssaultKind, [string, number, number, number][]>;
const FRAMES = fieldJson.frames as unknown as Record<string, [number, number, number, number]>;
const SHADED = /^(oak|palm|bush|fruit|mill|stakes3|rack|sheep|boulder)/; // the others have theirs on the ground picture
const FLAT = -1500; // lies on the ground

/** Is this part of the plain picture gone on this land? */
function gone(name: string, x: number, base: number, kind: AssaultKind, land: VillageLand): boolean {
  if (/^bush/.test(name)) return true;
  if (/^(oak|palm)/.test(name)) return base > 40 || (land.back === 'rock' && base > -58);
  const right = land.sides[2];
  // Cliffs, a lake or trees stand where the mill and the fence at the edge would be.
  if (name === 'mill0') return right === 'rock' || right === 'forest';
  if (name === 'stakes3') return land.sides[x < 320 ? 0 : 2] === 'rock' || land.sides[x < 320 ? 0 : 2] === 'forest';
  return kind !== 'hamlet' && name === 'stakes7' && land.sides[x < 320 ? 0 : 2] === 'rock';
}

/** Everything that stands on the field of this village (without gate, barricades and flag). */
export function scenery(kind: AssaultKind, land: VillageLand, villageId: number): Prop[] {
  let n = 0;
  const roll = (): number => hashUnit(villageId * 131 + 7, ++n, 77);
  const between = (a: number, b: number): number => a + (b - a) * roll();
  const pick = (of: number): number => Math.min(of - 1, Math.floor(roll() * of));
  const out: Prop[] = KINDS[kind].filter(([name, x, , base]) => !gone(name, x, base, kind, land)).map(([name, x, y, base]) => ({ name, x, y, base, shadow: SHADED.test(name) }));
  /** By the middle of its foot. */
  const put = (name: string, cx: number, base: number, flat = false): void => {
    const f = FRAMES[name];
    if (f) out.push({ name, x: Math.round(cx - f[2] / 2), y: Math.round(base - f[3]), base: flat ? FLAT : Math.round(base), shadow: SHADED.test(name) });
  };
  const side = (s: 0 | 2, what: LandKind): void => {
    const X = (x: number): number => (s === 0 ? x : 640 - x); // written for the left side
    if (what === 'forest') {
      for (let i = 0; i < 80; i++) {
        const base = between(72, 288);
        // the wood ends where the road and the men on their posts are
        put(roll() < 0.84 ? `oak${pick(9)}` : `palm${pick(9)}`, X(between(-160, base < 130 ? 62 : base < 200 ? 74 : 104)), base);
      }
    } else if (what === 'bush') {
      for (let i = 0; i < 34; i++) {
        const base = between(196, 286);
        put(`bush9${pick(5)}`, X(between(-150, base < 236 ? 88 : 122)), base);
      }
      for (let i = 0; i < 12; i++) put(`bush9${pick(5)}`, X(between(-150, 44)), between(80, 190));
      for (let i = 0; i < 6; i++) put(`palm${pick(9)}`, X(between(-150, 70)), between(90, 284));
    } else if (what === 'rock') {
      for (const [i, [base, x]] of ([[96, -8], [150, 14], [208, 40], [262, 62], [290, 74]] as const).entries()) {
        put(`cliff${(i + villageId) % 4}`, X(x), base);
        put(`cliff${(i + villageId + 1) % 4}`, X(x - 146), base - 6);
      }
      put('boulder0', X(150), 268);
      put('boulder1', X(136), 214);
      put('boulder2', X(166), 286);
    } else if (what === 'lake') {
      put('lake', X(4), 286, true);
      put('lake', X(-120), 270, true);
      put('skiff', X(-6), 250);
      put('rack', X(64), 184);
      for (let i = 0; i < 6; i++) put(`reeds${pick(3)}`, X([-70, -36, 34, 62, 84, 96][i]!), [205, 200, 203, 214, 232, 252][i]!);
      for (let i = 0; i < 4; i++) put(`palm${pick(9)}`, X(between(-150, 40)), between(90, 180));
    } else {
      for (let i = 0; i < 4; i++) put(`palm${pick(9)}`, X(between(-150, 60)), between(100, 284));
      put(`bush9${pick(5)}`, X(between(0, 70)), between(210, 280));
    }
  };
  side(0, land.sides[0]!);
  side(2, land.sides[2]!);
  // In front of the gate, between the roads.
  const front = [234, 406] as const;
  const plot = { front: [...front] as number[], back: [[62, 96], [590, 112]].filter(([x]) => ['open', 'bush', 'lake'].includes(land.sides[x! < 320 ? 0 : 2]!)) as [number, number][] };
  const orchard = land.riches.includes('orchard');
  if (land.sides[1] === 'bush' && orchard) {
    for (const cx of front) for (let i = 0; i < 6; i++) put(`fruit${pick(3)}`, cx + ((i % 3) - 1) * 32 + (i > 2 ? 8 : 0), i > 2 ? 268 : 236);
    for (let i = 0; i < 8; i++) put(`bush9${pick(5)}`, front[i % 2]! + between(-52, 52), between(246, 284));
    plot.front = [];
  } else if (land.sides[1] === 'bush') {
    for (let i = 0; i < 26; i++) put(`bush9${pick(5)}`, front[i % 2]! + between(-54, 54), between(210, 284));
    plot.front = [];
  } else for (let i = 0; i < 4; i++) put(`bush9${pick(5)}`, front[i % 2]! + between(-50, 50), between(206, 216));
  const field = (cx: number, base: number, rows: number): void => {
    for (let i = 0; i < rows; i++) put(`cane${(i + villageId) % 4}`, cx + (i % 2) * 3, base - (rows - 1 - i) * 11);
  };
  if (land.riches.includes('field')) {
    if (plot.front.length > 0) field(plot.front.shift()!, 270, 5);
    if (plot.front.length > 0 && !land.riches.includes('sheep') && !orchard) field(plot.front.shift()!, 270, 5);
    const at = plot.back.shift();
    if (at) field(at[0], at[1], 4);
  }
  if (orchard && land.sides[1] !== 'bush') {
    const cx = plot.front.shift() ?? 406;
    for (let i = 0; i < 6; i++) put(`fruit${pick(3)}`, cx + ((i % 3) - 1) * 32 + (i > 2 ? 6 : 0), i > 2 ? 272 : 242);
  }
  if (land.riches.includes('sheep')) {
    const cx = plot.front.shift() ?? 406;
    put('fence', cx - 24, 224);
    put('fence', cx + 24, 224);
    for (let i = 0; i < 7; i++) put(`sheep${pick(2)}`, cx + ((i % 4) - 1.5) * 25 + between(-5, 5), 238 + Math.floor(i / 4) * 17 + between(-3, 3));
    put('fence', cx - 24, 272);
    put('fence', cx + 24, 272);
  }
  if (land.riches.includes('fish')) {
    const beach = ([0, 2] as const).filter((s) => land.sides[s] !== 'rock' && land.sides[s] !== 'forest' && land.sides[s] !== 'lake').map((s) => (s === 0 ? 96 : 544));
    for (const x of beach.length > 0 ? beach : [218]) put('rack', x, 293);
    put('skiff', 232, 326);
  }
  if (land.back === 'rock') for (let x = -150, i = 0; x < 800; x += 108, i++) put(`wall${(i + villageId) % 4}`, x, 34 - (i % 2) * 5);
  return out;
}

/** Which of the three roads are barred by the village (nobody builds a barricade under a cliff). */
export const barred = (land: VillageLand): boolean[] => [0, 1, 2].map((i) => land.sides[i] !== 'rock');

/** The words for the captain: what this side is. */
export const LAND_WORDS: Record<LandKind, string> = { open: 'OPEN', bush: 'BUSHES', forest: 'FOREST', rock: 'CLIFFS', lake: 'LAKE' };
export const LAND_HELP: Record<LandKind, string> = { open: 'ALL IS SEEN', bush: 'MEN ARE HIDDEN', forest: 'A ROUND LATER', rock: 'NO WAY', lake: 'NARROW BANK' };
export const RICH_WORDS: Record<Riches, string> = { fish: 'FISH', sheep: 'SHEEP', orchard: 'FRUIT', field: 'MAIZE' };
/** The same for the captain who guards the village. */
export const LAND_GUARD: Record<LandKind, string> = { open: 'ALL IS SEEN', bush: 'THEY HIDE', forest: 'POST SENTRIES', rock: 'NO WAY', lake: 'NARROW BANK' };
/** Where the sign of each side stands on the field. */
export const LAND_SIGNS = [{ x: 74, y: 196 }, { x: 320, y: 206 }, { x: 566, y: 196 }] as const;
/** The colour of a sign: red a way in, yellow hidden, green the forest, grey no way, blue the lake. */
export const LAND_INKS: Record<LandKind, number> = { open: 0xde3c30, bush: 0xffd046, forest: 0x5ad25a, rock: 0xaaaab4, lake: 0x5fb4e6 };
