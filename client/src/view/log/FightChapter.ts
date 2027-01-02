import { isHuman } from '../../sim/captains';
import { ABANDONED } from '../../sim/causes';
import { allied } from '../../sim/fireLine';
import { skillsText } from '../../sim/skills';
import { loadableAmmo } from '../../sim/ammo';
import { sailShare, crewOf } from '../../sim/condition';
import { damageSpeedFactor } from '../../sim/step';
import { headingRadToBearingDeg, twaDeg } from '../../sim/angles';
import { SHIP_CLASSES, BOTS, ISLANDS } from '../../sim/data';
import { distanceToLand } from '../../sim/land';
import { markOf } from '../../sim/marks';
import { brokenOn } from '../../sim/parts';
import { PORTS } from '../../sim/port';
import { isMate, mateEntry, mateReason, temperOf } from '../../sim/squad';
import type { MateReason } from '../../sim/squad';
import type { ShipState, SimEvent, World } from '../../sim/types';
import { who, hullOf, clock, placeText, portName, conditionText, helmOrderWords, youShipId } from './words';
import type { ArenaLog } from '../arenaLog';

/** A ship that spawns closer to land than this gets a WARNING line. */
export const SPAWN_LAND_WARN_M = 60;

const MATE_WHY: Record<MateReason, string> = { order: 'the captain ordered it', fired: 'she fired on us', helps: 'the captain fights her', job: 'a job of the captain', name: 'an enemy of the captain by his name' };
const MATE_AGAIN_SECONDS = 30;

/** FIX-3: one wound in the log: `WOUND: YOU (sloop) gun of the port side (4 of 5 whole) by SLOOP 3 ...`, or `MENDED`. */
function woundLine(e: Extract<SimEvent, { type: 'wound' }>, world: World): string {
  const ship = world.ships.find((x) => x.id === e.shipId);
  const n = SHIP_CLASSES[ship?.shipClass ?? '']?.gunsPerSide ?? 0;
  const gun = ship && e.side ? ` of the ${e.side} side (${n - brokenOn(ship, e.side)} of ${n} whole)` : '';
  return `WOUND: ${who(world, e.shipId)} ${e.kind}${gun} ${e.stage === 'mended' ? 'MENDED' : `by ${who(world, e.byShipId)}`}`;
}

/** What this chapter takes from the book. */
type Book = Pick<
  ArenaLog,
  'add' | 'boardings' | 'lines' | 'tally' | 'watch' | 'warn' | 'addFight' | 'warnings' | 'trade'
>;

/** AU2-12: shots, wounds, rams, sinkings, and what the bots decide in a fight. */
export class FightChapter {
  private readonly log: Book;

  constructor(log: Book) {
    this.log = log;
  }

  private finishDecisions = 0;
  private finishAttacks = 0;
  private finishKills = 0;
  private finishGoing = new Map<number, { enemyId: number; since: number }>(); // who went in to finish whom, and when
  private escapes = 0;
  private sieges = 0; // 3s
  private ramDecisions = 0;
  private ramTries = 0;
  private ramHits = 0;
  private rammers = 0;
  private collisions = 0;
  private friendlyHits = 0; // MP-11: balls that hit a ship of the shooter's own team
  private friendlyHull = 0;
  private holdsFire = 0; // MP-11: shots held back because a friend stood on the line of fire
  private throughShots = 0; // MP-11: shots fired through a friend all the same
  private holdLogAt = new Map<number, number>();
  private ammoHits: Record<string, number> = { round: 0, chain: 0, grape: 0 };
  private menLost = 0;
  private parts: Record<string, number> = {}; // BT-1
  private wounds: Record<string, number> = {}; // ST-2: 'fire hit', 'fire mended', 'fire sank' ...
  private raked = { stern: 0, bow: 0, side: 0, men: 0, guns: 0 }; // ST-1: hull hits by where they came in
  private sailsTorn = 0;
  private collisionDamage = 0;
  // M3 step 7b
  private leaves: Record<string, number> = { fear: 0, odds: 0, trader: 0 };
  private jettisons = 0;
  private desperateRams = 0;
  private sternSalvos = 0;
  private bowShots = 0;
  private creditLines = 0; // MP-12: sinkings shared by contribution
  private creditNotLast = 0; // ... of which the biggest share did not go to the last ball's shooter
  private readonly skillWins: Record<string, { wins: number; losses: number }> = {};
  private landHits = 0;
  private escapePoints = 0;
  // M3 step 7d (a battle against bots): balls and hull hits per ship, and the result
  private shots = new Map<number, { balls: number; hits: number; hullLost: number }>();
  sunkShips: string[] = [];

