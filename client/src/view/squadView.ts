// CR-4a: what the captain sees and hears of his companion: the plate, the green name over her, the pin when she is far, the news.
// Pure: no Phaser (scenes/SquadPad.ts draws it).
import { wholeCrew } from '../sim/condition';
import { SHIP_CLASSES } from '../sim/data';
import { markOf } from '../sim/marks';
import { contactOf } from '../sim/perception';
import { SQUAD, isMate, mateEntry, mateFights, matesOf, temperOf } from '../sim/squad';
import type { KeepOffer } from '../sim/squad';
import type { BotState, ShipState, SimEvent, SquadTemper, World } from '../sim/types';
import type { HudLayout, Rect } from './hudLayout';
import type { TaskPin } from './jobPins';

export const MATE_GREEN = '#7dff8a';

export const mateName = (ship: Pick<ShipState, 'name' | 'shipClass'> | undefined): string => (ship?.name ?? ship?.shipClass ?? 'SHE').toUpperCase();

/** UI-12: a name from long to short, for a narrow plate; an article alone is no name. */
export function shortNames(name: string): string[] {
  const words = name.split(' ');
  const from = words.length > 1 && /^(THE|LA|LE|EL|LOS|LAS|LES|DE)$/.test(words[0]!) ? 1 : 0;
  return [name, words.slice(from, from + 2).join(' '), words[from]!].filter((s, i, all) => all.indexOf(s) === i);
}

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
  if (bot?.place && order !== 'attack') return { word: 'FIGHTS', good: true }; // CR-5a: she helps against the guns or the legend he fires at
  if (bot?.mode === 'flee' || bot?.mode === 'repair') return { word: 'RUNS', good: false };
  if (bot && bot.enemyId >= 0 && !bot.escortRecall && (bot.mode === 'engage' || bot.mode === 'chase' || bot.mode === 'ram')) return { word: 'FIGHTS', good: true };
  if (bot && order !== 'attack' && firesFromHerPlace(world, ship, bot)) return { word: 'FIGHTS', good: true };
  if (order === 'attack') return { word: 'ATTACKS', good: true };
  if (far > SQUAD.behindM) return { word: 'FAR BEHIND', good: false };
  return { word: order === 'close' ? 'CLOSE|squad' : 'WITH YOU', good: true };
}

/** CR-5a: what she was sent against, or helps against and is no ship: the place of the green arcs on the sea (null: nothing he can see). `r`: metres. */
export function mateTarget(world: World, me: ShipState): { x: number; y: number; r: number } | null {
  const mate = world.career?.squad?.[0];
  const place = world.bots.find((b) => b.shipId === mate?.shipId)?.place?.id;
  const id = mate?.order === 'attack' ? mate.targetId : mate?.order ? undefined : place;
  if (id === undefined) return null;
  if (id < 0) {
    const m = markOf(world, me, id);
    return m && { x: m.x, y: m.y, r: m.kind === 'village' ? 18 : 45 };
  }
  const foe = world.ships.find((s) => s.id === id);
  if (!foe || foe.sunk || (world.sight && !contactOf(world, me.id, foe.id)?.visible)) return null;
  return { x: foe.x, y: foe.y, r: (SHIP_CLASSES[foe.shipClass]?.length ?? 40) * 0.7 };
}

/** CR-4b3: she keeps her place (CLOSE, or peaceful) and has a foe near enough to fire at. */
function firesFromHerPlace(world: World, ship: ShipState, bot: BotState): boolean {
  const foe = bot.enemyId < 0 ? undefined : world.ships.find((s) => s.id === bot.enemyId);
  return !!foe && !foe.sunk && !foe.struck && Math.hypot(foe.x - ship.x, foe.y - ship.y) <= SQUAD.answerM && mateFights(world, ship, bot, foe, foe);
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
  /** UI-12: hull, men and metres too; else only her name and what she does. */
  full: boolean;
  temper: SquadTemper; // CR-4b3: a small sign beside her name
}

const HURT = 0.75; // (what a crew can mend at sea)

/** UI-12: she needs a look: hurt, short of men, in trouble, in a fight, or not at your side. */
export function mateNeedsLook(world: World, me: ShipState, ship: ShipState): boolean {
  const params = SHIP_CLASSES[ship.shipClass];
  const does = mateDoes(world, ship);
  return ship.hull < (params?.hullPoints ?? 1) * HURT - 1e-6 || wholeCrew(ship) < (params?.sailCrew ?? 0) || !does.good || mateInFight(world, ship) || Math.hypot(ship.x - me.x, ship.y - me.y) > SQUAD.closeM;
}

export const mateInFight = (world: World, ship: ShipState): boolean => ['FIGHTS', 'ATTACKS', 'BOARDED!'].includes(mateDoes(world, ship).word);

/** The plates; none without a companion. A computer: over the minimap and (`pad`) the orders (squadPad.ts), upward. A touch screen: under the minimap, downward (the left side has the status word and the wounds).
 * `fight`: the screen of a fight: everything about her; `low`: the smallest phones have no room for the numbers. */
