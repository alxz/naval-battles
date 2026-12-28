// LS-5 (D110): what the screen says of the light legends. Pure: no Phaser.
import { GHOST_CRIES } from '../sim/legends';
import { LEGENDS } from '../sim/legends';
import { SIRENS } from '../sim/sirens';
import type { ShipState, SimEvent, World } from '../sim/types';
import { whereWords } from './placeWords';

export interface LegendToast {
  title: string;
  line: string;
  good: boolean;
}

/** HYD-1: who is farther away hears nothing of the hydra. */
const HYDRA_HEARD_M = 2500;
const near = (me: ShipState | undefined, at: { x: number; y: number }, m: number): boolean => !!me && Math.hypot(me.x - at.x, me.y - at.y) <= m;

/** A message for your MESSAGES list from a legend event that concerns your ship, or null. */
export function legendMessage(e: SimEvent, myId: number, me?: ShipState): LegendToast | null {
  switch (e.type) {
    case 'whirlpoolBorn':
      return { title: 'THE SEA TURNS!', line: `A WHIRLPOOL OPENS IN ${e.activeInSeconds} SECONDS, ${whereWords(me, e)}: KEEP AWAY!`, good: false };
    case 'whirlpoolHit':
      return e.shipId === myId && e.men > 0 ? { title: 'WHIRLPOOL!', line: 'THE SEA TEARS AT THE HULL! PULL AWAY FROM THE CORE! A MAN IS LOST', good: false } : null;
    case 'ghostBorn':
      return { title: 'A GREEN LIGHT AT SEA', line: `THE LOOKOUT CRIES: A GLOWING SHIP ON THE SEA FLOOR, WITHOUT A WAKE, ${whereWords(me, e)}. THE DROWNED!`, good: false };
    case 'dutchmanBorn':
      return { title: 'UNKNOWN SHIP AHEAD', line: `THE LOOKOUT CALLS: A SHIP WITH NO FLAG AND NO WAKE, BLACK SAILS IN RAGS, NOBODY ON DECK, ${whereWords(me, e)}!`, good: false };
    case 'dutchmanMet':
      return e.shipId === myId ? { title: 'THE FLYING DUTCHMAN!', line: `THE BOSUN FALLS TO HIS KNEES: IT IS HER! SINK HER IN ${Math.round(e.graceSeconds / 60)} MINUTES OR WE ARE ALL LOST!`, good: false } : null;
    case 'dutchmanSunk':
      return e.shipId === myId ? { title: 'THE DUTCHMAN SINKS!', line: `${e.fast ? 'QUICK WORK! ' : ''}A CHEST OF ${e.gold} GOLD, ${e.grape} GRAPE AND ${e.chain} CHAIN BROADSIDES${e.clue ? ', AND A TREASURE MAP' : ''} FLOAT UP. THE CURSE IS BROKEN`, good: true } : { title: 'THE DUTCHMAN SINKS', line: 'HER BLACK HULL GOES UNDER WITHOUT A SOUND', good: true };
    case 'dutchmanCurse':
      if (e.why === 'map') return e.shipId === myId ? { title: 'THE PIRATES KNOW', line: `THEY KNOW WE HAVE THEIR MAP. EVERY PIRATE AND RENEGADE AT SEA HUNTS US FOR ${e.minutes} MINUTES. GET IT TO THE PORT ALIVE`, good: false } : null;
      return e.shipId === myId ? { title: 'THE CURSE IS ON US', line: `SHE MELTS INTO THE MIST. EVERY PIRATE AND RENEGADE AT SEA SCENTS OUR DOOM: THEY HUNT US FOR ${e.minutes} MINUTES. SINK, RUN OR HIDE IN PORT`, good: false } : null;
    case 'curseEnded':
      return e.shipId === myId && e.why === 'time' ? { title: 'THE CURSE LIFTS', line: 'THE HUNT IS OVER. THE BOSUN CROSSES HIMSELF AND SPITS TO LEEWARD', good: true } : null;
    case 'ghostCry':
      return e.shipId === myId ? { title: 'CREW', line: GHOST_CRIES[e.line % GHOST_CRIES.length] ?? GHOST_CRIES[0]!, good: false } : null;
    case 'ghostSalvo':
      return e.shipId === myId ? { title: 'GHOSTLY SALVO!', line: `COLD BALLS OUT OF NOWHERE: -${e.hull} HULL, ${e.men} MEN LOST`, good: false } : null;
    case 'ghostLeap':
      return e.shipId === myId ? { title: 'MAN OVERBOARD', line: 'A SAILOR LEAPS INTO THE SEA, SCREAMING THAT HE IS CALLED', good: false } : null;
    case 'ghostFaded':
      return e.shipId !== undefined ? { title: 'THE OMEN FADES', line: e.clue ? 'SHE MELTS INTO THE MIST, AND A SEALED MAP LIES ON THE DECK' : 'SHE MELTS INTO THE MIST', good: true } : null;
    case 'ghostDestroyed':
      return e.shipId === myId ? { title: 'THE DROWNED SINKS!', line: `A CHEST OF ${e.gold} GOLD FLOATS UP${e.clue ? ', AND A MAP' : ''}. THE CREW CHEERS AND CROSSES ITSELF`, good: true } : { title: 'THE DROWNED SINKS', line: 'HER GREEN LIGHT GOES OUT', good: true };
    case 'krakenBorn':
      return { title: 'THE SEA BOILS...', line: `SOMETHING HUGE RISES IN ${e.activeInSeconds} SECONDS, ${whereWords(me, e)}: THE KRAKEN!`, good: false };
    case 'krakenGrab':
      return e.shipId === myId ? { title: 'KRAKEN!', line: 'A TENTACLE HAS US! SHOOT IT AND LET THE MEN FETCH AXES', good: false } : null;
    case 'krakenSlain':
      return e.shipId === myId ? { title: 'THE KRAKEN DIVES!', line: `THREE ARMS CUT: ${e.gold} GOLD IN THE SHARE OF THE BEAST`, good: true } : null;
    case 'hydraBorn':
      return near(me, e, HYDRA_HEARD_M) ? { title: 'DARK PATCHES AHEAD!', line: `THE SEA BOILS IN NINE PLACES, ${whereWords(me, e)}. SOMETHING HUNGRY COMES UP IN ${e.activeInSeconds} SECONDS: TURN AWAY, OR LOAD CHAIN SHOT`, good: false } : null;
    case 'hydraRises':
      return near(me, e, 900) ? { title: 'THE HYDRA!', line: 'KEEP MOVING, AND HER FIRE FALLS ASTERN. CHAIN SHOT CUTS A NECK AT ONE BLOW', good: false } : null;
    case 'hydraHit':
      return e.shipId === myId && e.cut && e.left > 0 ? { title: 'A HEAD IS OFF!', line: `${e.left} STILL ${e.left === 1 ? 'STANDS' : 'STAND'}. A NECK GROWS A NEW HEAD IN ${LEGENDS.hydra.regrowS} SECONDS: GET THEM ALL DOWN`, good: true } : null;
    case 'hydraGrown':
      return near(me, e, 500) ? { title: 'IT GROWS AGAIN!', line: 'A NEW HEAD, SMALLER, AND IN A VERY BAD MOOD', good: false } : null;
    case 'hydraSlain':
      return e.shipId === myId ? { title: 'THE HYDRA SINKS!', line: `HER HOARD FLOATS UP: ${e.gold} GOLD${e.shares > 1 ? ' IS YOUR SHARE' : ''}. THE COOK ASKS IF ANYBODY LIKES TONGUE`, good: true } : null;
    case 'hydraGone':
      return !e.slain && near(me, e, HYDRA_HEARD_M) ? { title: 'THE HYDRA DIVES', line: 'THE SEA IS FLAT AGAIN. THE BOSUN COUNTS THE CREW, TWICE', good: true } : null;
    default:
      return null;
  }
}

