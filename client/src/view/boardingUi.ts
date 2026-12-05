// M4-4: what the screen says about boarding: the hint (G / BOARD), the fight bar, the plunder window.
// Pure: no Phaser (scenes/BoardingUi.ts draws it). Reads the world only.
import { BOARDING, PRIZE, SHIP_CLASSES, WAVE } from '../sim/data';
import { boardingOf, canBoard, relativeSpeed } from '../sim/boarding';
import { hullGap } from '../sim/collide';
import { crewOf } from '../sim/condition';
import { PORTS } from '../sim/port';
import { prizeCrewFor, prizeOptions, prizeValue } from '../sim/prize';
import type { PrizeChoice, ShipState, SimEvent, World } from '../sim/types';

/** Show the hint for an enemy this near (hull gap, metres): the player sees what to do to get alongside. */
export const HINT_RANGE_M = 90;

export type BoardReason = 'ok' | 'far' | 'fast' | 'wait' | 'blocked';

export interface BoardHint {
  targetId: number;
  gapM: number;
  speedMps: number; // relative speed
  struck: boolean;
  reason: BoardReason;
  label: string; // "G BOARD SLOOP" / "SLOW DOWN" ...
}

/** The nearest enemy within hint range (the struck ones first), and whether the grapple would hold now. */
export function boardHint(world: World, me: ShipState | undefined, touch: boolean): BoardHint | null {
  if (!me || me.sunk || me.struck || boardingOf(world, me.id) || world.prizeWindow) return null;
  const pm = SHIP_CLASSES[me.shipClass];
  if (!pm) return null;
  let best: { ship: ShipState; gap: number } | undefined;
  for (const o of world.ships) {
    if (o.id === me.id || o.sunk || o.team === me.team) continue;
    const po = SHIP_CLASSES[o.shipClass];
    if (!po) continue;
    const gap = hullGap(me, pm, o, po);
    if (gap > HINT_RANGE_M) continue;
    if (!best || (!!o.struck && !best.ship.struck) || (!!o.struck === !!best.ship.struck && gap < best.gap)) best = { ship: o, gap };
  }
  if (!best) return null;
  const speed = relativeSpeed(me, best.ship);
  const ok = canBoard(world, me, best.ship);
  let reason: BoardReason = 'ok';
  if (!ok) {
    if ((me.boardCooldown ?? 0) > 0) reason = 'wait';
    else if (best.gap > BOARDING.rangeM) reason = 'far';
    else if (speed > BOARDING.relSpeedMps) reason = 'fast';
    else reason = 'blocked'; // aground, a port's safe water, someone else boarding
  }
  const name = best.ship.shipClass.toUpperCase();
  const tag = best.ship.struck ? ' (STRUCK)' : '';
  const label =
    reason === 'ok' ? `${touch ? 'BOARD' : 'G: BOARD'} ${name}${tag}` : reason === 'far' ? `CLOSE IN${tag ? ' ' + name + tag : ''}` : reason === 'fast' ? 'SLOW DOWN' : reason === 'wait' ? `WAIT ${Math.ceil(me.boardCooldown ?? 0)} S` : '';
  return { targetId: best.ship.id, gapM: best.gap, speedMps: speed, struck: !!best.ship.struck, reason, label };
}

export interface BoardingBar {
  mine: number;
  theirs: number;
  round: number;
  maxRounds: number;
  attacking: boolean; // you grappled them (else they grappled you)
  text: string; // "BOARDING 34 vs 12  WAVE 2/4"
}

/** The fight you are in, if any. */
export function boardingBar(world: World, meId: number): BoardingBar | null {
  const b = boardingOf(world, meId);
  if (!b) return null;
  const attacking = b.attackerId === meId;
  const me = world.ships.find((s) => s.id === meId);
  const other = world.ships.find((s) => s.id === (attacking ? b.defenderId : b.attackerId));
  if (!me || !other) return null;
  const mine = Math.round(crewOf(me));
  const theirs = Math.round(crewOf(other));
  // Audit 5 Dec: boarding v2 fights in waves (at most WAVE.maxWaves), not the old six rounds.
  const wave = Math.min(b.round + 1, WAVE.maxWaves);
  return { mine, theirs, round: b.round, maxRounds: WAVE.maxWaves, attacking, text: `${attacking ? 'BOARDING' : 'BOARDED!'} ${mine} vs ${theirs}  WAVE ${wave}/${WAVE.maxWaves}` };
}

