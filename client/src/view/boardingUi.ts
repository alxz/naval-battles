import { boatsLeftSeconds, boatsOffered } from '../sim/towFree';
// M4-4: what the screen says about boarding: the hint (G / BOARD), the fight bar, the plunder window.
// Pure: no Phaser (scenes/BoardingUi.ts draws it). Reads the world only.
import { ECONOMY } from '../sim/economy';
import { BOARDING, LIFEBOAT, PRIZE, SHIP_CLASSES, WAVE } from '../sim/data';
import { boatGap, menTaken } from '../sim/lifeboat';
import { boardingOf, canBoard, relativeSpeed } from '../sim/boarding';
import { hullGap } from '../sim/collide';
import { crewOf, wholeCrew } from '../sim/condition';
import { PORTS } from '../sim/port';
import { oldShipPlan, prizeCrewFor, prizeOptions, prizeSecondsLeft, prizeValue } from '../sim/prize';
import { captainOf, isHuman, prizeWindowOf } from '../sim/captains';
import { sinksIn } from '../sim/wounds';
import type { PrizeChoice, ShipState, SimEvent, World } from '../sim/types';
import { keepOffer } from '../sim/squad';
import { keepRefusal } from './squadView';

/** M4e-3: BOARD warns "FEW MEN!" below this x the repel line (boarding.repelShare of the full crew). */
export const FEW_MEN_MARGIN = 1.4;
/** M4e-3: a lifeboat within this hull gap (m) gets a hint (slow down / close in / no room). */
export const BOAT_HINT_M = 80;

/** M4e-3 (your test 5 Dec: "I could not pick up the boat"): what to do to take the nearest boat's men aboard. Never 'ok' (no button). */
export function boatHint(world: World, me: ShipState | undefined): BoardHint | null {
  if (!me || me.sunk || me.struck || boardingOf(world, me.id) || prizeWindowOf(world, me.id)) return null;
  let best: { gap: number; men: number; left: number; room: number } | undefined;
  for (const boat of world.lifeboats ?? []) {
    if (boat.fromId === me.id) continue;
    const gap = boatGap(me, boat.x, boat.y);
    if (gap > BOAT_HINT_M || (best && gap >= best.gap)) continue;
    best = { gap, men: boat.men, left: Math.max(0, Math.ceil(LIFEBOAT.seconds - boat.seconds)), room: menTaken(boat.men, me) };
  }
  if (!best) return null;
  const speed = Math.abs(me.speed);
  const label =
    best.room <= 0 ? 'LIFEBOAT: NO ROOM ABOARD' : speed > LIFEBOAT.maxSpeedMs ? `SLOW DOWN: LIFEBOAT ${best.men} MEN ${best.left} S` : `LIFEBOAT ${best.men} MEN: ALONGSIDE ${best.left} S`;
  return { targetId: -1, gapM: best.gap, speedMps: speed, struck: false, reason: 'blocked', label };
}

/** AG-1: aground long enough, a captain can have his boats pull her off; while they pull, the seconds left. */
export function agroundHint(world: World, me: ShipState | undefined, touch: boolean): BoardHint | null {
  if (!me) return null;
  const left = boatsLeftSeconds(me);
  if (left === null && !boatsOffered(world, me)) return null;
  const label = left !== null ? `THE BOATS PULL HER OFF: ${left} S` : touch ? 'BOATS: PULL HER OFF' : 'G BOATS: PULL HER OFF';
  return { targetId: -1, gapM: 0, speedMps: 0, struck: false, reason: left === null ? 'ok' : 'blocked', label };
}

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
  if (!me || me.sunk || me.struck || boardingOf(world, me.id) || prizeWindowOf(world, me.id)) return null;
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
  // M4e-3 (your test 5 Dec): a boarding with fewer men than the repel line is thrown back at once: say so on the button.
  const few = !best.ship.struck && crewOf(me) < pm.crew * BOARDING.repelShare * FEW_MEN_MARGIN;
  const tag = best.ship.struck ? ' (STRUCK)' : few ? ' (FEW MEN!)' : '';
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
  const mine = wholeCrew(me);
  const theirs = wholeCrew(other);
  // Audit 5 Dec: boarding v2 fights in waves (at most WAVE.maxWaves), not the old six rounds.
  const wave = Math.min(b.round + 1, WAVE.maxWaves);
  return { mine, theirs, round: b.round, maxRounds: WAVE.maxWaves, attacking, text: `${attacking ? 'BOARDING' : 'BOARDED!'} ${mine} vs ${theirs}  WAVE ${wave}/${WAVE.maxWaves}` };
}

