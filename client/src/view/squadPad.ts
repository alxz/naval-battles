// CR-4b: the captain's three orders to his companion. A computer: three buttons under her plate, keys X C N. A touch screen: one button SQUAD
// beside HELM in a fight, a tap opens three big squares; where it has no room (568 x 320) the orders are on her card (view/mateCard.ts).
// CR-4b2: MEND (lie to and mend), and CLOSE at 50, 100 or 300 m from a short list.
// The same order again takes it back: then she judges by herself, as before. Pure: no Phaser (scenes/SquadPad.ts draws it).
import { factionOf, neutralTo } from '../sim/career';
import { firedAt, markAt, markNear, markOf } from '../sim/marks';
import { SQUAD, attackProblem, matesOf } from '../sim/squad';
import { seaWork } from '../sim/repair';
import type { AttackProblem } from '../sim/squad';
import type { Command, ShipState, SquadOrder, SquadTemper, World } from '../sim/types';
import type { HelmPadLayout } from './helmPad';
import { crossRects } from './hudLayout';
import type { HudLayout, Rect } from './hudLayout';
import { touchSetup } from './touchSetup';

export const SQUAD_ORDERS: readonly SquadOrder[] = ['close', 'attack', 'away', 'mend'];
export const SQUAD_KEYS: Record<SquadOrder, string> = { close: 'X', attack: 'C', away: 'N', mend: ',' };
export const SQUAD_WORDS: Record<SquadOrder, string> = { close: 'CLOSE|squad', attack: 'ATTACK|squad', away: 'AWAY', mend: 'MEND|squad' };

/** 11 x 11 signs: two ships side by side; a blade; an arrow out. */
export const SQUAD_SIGNS: Record<SquadOrder, readonly string[]> = {
  close: ['...........', '......g....', '......gg...', '..g...gg...', '..gg.ggg...', '..gg.gggg..', '.ggg.gggg..', '.ggggggggg.', '.gggg......', 'ggggg......', '...........'],
  attack: ['.........rr', '........rrr', '.......rrr.', '......rrr..', '.....rrr...', '.y..rrr....', '.yyrrr.....', '..yyr......', '..yyy......', '.yy.yy.....', 'yy.........'],
  away: ['....wwwwww.', '.....wwwww.', '......wwww.', '.....wwwww.', '....www.ww.', '...www...w.', '..www......', '.www.......', 'www........', '.w.........', '...........'],
  mend: ['...........', '..yyyyyy...', '.yyyyyyyw..', '.yyyyyyyw..', '..yyyyyy...', '....gg.....', '....gg.....', '....gg.....', '....gg.....', '....gg.....', '...........'],
};
export const SQUAD_INK: Record<string, number> = { g: 0x7dff8a, r: 0xff7864, y: 0xffe066, w: 0xffffff };

export const PAD_H = 26; // a computer: the row of buttons between the plates and the minimap

export interface SquadPadLayout {
  /** Touch: the button that opens the squares; a computer: null, they always stand there. */
  button: Rect | null;
  cells: Rect[];
}

/** Where the orders stand; null: no room. `helm`: where the button HELM stands or would stand (a touch screen). */
export function squadPadLayout(width: number, height: number, touch: boolean, l: Pick<HudLayout, 'minimap' | 'target'>, helm: Pick<HelmPadLayout, 'button'> | null): SquadPadLayout | null {
  if (!touch) {
    const m = l.minimap;
    const x = m.x - 4;
    const w = Math.floor((m.w + 8 - 2) / 2);
    return { button: null, cells: SQUAD_ORDERS.map((_, i) => ({ x: x + (i % 2) * (w + 2), y: m.y - 20 - (2 - (i >> 1)) * PAD_H, w, h: PAD_H - 1 })) }; // two rows of two: words need the room
  }
  const h = helm?.button;
  if (!h) return null;
  const left = touchSetup().hand === 'left';
  const w = Math.min(46, left ? h.x - 4 - (l.target.x + l.target.w + 4) : l.target.x - 4 - (h.x + h.w + 4));
  // (a tablet has the big pads: no room at the side, but over HELM)
  const over = w < 36;
  if (over && (h.w < 36 || height < 300)) return null;
  const button = over ? { ...h, y: h.y - 4 - h.h } : { x: left ? h.x - 4 - w : h.x + h.w + 4, y: h.y, w, h: h.h };
  const { move, fire } = crossRects(width, height);
  const from = Math.min(move.x + move.w, fire.x + fire.w) + 6;
  const to = Math.max(move.x, fire.x) - 6;
  const n = SQUAD_ORDERS.length;
  const cw = Math.min(62, Math.floor((to - from - 4 * (n - 1)) / n));
  if (cw < 36) return null; // (then the orders are on her card)
  const ch = Math.min(46, button.y - 60);
  const span = n * cw + 4 * (n - 1);
  const x = Math.max(from, Math.min(left ? button.x + button.w - span : button.x, to - span));
  return { button, cells: SQUAD_ORDERS.map((_, i) => ({ x: x + i * (cw + 4), y: button.y - 6 - ch, w: cw, h: ch })) };
}

