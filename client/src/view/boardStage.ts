// BS-1b: the scene of the boarding screen as numbers: where the two ships lie, where a point of a deck falls on the screen,
// where the men stand. Pure (no Phaser), so it can be tested. The pictures and the shapes of the decks come from
// tools/render_boarding.py (data/boardingArt.json).
//
// "Pseudo-3D": every point has a place along the ship (x, bow = +), a distance towards the other ship (inner) and a height (z).
// The camera looks from above and from the south, so a height only lifts a point up the screen: `heightScale` pixels a pixel.
import artJson from '../data/boardingArt.json';
import tune from '../data/boardScreen.json';

export type StageSize = 'big' | 'small';
export type Side = 'a' | 'd'; // a = you, on the left; d = they, on the right
export type Pose = 'sabre' | 'musket' | 'axe' | 'chop' | 'pike' | 'lie';

interface DeckShape {
  length: number;
  grow: number;
  masts: number[];
  bare: number[];
  hull: number;
  helm: number;
  half: number[];
  deck: number[];
}

const CLASSES = artJson.classes as Record<string, DeckShape>;

/** The shape of a class (an unknown class looks like a sloop). */
export function shapeOf(shipClass: string): DeckShape {
  return CLASSES[shipClass] ?? CLASSES['sloop']!;
}

/** Pixels per metre of the scene for one ship: long ships are drawn at a smaller scale, so every ship fits. */
export function pxPerMetre(shipClass: string, size: StageSize): number {
  const s = shapeOf(shipClass);
  return (artJson.sizes[size].scale * 30 * s.grow) / s.length;
}

/** The deck at x: half its width and its height over the water (metres, straight lines between the samples). */
export function deckAt(shipClass: string, x: number): { half: number; z: number } {
  const s = shapeOf(shipClass);
  const n = s.half.length - 1;
  const at = Math.min(n, Math.max(0, ((x + s.length / 2) / s.length) * n));
  const i = Math.min(n - 1, Math.floor(at));
  const u = at - i;
  const mix = (v: number[]): number => v[i]! * (1 - u) + v[i + 1]! * u;
  return { half: mix(s.half), z: mix(s.deck) };
}

export interface ShipPlace {
  side: Side;
  shipClass: string;
  size: StageSize;
  x: number; // the middle of the ship at the water, px in the scene
  y: number;
  p: number; // px per metre
  heading: number; // radians, like the game: 0 = east, clockwise; about 90 degrees = bow down the screen
}

/** Both ships in a scene w x h. `gapM`: the water between the rails (metres of the sloop's scale); `turned`: half away from each other or side by side. */
export function placeShips(classA: string, classD: string, size: StageSize, w: number, h: number, gapM: number, turned: boolean): { a: ShipPlace; d: ShipPlace } {
  const base = artJson.sizes[size].scale;
  const turn = turned ? artJson.turn : 0;
  const one = (side: Side, shipClass: string): ShipPlace => {
    const s = shapeOf(shipClass);
    const p = pxPerMetre(shipClass, size);
    // The stern rail a little above the upper edge of the scene: the most of the deck is seen, the bow may hide below.
    const y = Math.max(h * 0.6, (s.length / 2 + artJson.heightScale * (s.deck[0]! + 0.5)) * p - base);
    const off = (gapM * base) / 2 + s.hull * p;
    return { side, shipClass, size, x: w / 2 + (side === 'a' ? -off : off), y, p, heading: ((side === 'a' ? 90 + turn : 90 - turn) * Math.PI) / 180 };
  };
  return { a: one('a', classA), d: one('d', classD) };
}

/** A point of a ship on the screen: x along the hull, `inner` metres from the middle line towards the other ship, z metres high. */
export function pointOf(s: ShipPlace, x: number, inner: number, z: number): { x: number; y: number } {
  const my = s.side === 'a' ? -inner : inner;
  const c = Math.cos(s.heading);
  const n = Math.sin(s.heading);
  return { x: s.x + (c * x - n * my) * s.p, y: s.y + (n * x + c * my - artJson.heightScale * z) * s.p };
}

/** A point on the planks. */
export function onDeck(s: ShipPlace, x: number, inner: number): { x: number; y: number } {
  return pointOf(s, x, inner, deckAt(s.shipClass, x).z);
}

/** The part of the hull where the front line may stand: from behind the helm to where the bow narrows or the scene ends. */
export function lineRange(s: ShipPlace, sceneH: number): { from: number; to: number } {
  const shape = shapeOf(s.shipClass);
  // A turned ship: the rail near the other ship lies a little lower on the screen than the middle of the deck.
  const seen = (sceneH - 7 - s.y) / s.p + artJson.heightScale * shape.deck[Math.floor(shape.deck.length / 2)]! - Math.abs(Math.cos(s.heading)) * shape.half[12]!;
  const from = shape.helm + 0.075 * shape.length;
  return { from, to: Math.max(from + 1, Math.min(0.24 * shape.length, seen)) };
}

/** n places evenly along a line (one: in the middle). */
export function spread(n: number, from: number, to: number): number[] {
  if (n <= 0) return [];
  if (n === 1) return [(from + to) / 2];
  return Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1));
}

/** How many men one little figure stands for, the same for both ships, so the fuller deck is the stronger crew. */
export function menPerMan(menA: number, menD: number, size: StageSize): number {
  return Math.max(2, Math.max(menA, menD) / tune.figures[size]);
}