export interface PlunderChoice {
  key: string; // '1'..'5' (5: a career, CR-4a)
  choice: PrizeChoice;
  ok: boolean;
  label: string;
  note: string;
  bad?: boolean; // FIX-1: a warning, in red
}

export interface PlunderWindow {
  winner: string; // flag key of the captor (view/flags.ts)
  loser: string; // flag key the beaten ship flew before (crossed out in the window)
  title: string;
  info: string;
  choices: PlunderChoice[];
}

/** FIX-2: what the X of the plunder window means: to port as a prize, and if that cannot be, let her go. */
export const shutChoice = (win: PlunderWindow): PrizeChoice => (win.choices.some((c) => c.choice === 'prize' && c.ok) ? 'prize' : 'release');

/** The plunder window (null when no decision is waiting). `plunder`: what the capture brought (from the `captured` event). */
export function plunderWindow(world: World, plunder: { gold: number; cargoT: number; joined: number } | null, captainId: number): PlunderWindow | null {
  const w = prizeWindowOf(world, captainId); // MP-1: this captain's own window
  if (!w) return null;
  const me = world.ships.find((s) => s.id === captainId);
  const prize = world.ships.find((s) => s.id === w.prizeId);
  if (!me || !prize) return null;
  const person = isHuman(world, prize.id); // LAN-2
  const keep = keepOffer(world, me, prize); // CR-4a: a career only
  const options = prizeOptions(me, prize, undefined, person, keep);
  const name = prize.shipClass.toUpperCase();
  const worth = prizeValue(prize.shipClass);
  const old = oldShipPlan(me, prize, undefined, person);
  const mine = me.shipClass.toUpperCase();
  const labels: Record<PrizeChoice, [string, (crewAfter: number) => string]> = {
    take: ['TAKE THE SHIP', (n) => (old.send ? `${n} MEN GO OVER. OLD ${mine} TO PORT: ~${prizeValue(me.shipClass)} GOLD` : `${n} MEN GO OVER. OLD ${mine} SCUTTLED${person ? '' : ': FEW MEN'}`)],
    prize: ['SEND AS PRIZE', (n) => `${prizeCrewFor(prize.shipClass)} MEN GO, ${n} STAY. SOLD AT PORT FOR ~${worth} GOLD`],
    sink: ['SINK IT', () => `SALVAGE ~${salvageGold(prize.shipClass, prize.gold)} GOLD`],
    release: ['LET IT GO', () => 'IT SAILS ON'],
    keep: ['KEEP HER WITH ME', (n) => `${keep?.men ?? 0} MEN GO, ${n} STAY. SHE SAILS BESIDE YOU`],
  };
  const choices = options.map((o, i) => {
    const [label, note] = labels[o.choice];
    // FIX-1: a leak or a fire goes on under your flag: say so before he moves over (log 26 Dec: he went down with her after 21 s).
    const doomed = o.ok ? doomOf(me, prize, o.choice, o.choice === 'keep' ? (keep?.men ?? 0) : o.crewAfter) : null;
    if (doomed) return { key: String(i + 1), choice: o.choice, ok: true, label, note: doomed, bad: true };
    if (o.choice === 'keep' && keep && !o.ok) return { key: String(i + 1), choice: o.choice, ok: false, label, note: keepRefusal(keep) };
    return { key: String(i + 1), choice: o.choice, ok: o.ok, label, note: o.ok ? note(o.crewAfter) : person && o.choice === 'prize' ? 'NOT THE SHIP OF A REAL PLAYER' : o.choice === 'prize' ? 'TOO FEW MEN FOR A PRIZE CREW' : 'NOT POSSIBLE' };
  });
  const bits = plunder ? [`+${plunder.gold} GOLD`, plunder.cargoT > 0 ? `${plunder.cargoT} T CARGO` : '', plunder.joined > 0 ? `${plunder.joined} MEN JOIN` : ''].filter((x) => x !== '') : [];
  const loser = prize.prizeOf?.nation ?? prize.nation ?? 'pirates';
  const left = prizeSecondsLeft(world, captainOf(world, captainId)); // MP-2: LAN rules: the window closes by itself
  return { winner: me.nation ?? 'pirates', loser, title: left === undefined ? `${name} TAKEN!` : `${name} TAKEN! AUTO IN ${left} S`, info: `${bits.join(', ')}${bits.length ? '  ' : ''}GOLD ABOARD ${me.gold ?? 0}`, choices };
}

