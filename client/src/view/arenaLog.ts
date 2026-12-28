// The auto-bot arena log (M3 step 2): plain lines a person can read, kept to a fixed size.
// Pure: no Phaser and no browser here; the scene stores it and offers it as a download.

import { STEPS_PER_MINUTE, STEP_SECONDS, onTheSecond, worldSeconds } from '../sim/time';
import { isPirate } from '../sim/nation';
import { ABOUT, creditLine } from './about';
import { PORTS } from '../sim/port';
import { PortStats } from './portStats';
import { VERSION } from './version';
import { fightJson, fightText } from './battleReport';
import type { BattleReport, SimEvent, World } from '../sim/types';
import { SightChapter } from './log/SightChapter';
import { VillageChapter } from './log/VillageChapter';
import { SeaChapter } from './log/SeaChapter';
import { BoardingChapter } from './log/BoardingChapter';
import { TradeChapter } from './log/TradeChapter';
import { WatchChapter } from './log/WatchChapter';
import { FightChapter } from './log/FightChapter';
import { clock, who, cap, calledShip, standings, conditionText } from './log/words';

export { BATTLE_PLAYER_ID, setLogYou, medianRatio, SIGHT_LEVEL_WORDS, sightedLine, lostSightLine, clock, portName, fingerprint, placeText, headerLines, calledShip, who, standings } from './log/words';

/** Keep at most this many lines (about 1 MB; M4b step 4: the sight lines add about 1,000 an hour); the oldest go first. */
export const LOG_MAX_LINES = 12000;
export const LOG_MAX_FIGHTS = 150; // the last so many reports
/** A table of the scores every this many game seconds. */
export const STANDINGS_EVERY_SECONDS = 120;

export class ArenaLog {
  // AU2-12: the chapters of the log. Each hears every event (`tell`), writes its lines with `add`, and keeps its own counts for the summary.
  readonly sight = new SightChapter(this); // who saw whom
  readonly villages = new VillageChapter(this); // the villages.
  readonly sea = new SeaChapter(this); // finds, weather, legends.
  readonly boardings = new BoardingChapter(this); // boardings and prizes.
  readonly trade = new TradeChapter(this); // ports, voyages, caravans.
  readonly watch = new WatchChapter(this); // what is looked at once a second.
  readonly fighting = new FightChapter(this); // shots and sinkings.
  lines: string[] = [];
  private nextStandings = STANDINGS_EVERY_SECONDS;
  private dropped = 0;
  private readonly max: number;
  private fights: string[] = []; // LOG-1: a report for every storm and boarding, in words and as JSON
  private fightNo = 0;
  private readonly maxFights: number;

  // What the log keeps count of, for the summary at the end (not stored between visits).
  private classes = new Map<string, ClassTally>();
  private census: { min: number; pirates: number; renegades: number; all: number }[] = []; // LS-5b: the pirate census (your question 18 Dec: are there fewer pirates?)
  warnings = 0;
  // 3r: who is in a port's safe water now, and the visits and crowding per port (index = PORTS index).
  readonly portStats = new PortStats(PORTS.length); // 3t

  constructor(max = LOG_MAX_LINES, maxFights = LOG_MAX_FIGHTS) {
    this.max = max;
    this.maxFights = maxFights;
  }

  tally(shipClass: string): ClassTally {
    let t = this.classes.get(shipClass);
    if (!t) {
      t = { ships: 0, wins: 0, escapes: 0, strikes: 0, strikesInBoarding: 0, captures: 0, captured: 0, losses: 0, lifeSeconds: 0, shoreDeaths: 0, agroundCount: 0, agroundRepeats: 0, agroundSeconds: 0, stuck: 0, unsticks: 0 };
      this.classes.set(shipClass, t);
    }
    return t;
  }

  /** A line that needs a person's eyes: it is counted and shown in the summary. */
  warn(seconds: number, text: string): void {
    this.warnings++;
    this.add(seconds, `WARNING: ${text}`);
  }

  add(seconds: number, text: string): void {
    this.lines.push(`${clock(seconds).padStart(8)}  ${text}`);
    const over = this.lines.length - this.max;
    if (over > 0) {
      this.lines.splice(0, over);
      this.dropped += over;
    }
  }