/** CR-4b2: the short list of distances over the button CLOSE: 50, 100, 300 m of water. It goes away by itself (LIST_MS). */
export const LIST_MS = 4000;
export const CLOSE_STEPS: readonly number[] = SQUAD.closeSteps;
/** NAV-2: three distances, and the last row takes the order back. */
export function distanceList(over: Rect, touch: boolean, width: number, height: number): Rect[] {
  const rows = [...CLOSE_STEPS, null];
  const w = Math.max(over.w, touch ? 72 : 60);
  const h = touch ? 30 : 16;
  const x = Math.max(2, Math.min(over.x, width - 2 - w));
  const below = over.y - rows.length * (h + 2) < 2; // no room over it: under it
  return rows.map((_, i) => ({ x, y: below ? Math.min(over.y + over.h + 2, height - 2 - rows.length * (h + 2)) + i * (h + 2) : over.y - (rows.length - i) * (h + 2), w, h }));
}
/** The distance at work, and the next one of the list. */
export const distanceNow = (world: World): number | null => (orderNow(world) === 'close' ? world.career?.squad?.[0]?.distM ?? null : null);
export const nextDistance = (now: number | null): number => CLOSE_STEPS[(CLOSE_STEPS.indexOf(now ?? -1) + 1) % CLOSE_STEPS.length]!;

/** The order at work (of the first companion: one order for all). */
export const orderNow = (world: World): SquadOrder | null => world.career?.squad?.[0]?.order ?? null;

// --- CR-4b3: her temper ---------------------------------------------------------------------------------------------------

export const TEMPER_WORDS: Record<SquadTemper, string> = { peaceful: 'PEACEFUL', guard: 'GUARD|temper', hunter: 'HUNTER|temper' };
/** What a temper means, said when he chooses it. */
export const TEMPER_SAYS: Record<SquadTemper, string> = {
  peaceful: 'PEACEFUL: SHE ANSWERS FIRE, STARTS NOTHING',
  guard: 'GUARD: SHE HELPS WHERE YOU FIGHT, STAYS NEAR YOU',
  hunter: `HUNTER: SHE GOES FOR YOUR ENEMIES WITHIN ${SQUAD.guardM} M`,
};
/** 11 x 11 signs: a white flag; a shield; a sword and a target. */
export const TEMPER_SIGNS: Record<SquadTemper, readonly string[]> = {
  peaceful: ['.b.........', '.bwwwwwww..', '.bwwwwwwww.', '.bwwwwwwww.', '.bwwwwwwww.', '.bwwwwwww..', '.b.........', '.b.........', '.b.........', '.b.........', '.b.........'],
  guard: ['.ggggggggg.', '.gGGGwGGGg.', '.gGGGwGGGg.', '.gGwwwwwGg.', '.gGGGwGGGg.', '.gGGGwGGGg.', '.gGGGwGGGg.', '..gGGwGGg..', '..gGGGGGg..', '...gGGGg...', '....ggg....'],
  hunter: ['...rrrrr...', '..r.....r..', '.r...r...r.', 'r....r....r', 'r...rrr...r', 'r.rrrwrrr.r', 'r...rrr...r', 'r....r....r', '.r...r...r.', '..r.....r..', '...rrrrr...'],
};
export const TEMPER_INK: Readonly<Record<string, number>> = { b: 0xb08050, w: 0xffffff, g: 0xcfe6f7, G: 0x2f6fae, r: 0xff7a5a };

const REFUSED: Record<AttackProblem, string> = {
  noTarget: 'NOTHING TO ATTACK IN SIGHT',
  ours: 'SHE IS ONE OF OURS',
  alive: 'YOU NEED HIM ALIVE: BOARD HIM YOURSELF',
  struck: 'SHE HAS STRUCK: BOARD HER',
  unseen: 'YOU CANNOT SEE HER',
};

