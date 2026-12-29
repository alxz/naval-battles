import { PORTS } from '../../sim/port';
import type { SimEvent, World } from '../../sim/types';
import { who, captorNote, medianRatio } from './words';
import type { ArenaLog } from '../arenaLog';

/** What this chapter takes from the book. */
type Book = Pick<
  ArenaLog,
  'tally' | 'add'
>;

/** AU2-12: boardings, plunder, prizes, survivors. */
export class BoardingChapter {
  private readonly log: Book;

  constructor(log: Book) {
    this.log = log;
  }

  struckSunk = 0; // LS-4b: ships sunk after they had struck
  private strikes = 0; // M4-1: ships that struck their colours
  private rehoists = 0;
  private boardings = 0; // M4-2
  private captures = 0;
  private repelled = 0;
  private contested = 0; // M4e-2: grapples of a ship that had not struck
  private contestedCaptures = 0;
  private contestedRatios: number[] = []; // audit 5 Dec: attacker men / defender men of each contested grapple
  private parted = 0;
  private ransoms = 0;
  private ransomGold = 0;
  private waves = 0;
  private plunderGold = 0;
  private joinedMen = 0;
  private prizeChoices: Record<string, number> = {}; // M4-3
  private prizesSold = 0;
  private prizeGold = 0;
  private prizesLost = 0;
  private retaken = 0;
  private lifeboats = 0; // M4-5
  private rescued = 0;