  get size(): number {
    return this.lines.length;
  }

  /** M4f-2: the lines, for the session save; and putting them back after the page loaded again (the summary counters start again). */
  exportLines(): string[] {
    return [...this.lines];
  }

  importLines(lines: readonly string[], fights: readonly string[] = []): void {
    this.lines = [...lines];
    this.fights = [...fights];
    this.fightNo = Math.max(0, ...this.fights.map((f) => Number(/^FIGHT (\d+)/.exec(f)?.[1] ?? 0)));
  }

  exportFights(): string[] {
    return [...this.fights];
  }

  /** LOG-1: a fight is over: its report is kept apart from the lines and stands at the end of the file. */
  addFight(world: World, now: number, r: BattleReport): void {
    const no = ++this.fightNo;
    const names = { att: who(world, r.attId), def: r.defId !== undefined ? who(world, r.defId) : (r.village?.name ?? '') };
    this.fights.push(`${fightText(r, no, names)}\n${fightJson(r, no, names, VERSION)}`);
    if (this.fights.length > this.maxFights) this.fights.splice(0, this.fights.length - this.maxFights);
    this.add(now, `FIGHT ${no}: ${r.village?.name ?? names.def} by ${names.att}: ${r.end} (the report is at the end of this file)`);
  }

  /** LS-5b: how many ships sail under the black flag now (pirates by flag, renegades by a bot flag), out of all that float. */
  private censusPirates(world: World, now: number): void {
    const afloat = world.ships.filter((x) => !x.sunk && !x.prizeOf);
    const pirates = afloat.filter((x) => isPirate(x)).length;
    const renegades = afloat.filter((x) => !isPirate(x) && world.bots.some((b) => b.shipId === x.id && b.renegade)).length;
    this.census.push({ min: Math.round(world.tick / STEPS_PER_MINUTE), pirates, renegades, all: afloat.length });
    this.add(now, `CENSUS: ${pirates} pirates and ${renegades} renegades of ${afloat.length} ships afloat`);
  }

  /** Read what happened in this frame's events and write the lines worth keeping. */
  record(world: World, events: readonly SimEvent[]): void {
    this.portStats.record(events, world.ships);
    // GN-2d: fights at sea for the town gazettes
    for (const e of events) {
      if (e.type === 'sunk') this.portStats.addNews(`${cap(calledShip(world, e.shipId))} went down${e.byShipId >= 0 && e.byShipId !== e.shipId ? `, sunk by ${calledShip(world, e.byShipId)}` : ''}.`);
      else if (e.type === 'captured' && !e.retaken) this.portStats.addNews(`${cap(calledShip(world, e.shipId))} was taken by boarding by ${calledShip(world, e.byShipId)}.`);
    }
    const now = world.tick * STEP_SECONDS;
    const arena = world.arena;
    if (world.told) return this.recordNews(world, events, now); // NET-1: a LAN page: only what its captain saw and heard
    if (world.tick % 10 === 0) this.sight.sample(world);
    if (onTheSecond(world)) {
      this.trade.watchGuards(world);
      this.trade.sampleCaravans(world, now);
    }
    if (world.tick % 18000 === 0 && world.tick > 0) this.censusPirates(world, now); // LS-5b: every 10 minutes
    this.recordNews(world, events, now);
    this.watch.watch(world, now);
    if (arena && now >= this.nextStandings) {
      this.nextStandings += STANDINGS_EVERY_SECONDS;
      this.add(now, `standings (wins so far: ${arena.totalWins}):`);
      for (const row of standings(arena, world)) this.lines.push(row);
    }
  }

  private recordNews(world: World, events: readonly SimEvent[], now: number): void {
    for (const e of events) {
      this.trade.tell(e, now, world);
      this.fighting.tell(e, now, world);
      this.villages.tell(e, now, world);
      this.sight.tell(e, now, world);
      this.boardings.tell(e, now, world);
      this.sea.tell(e, now, world);
    }
  }

