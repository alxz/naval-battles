// CR-4a: what the captain sees and hears of his companion: the plate, the green name over her, the pin when she is far, the news.
// Pure: no Phaser (scenes/SquadPlate.ts draws it).
import { wholeCrew } from '../sim/condition';
import { SHIP_CLASSES } from '../sim/data';
import { SQUAD, isMate, mateEntry, matesOf } from '../sim/squad';
import type { KeepOffer } from '../sim/squad';
import type { ShipState, SimEvent, World } from '../sim/types';
import type { HudLayout, Rect } from './hudLayout';
import type { TaskPin } from './jobPins';

export const MATE_GREEN = '#7dff8a';

export const mateName = (ship: Pick<ShipState, 'name' | 'shipClass'> | undefined): string => (ship?.name ?? ship?.shipClass ?? 'SHE').toUpperCase();

/** What she is doing, in one word. */
export function mateDoes(world: World, ship: ShipState): { word: string; good: boolean } {
  const me = world.ships.find((s) => s.id === world.career?.shipId);
  const bot = world.bots.find((b) => b.shipId === ship.id);
  const far = me ? Math.hypot(ship.x - me.x, ship.y - me.y) : 0;
  if (ship.struck) return { word: 'STRUCK!', good: false };
  if (world.boardings?.some((b) => b.attackerId === ship.id || b.defenderId === ship.id)) return { word: 'BOARDED!', good: false };
  if (ship.aground) return { word: 'AGROUND', good: false };
  if (ship.repairing) return { word: 'MENDING', good: true };
  const order = mateEntry(world, ship.id)?.order; // CR-4b
  if (order === 'away') return { word: 'AWAY', good: true };
  if (order === 'mend' && bot?.mode !== 'flee') return { word: 'MEND|squad', good: true }; // CR-4b2
  if (bot?.mode === 'flee' || bot?.mode === 'repair') return { word: 'RUNS', good: false };
  if (bot && bot.enemyId >= 0 && !bot.escortRecall && (bot.mode === 'engage' || bot.mode === 'chase' || bot.mode === 'ram')) return { word: 'FIGHTS', good: true };
  if (order === 'attack') return { word: 'ATTACKS', good: true };
  if (far > SQUAD.behindM) return { word: 'FAR BEHIND', good: false };
  return { word: order === 'close' ? 'CLOSE|squad' : 'WITH YOU', good: true };
}

export interface MatePlate {
  id: number;
  r: Rect;
  name: string;
  about: string; // class; on a touch screen left out
  metres: string;
  men: string;
  hull: number; // 0..1
  does: { word: string; good: boolean };
}

/** The plates; none without a companion. A computer: over the minimap and the orders (squadPad.ts), upward. A touch screen: under the minimap, downward (the left side has the status word and the wounds). */
export function matePlates(world: World, me: ShipState, l: Pick<HudLayout, 'minimap'>, touch: boolean): MatePlate[] {
  const w = touch ? 112 : l.minimap.w;
  const h = 34;
  const m = l.minimap;
  return matesOf(world).map((ship, i) => ({
    id: ship.id,
    r: touch ? { x: m.x + m.w - w, y: m.y + m.h + 10 + i * (h + 3), w, h } : { x: m.x, y: m.y - 20 - 55 - (i + 1) * (h + 3), w, h },
    name: mateName(ship),
    about: ship.shipClass.toUpperCase(),
    metres: `${Math.round(Math.hypot(ship.x - me.x, ship.y - me.y) / 10) * 10} M`,
    men: `${wholeCrew(ship)}/${SHIP_CLASSES[ship.shipClass]?.crew ?? 0} MEN`,
    hull: Math.max(0, Math.min(1, ship.hull / Math.max(1, SHIP_CLASSES[ship.shipClass]?.hullPoints ?? 1))),
    does: mateDoes(world, ship),
  }));
}