export interface OrderAnswer {
  command: Extract<Command, { type: 'squadOrder' }> | null;
  words: string;
  good: boolean;
  /** The target he was warned of: the same press again means it. */
  warned?: number;
}

/** NAV-2: he takes his order back. */
export const freeOrder = (me: ShipState): OrderAnswer => ({ command: { type: 'squadOrder', shipId: me.id, order: 'own' }, words: 'SHE JUDGES BY HERSELF NOW', good: true });

/** CR-5a: what he aims at just now: the ship his finger or his cursor chose, or a place (a gun on the shore, a beast). */
export interface Aimed {
  ship?: number | null;
  at?: { x: number; y: number } | null;
}

/**
 * CR-5a: whom ATTACK means (a ship, or a number under 0: sim/marks.ts). What he aims at; else the nearest of: a legend in sight or the guns
 * he fires at (a legend goes before guns), and the ship on his card if she is an enemy; a ship at peace only when there is nothing else
 * (log of 1 Jan: he meant the Flying Dutchman, and she went for a merchant at peace).
 */
export function attackTarget(world: World, me: ShipState, cardId: number | null, aimed: Aimed = {}): number | null {
  if (aimed.ship !== undefined && aimed.ship !== null) return aimed.ship;
  const place = aimed.at ? markAt(world, me, aimed.at) : null;
  if (place) return place.id;
  const near = markNear(world, me);
  const mark = near?.kind === 'legend' ? near : (firedAt(world, me) ?? near);
  const card = cardId === null ? undefined : world.ships.find((s) => s.id === cardId);
  if (!mark) return card?.id ?? null;
  const enemy = !!card && !neutralTo(world, me, card);
  return enemy && Math.hypot(card.x - me.x, card.y - me.y) <= Math.hypot(mark.x - me.x, mark.y - me.y) ? card.id : mark.id;
}

/** What she is sent against, by name. */
export function targetName(world: World, me: ShipState, id: number): string {
  if (id < 0) return markOf(world, me, id)?.name ?? 'THE TARGET';
  const foe = world.ships.find((s) => s.id === id);
  return (foe?.name ?? foe?.shipClass ?? 'HER').toUpperCase();
}

/** He presses an order. `targetId`: what ATTACK means now (attackTarget); `warned`: the peaceful ship he was just asked about. Null: he has no companion. */
export function askOrder(world: World, me: ShipState, order: SquadOrder, targetId: number | null, warned: number | null, distM?: number): OrderAnswer | null {
  const her = matesOf(world)[0];
  if (!her) return null;
  const say = (o: SquadOrder | 'own', words: string): OrderAnswer => ({ command: { type: 'squadOrder', shipId: me.id, order: o, ...(o === 'attack' ? { targetId: targetId! } : {}), ...(o === 'close' && distM !== undefined ? { distM } : {}) }, words, good: true });
  if (order === 'close' && distM !== undefined) return say(order, `SHE KEEPS ${distM} M FROM YOU`); // (a distance chosen: never the order taken back)
  const same = orderNow(world) === order && (order !== 'attack' || targetId === null || world.career!.squad![0]?.targetId === targetId);
  if (same) return say('own', 'SHE JUDGES BY HERSELF NOW');
  if (order === 'close') return say(order, 'SHE KEEPS HER PLACE BESIDE YOU');
  if (order === 'away') return say(order, 'SHE LEAVES THE FIGHT AND WAITS');
  if (order === 'mend') return seaWork(her) ? say(order, 'SHE LIES TO AND MENDS') : { command: null, words: 'NOTHING TO MEND AT SEA: THE REST IS WORK FOR A PORT', good: false };
  const problem = attackProblem(world, me, targetId ?? undefined);
  if (problem) return { command: null, words: REFUSED[problem], good: false };
  const name = targetName(world, me, targetId!);
  if (targetId! < 0) return say(order, `SHE ATTACKS: ${name}`); // CR-5a
  const foe = world.ships.find((s) => s.id === targetId)!;
  if (neutralTo(world, me, foe) && warned !== foe.id) return { command: null, words: `${name}: AT PEACE (${(factionOf(world, foe) ?? 'she').toUpperCase()}). AGAIN = WAR`, good: false, warned: foe.id };
  return say(order, `SHE ATTACKS: ${name}`);
}