  private mateFire = new Map<number, { at: number; targetId: number }>();

  /** CR-4b3: at whom a companion fires, and why; one line for each target, again after a while. */
  private mateShot(now: number, world: World, shipId: number): void {
    const ship = world.ships.find((s) => s.id === shipId);
    const bot = world.bots.find((b) => b.shipId === shipId);
    if (!ship || !bot) return;
    const last = this.mateFire.get(shipId);
    const targetId = bot.place?.id ?? bot.enemyId; // CR-5a: a target under 0 is no ship
    if (last?.targetId === targetId && now - last.at < MATE_AGAIN_SECONDS) return;
    this.mateFire.set(shipId, { at: now, targetId });
    const mark = bot.place && markOf(world, ship, bot.place.id);
    if (mark) {
      const sent = mateEntry(world, shipId)?.order === 'attack';
      this.log.add(now, `SQUADRON: ${who(world, shipId)} (${temperOf(mateEntry(world, shipId)).toUpperCase()}) FIRES at ${mark.name}, ${Math.round(Math.hypot(mark.x - ship.x, mark.y - ship.y))} m: ${sent ? MATE_WHY.order : 'the captain fires at it'}`);
      return;
    }
    const foe = world.ships.find((s) => s.id === bot.enemyId);
    const why = foe ? mateReason(world, ship, bot, foe, foe) : null;
    const temper = temperOf(mateEntry(world, shipId)).toUpperCase();
    this.log.add(now, `SQUADRON: ${who(world, shipId)} (${temper}) FIRES at ${foe ? `${who(world, foe.id)}, ${Math.round(Math.hypot(foe.x - ship.x, foe.y - ship.y))} m` : 'a ship that is gone'}: ${why ? MATE_WHY[why] : 'the last shots of a fight that is over'}`);
  }

  /** M3 step 7c: count a win or a loss for the skill levels of this ship (ships without skills are left out). */
  private skillTally(ship: ShipState | undefined, what: 'wins' | 'losses'): void {
    if (!ship || ship.seamanship === undefined) return;
    const sea = ship.seamanship < 0.97 ? 'low' : ship.seamanship > 1.08 ? 'high' : 'mid';
    const gun = ship.battleSkill < 4 ? 'low' : ship.battleSkill > 6 ? 'high' : 'mid';
    for (const key of [`sea ${sea}`, `gun ${gun}`]) (this.skillWins[key] ??= { wins: 0, losses: 0 })[what]++;
  }