export interface PlunderChoice {
  key: string; // '1'..'4'
  choice: PrizeChoice;
  ok: boolean;
  label: string;
  note: string;
}

export interface PlunderWindow {
  winner: string; // flag key of the captor (view/flags.ts)
  loser: string; // flag key the beaten ship flew before (crossed out in the window)
  title: string;
  info: string;
  choices: PlunderChoice[];
}

/** The plunder window (null when no decision is waiting). `plunder`: what the capture brought (from the `captured` event). */
export function plunderWindow(world: World, plunder: { gold: number; cargoT: number; joined: number } | null): PlunderWindow | null {
  const w = world.prizeWindow;
  if (!w) return null;
  const me = world.ships.find((s) => s.id === w.captorId);
  const prize = world.ships.find((s) => s.id === w.prizeId);
  if (!me || !prize) return null;
  const options = prizeOptions(me, prize);
  const name = prize.shipClass.toUpperCase();
  const worth = prizeValue(prize.shipClass);
  const labels: Record<PrizeChoice, [string, (crewAfter: number) => string]> = {
    take: ['TAKE THE SHIP', (n) => `${n} MEN GO OVER. YOUR ${me.shipClass.toUpperCase()} SELLS FOR ~${prizeValue(me.shipClass)}`],
    prize: ['SEND AS PRIZE', (n) => `${prizeCrewFor(prize.shipClass)} MEN GO, ${n} STAY. SOLD AT PORT FOR ~${worth} GOLD`],
    sink: ['SINK IT', () => `SALVAGE ~${salvageGold(prize.shipClass, prize.gold)} GOLD`],
    release: ['LET IT GO', () => 'IT SAILS ON'],
  };
  const choices = options.map((o, i) => {
    const [label, note] = labels[o.choice];
    return { key: String(i + 1), choice: o.choice, ok: o.ok, label, note: o.ok ? note(o.crewAfter) : o.choice === 'prize' ? 'TOO FEW MEN FOR A PRIZE CREW' : 'NOT POSSIBLE' };
  });
  const bits = plunder ? [`+${plunder.gold} GOLD`, plunder.cargoT > 0 ? `${plunder.cargoT} T CARGO` : '', plunder.joined > 0 ? `${plunder.joined} MEN JOIN` : ''].filter((x) => x !== '') : [];
  const loser = prize.prizeOf?.nation ?? prize.nation ?? 'pirates';
  return { winner: me.nation ?? 'pirates', loser, title: `${name} TAKEN!`, info: `${bits.join(', ')}${bits.length ? '  ' : ''}GOLD ABOARD ${me.gold ?? 0}`, choices };
}

/** A key '1'..'4' pressed in the window: the choice it stands for (null when that one is not possible). */
export function choiceForKey(window: PlunderWindow, key: string): PrizeChoice | null {
  const c = window.choices.find((x) => x.key === key);
  return c && c.ok ? c.choice : null;
}

/** What was chosen, in detail (the second message, with an OK button). Pure: made from the ships just before the decision is carried out. */
export interface ChoiceNote {
  title: string;
  lines: string[];
}

export function choiceNote(me: ShipState, prize: ShipState, choice: PrizeChoice): ChoiceNote {
  const name = prize.shipClass.toUpperCase();
  const worth = prizeValue(prize.shipClass);
  switch (choice) {
    case 'take':
      return {
        title: `YOU TAKE THE ${name}`,
        lines: [`YOUR CREW MOVES TO THE ${name}.`, `YOUR OLD ${me.shipClass.toUpperCase()} IS SOLD FOR ${prizeValue(me.shipClass)} GOLD.`, 'GOLD, FAME AND SKILL STAY WITH YOU.'],
      };
    case 'prize':
      return {
        title: `${name} SENT AS A PRIZE`,
        lines: [`A PRIZE CREW OF ${prizeCrewFor(prize.shipClass)} SAILS HER TO THE NEAREST PORT.`, `THERE SHE IS SOLD FOR ~${worth} GOLD. A NEW OWNER GETS A NEW SHIP.`, 'THE ENEMY CAN RETAKE HER. DO NOT SHELL HER: -10% PER HIT.', `IF SHE IS NOT SOLD IN ${Math.round(PRIZE.seconds / 60)} MIN, SHE IS LOST.`],
      };
    case 'sink':
      return {
        title: `${name} SUNK`,
        lines: ['SHE GOES DOWN WITH HER FLAG.', `YOU SALVAGE ~${salvageGold(prize.shipClass, prize.gold)} GOLD AND A FEW MEN.`],
      };
    default:
      return { title: `${name} LET GO`, lines: ['SHE SAILS ON WITH HER FLAG.', `YOU LEAVE HER ALONE FOR ${Math.round(PRIZE.releaseIgnoreSeconds / 60)} MIN.`, 'NOTHING MORE IS GAINED.'] };
  }
}

