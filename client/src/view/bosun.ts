// VB-2a: the quick storm. The bosun leads it for a captain who does not want to plan: he splits the men, gives them what is in the store,
// answers the shouts and calls the boats back when it goes badly. He knows no more than the captain's screen shows (AssaultView) and his
// orders are the captain's own commands, so a LAN game sees no difference. Pure: no Phaser.
import { ASSAULT, splitMen } from '../sim/assault';
import { counterStyle } from '../sim/boarding2';
import { hashUnit } from '../sim/renegade';
import { LAND, trailParty, trailChance } from '../sim/villageLand';
import type { AssaultMeans, CitadelChoice, MindWhy, WaveStyle } from '../sim/types';
import type { AssaultView } from './assaultView';

const B = ASSAULT.bosun;
const STYLES: readonly WaveStyle[] = ['rush', 'volley', 'hold'];

export interface BosunPlan {
  men: number[];
  means: AssaultMeans[];
  why: MindWhy; // LOG-1: for the report
}

/** How many he takes: well more than the garrison looks, never more than may land. */
export function bosunParty(v: Pick<AssaultView, 'them' | 'canLand'>): number {
  return Math.min(v.canLand, Math.max(1, Math.ceil(v.them * B.party)));
}

/** His plan: by the gate the most; where a spy has seen the watch, most go where it is thinnest. Powder for a gate, axes for the rest. */
export function bosunPlan(v: Pick<AssaultView, 'them' | 'canLand' | 'items' | 'kind' | 'theirs' | 'exact' | 'gateOpen'> & Partial<Pick<AssaultView, 'land' | 'stealth' | 'sentries'>>): BosunPlan {
  const party = bosunParty(v);
  const sides = v.land?.sides ?? ['open', 'open', 'open'];
  let shares = [30, 40, 30];
  if (v.exact) {
    const watch = [0, 1, 2].map((i) => (sides[i] === 'rock' || sides[i] === 'forest' ? Infinity : (v.theirs[i] ?? 0)));
    const weak = watch.indexOf(Math.min(...watch));
    shares = [0, 1, 2].map((i) => (i === weak ? 50 : 25));
  }
  // VB-2b: nobody to the cliffs, few to a narrow bank; through the forest when they will likely pass unseen.
  const cap = trailParty(party);
  const path = cap > 0 && !!v.stealth && trailChance(cap, v.sentries ?? 0, v.stealth) >= LAND.botDares;
  const fair = shares.map((x, i) => (sides[i] === 'rock' || sides[i] === 'forest' ? 0 : sides[i] === 'lake' ? x / 2 : x));
  const small = party < ASSAULT.bot.feintMen * 3;
  const goes = !small && path && sides.includes('forest');
  const rest = splitMen(party - (goes ? cap : 0), fair);
  const men = small ? [0, party, 0] : rest.map((n, i) => (goes && sides[i] === 'forest' ? cap : n));
  const powder = ASSAULT.kinds[v.kind].gate && !v.gateOpen && men[1]! > 0 && v.items > 0;
  const means: AssaultMeans[] = ['axes', powder ? 'powder' : 'axes', 'axes'];
  return { men, means, why: small ? 'small' : goes ? 'path' : v.exact ? 'weak' : 'plain' };
}

/** The odds in one word, before it begins: men against the guess of the garrison, measured on hundreds of storms (GOOD: nine of ten and better). */
export function bosunOdds(v: Pick<AssaultView, 'them' | 'canLand' | 'kind'>): 'GOOD' | 'EVEN' | 'BAD' {
  const ratio = bosunParty(v) / Math.max(1, v.them);
  const [good, even] = B.odds[v.kind] as [number, number];
  return ratio >= good ? 'GOOD' : ratio >= even ? 'EVEN' : 'BAD';
}

export type BosunOrder = { do: 'round'; style: WaveStyle; why: MindWhy; citadel?: CitadelChoice } | { do: 'back' };

/** The style for the coming round: mostly he believes their shout, sometimes he knows better (or there is none: a captain on the walls). */
function styleFor(v: Pick<AssaultView, 'cryStyle' | 'you' | 'round' | 'villageId' | 'canLand'>): { style: WaveStyle; why: MindWhy } {
  const seed = v.you + v.canLand * 64;
  if (v.cryStyle && hashUnit(seed, v.villageId, v.round) < B.trustCry) return { style: counterStyle(v.cryStyle), why: 'cry' };
  return { style: STYLES[Math.min(2, Math.floor(hashUnit(seed, v.villageId, v.round + 50) * 3))]!, why: 'guess' };
}

/** The coming round: a style, or back to the boats when too few are left. */
export function bosunOrder(v: Pick<AssaultView, 'cryStyle' | 'phase' | 'you' | 'them' | 'offered' | 'round' | 'villageId' | 'canLand'>): BosunOrder {
  const { style, why } = styleFor(v);
  if (v.phase === 'citadel') {
    if (!v.offered) return { do: 'round', style, why, citadel: 'terms' };
    return v.you >= v.them * B.citadelRatio ? { do: 'round', style, why, citadel: 'storm' } : { do: 'back' };
  }
  return v.you < v.them * B.keepOn ? { do: 'back' } : { do: 'round', style, why };
}