  /** Bot modes: a line when they change (M4b 5c: all of them, so that a bot that circles can be explained). */
  modeChanged(world: World, shipId: number, mode: string): void {
    const now = world.tick * STEP_SECONDS;
    const ship = world.ships.find((s) => s.id === shipId);
    const state = ship ? ` [${conditionText(ship)}]` : '';
    if (mode === 'flee') this.add(now, `${who(world, shipId)} flees${state}`);
    else if (mode === 'finish') this.add(now, `${who(world, shipId)} goes into safe water to finish its enemy${state}`);
    else if (mode === 'ram') this.add(now, `${who(world, shipId)} turns to ram its enemy${state}`);
    else if (mode === 'port') this.add(now, `${who(world, shipId)} sails to port for repairs${state}`);
    else if (mode === 'outlaw') this.add(now, `${who(world, shipId)} runs from the shore guns${state}`);
    else this.add(now, `${who(world, shipId)} MODE ${mode}${state}`); // M4b 5c: every other change (chase, engage, idle, trade, repair), to find out why a bot circles
  }

  /** Wins, losses, life and trouble per ship class: the table for balancing the classes. */
  classSummary(world: World): string[] {
    const arena = world.arena;
    // Count the ships of each class and add the balls and hits of their pilots.
    const rows = new Map<string, { ships: number; balls: number; hits: number }>();
    for (const ship of world.ships) {
      const r = rows.get(ship.shipClass) ?? { ships: 0, balls: 0, hits: 0 };
      r.ships++;
      const pilot = arena?.pilots.find((p) => p.shipId === ship.id);
      r.balls += pilot?.balls ?? 0;
      r.hits += pilot?.hullHits ?? 0;
      rows.set(ship.shipClass, r);
    }
    const out = ['by class (all lives, since the log began):'];
    for (const [kind, r] of rows) {
      const t = this.tally(kind);
      const life = t.losses > 0 ? `${Math.round(t.lifeSeconds / t.losses)} s` : '-';
      out.push(
        `   ${kind.padEnd(12)} ships ${r.ships}  wins ${String(t.wins).padStart(3)}  escapes ${String(t.escapes).padStart(3)}  struck ${String(t.strikes).padStart(3)}  took ${String(t.captures).padStart(3)}  taken ${String(t.captured).padStart(3)}  losses ${String(t.losses).padStart(3)}  mean life ${life.padStart(6)}  balls ${String(r.balls).padStart(4)}  hits/ball ${r.balls > 0 ? (r.hits / r.balls).toFixed(2) : '-'}  shore deaths ${t.shoreDeaths}  aground ${t.agroundCount}x (${t.agroundCount - t.agroundRepeats} separate) ${Math.round(t.agroundSeconds)} s  stuck ${t.stuck}  worked free ${t.unsticks}x`,
      );
    }
    // M4-7: how often a lost fight (the ship was sunk or taken) went through a surrender: traders aim at 40-60%, warships at 10-25%.
    for (const [kind] of rows) {
      const t = this.tally(kind);
      const lost = t.losses + t.captured;
      const atSea = t.strikes - t.strikesInBoarding;
      const pct = (n: number): number => (lost > 0 ? Math.round((100 * n) / lost) : 0);
      out.push(`   lost fights ${kind.padEnd(12)} ${String(lost).padStart(3)} (sunk ${t.losses}, taken ${t.captured}); struck at sea ${String(atSea).padStart(3)} = ${pct(atSea)}%, in a boarding ${t.strikesInBoarding} = ${pct(t.strikesInBoarding)}%`);
    }
    out.push(...this.fighting.fightSummary());
    out.push(...this.villages.villageSummary(), ...this.villages.tollSummary(world), ...this.trade.moneySummary(world));
    out.push(...this.fighting.sumHits());
    if (this.census.length > 0) out.push(`   pirate census (LS-5b, every 10 min: pirates+renegades / ships): ${this.census.map((c) => `${c.min}m ${c.pirates}+${c.renegades}/${c.all}`).join(', ')}`);
    out.push(...this.boardings.sumBoardings());
    out.push(...this.sea.sumSea());
    out.push(...this.boardings.sumPrizes());
    out.push(...this.fighting.sumSpirit());
    out.push(...this.watch.sumPorts());
    out.push(...this.trade.sumTrade(world));
    out.push(...this.sight.sumSight());
    return out;
  }