/** M4-7: what sinking a beaten ship still brings in gold (the same rule as the sim's `salvage`). */
function salvageGold(shipClass: string, cargoGold = 0): number {
  return Math.round(Math.max(SHIP_CLASSES[shipClass]?.valueGold ?? 0, cargoGold) * PRIZE.salvageGoldShare);
}

/** A short message near your ship (M4-6, your note 3 Dec: "why was there no message that the boarding failed?"). */
export interface ShipToast {
  title: string;
  line: string;
  good: boolean;
}

/** The message for a boarding event that concerns `meId` (null for the others; a capture has its own window / banner). */
export function boardingToast(e: SimEvent, meId: number): ShipToast | null {
  // M4-10 (your wish 4 Dec): men picked up from a boat, and a prize sold, also get a message.
  if (e.type === 'rescued' && e.byShipId === meId) {
    return { title: 'MEN RESCUED!', line: `${e.men} SURVIVORS FROM A BOAT JOIN YOUR CREW`, good: true };
  }
  if (e.type === 'prizeSold' && e.byShipId === meId) {
    return { title: 'PRIZE SOLD!', line: `+${e.gold} GOLD${PORTS[e.port] ? ` IN ${PORTS[e.port]!.name.toUpperCase()}` : ''}`, good: true };
  }
  if (e.type === 'repelled' && e.shipId === meId) {
    return { title: 'BOARDING REPELLED!', line: `YOU LOST ${e.lostAttackers} MEN, THEY LOST ${e.lostDefenders}. TRY AGAIN IN ${BOARDING.cooldownSeconds} S`, good: false };
  }
  if (e.type === 'repelled' && e.targetId === meId) {
    return { title: 'BOARDERS REPELLED!', line: `YOU LOST ${e.lostDefenders} MEN, THEY LOST ${e.lostAttackers}`, good: true };
  }
  if (e.type === 'captured' && e.byShipId === meId && !e.retaken) {
    return { title: 'BOARDING WON!', line: `YOU LOST ${e.lostAttackers} MEN, THEY LOST ${e.lostDefenders}`, good: true };
  }
  if (e.type === 'boarding' && e.targetId === meId && !e.struck) {
    return { title: 'BOARDED!', line: `${e.attackers} MEN AGAINST YOUR ${e.defenders}`, good: false };
  }
  return null;
}

/**
 * M4-10 (your wish 4 Dec: flags that wave): column `c` (0 at the pole .. 13) of a 14 px flag at time `t` seconds:
 * how far it moves up or down (in flag pixels, none at the pole) and its shade as a tint (light on the crests, darker in the troughs).
 */
export function flagWave(c: number, t: number): { dy: number; shade: number } {
  const phase = t * 5 - c * 0.6;
  const dy = Math.sin(phase) * 0.9 * (c / 13);
  const light = 0.84 + 0.16 * Math.cos(phase) * Math.min(1, c / 4 + 0.25);
  const v = Math.max(0, Math.min(255, Math.round(255 * light)));
  return { dy, shade: (v << 16) | (v << 8) | v };
}

/** M4-10: split a line into lines of at most `max` characters at spaces (a word longer than that stays whole). */
export function wrapWords(line: string, max: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const word of line.split(' ')) {
    if (cur === '') cur = word;
    else if (cur.length + 1 + word.length <= max) cur += ` ${word}`;
    else {
      out.push(cur);
      cur = word;
    }
  }
  if (cur !== '') out.push(cur);
  return out;
}