  /** Shots, wounds, rams, sinkings, and what the bots decide in a fight. */
  tell(e: SimEvent, now: number, world: World): void {
    const arena = world.arena;
    if (e.type === 'hit') {
      const shooter = world.ships.find((x) => x.id === e.byShipId);
      const struck = world.ships.find((x) => x.id === e.shipId);
      if (shooter && struck && allied(world, shooter, struck) && shooter.id !== struck.id) {
        this.friendlyHits++;
        this.friendlyHull += e.hullLost;
        this.log.add(now, `FRIENDLY FIRE: ${who(world, e.byShipId)} hits ${who(world, e.shipId)} (-${Math.round(e.hullLost)} hull)`);
      }
      this.ammoHits[e.ammo] = (this.ammoHits[e.ammo] ?? 0) + 1;
      this.menLost += e.crewLost;
      if (e.zone === 'hull') {
        this.raked[e.rake ?? 'side']++;
        if (e.rake) this.raked.men += e.crewLost;
        if (e.gunLost && e.rake) this.raked.guns++;
        if (e.part && e.ammo === 'round') this.parts[e.part] = (this.parts[e.part] ?? 0) + 1;
      }
      this.sailsTorn += e.sailsLost;
      if (e.zone === 'hull') this.shotsOf(e.byShipId).hits++;
      this.shotsOf(e.shipId).hullLost += e.hullLost;
    }
    if (e.type === 'wound') {
      const key = `${e.kind} ${e.stage}`;
      this.wounds[key] = (this.wounds[key] ?? 0) + 1;
      if (e.stage !== 'sank' && (isHuman(world, e.shipId) || isMate(world, e.shipId))) this.log.add(now, woundLine(e, world)); // FIX-3: the captain and his companion one by one (those of the whole sea would fill the log)
      if (e.stage === 'sank') this.log.add(now, `WOUNDS: ${who(world, e.shipId)} goes down by ${e.kind === 'fire' ? 'fire' : 'a leak'} (made by ${who(world, e.byShipId)})`);
    }
    if (e.type === 'holdFire') {
      if (e.through) this.throughShots++;
      else this.holdsFire++;
      const last = this.holdLogAt.get(e.shipId) ?? -1e9;
      if (e.through || now - last >= 10) {
        this.holdLogAt.set(e.shipId, now);
        this.log.add(now, e.through ? `FIRES THROUGH: ${who(world, e.shipId)} fires with ${who(world, e.friendId)} on the line` : `HOLDS FIRE: ${who(world, e.shipId)} (friend ${who(world, e.friendId)} on the line)`);
      }
    }
    if (e.type === 'gunFired') {
      this.shotsOf(e.shipId).balls += e.balls ?? 1;
      if (isMate(world, e.shipId)) this.mateShot(now, world, e.shipId);
      if (e.side === 'stern') this.sternSalvos++;
      if (e.side === 'bow') this.bowShots++;
    }
    if (e.type === 'landHit') this.landHits++;
    if (e.type === 'targetChosen') {
      // A trader (M3 step 7b) does not hunt: it keeps an eye on the nearest danger.
      const trader = SHIP_CLASSES[world.ships.find((x) => x.id === e.shipId)?.shipClass ?? '']?.trader === true;
      this.log.add(now, `${who(world, e.shipId)} ${trader ? 'keeps an eye on' : 'goes after'} ${who(world, e.targetId)}, ${Math.round(e.distance)} m away`);
    } else if (e.type === 'sunk' && e.byShipId === ABANDONED) {
      // M4e-5b: an empty old hull left by the player (the OLD SHIP line says why); no killer, nobody's win.
    } else if (e.type === 'sunk') {
      const winner = arena?.pilots.find((p) => p.shipId === e.byShipId);
      const by = world.ships.find((s) => s.id === e.byShipId);
      const full = by ? hullOf(world, by.id) : 0;
      const left = by && full > 0 ? ` (the winner has ${Math.round((100 * by.hull) / full)}% of its own hull left)` : '';
      const wins = !arena ? '' : e.byShipId < 0 ? `Nobody's win, ${arena.totalWins} in all` : `Wins: ${winner?.wins ?? 0} for it, ${arena.totalWins} in all`;
      if (!arena) this.sunkShips.push(`${clock(now)} ${who(world, e.shipId)} by ${who(world, e.byShipId)}`);
      // M3 step 7a fix: the killer is often already an offender ('outlaw') when its last ball lands
      // (the port law marks it in the same step), so the attack is remembered from its decision.
      const going = this.finishGoing.get(e.byShipId);
      const finished = world.bots.find((b) => b.shipId === e.byShipId)?.mode === 'finish' || (going !== undefined && going.enemyId === e.shipId && now - going.since <= BOTS.finishSeconds + 5);
      if (finished) this.finishGoing.delete(e.byShipId);
      if (finished) this.finishKills++;
      this.log.add(now, `SUNK: ${who(world, e.shipId)} sunk by ${who(world, e.byShipId)}${left}${finished ? ' (a finishing attack in safe water)' : ''}${e.struck ? ' (LS-4b: she had struck her colours)' : ''}. ${wins}`);
      if (e.struck) this.log.boardings.struckSunk++;
      this.log.lines.push(`            ${this.sinkDetails(world, e)}`);
      const loser = world.ships.find((x) => x.id === e.shipId);
      const pilot = arena?.pilots.find((x) => x.shipId === e.shipId);
      if (loser) {
        const t = this.log.tally(loser.shipClass);
        t.losses++;
        t.lifeSeconds += pilot?.sinceSeconds ?? 0;
        if (e.byShipId < 0) t.shoreDeaths++;
      }
      if (by) this.log.tally(by.shipClass).wins++;
      this.skillTally(by, 'wins');
      this.skillTally(loser, 'losses');
      this.log.watch.endAground(now, e.shipId, false, world);
    } else if (e.type === 'skills') {
      this.log.add(now, `${who(world, e.shipId)} skills: ${skillsText(world.ships.find((sh) => sh.id === e.shipId), world.bots.find((b) => b.shipId === e.shipId))}`);
    } else if (e.type === 'respawn') {
      const land = distanceToLand(e.x, e.y, ISLANDS);
      const skills = skillsText(world.ships.find((sh) => sh.id === e.shipId), world.bots.find((b) => b.shipId === e.shipId));
      this.log.add(now, `${who(world, e.shipId)} ${e.port ? `sails from ${e.port}, a new ship,` : 'is back at sea'} at ${placeText(e.x, e.y)}${skills ? `; ${skills}` : ''}`);
      if (land.distance < SPAWN_LAND_WARN_M) this.log.warn(now, `${who(world, e.shipId)} appeared only ${Math.round(land.distance)} m from land (${land.name})`);
    } else if (e.type === 'offender') {
      const how = e.reason === 'fired' ? 'fired in its safe water' : e.reason === 'outlaw' ? (PORTS[e.port]?.haven ? 'came into the pirate haven with no right to lie there (not a pirate, D86)' : 'came into its safe water under the black flag (a renegade)') : e.reason === 'shot' ? 'shot at a ship in its safe water (a miss counts too)' : 'hit a ship in its safe water';
      this.log.add(now, `PORT LAW: ${who(world, e.shipId)} ${how}: an offender of ${portName(e.port)}, the shore guns open fire`);
    } else if (e.type === 'pardoned') this.log.add(now, `PORT LAW: ${who(world, e.shipId)} is pardoned by ${portName(e.port)}`);
    else if (e.type === 'escaped') {
      this.escapes++;
      const ship = world.ships.find((x) => x.id === e.shipId);
      if (ship) this.log.tally(ship.shipClass).escapes++;
      this.escapePoints += e.points ?? 0.5;
      this.log.add(now, `ESCAPED: ${who(world, e.shipId)} got away from ${who(world, e.byShipId)} ${e.how === 'port' ? 'into safe water' : 'out of reach'} (+${e.points ?? 0.5} of a win)${ship ? ` [${conditionText(ship)}]` : ''}`);
    } else if (e.type === 'battleReport') {
      this.log.addFight(world, now, e.report);
    } else if (e.type === 'credit') {
      // MP-12: who gets the winning points of this sinking (the biggest share first; a bot or a person alike)
      this.creditLines++;
      const parts = e.shares.slice(0, 4).map((sh) => `${who(world, sh.id)} ${Math.round(sh.share * 100)}%`);
      const top = e.shares[0];
      const last = world.events.find((x) => x.type === 'sunk' && x.shipId === e.shipId);
      if (top && last && last.type === 'sunk' && last.byShipId !== top.id) this.creditNotLast++;
      this.log.add(now, `CREDIT: ${who(world, e.shipId)}: ${parts.join(', ')}${e.shares.length > 4 ? ', ...' : ''}`);
    } else if (e.type === 'peace') this.log.add(now, `PEACE after ${e.totalWins} wins: nobody attacks any more; hurt ships sail to port`);
    else if (e.type === 'boatsCalled') this.log.add(now, `BOATS: ${who(world, e.shipId)} calls them after ${e.seconds} s aground`);
    else if (e.type === 'towedFree') this.log.add(now, `TOWED FREE: ${who(world, e.shipId)} was aground ${e.seconds} s at ${placeText(e.x, e.y)}: the boats tow her to ${placeText(e.toX, e.toY)}`);
    else if (e.type === 'botUnstick') {
      const ship = world.ships.find((x) => x.id === e.shipId);
      if (ship) this.log.tally(ship.shipClass).unsticks++;
      const mode = world.bots.find((b) => b.shipId === e.shipId)?.mode ?? '?';
      this.log.add(now, `${who(world, e.shipId)} made no way for ${BOTS.stuckCheckSeconds} s (mode ${mode}${ship?.aground ? ', aground' : ''}): works free heading ${Math.round(headingRadToBearingDeg(e.headingRad))}\u00b0 at ${placeText(e.x, e.y)}`);
    } else if (e.type === 'finishDecision') {
      this.finishDecisions++;
      if (e.go) {
        this.finishAttacks++;
        this.finishGoing.set(e.shipId, { enemyId: e.enemyId, since: now });
      }
      const why = e.canFinish ? `can sink it (expects ${Math.round(e.expected)} damage, it has ${Math.round(e.enemyHull)} hull)` : `cannot sink it (expects ${Math.round(e.expected)}, it has ${Math.round(e.enemyHull)})`;
      this.log.add(now, `FINISH? ${who(world, e.shipId)} vs ${who(world, e.enemyId)} in safe water: ${why} -> ${e.go ? (e.canFinish ? 'GOES IN' : 'GOES IN anyway (reckless)') : 'waits outside'}`);
    } else if (e.type === 'ramDecision') {
      this.ramDecisions++;
      if (e.go) this.ramTries++;
      if (e.desperate) this.desperateRams++;
      this.log.add(now, e.desperate ? `RAM! ${who(world, e.shipId)} cannot get away from ${who(world, e.enemyId)} (${Math.round(e.distance)} m): turns and rams in despair` : `RAM? ${who(world, e.shipId)} vs ${who(world, e.enemyId)} at ${Math.round(e.distance)} m -> ${e.go ? 'RAMS' : 'keeps firing'}`);
    } else if (e.type === 'rammerLearned') {
      this.rammers++;
      this.log.add(now, `${who(world, e.shipId)} rammed ${who(world, e.enemyId)} on purpose: it is a RAMMER now (chain, grape, ram)`);
    } else if (e.type === 'botLeaves') {
      this.leaves[e.reason] = (this.leaves[e.reason] ?? 0) + 1;
      const why = e.reason === 'fear' ? `its crew is afraid (fear ${e.fear.toFixed(2)})` : e.reason === 'odds' ? `the odds are poor (${e.odds.toFixed(2)})` : `a trader does not fight (odds ${e.odds.toFixed(2)})`;
      const ship = world.ships.find((x) => x.id === e.shipId);
      this.log.add(now, `LEAVES: ${who(world, e.shipId)} turns away from ${who(world, e.enemyId)}: ${why}${ship ? ` [${conditionText(ship)}]` : ''}`);
    } else if (e.type === 'manoeuvre') {
      this.log.add(now, `HELM: ${who(world, e.shipId)}: ${e.what === 'start' ? 'takes the order' : 'ends'} ${e.order.toUpperCase()} against ${who(world, e.targetId)}${e.what === 'start' ? '' : ` (${e.what})`}`);
    } else if (e.type === 'helm') {
      const what = e.what === 'land' ? `LAND AHEAD: ${e.island ?? 'land'} on the way, the helmsman goes round` : e.what === 'enemy' ? 'ENEMY IN SIGHT: the autopilot keeps the route, sails 25% slower' : e.what === 'aground' ? 'AGROUND AGAIN: the helmsman gives up, the autopilot is off' : e.what !== 'noWay' ? helmOrderWords(e.what, e.kind, e.targetId ? who(world, e.targetId) : e.island) : 'NO WAY ROUND: the helmsman finds no way to the next point, the autopilot is off';
      this.log.add(now, `HELM: ${who(world, e.shipId)}: ${what}`);
    } else if (e.type === 'jettison') {
      this.jettisons++;
      this.log.add(now, `${who(world, e.shipId)} throws cargo over the side (${Math.round(e.cargo * 100)}% of the hold, ${Math.round(e.left * 100)}% left) to run faster`);
    } else if (e.type === 'siegeEnded') {
      this.sieges++;
      this.log.add(now, `SIEGE: ${who(world, e.shipId)} gives up waiting for ${who(world, e.enemyId)} outside the port`);
    } else if (e.type === 'pirateTurn') {
      this.log.add(now, e.renegade
        ? `RENEGADE: ${who(world, e.shipId)} (${e.was}) ${e.reason === 'law' ? 'broke a port\'s law' : 'rams more than anybody'}: black flag up, it hunts anyone now`
        : `PIRATE (hidden): ${who(world, e.shipId)} sank nobody for 10 minutes and turns pirate under a false ${e.falseFlag} flag`);
    } else if (e.type === 'collision' && (e.damageA > 0 || e.damageB > 0)) {
      this.collisions++;
      this.collisionDamage += e.damageA + e.damageB;
      if (world.bots.some((b) => b.mode === 'ram' && (b.shipId === e.shipA || b.shipId === e.shipB))) this.ramHits++;
      this.log.add(now, `collision: ${who(world, e.shipA)} (-${Math.round(e.damageA)}) and ${who(world, e.shipB)} (-${Math.round(e.damageB)})`);
    }
  }