  /** Boarding, plunder, prizes, survivors. */
  tell(e: SimEvent, now: number, world: World): void {
    if (e.type === 'struck') {
      this.strikes++;
      const ship = world.ships.find((x) => x.id === e.shipId);
      if (ship) this.log.tally(ship.shipClass).strikes++;
      if (ship && e.reason === 'boarded') this.log.tally(ship.shipClass).strikesInBoarding++;
      const why = e.reason === 'hopeless' ? 'a hopeless chase under the black flag' : e.reason === 'boarded' ? 'boarded' : `men lost, chance ${Math.round(e.chance * 100)}%`;
      this.log.add(now, `STRUCK: ${who(world, e.shipId)} strikes its colours to ${who(world, e.byShipId)} (${why}; crew ${Math.round(e.crewShare * 100)}%, hull ${Math.round(e.hullShare * 100)}%)${captorNote(world, e.byShipId)}`);
    } else if (e.type === 'boarding') {
      this.boardings++;
      if (!e.struck) {
        this.contested++;
        this.contestedRatios.push(e.attackers / Math.max(1, e.defenders));
      }
      this.log.add(now, `BOARDS: ${who(world, e.shipId)} grapples ${who(world, e.targetId)}${e.struck ? ' (struck: taken without a fight)' : ''} (${e.attackers} men against ${e.defenders})`);
    } else if (e.type === 'boardWave') {
      this.waves++;
      this.log.add(now, `WAVE ${e.wave}: ${who(world, e.shipId)} against ${who(world, e.targetId)}: lost ${e.lostAttackers} / ${e.lostDefenders} men, ropes cut ${e.ropesCut}, ${e.ropesLeft} hold${e.report ? `; styles ${e.report.styleA} / ${e.report.styleD}${e.report.styleWinner ? ` (${e.report.styleWinner} edge)` : ''}, ${e.report.crossed} crossed${e.report.decks ? ', decks reached' : ''}${e.report.broke ? ', a line broke' : ''}${e.report.officerA ? ', the boarders lost an officer' : ''}${e.report.officerD ? ', the defenders lost an officer' : ''}` : ''}`);
    } else if (e.type === 'parted') {
      this.parted++;
      this.log.add(now, `PARTED: every rope of ${who(world, e.shipId)} was cut by ${who(world, e.targetId)} after ${e.waves} waves`);
    } else if (e.type === 'ransom') {
      this.ransoms++;
      this.ransomGold += e.gold;
      this.log.add(now, `RANSOM: ${who(world, e.targetId)} pays ${who(world, e.shipId)} ${e.gold} gold after ${e.waves} waves`);
    } else if (e.type === 'repelled') {
      this.repelled++;
      this.log.add(now, `REPELLED: ${who(world, e.shipId)} is thrown back from ${who(world, e.targetId)} after ${e.rounds} rounds (lost ${e.lostAttackers} men, killed ${e.lostDefenders})`);
    } else if (e.type === 'captured') {
      this.captures++;
      if (e.rounds > 0) this.contestedCaptures++;
      this.plunderGold += e.gold;
      this.joinedMen += e.joined;
      const w = world.ships.find((x) => x.id === e.byShipId);
      const v = world.ships.find((x) => x.id === e.shipId);
      if (w) this.log.tally(w.shipClass).captures++;
      if (v) this.log.tally(v.shipClass).captured++;
      this.log.add(now, `CAPTURED: ${who(world, e.shipId)} taken by ${who(world, e.byShipId)} (${e.rounds} rounds, lost ${e.lostAttackers} / ${e.lostDefenders} men; plunder ${e.gold} gold, ${e.cargoT} t cargo; ${e.joined} men join)${e.retaken ? ' RETAKEN from a prize crew' : ''}`);
      if (e.retaken) this.retaken++;
    } else if (e.type === 'prizeAsk') {
      this.log.add(now, `PLUNDER WINDOW: ${who(world, e.byShipId)} decides about ${who(world, e.shipId)} (take / prize / sink / release)`);
    } else if (e.type === 'yielded') {
      this.log.add(now, `STRIKES: ${who(world, e.shipId)} strikes to ${who(world, e.byShipId)} after ${e.waves} waves of boarding`);
    } else if (e.type === 'netTimeout') {
      const what = e.what === 'plan' ? 'no wave plan in time: this wave is AUTO' : e.what === 'answer' ? 'no answer to the ransom in time: REFUSED' : 'no prize decision in time: the bot rule decides';
      this.log.add(now, `TIME UP (LAN): ${who(world, e.shipId)} vs ${who(world, e.otherId)}: ${what}`);
    } else if (e.type === 'parleyRefused') {
      this.log.add(now, `RANSOM REFUSED: ${who(world, e.shipId)} refuses ${Math.round(e.share * 100)}% (${e.from === 'attacker' ? 'asked by' : 'offered by'} ${who(world, e.targetId)})`);
    } else if (e.type === 'boardCry') {
      this.log.add(now, `CRY (wave ${e.wave}): the captain of ${who(world, e.shipId)} shouts "${e.text}" (${e.style.toUpperCase()}) at ${who(world, e.targetId)}`);
    } else if (e.type === 'parleyCounter') {
      this.log.add(now, `RANSOM: ${who(world, e.shipId)} wants ${Math.round(e.share * 100)}% (${e.gold} gold) from ${who(world, e.targetId)}, not less`);
    } else if (e.type === 'withdrew') {
      this.log.add(now, `WITHDRAWS: ${who(world, e.shipId)} casts off from ${who(world, e.targetId)} after ${e.waves} waves`);
    } else if (e.type === 'lifeboatLost') {
      this.log.add(now, `LIFEBOAT LOST: nobody took the ${e.men} men of ${who(world, e.shipId)} in time`);
    } else if (e.type === 'lifeboat') {
      this.lifeboats++;
      this.log.add(now, `LIFEBOAT: ${e.men} men of ${who(world, e.shipId)} row away`);
    } else if (e.type === 'rescued') {
      this.rescued += e.men;
      this.log.add(now, `RESCUED: ${who(world, e.byShipId)} takes ${e.men} men of ${who(world, e.shipId)} aboard`);
    } else if (e.type === 'oldShipSold') {
      this.log.add(now, `OLD SHIP SOLD: ${who(world, e.byShipId)} sold the old ${e.shipClass} for ${e.gold} gold (took the prize as its ship)`);
    } else if (e.type === 'oldShipSent') {
      this.log.add(now, `OLD SHIP: ${who(world, e.byShipId)} sends its old ${e.shipClass} to port as a prize (${e.men} men, ~${e.gold} gold when sold): ${who(world, e.shipId)}`);
    } else if (e.type === 'oldShipScuttled') {
      this.log.add(now, `OLD SHIP: ${who(world, e.byShipId)} scuttles its old ${e.shipClass} (too few men to sail her to port)`);
    } else if (e.type === 'prizeChoice') {
      this.prizeChoices[e.choice] = (this.prizeChoices[e.choice] ?? 0) + 1;
      const what = e.choice === 'prize' ? `sends it as a prize to port (${e.prizeCrew} men)` : e.choice === 'sink' ? 'scuttles it' : e.choice === 'release' ? 'lets it go' : e.choice === 'keep' ? `keeps her as a companion (${e.prizeCrew} men)` : 'moves to it';
      this.log.add(now, `PRIZE: ${who(world, e.byShipId)} ${what}: ${who(world, e.shipId)}`);
    } else if (e.type === 'salvage') {
      this.log.add(now, `SALVAGE: ${who(world, e.byShipId)} sinks the beaten ${who(world, e.shipId)} and salvages ${e.gold} gold and ${e.men} men`);
    } else if (e.type === 'auction') {
      this.log.add(now, `AUCTION: ${who(world, e.shipId)} (prize of ${who(world, e.byShipId)}) is on the block at ${PORTS[e.port]?.name ?? 'a port'}`);
    } else if (e.type === 'prizeSold') {
      this.prizesSold++;
      this.prizeGold += e.gold;
      this.log.add(now, `PRIZE SOLD: ${who(world, e.shipId)} reached ${PORTS[e.port]?.name ?? 'a port'}: ${e.gold} gold to ${who(world, e.byShipId)}${e.bounty ? ` (bounty ${e.bounty})` : ''}${e.crown ? ` (${e.crown} to the Crown)` : ''}`);
    } else if (e.type === 'prizeLost') {
      this.prizesLost++;
      this.log.add(now, `PRIZE LOST: ${who(world, e.shipId)} did not reach a port in time`);
    } else if (e.type === 'rehoisted') {
      this.rehoists++;
      this.log.add(now, `REHOISTS: ${who(world, e.shipId)} hoists its colours again (${who(world, e.byShipId)} did not come to take it)`);
    }
  }

