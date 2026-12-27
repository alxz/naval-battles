// LS-1 (D110): what the screen says and shows of the finds at sea (sim/happenings.ts). Pure: no Phaser.
import type { Happening, HappeningKind, ShipState, SimEvent, World } from '../sim/types';

/** The finds this watcher knows of (its lookout saw it, or a letter told it); the arena's observer in SEE ALL knows all. */
export function knownFinds(world: World, watcherId: number, seeAll: boolean): Happening[] {
  return (world.happenings ?? []).filter((h) => seeAll || h.seenBy.includes(watcherId));
}

const WORDS: Record<HappeningKind, string> = { flotsam: 'WRECKAGE', bottle: 'A BOTTLE', castaways: 'CASTAWAYS' };

/** Where a point lies from the ship, in a seaman's words: AHEAD, STARBOARD BOW, PORT BEAM, ASTERN ... */
export function relativeWords(ship: { x: number; y: number; headingRad: number }, at: { x: number; y: number }): string {
  const bearing = Math.atan2(at.y - ship.y, at.x - ship.x) - ship.headingRad;
  const deg = ((((bearing * 180) / Math.PI) % 360) + 540) % 360 - 180; // -180..180, + = starboard (clockwise)
  const a = Math.abs(deg);
  const side = deg >= 0 ? 'STARBOARD' : 'PORT';
  if (a < 15) return 'AHEAD';
  if (a < 67.5) return `ON THE ${side} BOW`;
  if (a < 112.5) return `ON THE ${side} BEAM`;
  if (a < 165) return `ON THE ${side} QUARTER`;
  return 'ASTERN';
}

/** A message for the MESSAGES list (and a toast near the ship) when the event is yours; null otherwise. */
export function findMessage(e: SimEvent, me: ShipState | undefined): { title: string; line: string; good: boolean } | null {
  if (!me) return null;
  if (e.type === 'happeningSeen' && e.shipId === me.id) {
    const d = Math.round(Math.hypot(e.x - me.x, e.y - me.y) / 10) * 10;
    const how = e.kind === 'castaways' ? 'SMOKE ON A BEACH: CASTAWAYS' : `${WORDS[e.kind]} IN THE WATER`;
    return { title: 'LOOKOUT', line: `${how}, ${relativeWords(me, e)}, ${d} M. COME ALONGSIDE SLOWLY`, good: true };
  }
  if (e.type === 'happeningTaken' && e.shipId === me.id) {
    if (e.kind === 'castaways') return { title: 'CASTAWAYS', line: e.men > 0 ? `${e.men} MEN JOIN THE CREW${e.vets ? ` (${e.vets} OLD ${e.vets === 1 ? 'HAND' : 'HANDS'})` : ''}` : 'NO ROOM ABOARD', good: e.men > 0 };
    if (e.kind === 'bottle') return e.gold > 0 ? { title: 'A BOTTLE', line: `NO LETTER, ONLY ${e.gold} GOLD OF OLD COINS`, good: true } : null; // the letter has its own message (rumour)
    const parts = [e.gold > 0 ? `${e.gold} GOLD` : '', e.item ? `A CASK OF ${e.item.toUpperCase()} SHOT` : ''].filter((x) => x !== '');
    return { title: 'WRECKAGE', line: parts.length ? `FOUND: ${parts.join(' AND ')}` : 'NOTHING OF USE', good: parts.length > 0 };
  }
  if (e.type === 'rumour' && e.shipId === me.id) {
    const what = e.kind === 'castaways' ? 'SMOKE SEEN ON A BEACH' : 'A WRECK DRIFTING';
    if (e.boy) return { title: 'THE BOY TALKS', line: `${what}, HE SAYS. MARKED ON YOUR CHART, ${relativeWords(me, e)}`, good: true }; // FUN-1
    return { title: 'A LETTER IN A BOTTLE', line: `"...${what}..." MARKED ON YOUR CHART, ${relativeWords(me, e)}`, good: true };
  }
  return null;
}