  /** What a sinking looked like: where, how the loser was sailing, how far the killer was. */
  private sinkDetails(world: World, e: Extract<SimEvent, { type: 'sunk' }>): string {
    const loser = world.ships.find((s) => s.id === e.shipId);
    const killer = world.ships.find((s) => s.id === e.byShipId);
    const bot = world.bots.find((b) => b.shipId === e.shipId);
    const parts = [`at ${placeText(e.x, e.y)}`];
    if (loser) {
      const twa = Math.round(twaDeg(loser.headingRad, world.wind.fromRad));
      const lParams = SHIP_CLASSES[loser.shipClass];
      const lPerson = loser.id !== youShipId ? world.captains?.find((c) => c.shipId === loser.id)?.name : undefined;
      parts.push(`loser: ${bot?.mode ?? (lPerson ? `captain ${lPerson}` : 'player')}, speed ${(e.speedBefore ?? loser.speed).toFixed(1)} m/s, sails set ${Math.round((e.sailLevelBefore ?? loser.sailLevel) * 100)}%, sails left ${Math.round(sailShare(loser) * 100)}%, crew ${crewOf(loser)}, ammo ${loadableAmmo(loser)}${lParams ? `, speed left ${Math.round(damageSpeedFactor(loser, lParams) * 100)}%` : ''}, wind angle ${twa}\u00b0${loser.aground ? ', AGROUND' : ''}${loser.offender ? ', offender' : ''}`);
    }
    if (killer && loser) {
      const kBot = world.bots.find((b) => b.shipId === killer.id);
      const full = SHIP_CLASSES[killer.shipClass]?.hullPoints ?? 1;
      const kPerson = killer.id !== youShipId ? world.captains?.find((c) => c.shipId === killer.id)?.name : undefined; // LAN: another person
      parts.push(`killer: ${kBot?.mode ?? (kPerson ? `captain ${kPerson}` : 'player')}, ${Math.round(Math.hypot(killer.x - loser.x, killer.y - loser.y))} m away, hull ${Math.round((100 * killer.hull) / full)}%, ${killer.speed.toFixed(1)} m/s`);
    }
    return parts.join('; ');
  }

