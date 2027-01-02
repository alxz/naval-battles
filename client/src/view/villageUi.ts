// VIL-2: what the screen says about the villages: the LAND hint near a pier, the village screen's numbers, the chart marks,
// the messages. Pure: no Phaser (scenes/VillageScreen.ts, scenes/VillageMarks.ts and scenes/Chart.ts draw them). Reads the world only.

import { doerOf } from '../sim/squadList';
import { siegeNews } from './siegeView';
import { chestToTake } from '../sim/garrison';
import { captainOf } from '../sim/captains';
import { seawardRad, villageGunCount, villageGunSpots, villageHostile } from '../sim/villageGuns';
import { styleBeats } from '../sim/boarding2';
import type { ShipState, SimEvent, WaveStyle, World } from '../sim/types';
import { VILLAGES, landProblem, landingOf, sideKey, villageNear } from '../sim/villages';
import type { BoardHint } from './boardingUi';

/** A hint target id that means "a village" (board hints carry ship ids, which are >= 0). */
export const VILLAGE_HINT = -1000;

/** Near a village pier with nothing else to do: LAND AT ... (or what to do first). */
export function villageHint(world: World, me: ShipState | undefined, touch: boolean): BoardHint | null {
  if (!me || me.sunk || landingOf(world, me.id)) return null;
  const v = villageNear(world, me);
  if (!v) return null;
  const problem = landProblem(world, me, v);
  const speed = Math.abs(me.speed);
  const name = v.name.toUpperCase();
  if (problem === null && v.owner === sideKey(world, me)) {
    // Your own village (11 Dec, your test): what you can get there, not "land".
    const gold = chestToTake(world, v, me); // ECO-1c
    const gets = [gold > 0 ? `${gold} GOLD` : '', 'AMMO', v.men > 0 ? `${v.men} MEN` : ''].filter((x) => x).join(', ');
    return { targetId: VILLAGE_HINT - v.id, gapM: 0, speedMps: speed, struck: false, reason: 'ok', label: `${touch ? 'VISIT' : 'G: VISIT'} ${name}: ${gets}` };
  }
  if (problem === null) return { targetId: VILLAGE_HINT - v.id, gapM: 0, speedMps: speed, struck: false, reason: 'ok', label: `${touch ? 'LAND' : 'G: LAND'} AT ${name}` };
  if (speed > VILLAGES.maxLandSpeedMps) return { targetId: VILLAGE_HINT - v.id, gapM: 0, speedMps: speed, struck: false, reason: 'fast', label: `SLOW DOWN TO LAND AT ${name}` };
  return { targetId: VILLAGE_HINT - v.id, gapM: 0, speedMps: speed, struck: false, reason: 'blocked', label: `${name}: ${problem.toUpperCase()}` };
}

/** The village id of a village hint, or undefined. */
export function hintVillageId(h: BoardHint | null): number | undefined {
  return h && h.targetId <= VILLAGE_HINT - 1 ? VILLAGE_HINT - h.targetId : undefined;
}

/** One village on the chart, as your side last saw it. `shown` null: never seen (a grey ?). */
export interface ChartVillage {
  id: number;
  name: string;
  x: number;
  y: number;
  shown: string | null; // a flag name, 'none' (seen, no flag) or null (never seen)
  own: boolean;
  men?: number;
  captain?: string; // LAN-4: whose it is, when several captains sail
  guns?: readonly { x: number; y: number; down: boolean }[]; // VIL-6: the guns you can see (a flag flies, enough men); VIL-7: wrecked or not
  seawardRad?: number; // VIL-6: the middle of their arc
  danger?: boolean; // VIL-6: they fire at your ship
}

export function chartVillages(world: World, me: ShipState | undefined): ChartVillage[] {
  if (!world.villages) return [];
  const key = me ? sideKey(world, me) : '';
  const intel = world.villageIntel?.[key] ?? {};
  // Your wish of 11 Dec: only villages your side knows: held by your side (known from the start) or seen / visited since.
  const out: ChartVillage[] = [];
  for (const v of world.villages) {
    const k = intel[v.id];
    const ours = v.owner === key;
    if (!k && !ours) continue;
    const seen = k ? k.shown : v.owner;
    const own = seen === key;
    const shown = seen.startsWith('renegade:') ? 'pirates' : seen;
    const men = k?.men ?? (ours ? v.men : undefined);
    const count = shown !== 'none' ? villageGunCount(v) : 0;
    const spots = villageGunSpots(v).slice(0, count).map((g, i) => ({ ...g, down: (v.gunDownUntil?.[i] ?? 0) > world.tick }));
    const guns = count > 0 ? { guns: spots, seawardRad: seawardRad(v), danger: !!me && spots.some((g) => !g.down) && villageHostile(world, v, me) } : {};
    const boss = (world.captains?.length ?? 0) > 1 && v.captain !== undefined && v.captain !== me?.id && (own || v.flagUp) ? captainOf(world, v.captain)?.name : undefined;
    out.push({ id: v.id, name: v.name, x: v.x, y: v.y, shown, own, ...(boss ? { captain: boss.toUpperCase() } : {}), ...(men !== undefined ? { men } : {}), ...guns });
  }
  return out;
}

/** VIL-8: the arena is watched from above: every village with its flag and men. */
export function spectatorVillages(world: World): ChartVillage[] {
  return (world.villages ?? []).map((v) => {
    const shown = !v.flagUp ? 'none' : v.owner.startsWith('renegade:') ? 'pirates' : v.owner;
    const count = v.flagUp ? villageGunCount(v) : 0;
    const spots = villageGunSpots(v).slice(0, count).map((g, i) => ({ ...g, down: (v.gunDownUntil?.[i] ?? 0) > world.tick }));
    const guns = count > 0 ? { guns: spots, seawardRad: seawardRad(v), danger: false } : {};
    return { id: v.id, name: v.name, x: v.x, y: v.y, shown, own: false, men: v.men, ...guns };
  });
}