  /** Surrenders, boardings, lifeboats. */
  sumBoardings(): string[] {
    const out: string[] = [];
    out.push(`   surrender: ${this.strikes} ships struck their colours, ${this.rehoists} hoisted them again, ${this.struckSunk} sunk after striking (LS-4b)`); // M4-1
    out.push(`   boarding: ${this.boardings} grapples, ${this.captures} captures, ${this.repelled} repelled; plunder ${this.plunderGold} gold, ${Math.round(this.joinedMen)} men joined`); // M4-2
    const c = Math.max(1, this.contested);
    const pc = (n: number): string => `${Math.round((100 * n) / c)}%`;
    out.push(`   boarding waves (M4e-2): ${this.contested} contested grapples, ${this.waves} waves: captured ${this.contestedCaptures} = ${pc(this.contestedCaptures)}, repelled ${this.repelled} = ${pc(this.repelled)}, parted ${this.parted} = ${pc(this.parted)}, ransom ${this.ransoms} = ${pc(this.ransoms)} (${this.ransomGold} gold); bots grapple at a median of ${medianRatio(this.contestedRatios)} : 1 (the odds by strength are in sim/boardingCalibration.test.ts)`);
    out.push(`   lifeboats: ${this.lifeboats} launched, ${this.rescued} men taken aboard`); // M4-5
    return out;
  }

  /** What became of the prizes. */
  sumPrizes(): string[] {
    const out: string[] = [];
    out.push(`   prizes: sent ${this.prizeChoices['prize'] ?? 0}, scuttled ${this.prizeChoices['sink'] ?? 0}, released ${this.prizeChoices['release'] ?? 0}; sold ${this.prizesSold} (${this.prizeGold} gold), lost ${this.prizesLost}, retaken ${this.retaken}`); // M4-3
    return out;
  }
}
