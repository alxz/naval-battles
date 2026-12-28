// FUN-2: the words of the sirens (sim/sirens.ts) and of St Elmo's fire (sim/elmo.ts). Pure: no Phaser.
import { ABOARD } from '../sim/aboard';
import { ELMO, strikeIn } from '../sim/elmo';
import { SIRENS, songAt } from '../sim/sirens';
import type { ShipState, SimEvent, World } from '../sim/types';
import { whereWords } from './placeWords';

export interface MythMessage {
  title: string;
  line: string;
  good: boolean;
}

/** What the captain of `myId` hears of it, or null (another ship's sign, a song too far away). */
export function mythMessage(e: SimEvent, myId: number, me: ShipState | undefined): MythMessage | null {
  if (!me) return null;
  if (e.type === 'sirensBorn') {
    if (Math.hypot(e.x - me.x, e.y - me.y) > SIRENS.hearM) return null;
    return { title: 'SINGING IN THE DARK', line: `WOMEN SING ON A ROCK, ${whereWords(me, e)}. THE OLD HANDS STOP THEIR EARS WITH WAX: KEEP AWAY FROM THE SHORE`, good: false };
  }
  if (e.type === 'sirensSong' && e.shipId === myId) return { title: 'THE SIRENS SING', line: 'THE HELMSMAN SMILES AND STEERS FOR THE ROCKS! TAKE THE WHEEL YOURSELF, OR FIRE A GUN', good: false };
  if (e.type === 'sirensGone') {
    if (e.shipId !== myId) return Math.hypot(e.x - me.x, e.y - me.y) <= SIRENS.hearM ? { title: 'THE SONG IS OVER', line: 'ONLY THE SURF NOW. THE BOSUN SAYS IT WAS SEALS', good: true } : null;
    if (e.why === 'rocks') return { title: 'ON THE ROCKS!', line: 'THE SIRENS LAUGH AND DIVE. WE HAVE A LEAK', good: false };
    const first = e.why === 'gun' ? 'THUNDER DROWNS THE SONG, AND THEY DIVE' : 'WE ARE THROUGH, AND THE CREW BLUSHES';
    return { title: 'THE SONG IS BROKEN', line: `${first}. SOMETHING DRIFTS BY THE SHORE, ${whereWords(me, e)}: MARKED ON YOUR CHART`, good: true };
  }
  if (e.type === 'elmo' && e.shipId === myId) {
    if (e.lights === 2) return { title: 'TWO BLUE LIGHTS', line: `ST ELMO SMILES ON OUR MASTS. THE STORM LEAVES SOON, GUNS LOAD ${Math.round((1 - ABOARD.cheerReload) * 100)}% FASTER FOR ${Math.round(ELMO.cheerSeconds / 60)} MIN`, good: true };
    return { title: 'ONE BLUE LIGHT!', line: `A BAD SIGN: LIGHTNING IN ${ELMO.oneSeconds} SECONDS. FURL ALL SAILS, OR LEAVE THE SQUALL`, good: false };
  }
  if (e.type !== 'lightning' || e.shipId !== myId) return null;
  if (e.hit === 'sea') return { title: 'LIGHTNING!', line: 'IT STRIKES THE WATER BESIDE US. WELL DONE, SET SAIL AGAIN', good: true };
  if (e.hit === 'gone') return { title: 'LIGHTNING ASTERN', line: 'WE LEFT THE SQUALL IN TIME. THE LIGHT IS OUT', good: true };
  return { title: 'STRUCK BY LIGHTNING!', line: e.hit === 'fire' ? 'FIRE ABOARD! THE CREW RUNS FOR THE BUCKETS' : 'THE MAST IS SPLIT: SHE IS SLOWER UNTIL IT IS MENDED', good: false };
}

const HYDRA_SLOW_M = 700;
const hydraNear = (world: World, me: ShipState): boolean => {
  const h = world.legends?.hydra;
  return !!h && Math.hypot(h.x - me.x, h.y - me.y) <= HYDRA_SLOW_M;
};

/** The game goes at x1 while a sign is on your masts, a song in your ears or the hydra (HYD-1) about: thirty seconds are thirty seconds. */
export const mythNear = (world: World, me: ShipState | undefined): boolean => !!me && !me.sunk && (strikeIn(world, me.id) !== null || songAt(world, me) !== null || hydraNear(world, me));