  /** Credit, friendly fire, collisions. */
  sumHits(): string[] {
    const out: string[] = [];
    out.push(`   credit by contribution: ${this.creditLines} sinkings shared; the biggest share went to someone other than the last ball's shooter in ${this.creditNotLast}`);
    out.push(`   friendly fire: ${this.friendlyHits} hits on a friend (${Math.round(this.friendlyHull)} hull points); shots held back ${this.holdsFire}, fired through a friend ${this.throughShots}`);
    out.push(`   collisions ${this.collisions} (hull points lost ${Math.round(this.collisionDamage)}), warnings ${this.log.warnings}`);
    return out;
  }

  /** Rams, finishing attacks, skills, spirit. */
  sumSpirit(): string[] {
    const out: string[] = [];
    out.push(`   rams: tried ${this.ramTries} of ${this.ramDecisions} chances, ${this.ramHits} collisions while ramming, ${this.rammers} bots became rammers`);
    out.push(`   finishing attacks in safe water: ${this.finishAttacks} of ${this.finishDecisions} chances, ${this.finishKills} sank their enemy; waits for a berth: ${this.log.trade.berthWaits}; sieges given up: ${this.sieges}`);
    const levels = ['low', 'mid', 'high'].map((lv) => {
      const sea = this.skillWins[`sea ${lv}`] ?? { wins: 0, losses: 0 };
      const gun = this.skillWins[`gun ${lv}`] ?? { wins: 0, losses: 0 };
      return `${lv} sea ${sea.wins}/${sea.losses} gun ${gun.wins}/${gun.losses}`;
    });
    out.push(`   skills (wins/losses): ${levels.join('; ')}  (sea low < 0.97 < mid < 1.08 < high; gun low < 4 < mid < 6 < high)`);
    out.push(`   spirit: left a fight ${this.leaves['fear'] ?? 0}x from fear, ${this.leaves['odds'] ?? 0}x on poor odds, traders ran ${this.leaves['trader'] ?? 0}x; desperate rams ${this.desperateRams}; cargo thrown over the side ${this.jettisons}x; stern salvos ${this.sternSalvos}; bow chaser shots ${this.bowShots}; balls stopped by the land ${this.landHits}; escape points ${this.escapePoints.toFixed(2)}`);
    return out;
  }