/** A message for your own village events (title, line, good), or null. */
export function villageToast(world: World, e: SimEvent, myId: number): { title: string; line: string; good: boolean } | null {
  const name = (id: number): string => world.villages?.find((v) => v.id === id)?.name ?? 'the village';
  if (e.type === 'villageFired') {
    // VIL-6: once, when the guns open fire on you
    return e.first && e.targetId === myId ? { title: `${name(e.villageId).toUpperCase()} FIRES ON YOU`, line: 'Village guns: keep out of the red arc', good: false } : null;
  }
  if (e.type === 'villageGunHit') {
    // VIL-7: your shot found a gun (CR-5a: or your companion's)
    if (doerOf(world, e.shipId) !== myId) return null;
    const mend = `${Math.round(VILLAGES.guns.restoreSeconds / 60)} min`;
    if (!e.silenced) return { title: 'GUN HIT', line: `${name(e.villageId)}: ${e.hits} of ${VILLAGES.guns.hitsToSilence} to wreck it`, good: true };
    return { title: 'GUN SILENCED', line: e.left > 0 ? `${name(e.villageId)}: ${e.left} still firing` : `${name(e.villageId)}: all silent for ${mend}`, good: true };
  }
  if (e.type === 'villageStormed' && e.shipId === myId) {
    return e.won
      ? { title: `${name(e.villageId).toUpperCase()} TAKEN`, line: `Lost ${e.lostAttackers} of ${e.men} men; ${e.men - e.lostAttackers} hold it${e.gold > 0 ? `; plunder ${e.gold} gold` : ''}`, good: true }
      : { title: `REPELLED AT ${name(e.villageId).toUpperCase()}`, line: `Lost ${e.lostAttackers} of ${e.men} men; ${e.men - e.lostAttackers} rowed back`, good: false };
  }
  if (e.type === 'villageLanded' && e.shipId === myId && e.relation === 'own' && (e.gold > 0 || e.ammo)) {
    return { title: `${name(e.villageId).toUpperCase()}: YOUR VILLAGE`, line: [e.gold > 0 ? `treasury ${e.gold} gold aboard` : '', e.ammo ? 'chain and grape refilled' : ''].filter((x) => x).join(', '), good: true };
  }
  if (e.type === 'villageWithdraw' && e.shipId === myId && e.fee > 0) return { title: 'BOATS BACK', line: `Paid ${e.fee} gold for the landing and provisions at ${name(e.villageId)}`, good: true };
  if (e.type === 'villageTerms' && e.ownerId === myId && e.state !== 'asked') {
    // VB-1d: what your answer (or your silence) did
    const at = name(e.villageId).toUpperCase();
    if (e.state === 'accepted') return { title: e.late ? `${at}: NO ANSWER, TERMS TAKEN` : `${at}: TERMS ACCEPTED`, line: `${e.men > 0 ? `${e.men} men walk to your next village` : 'Your men walk free'}, ${e.gold} gold kept`, good: true };
    return { title: `${at}: ${e.state === 'silent' ? 'NO ANSWER' : 'NO TERMS'}`, line: 'They storm the strong house', good: false };
  }
  if (e.type === 'villageSiege') {
    // VB-2e
    const me = world.ships.find((s) => s.id === myId);
    const v = world.villages?.find((x) => x.id === e.villageId);
    const mine = e.shipId === myId;
    if (!me || !v || (!mine && v.owner !== sideKey(world, me))) return null;
    const n = e.news.what === 'flag' || (mine && e.news.what === 'begun') ? null : siegeNews(e.news, mine);
    return n ? { title: `SIEGE OF ${v.name.toUpperCase()}`, line: n.text.charAt(0) + n.text.slice(1).toLowerCase(), good: n.good } : null;
  }
  if (e.type === 'villageAlarm') {
    // VIL-3: boats ashore at a village of your side
    const me = world.ships.find((s) => s.id === myId);
    const v = world.villages?.find((x) => x.id === e.villageId);
    const lander = world.ships.find((s) => s.id === e.byShipId);
    if (me && v && lander && lander.id !== myId && v.owner === sideKey(world, me) && sideKey(world, lander) !== v.owner)
      return { title: `${v.name.toUpperCase()} UNDER ATTACK`, line: 'Boats of a raider are ashore at your village', good: false };
  }
  if (e.type === 'villageStormed' && e.shipId !== myId && world.villages && e.won && !e.terms) {
    const me = world.ships.find((s) => s.id === myId);
    if (me && e.ownerBefore === sideKey(world, me)) return { title: `${name(e.villageId).toUpperCase()} LOST`, line: 'Your village was stormed', good: false };
  }
  if (e.type === 'villageStormed' && e.shipId !== myId && !e.won) {
    const me = world.ships.find((s) => s.id === myId);
    if (me && e.ownerBefore === sideKey(world, me)) return { title: `${name(e.villageId).toUpperCase()} HELD`, line: `Your garrison threw back ${e.men} men`, good: true };
  }
  return null;
}

/** Who won the styles in a wave, in words (the rock-paper-scissors: rush > volley > hold > rush). */
export function styleVerdict(a: WaveStyle, d: WaveStyle): string {
  return a === d ? 'SAME STYLE' : styleBeats(a, d) ? 'YOUR STYLE WON' : 'THEIR STYLE WON';
}