export interface LegendMark {
  kind: 'whirlpool' | 'ghost' | 'kraken' | 'dutchman' | 'sirens' | 'hydra';
  x: number;
  y: number;
  /** false while it is only a warning (a dashed sign). */
  active: boolean;
}

/**
 * LS-5b (your wish 18 Dec): the marks of the legends on the chart for the time they last. A whirlpool and a kraken were announced to
 * everybody (the message), so they are marked at once; the Dutchman only when this ship's lookout sees her (the arena's watcher sees all).
 */
export function legendMarks(world: World, viewer: { x: number; y: number } | undefined, seeAll: boolean): LegendMark[] {
  const lg = world.legends;
  const out: LegendMark[] = [];
  const sirens = world.sirens?.now; // FUN-2: for those who heard them
  if (sirens && (seeAll || (viewer && Math.hypot(viewer.x - sirens.x, viewer.y - sirens.y) <= SIRENS.hearM))) out.push({ kind: 'sirens', x: sirens.x, y: sirens.y, active: true });
  if (!lg) return out;
  for (const w of lg.whirlpools) out.push({ kind: 'whirlpool', x: w.x, y: w.y, active: world.tick >= w.activeTick });
  if (lg.kraken) out.push({ kind: 'kraken', x: lg.kraken.x, y: lg.kraken.y, active: world.tick >= lg.kraken.activeTick });
  if (lg.hydra && (seeAll || (viewer && Math.hypot(viewer.x - lg.hydra.x, viewer.y - lg.hydra.y) <= HYDRA_HEARD_M))) out.push({ kind: 'hydra', x: lg.hydra.x, y: lg.hydra.y, active: world.tick >= lg.hydra.activeTick });
  const g = lg.ghost;
  if (g && (seeAll || (viewer && Math.hypot(viewer.x - g.x, viewer.y - g.y) <= LEGENDS.ghost.seeM))) out.push({ kind: 'ghost', x: g.x, y: g.y, active: true });
  const d = lg.dutchman;
  if (d && (seeAll || (viewer && Math.hypot(viewer.x - d.x, viewer.y - d.y) <= LEGENDS.dutchman.seeM))) out.push({ kind: 'dutchman', x: d.x, y: d.y, active: true });
  return out;
}