/** FIX-1: the prize goes down before her new crew can close the hole: the words for the window (null: she stays afloat, or nobody of yours goes aboard). */
export function doomOf(me: ShipState, prize: ShipState, choice: PrizeChoice, crewAfter: number): string | null {
  if (choice !== 'take' && choice !== 'prize' && choice !== 'keep') return null;
  const s = sinksIn(prize, choice !== 'prize' ? crewAfter : prizeCrewFor(prize.shipClass));
  if (s === null) return null;
  const hull = (x: ShipState): number => Math.max(1, Math.round((100 * x.hull) / Math.max(1, SHIP_CLASSES[x.shipClass]?.hullPoints ?? 1)));
  return `SHE SINKS IN ~${Math.max(5, Math.round(s / 5) * 5)} S! HULL ${hull(prize)}%, YOURS ${hull(me)}%`;
}

/** A key '1'..'5' pressed in the window: the choice it stands for (null when that one is not possible). */
export function choiceForKey(window: PlunderWindow, key: string): PrizeChoice | null {
  const c = window.choices.find((x) => x.key === key);
  return c && c.ok ? c.choice : null;
}

/** What was chosen, in detail (the second message, with an OK button). Pure: made from the ships just before the decision is carried out. */
export interface ChoiceNote {
  title: string;
  lines: string[];
}