  /** The whole log as one text file: a header, the lines, and the scores now. */
  text(world: World, startedAt: string): string {
    const arena = world.arena;
    const head = [
      arena ? `${ABOUT.title} — auto-bot arena log` : `${ABOUT.title} — battle log (you against bots)`,
      creditLine(),
      `started ${startedAt}, game time now ${clock(worldSeconds(world))}`,
      this.dropped > 0 ? `(the oldest ${this.dropped} lines were dropped: the log keeps the last ${this.max})` : '',
      '',
    ].filter((l, i) => l !== '' || i === 4);
    const tail = arena ? ['', `standings now (wins so far: ${arena.totalWins}${arena.peace ? ', PEACE' : ''}):`, ...standings(arena, world), '', ...this.classSummary(world)] : ['', ...this.battleSummary(world)];
    const fights = this.fights.length > 0 ? ['', `REPORTS OF THE FIGHTS (${this.fightNo}${this.fightNo > this.fights.length ? `, the last ${this.fights.length} are kept` : ''}); roads: left/centre/right/square; dice: attack:defence, 1 is the middle`, '', this.fights.join('\n\n')] : [];
    return [...head, ...this.lines, ...tail, ...fights].join('\n') + '\n';
  }

  /** M3 step 7d: the end of a battle log: every ship, what it fired and hit, what it lost, who sank. */
  battleSummary(world: World): string[] {
    const out = ['battle summary:'];
    if (world.told) out.push('   (what this captain saw; the whole sea is in the log of the host: /logs/sea)'); // NET-1
    for (const ship of world.ships) {
      if (ship.unseen) continue;
      const s = this.fighting.shotsOf(ship.id);
      const bot = world.bots.find((b) => b.shipId === ship.id);
      const mode = bot ? `, mode ${bot.mode}${bot.fear ? `, fear ${bot.fear.toFixed(2)}` : ''}${bot.personality.courage !== undefined ? `, courage ${bot.personality.courage.toFixed(2)}` : ''}` : '';
      out.push(`   ${who(world, ship.id).padEnd(30)} ${ship.sunk ? 'SUNK' : 'afloat'}  balls ${String(s.balls).padStart(4)}  hull hits ${String(s.hits).padStart(3)}  hits/ball ${s.balls > 0 ? (s.hits / s.balls).toFixed(2) : '-'}  hull lost ${Math.round(s.hullLost)}  [${conditionText(ship)}${mode}]`);
    }
    out.push(`   sunk: ${this.fighting.sunkShips.length > 0 ? this.fighting.sunkShips.join('; ') : 'none'}`);
    if (world.told) return [...out, ...this.fighting.fightSummary()];
    out.push(...this.classSummary(world).slice(-3));
    out.push(...this.fighting.fightSummary());
    out.push(...this.villages.villageSummary(), ...this.villages.tollSummary(world), ...this.trade.moneySummary(world));
    return out;
  }

  /** For storing in the browser between visits. */
  toJson(): string {
    return JSON.stringify({ lines: this.lines, dropped: this.dropped });
  }
}

interface ClassTally {
  ships: number;
  wins: number;
  escapes: number; // M3 step 7a: got away alive, hurt
  strikes: number; // M4-1: struck its colours
  strikesInBoarding: number; // M4-10: of them, in a boarding round (the end of a lost boarding, not a surrender at sea)
  captures: number; // M4-2: ships it took by boarding
  captured: number; // M4-2: taken by boarding
  losses: number;
  lifeSeconds: number;
  shoreDeaths: number;
  agroundCount: number;
  /** M3b 3j: groundings of a ship within REPEAT_AGROUND_SECONDS of its last one (the same trap again): count minus repeats = separate incidents. */
  agroundRepeats: number;
  agroundSeconds: number;
  stuck: number;
  unsticks: number; // times a bot made no way and worked free (M3 step 4c)
}