/**
 * LS-7 (your note 18 Dec): the most told version of the legend of the Flying Dutchman and the old hands' prophecy for whoever meets her
 * (the second card, opened by a tap on her name). The numbers are the game's own (the grace and the length of the curse).
 */
export function DUTCHMAN_LEGEND(graceMinutes: number, curseMinutes: number): string {
  const g = Math.round(graceMinutes);
  const c = Math.round(curseMinutes);
  return (
    'CAPTAIN VAN DER DECKEN, A DUTCHMAN, MET A HURRICANE OFF THE CAPE OF STORMS. HE SWORE TO ROUND IT IF HE HAD TO SAIL TILL THE DAY OF JUDGMENT. ' +
    'HEAVEN TOOK HIM AT HIS WORD: HIS SHIP SAILS ON FOR EVER, BLACK, TORN AND EMPTY OF THE LIVING, AND NEVER MAKES A PORT. ' +
    `THE OLD HANDS SAY: WHOEVER MEETS HER IS MARKED. SINK HER WITHIN ${g} MINUTES AND THE CURSE IS BROKEN: HER GRAVE GIVES UP A MAP AND A CHEST. ` +
    `LET HER SLIP AWAY AND THE WOLVES OF THE SEA, PIRATES AND RENEGADES, SCENT YOUR DOOM AND HUNT YOU FOR ${c} MINUTES.`
  );
}