export function matePlates(world: World, me: ShipState, l: Pick<HudLayout, 'minimap'>, touch: boolean, now: { fight: boolean; pad: boolean; low?: boolean } = { fight: true, pad: true }): MatePlate[] {
  const w = touch ? 112 : l.minimap.w;
  const m = l.minimap;
  let y = touch ? m.y + m.h + 10 : m.y - 20 - (now.pad ? 55 : 0);
  const place = (h: number): Rect => {
    if (!touch) y -= h + 3;
    const r = { x: touch ? m.x + m.w - w : m.x, y, w, h };
    if (touch) y += h + 3;
    return r;
  };
  return matesOf(world).map((ship) => ({ ship, full: now.fight || mateNeedsLook(world, me, ship) })).map(({ ship, full }) => ({
    id: ship.id,
    full,
    r: place(touch ? (full && !now.low ? 47 : 34) : full ? 34 : 24),
    name: mateName(ship),
    about: ship.shipClass.toUpperCase(),
    metres: `${Math.round(Math.hypot(ship.x - me.x, ship.y - me.y) / 10) * 10} M`,
    men: `${wholeCrew(ship)}/${SHIP_CLASSES[ship.shipClass]?.crew ?? 0}${(SHIP_CLASSES[ship.shipClass]?.crew ?? 0) < 100 ? ' MEN' : ''}`, // (a frigate's numbers leave no room for the word)
    hull: Math.max(0, Math.min(1, ship.hull / Math.max(1, SHIP_CLASSES[ship.shipClass]?.hullPoints ?? 1))),
    does: mateDoes(world, ship),
    temper: temperOf(mateEntry(world, ship.id)),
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
      return { title: `${name} SAILS WITH YOU`, line: 'SHE KEEPS ASTERN OF YOU. PRESS HER PLATE TO CHOOSE HER TEMPER: PEACEFUL, GUARD OR HUNTER. WHAT SHE DOES IS ON YOUR NAME', good: true, toast: false }; // (the card of the choice says it at length)
    case 'behind':
      return { title: `FALLS BEHIND: ${name}`, line: 'EASE YOUR SAILS OR LIE TO UNTIL SHE IS UP. ON A ROUTE YOUR HELMSMAN DOES IT HIMSELF', good: false, toast: true };
    case 'back':
      return { title: `${name} IS WITH YOU AGAIN`, line: 'SHE HAS HER PLACE ASTERN', good: true, toast: false };
    case 'lost':
      return { title: `SUNK: ${name}`, line: 'SHE WENT DOWN WITH YOUR MEN. LOOK FOR HER LIFEBOAT', good: false, toast: true };
    case 'beaten':
      return { title: `DONE: ${name}`, line: 'HER TARGET IS BEATEN. SHE IS COMING BACK TO YOU', good: true, toast: false };
    case 'gone':
      return { title: `LOST HER: ${name}`, line: 'HER TARGET IS OUT OF SIGHT. SHE IS COMING BACK TO YOU', good: false, toast: false };
    case 'silenced': // CR-5a
      return { title: `GUNS SILENT: ${name}`, line: 'THE GUNS ON THE SHORE FIRE NO MORE. SHE IS COMING BACK TO YOU', good: true, toast: false };
    case 'hurt':
      return { title: `BADLY HURT: ${name}`, line: 'SHE LEAVES THE FIGHT AND COMES BACK TO YOU. LET HER MEND', good: false, toast: true };
    case 'calm':
      return { title: `COMES BACK: ${name}`, line: 'THE SEA IS QUIET: SHE TAKES HER PLACE ASTERN OF YOU AGAIN', good: true, toast: false };
    case 'mended':
      return { title: `MENDED: ${name}`, line: 'HER CREW DID WHAT CAN BE DONE AT SEA (HULL 75%). SHE COMES BACK TO YOU', good: true, toast: true };
    case 'ordered':
    case 'temper':
      return null; // (only for the log)
    case 'swapped':
      return { title: `SHIPS CHANGED: ${name} FOLLOWS`, line: 'YOU COMMAND HER SHIP NOW. THE CREWS AND THE GUNS STAYED WHERE THEY WERE; YOUR GOLD CAME WITH YOU', good: true, toast: true };
    case 'aboard':
      return { title: 'SAVED: ABOARD YOUR COMPANION', line: world.easy ? 'THE BOATS BROUGHT YOU ABOARD WITH ALL YOUR GOLD. HER CREW STAYS, AND YOUR ENEMIES STILL KNOW YOU' : 'THE BOATS BROUGHT YOU ABOARD WITH HALF YOUR GOLD. HER CREW STAYS, AND YOUR ENEMIES STILL KNOW YOU', good: true, toast: true };
    case 'sold':
      return { title: `FOR SALE: ${name}`, line: 'SHE SAILS TO THE NEAREST PORT AS YOUR PRIZE AND GOES UNDER THE HAMMER THERE', good: true, toast: true };
    case 'freed':
      return { title: `GOES HOME: ${name}`, line: 'SHE HOISTS HER OLD FLAG AND IS NO COMPANION OF YOURS ANY MORE', good: true, toast: true };
    default:
      return { title: `TAKEN: ${name}`, line: 'THE ENEMY SAILS HER NOW. BOARD HER AND SHE IS YOURS AGAIN', good: false, toast: true };
  }
}