export function choiceNote(me: ShipState, prize: ShipState, choice: PrizeChoice, person = false): ChoiceNote {
  const name = prize.shipClass.toUpperCase();
  const worth = prizeValue(prize.shipClass);
  switch (choice) {
    case 'take':
      return {
        title: `YOU TAKE THE ${name}`,
        lines: oldShipPlan(me, prize, undefined, person).send
          ? [`YOUR CREW MOVES TO THE ${name}.`, `${oldShipPlan(me, prize, undefined, person).prizeCrew} MEN SAIL YOUR OLD ${me.shipClass.toUpperCase()} TO PORT.`, `SOLD THERE FOR ~${prizeValue(me.shipClass)} GOLD. GOLD, FAME AND SKILL STAY WITH YOU.`]
          : person ? [`YOUR CREW MOVES TO THE ${name}.`, `YOUR OLD ${me.shipClass.toUpperCase()} IS SCUTTLED.`, 'HER CAPTAIN GETS AWAY AND COMES BACK IN A SLOOP.', 'GOLD, FAME AND SKILL STAY WITH YOU.']
          : [`YOUR CREW MOVES TO THE ${name}.`, `TOO FEW MEN TO SAIL YOUR OLD ${me.shipClass.toUpperCase()} TO PORT:`, `SHE IS SCUTTLED. KEEP ${prizeCrewFor(me.shipClass) + (SHIP_CLASSES[prize.shipClass]?.sailCrew ?? 0)} MEN TO SEND HER.`, 'GOLD, FAME AND SKILL STAY WITH YOU.'],
      };
    case 'prize':
      return {
        title: `${name} SENT AS A PRIZE`,
        lines: [`A PRIZE CREW OF ${prizeCrewFor(prize.shipClass)} SAILS HER TO THE NEAREST PORT.`, `THERE SHE IS SOLD FOR ~${worth} GOLD. A NEW OWNER GETS A NEW SHIP.`, 'THE ENEMY CAN RETAKE HER. DO NOT SHELL HER: -10% PER HIT.', `IF SHE IS NOT SOLD IN ${Math.round(PRIZE.seconds / 60)} MIN, SHE IS LOST.`],
      };
    case 'keep':
      return {
        title: `${(prize.name ?? name).toUpperCase()} SAILS WITH YOU`,
        lines: ['SHE KEEPS ASTERN OF YOU AND FIGHTS WHOM YOU FIGHT.', 'SHE BOARDS NOBODY: A BEATEN SHIP IS YOURS TO TAKE.', 'WHAT SHE DOES IS ON YOUR NAME, GOOD OR BAD.', 'LIE TO AWAY FROM ENEMIES, AND BOTH CREWS MEND.', 'IF SHE SINKS, SHE AND HER MEN ARE GONE.'],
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
  // 13c: the answer to the call for help (key C, the CALL button on a phone).
  if (e.type === 'helpCalled' && e.shipId === meId) {
    if (e.refused === 'cooldown') return { title: 'WAIT', line: `YOU CALLED LATELY: AGAIN IN ${e.wait ?? 0} S`, good: false };
    if (e.refused === 'noFoe') return { title: 'NO ENEMY IN SIGHT', line: 'THERE IS NO ONE TO CALL THEM AGAINST', good: false };
    if (e.refused === 'noFriend') return { title: 'NO FRIENDS NEAR', line: 'NO FRIEND SHIP IN SIGHT WITHIN 1000 M', good: false };
    return { title: 'HELP CALLED!', line: `${e.called} FRIEND${e.called === 1 ? '' : 'S'} COME TO YOUR FIGHT`, good: true };
  }
  // M4g-2 (your test 8 Dec: shot at in Pirate Haven): say why the shore guns fire.
  if (e.type === 'offender' && e.shipId === meId) {
    if (PORTS[e.port]?.haven) return { title: 'PIRATES ONLY!', line: 'THE HAVEN LETS NO NATION IN: ITS GUNS FIRE. SAIL OUT', good: false };
    return { title: 'WANTED!', line: `YOU BROKE THE PEACE OF ${(PORTS[e.port]?.name ?? 'THE PORT').toUpperCase()}: ITS GUNS FIRE`, good: false };
  }
  // E1-1: the port's fee.
  if (e.type === 'portFee' && e.shipId === meId) {
    return { title: `PORT FEE: ${e.gold} GOLD`, line: `${(PORTS[e.port]?.name ?? 'THE PORT').toUpperCase()}: FREE IN AND OUT FOR ${Math.round(ECONOMY.freeSeconds / 60)} MIN`, good: true };
  }
  if (e.type === 'cargoSold' && e.shipId === meId) {
    return { title: `CARGO SOLD: +${e.gold} GOLD`, line: `${e.tons} T IN ${(PORTS[e.port]?.name ?? 'PORT').toUpperCase()}`, good: true };
  }
  if (e.type === 'portUnpaid' && e.shipId === meId) {
    return { title: 'NO GOLD FOR THE FEE', line: 'ONLY A PATCH TO STAY AFLOAT AND A FEW HANDS', good: false };
  }
  // E2-3: the Crown's credit and the free patch.
  if (e.type === 'debt' && e.shipId === meId) {
    return { title: `ON CREDIT: ${e.gold} GOLD`, line: `YOU OWE THE CROWN ${e.total}: HALF OF YOUR NEXT GOLD PAYS IT BACK`, good: false };
  }
  if (e.type === 'debtPaid' && e.shipId === meId && e.left === 0) {
    return { title: 'DEBT PAID', line: 'YOU OWE THE CROWN NOTHING', good: true };
  }
  if (e.type === 'patched' && e.shipId === meId) {
    return { title: 'NO GOLD FOR REPAIR', line: `A FREE PATCH TO ${Math.round((ECONOMY.patchShare ?? 0) * 100)}% ONLY`, good: false };
  }
  // M4g (D106): the helmsman's word.
  if (e.type === 'helm' && e.shipId === meId) {
    if (e.what === 'land') return { title: 'LAND AHEAD!', line: `THE HELMSMAN GOES ROUND ${(e.island ?? 'THE LAND').toUpperCase()}`, good: true };
    if (e.what === 'enemy') return { title: 'ENEMY IN SIGHT', line: 'THE AUTOPILOT KEEPS THE ROUTE, SAILS 25% SLOWER', good: false };
    // SO-1: the standing orders at work
    const whom = e.kind === 'pirate' ? 'A PIRATE' : e.kind === 'legend' ? (e.island ?? 'A LEGEND') : 'A FOREIGN WARSHIP';
    if (e.what === 'evade') return { title: 'BEARING AWAY!', line: `${whom} CLOSE BY: FULL SAILS, A WIDE BERTH`, good: false };
    if (e.what === 'alarm') return { title: 'ALARM!', line: `${whom} AHEAD: SAILS FURLED. YOUR ORDERS, CAPTAIN?`, good: false };
    if (e.what === 'attack') return { title: 'CLEAR FOR ACTION!', line: e.island ? `THE HELMSMAN CLOSES WITH ${e.island.toUpperCase()}` : e.kind === 'merchant' ? 'A MERCHANT IS OUR PRIZE: THE BOSUN FIRES' : `${whom}: WE ATTACK`, good: true };
    if (e.what === 'breakoff') return { title: 'BREAK OFF!', line: 'THE HULL IS TOO BADLY HURT: NO MORE ATTACK', good: false };
    if (e.what === 'alongside') return { title: 'SHE IS OURS FOR THE TAKING', line: 'COMING ALONGSIDE: BOARDING IS YOUR WORD', good: true };
    if (e.what === 'silenced') return { title: 'THE GUNS ARE SILENT', line: `${(e.island ?? 'THE VILLAGE').toUpperCase()}: NO MORE FIRE FROM THE SHORE`, good: true };
    if (e.what === 'giveUp') return { title: 'WE LET HER BE', line: 'NO WAY TO GET AT HER: BACK TO THE ROUTE', good: false };
    if (e.what === 'resume') return { title: 'ALL CLEAR', line: 'THE HELMSMAN IS BACK ON THE ROUTE', good: true };
    if (e.what === 'persist') return { title: 'SHE IS STILL THERE', line: 'NO WAY TO SHAKE HER OFF: FULL SAILS FOR THE NEXT POINT', good: false };
    if (e.what === 'round') return { title: 'DANGER ON THE WAY', line: `THE HELMSMAN GOES ROUND ${(e.island ?? 'IT').toUpperCase()}`, good: true };
    if (e.what === 'aground') return { title: 'AGROUND AGAIN!', line: 'THE HELMSMAN GIVES UP: TAKE THE HELM', good: false };
    return { title: 'NO WAY ROUND!', line: 'THE HELMSMAN FINDS NO WAY: TAKE THE HELM', good: false };
  }
  if (e.type === 'prizeSold' && e.byShipId === meId) {
    return { title: 'PRIZE SOLD!', line: `+${e.gold} GOLD${e.bounty ? ` (BOUNTY ${e.bounty})` : ''}${e.crown ? ` (${e.crown} TO THE CROWN)` : ''}${PORTS[e.port] ? ` IN ${PORTS[e.port]!.name.toUpperCase()}` : ''}`, good: true };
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
  // M4e-3: the other two ends of a boarding v2.
  if (e.type === 'parted' && (e.shipId === meId || e.targetId === meId)) {
    return e.shipId === meId ? { title: 'ROPES CUT!', line: `THE SHIPS PART AFTER ${e.waves} WAVES`, good: false } : { title: 'ROPES CUT!', line: 'YOUR CUTTERS FREED THE SHIP', good: true };
  }
  if (e.type === 'withdrew' && (e.shipId === meId || e.targetId === meId)) {
    return e.shipId === meId ? { title: 'CAST OFF', line: `YOU LEFT THE FIGHT AFTER ${e.waves} WAVES`, good: false } : { title: 'THEY CAST OFF!', line: 'THE BOARDERS GIVE UP', good: true };
  }
  if (e.type === 'ransom' && (e.shipId === meId || e.targetId === meId)) {
    return e.shipId === meId ? { title: 'RANSOM PAID!', line: `+${e.gold} GOLD, THE SHIPS PART`, good: true } : { title: 'RANSOM PAID', line: `-${e.gold} GOLD, THE SHIPS PART`, good: false };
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

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * UI-10: where the hint of the key G stands (its top edge). `want`: its usual place. When a window or a message lies there: over the topmost of
 * them, else under the lowest, else null (no room: the message is read first).
 */
export function hintPlace(x: number, w: number, h: number, want: number, windows: readonly Box[], top: number, bottom: number, gap = 6): number | null {
  const inWay = windows.filter((r) => r.w > 0 && r.h > 0 && r.x < x + w && r.x + r.w > x);
  const free = (y: number): boolean => y >= top && y + h <= bottom && inWay.every((r) => y + h + gap <= r.y || y >= r.y + r.h + gap);
  if (inWay.every((r) => want + h + gap <= r.y || want >= r.y + r.h + gap)) return want;
  const over = inWay.map((r) => r.y - gap - h).filter(free);
  if (over.length > 0) return Math.max(...over);
  const under = inWay.map((r) => r.y + r.h + gap).filter(free);
  return under.length > 0 ? Math.min(...under) : null;
}