  shotsOf(shipId: number): { balls: number; hits: number; hullLost: number } {
    let s = this.shots.get(shipId);
    if (!s) {
      s = { balls: 0, hits: 0, hullLost: 0 };
      this.shots.set(shipId, s);
    }
    return s;
  }

  /** What the shots did (LAN-3: a captain's log has it too, not only the arena's). */
  fightSummary(): string[] {
    const out: string[] = [];
    out.push(`   hits by ammunition: round ${this.ammoHits.round}, chain ${this.ammoHits.chain}, grape ${this.ammoHits.grape}; men lost ${Math.round(this.menLost)}, sail points torn ${Math.round(this.sailsTorn)}`);
    out.push(`   wounds: ${(['fire', 'leak', 'rudder', 'mast', 'jib', 'gun'] as const).map((k) => `${k} ${this.wounds[`${k} hit`] ?? 0} (mended ${this.wounds[`${k} mended`] ?? 0}${this.wounds[`${k} sank`] ? `, sank ${this.wounds[`${k} sank`]}` : ''})`).join(', ')}`);
    out.push(`   raking fire: hull hits into the stern ${this.raked.stern}, into the bow ${this.raked.bow}, into a side ${this.raked.side}; men lost to raking ${this.raked.men}, guns lost to raking ${this.raked.guns}`);
    out.push(`   round shot by the part she hit (BT-1): ${(['waterline', 'port', 'starboard', 'bow', 'stern'] as const).map((k) => `${k} ${this.parts[k] ?? 0}`).join(', ')}`);
    return out;
  }
}