/** The name in green over a companion (null: she is none). */
export function mateLabel(world: World, ship: ShipState): { text: string; colour: string } | null {
  return isMate(world, ship.id) && !ship.sunk ? { text: mateName(ship), colour: MATE_GREEN } : null;
}

/** A pin for a companion who is not at your side: you know where your own people are. */
export function matePins(world: World, me: { x: number; y: number }): TaskPin[] {
  return matesOf(world).flatMap((s) => (Math.hypot(s.x - me.x, s.y - me.y) > SQUAD.closeM ? [{ no: 0, mark: '+', x: s.x, y: s.y, note: mateName(s) }] : []));
}

/** Why she cannot be kept, for the plunder window. */
export function keepRefusal(o: KeepOffer): string {
  if (o.why === 'level') return `FROM CAPTAIN LEVEL ${o.level} ON`;
  if (o.why === 'full') return 'YOU HAVE A COMPANION ALREADY';
  if (o.why === 'merchant') return 'A MERCHANT CANNOT FIGHT BESIDE YOU';
  return `TOO FEW MEN: SHE NEEDS ${o.men}`;
}

/** What the captain hears. (A phone shows the first words of a title only: what happened stands before the name.) */
export function squadMessage(e: SimEvent, world: World, myId: number): { title: string; line: string; good: boolean; toast: boolean } | null {
  if (e.type !== 'squadNews' || e.shipId !== myId) return null;
  const name = mateName(world.ships.find((s) => s.id === e.otherId));
  switch (e.what) {
    case 'joined':
      return { title: `${name} SAILS WITH YOU`, line: 'SHE KEEPS ASTERN OF YOU AND FIGHTS WHOM YOU FIGHT. WHAT SHE DOES IS ON YOUR NAME', good: true, toast: false }; // (the card of the choice says it at length)
    case 'behind':
      return { title: `FALLS BEHIND: ${name}`, line: 'EASE YOUR SAILS OR LIE TO UNTIL SHE IS UP. ON A ROUTE YOUR HELMSMAN DOES IT HIMSELF', good: false, toast: true };
    case 'back':
      return { title: `${name} IS WITH YOU AGAIN`, line: 'SHE HAS HER PLACE ASTERN', good: true, toast: false };
    case 'lost':
      return { title: `SUNK: ${name}`, line: 'SHE WENT DOWN WITH YOUR MEN. LOOK FOR HER LIFEBOAT', good: false, toast: true };
    case 'beaten':
      return { title: `DONE: ${name}`, line: 'THE SHIP YOU SENT HER AGAINST IS BEATEN. SHE IS COMING BACK TO YOU', good: true, toast: false };
    case 'gone':
      return { title: `LOST HER: ${name}`, line: 'THE SHIP YOU SENT HER AGAINST IS OUT OF SIGHT. SHE IS COMING BACK TO YOU', good: false, toast: false };
    case 'calm':
      return { title: `COMES BACK: ${name}`, line: 'THE SEA IS QUIET: SHE TAKES HER PLACE ASTERN OF YOU AGAIN', good: true, toast: false };
    case 'mended':
      return { title: `MENDED: ${name}`, line: 'HER CREW DID WHAT CAN BE DONE AT SEA (HULL 75%). SHE COMES BACK TO YOU', good: true, toast: true };
    case 'ordered':
      return null; // (only for the log)
    case 'sold':
      return { title: `FOR SALE: ${name}`, line: 'SHE SAILS TO THE NEAREST PORT AS YOUR PRIZE AND GOES UNDER THE HAMMER THERE', good: true, toast: true };
    case 'freed':
      return { title: `GOES HOME: ${name}`, line: 'SHE HOISTS HER OLD FLAG AND IS NO COMPANION OF YOURS ANY MORE', good: true, toast: true };
    default:
      return { title: `TAKEN: ${name}`, line: 'THE ENEMY SAILS HER NOW. BOARD HER AND SHE IS YOURS AGAIN', good: false, toast: true };
  }
}
