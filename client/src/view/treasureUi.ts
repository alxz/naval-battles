// LS-4 (D110): what the screen says and shows of treasure maps, digging and secret places (sim/treasure.ts). Pure: no Phaser.
import { SANTA_SUMMER, SANTA_WINTER, digHint, digHintLine, placeNameOf, placesOf, spotsOf, winterOf } from '../sim/treasure';
import type { BoardHint } from './boardingUi';
import type { ShipState, SimEvent, World } from '../sim/types';
import { relativeWords } from './finds';

/** A hint target id that means "dig" (board hints carry ship ids >= 0, villages are <= -1000). */
export const DIG_HINT = -3000;

/** Near the landing of your map (or the wreck you know): DIG / DIVE, or what is in the way. Null when there is nothing to say. */
export function digBoardHint(world: World, me: ShipState | undefined, touch: boolean): BoardHint | null {
  if (!me || me.sunk || me.struck) return null;
  const h = digHint(world, me);
  const line = digHintLine(h, touch);
  if (line === '') return null;
  const speed = Math.abs(me.speed);
  const reason = h.reason === 'ok' || h.reason === 'wreck' ? 'ok' : h.reason === 'fast' ? 'fast' : 'blocked';
  return { targetId: DIG_HINT, gapM: 0, speedMps: speed, struck: false, reason, label: line };
}

/** What the chart draws for this captain: the circles of his maps (the X once his lookout saw it), the places he found. */
export interface TreasureMarks {
  circles: { cx: number; cy: number; r: number; x?: number; y?: number }[];
  places: { kind: string; name: string; x: number; y: number }[];
}

export function treasureMarks(world: World, shipId: number, seeAll = false): TreasureMarks {
  const t = world.treasure;
  const out: TreasureMarks = { circles: [], places: [] };
  if (!t) return out;
  const spots = spotsOf();
  for (const m of t.maps) {
    if (!seeAll && m.shipId !== shipId) continue;
    if (t.dug.includes(m.spot)) continue;
    const s = spots[m.spot];
    out.circles.push({ cx: m.cx, cy: m.cy, r: m.fuzzM, ...(m.revealed && s ? { x: s.x, y: s.y } : {}) });
  }
  const places = placesOf();
  t.known.forEach(([sid, pl]) => {
    if (!seeAll && sid !== shipId) return;
    const q = places[pl];
    // LS-4b: in the months without snow the white cove is a wandering isle (kind 'isle')
    if (q && !out.places.some((o) => o.name === placeNameOf(world, q))) out.places.push({ kind: q.kind === 'ice' && !winterOf(world) ? 'isle' : q.kind, name: placeNameOf(world, q), x: q.x, y: q.y });
  });
  return out;
}

/** A message for the MESSAGES list (and a toast) when the event is yours; null otherwise. */
export function treasureMessage(e: SimEvent, me: ShipState | undefined): { title: string; line: string; good: boolean } | null {
  if (!me) return null;
  if (e.type === 'treasureMap' && e.shipId === me.id) {
    const from = e.source === 'captured' ? 'FOUND IN THE PLUNDER' : e.source === 'village' ? 'TAKEN IN THE VILLAGE' : e.source === 'bottle' ? 'THE LETTER IS A MAP' : e.source === 'clue' ? 'A SCRAP LEFT IN THE HOLE' : e.source === 'tavern' ? 'BOUGHT IN A TAVERN' : 'YOUR CHART HAS A NEW MARK';
    return { title: 'A TREASURE MAP', line: `${from}: A CIRCLE ON YOUR CHART, ${relativeWords(me, { x: e.cx, y: e.cy })}. SAIL IN, WATCH THE SHORE`, good: true };
  }
  if (e.type === 'treasureX' && e.shipId === me.id) return { title: 'LOOKOUT', line: `THE MARK OF THE MAP: AN X ON THE BEACH, ${relativeWords(me, e)}. LIE STILL OFF IT AND DIG`, good: true };
  if (e.type === 'digStart' && e.shipId === me.id) return { title: e.what === 'dig' ? 'THE PARTY IS ASHORE' : 'THE DIVERS ARE DOWN', line: `${e.seconds} SECONDS. HOLD THE SHIP STILL`, good: true };
  if (e.type === 'digStop' && e.shipId === me.id) return { title: e.what === 'dig' ? 'DIGGING STOPPED' : 'DIVING STOPPED', line: e.why === 'moved' ? 'THE SHIP MOVED: THE PARTY CAME BACK' : e.why === 'enemy' ? 'AN ENEMY IS NEAR: THE PARTY CAME BACK' : 'THE SHIP IS LOST', good: false };
  if (e.type === 'treasureDug' && e.shipId === me.id) {
    if (e.empty) return { title: 'AN EMPTY HOLE', line: e.clue ? 'SOMEBODY WAS HERE FIRST. A SCRAP OF A MAP LEFT IN THE SAND' : 'SOMEBODY WAS HERE FIRST', good: false };
    const parts = [`${e.gold} GOLD`, e.item ? `A CASK OF ${e.item.toUpperCase()} SHOT` : ''].filter((x) => x !== '');
    return { title: e.name === SANTA_WINTER || e.name === SANTA_SUMMER ? e.name : 'TREASURE!', line: `A CHEST: ${parts.join(' AND ')}${e.ambushId > 0 ? '. SAILS ON THE HORIZON: THEY HEARD THE SPADES' : ''}`, good: true };
  }
  if (e.type === 'secretFound' && e.shipId === me.id) {
    const what = e.kind === 'cove' ? 'A HIDDEN COVE. SMUGGLERS MEND A HULL FOR NOTHING' : e.kind === 'wreck' ? 'A WRECK UNDER THE WATER. STOP OVER IT AND DIVE' : e.name === 'WANDERING ISLE OF ACKLINS' ? 'AN ISLE OF PALMS AND PARROTS ADRIFT, RUN AGROUND ON THE BEACH. A CACHE IS BURIED BEHIND IT' : 'A WHITE COVE: PENGUINS ON THE BEACH, FLOES IN THE WATER';
    return { title: e.name, line: `${what}, ${relativeWords(me, e)}`, good: true };
  }
  if (e.type === 'salvaged' && e.shipId === me.id) return { title: 'THE GALLEON', line: `THE DIVERS BRING UP ${e.gold} GOLD`, good: true };
  if (e.type === 'coveRepair' && e.shipId === me.id) return { title: 'SMUGGLERS COVE', line: `THEY MEND YOUR HULL: ${e.from} TO ${e.to} POINTS, FOR NOTHING`, good: true };
  return null;
}