/** Figures for a number of men: none only for nobody. */
export function figuresFor(men: number, per: number): number {
  return men <= 0 ? 0 : Math.max(1, Math.round(men / per));
}

/** What the screen knows (or, of the enemy, supposes) about where a crew stands. */
export interface CrewPost {
  men: number;
  front: number; // men at the rail
  back: number; // the second line and the men kept back
  tops: number; // men in the mast tops
  axes: number; // of the front: with axes
  pikes: boolean; // the front holds pikes
}

export interface Standing {
  x: number;
  inner: number;
  pose: Pose;
  kind: number; // which of the three sailors
  front: boolean;
}

/** Shares a crew's figures out to the rail, the deck and the tops: the figures add up, the tops at most 3 a mast. */
export function shareOut(post: CrewPost, per: number, masts: number): { front: number; back: number; tops: number } {
  const all = figuresFor(post.men, per);
  const sum = Math.max(1, post.front + post.back + post.tops);
  const tops = post.tops <= 0 || all < 2 ? 0 : Math.min(3 * masts, Math.max(1, Math.round((all * post.tops) / sum)));
  const back = post.back <= 0 ? 0 : Math.min(all - tops, Math.round((all * post.back) / sum));
  return { front: Math.max(0, all - tops - back), back, tops };
}

/** Where every figure on the deck stands. The front line at the rail, a crowded one in two ranks; the others behind it. */
export function standing(s: ShipPlace, post: CrewPost, figures: { front: number; back: number }, sceneH: number): Standing[] {
  const { from, to } = lineRange(s, sceneH);
  const manPx = s.size === 'big' ? 13 : 9;
  const room = Math.max(1, Math.floor(((to - from) * s.p) / manPx) + 1);
  const rim = (s.size === 'big' ? 12 : 8) / s.p; // half a man and the rail
  const axes = post.front > 0 ? Math.round((figures.front * post.axes) / post.front) : 0;
  const crowded = figures.front > room;
  const out: Standing[] = [];
  spread(figures.front, from, to).forEach((x, i) => {
    // The axes stand spread among the others, not all in one place.
    const axe = axes > 0 && Math.floor(((i + 1) * axes) / figures.front) > Math.floor((i * axes) / figures.front);
    const rank = crowded && i % 2 === 1 ? (manPx * 1.1) / s.p : 0;
    out.push({ x, inner: deckAt(s.shipClass, x).half - rim - rank, pose: axe ? 'axe' : post.pikes && i % 3 !== 2 ? 'pike' : 'sabre', kind: (i * 7 + 1) % 3, front: true });
  });
  // The others stand at the far side, clear of the tops above them and of the officers.
  const busy = officerPlaces(s.shipClass, 3).map((o) => o.x);
  const step = (manPx * 1.3) / s.p;
  spread(figures.back, from + (to - from) * 0.12, to - (to - from) * 0.1).forEach((at, i) => {
    const near = busy.find((b) => Math.abs(b - at) < step);
    const x = near === undefined ? at : near + (at >= near ? step : -step);
    const half = deckAt(s.shipClass, x).half;
    out.push({ x, inner: -half * (i % 2 === 0 ? 0.6 : 0.72), pose: 'sabre', kind: (i * 5 + 2) % 3, front: false });
  });
  return out;
}

/** The officers left: the captain by the helm on the far side, the others along the middle of the deck. */
export function officerPlaces(shipClass: string, count: number): { x: number; inner: number }[] {
  const s = shapeOf(shipClass);
  const at = (x: number, k: number): { x: number; inner: number } => ({ x, inner: -deckAt(shipClass, x).half * k });
  return [at(s.helm, 0.7), at(-0.02 * s.length, 0.62), at(0.17 * s.length, 0.55)].slice(0, Math.max(0, count));
}

/** Where the hurt lie: near the middle of the deck (at most four figures). */
export function hurtPlaces(shipClass: string, count: number): { x: number; inner: number }[] {
  const s = shapeOf(shipClass);
  return [
    { x: 0.11, k: -0.05 },
    { x: -0.08, k: 0.28 },
    { x: 0.03, k: -0.34 },
    { x: 0.17, k: 0.22 },
  ]
    .slice(0, Math.max(0, count))
    .map((q) => ({ x: q.x * s.length, inner: deckAt(shipClass, q.x * s.length).half * q.k }));
}

/** Big pictures where the scene is tall enough for them. */
export function sizeFor(sceneH: number): StageSize {
  return sceneH >= 190 ? 'big' : 'small';
}

// --- a closer look (a pinch, the wheel) ---------------------------------------------------------------------------------

export interface StageView {
  zoom: number;
  x: number; // where the scene's own corner lies, px on the screen from the corner of the frame
  y: number;
}

export const WHOLE_VIEW: StageView = { zoom: 1, x: 0, y: 0 };

/** The frame never shows anything outside the scene. */
export function clampView(v: StageView, w: number, h: number): StageView {
  const zoom = Math.min(tune.maxZoom, Math.max(1, v.zoom));
  return { zoom, x: Math.min(0, Math.max(w - w * zoom, v.x)), y: Math.min(0, Math.max(h - h * zoom, v.y)) };
}

/** Zoom to `zoom`, keeping the point (px, py) of the frame where it is. */
export function zoomAt(v: StageView, zoom: number, px: number, py: number, w: number, h: number): StageView {
  const next = Math.min(tune.maxZoom, Math.max(1, zoom));
  const k = next / v.zoom;
  return clampView({ zoom: next, x: px - (px - v.x) * k, y: py - (py - v.y) * k }, w, h);
}
