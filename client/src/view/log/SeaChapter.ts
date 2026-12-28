import type { SimEvent, World } from '../../sim/types';
import { who } from './words';
import type { ArenaLog } from '../arenaLog';

/** What this chapter takes from the book. */
type Book = Pick<
  ArenaLog,
  'add'
>;

/** AU2-12: what the sea brings: finds, treasure, weather, legends, night. */
export class SeaChapter {
  private readonly log: Book;

  constructor(log: Book) {
    this.log = log;
  }

  private legend = { whirlpool: 0, wpHits: 0, omen: 0, cursed: 0, cries: 0, salvos: 0, leaps: 0, faded: 0, destroyed: 0, ghostGold: 0, kraken: 0, grabs: 0, tentacleHits: 0, slain: 0, krakenGold: 0, dives: 0, dutchman: 0, dutchMet: 0, dutchSunk: 0, curses: 0 }; // LS-5
  private finds: Record<string, { born: number; seen: number; byHuman: number; byBot: number; lost: number; gold: number; men: number }> = {}; // LS-1
  private rumours = 0;
  private nights = 0; // LS-2
  private readonly weatherCount: Record<string, number> = {}; // LS-3
  private readonly treasureCount = { maps: 0, seenX: 0, digs: 0, stopped: 0, chests: 0, empty: 0, ambushes: 0, gold: 0, places: 0, salvage: 0, mends: 0 }; // LS-4
  private splits = 0;
  private spouts = 0;
  private spoutHits = 0;
  private darkBots = 0;
  readonly nightSightings: number[] = [];
  private readonly findSeen = new Set<number>();

  /** Finds, treasure, weather, legends, night. */
  tell(e: SimEvent, now: number, world: World): void {
    if (e.type === 'happeningBorn' || e.type === 'happeningSeen' || e.type === 'happeningTaken' || e.type === 'happeningLost') {
      // LS-1 (D110): finds at sea
      const f = (this.finds[e.kind] ??= { born: 0, seen: 0, byHuman: 0, byBot: 0, lost: 0, gold: 0, men: 0 });
      const what = e.kind === 'castaways' ? 'castaways' : e.kind === 'bottle' ? 'a bottle' : 'wreckage';
      if (e.type === 'happeningBorn') {
        f.born++;
        this.log.add(now, `SEA EVENT: ${what} #${e.id} at (${Math.round(e.x)}, ${Math.round(e.y)})`);
      } else if (e.type === 'happeningSeen') {
        // only the first lookout, and every human (30 bots would flood the log)
        const human = world.captains?.some((c) => c.shipId === e.shipId) ?? false;
        const first = !this.findSeen.has(e.id);
        this.findSeen.add(e.id);
        if (first) f.seen++;
        if (first || human) this.log.add(now, `SEA EVENT: ${who(world, e.shipId)} sights ${what} #${e.id}`);
      } else if (e.type === 'happeningTaken') {
        const human = world.captains?.some((c) => c.shipId === e.shipId) ?? false;
        if (human) f.byHuman++;
        else f.byBot++;
        f.gold += e.gold;
        f.men += e.men;
        const got = [e.gold > 0 ? `${e.gold} gold` : '', e.item ? `a cask of ${e.item} shot` : '', e.men > 0 ? `${e.men} men${e.vets ? ` (${e.vets} old hands)` : ''}` : ''].filter((x) => x !== '').join(', ');
        this.log.add(now, `SEA EVENT: ${who(world, e.shipId)} takes ${what} #${e.id}${got ? `: ${got}` : e.kind === 'bottle' ? ': a letter' : ''}`);
      } else {
        f.lost++;
        this.log.add(now, `SEA EVENT: ${what} #${e.id} is gone, nobody came`);
      }
    } else if (e.type === 'treasureMap' || e.type === 'treasureX' || e.type === 'digStart' || e.type === 'digStop' || e.type === 'treasureDug' || e.type === 'secretFound' || e.type === 'salvaged' || e.type === 'coveRepair') {
      // LS-4 (D110): treasure maps, digging, secret places
      const tr = this.treasureCount;
      if (e.type === 'treasureMap') {
        tr.maps++;
        this.log.add(now, `TREASURE: ${who(world, e.shipId)} gets a map (${e.source}) of spot #${e.spot}, circle at (${e.cx}, ${e.cy})`);
      } else if (e.type === 'treasureX') {
        tr.seenX++;
        this.log.add(now, `TREASURE: ${who(world, e.shipId)} sees the X of spot #${e.spot}`);
      } else if (e.type === 'digStart') {
        tr.digs++;
        this.log.add(now, `TREASURE: ${who(world, e.shipId)} ${e.what === 'dig' ? 'goes ashore to dig at spot' : 'dives on place'} #${e.target} (${e.seconds} s)`);
      } else if (e.type === 'digStop') {
        tr.stopped++;
        this.log.add(now, `TREASURE: ${who(world, e.shipId)} stops work (${e.why})`);
      } else if (e.type === 'treasureDug') {
        if (e.empty) tr.empty++;
        else tr.chests++;
        tr.gold += e.gold;
        if (e.ambushId > 0) tr.ambushes++;
        this.log.add(now, `TREASURE: ${who(world, e.shipId)} opens spot #${e.spot} (${e.name}): ${e.empty ? 'an empty hole' + (e.clue ? ', a clue map' : '') : e.gold + ' gold' + (e.item ? ' and a cask of ' + e.item : '')}${e.ambushId > 0 ? `; ${who(world, e.ambushId)} comes at the spades` : ''}`);
      } else if (e.type === 'secretFound') {
        tr.places++;
        this.log.add(now, `TREASURE: ${who(world, e.shipId)} finds ${e.name} at (${e.x}, ${e.y})`);
      } else if (e.type === 'salvaged') {
        tr.gold += e.gold;
        tr.salvage++;
        this.log.add(now, `TREASURE: ${who(world, e.shipId)} salvages ${e.gold} gold from the galleon`);
      } else {
        tr.mends++;
        this.log.add(now, `TREASURE: ${who(world, e.shipId)} is mended at the cove (${e.from} to ${e.to} hull points)`);
      }
    } else if (e.type === 'weatherBorn' || e.type === 'weatherGone' || e.type === 'sailsSplit' || e.type === 'spoutBorn' || e.type === 'spoutHit' || e.type === 'spoutGone') {
      // LS-3: weather
      const words: Record<string, string> = { rain: 'rain', squall: 'a squall', snow: 'a snow squall' };
      if (e.type === 'weatherBorn') {
        this.weatherCount[e.kind] = (this.weatherCount[e.kind] ?? 0) + 1;
        this.log.add(now, `WEATHER: ${words[e.kind]} #${e.cellId} at (${e.x}, ${e.y}), ${e.radiusM} m across the half`);
      } else if (e.type === 'weatherGone') this.log.add(now, `WEATHER: ${words[e.kind]} #${e.cellId} blows over`);
      else if (e.type === 'sailsSplit') {
        this.splits++;
        this.log.add(now, `WEATHER: a gust splits the sails of ${who(world, e.shipId)} (-${e.sails} sail points: too much canvas in a squall)`);
      } else if (e.type === 'spoutBorn') {
        this.spouts++;
        this.log.add(now, `WEATHER: a waterspout #${e.spoutId} rises at (${e.x}, ${e.y})`);
      } else if (e.type === 'spoutHit') {
        this.spoutHits++;
        this.log.add(now, `WEATHER: waterspout #${e.spoutId} strikes ${who(world, e.shipId)}: -${e.sails} sails, -${e.hull} hull, ${e.men} men lost`);
      } else this.log.add(now, `WEATHER: waterspout #${e.spoutId} falls apart`);
    } else if (e.type === 'elmo') this.log.add(now, `ELMO: ${e.lights === 2 ? 'two lights' : 'one light'} on the masts of ${who(world, e.shipId)}`); // FUN-2
    else if (e.type === 'lightning') this.log.add(now, `ELMO: lightning ${e.hit === 'sea' ? 'strikes the sea beside' : e.hit === 'gone' ? 'misses' : `strikes (${e.hit})`} ${who(world, e.shipId)}`);
    else if (e.type === 'hydraBorn') this.log.add(now, `LEGEND: a hydra #${e.id} comes up at (${e.x}, ${e.y}) in ${e.activeInSeconds} s`); // HYD-1
    else if (e.type === 'hydraFire') {
      if (e.shipId !== undefined) this.log.add(now, `LEGEND: the fire of the hydra falls on ${who(world, e.shipId)} (-${e.hull ?? 0} hull)`);
    } else if (e.type === 'hydraHit') {
      if (e.cut) this.log.add(now, `LEGEND: ${who(world, e.shipId)} cuts a head of the hydra (${e.left} left)`);
    } else if (e.type === 'hydraSlain') this.log.add(now, `LEGEND: the hydra sinks; ${who(world, e.shipId)} gets ${e.gold} gold`);
    else if (e.type === 'hydraGone') this.log.add(now, `LEGEND: the hydra #${e.id} ${e.slain ? 'is slain' : 'dives'}`);
    else if (e.type === 'whirlpoolBorn' || e.type === 'whirlpoolHit' || e.type === 'whirlpoolGone' || e.type === 'ghostBorn' || e.type === 'ghostCry' || e.type === 'ghostSalvo' || e.type === 'ghostLeap' || e.type === 'ghostFaded' || e.type === 'ghostDestroyed' || e.type === 'ghostGone' || e.type === 'dutchmanBorn' || e.type === 'dutchmanMet' || e.type === 'dutchmanSunk' || e.type === 'dutchmanGone' || e.type === 'dutchmanCurse' || e.type === 'curseEnded' || e.type === 'krakenBorn' || e.type === 'krakenGrab' || e.type === 'krakenHit' || e.type === 'krakenSlain' || e.type === 'krakenGone') {
      // LS-5: whirlpool, the Flying Dutchman, the kraken
      const L = this.legend;
      if (e.type === 'whirlpoolBorn') {
        L.whirlpool++;
        this.log.add(now, `LEGEND: a whirlpool #${e.id} opens at (${e.x}, ${e.y}) in ${e.activeInSeconds} s`);
      } else if (e.type === 'whirlpoolHit') {
        if (e.men > 0) {
          L.wpHits++;
          this.log.add(now, `LEGEND: the whirlpool tears at ${who(world, e.shipId)} (-${e.hull} hull a second, ${e.men} man lost)`);
        }
      } else if (e.type === 'whirlpoolGone') this.log.add(now, `LEGEND: whirlpool #${e.id} closes`);
      else if (e.type === 'ghostBorn') {
        L[e.kind === 'cursed' ? 'cursed' : 'omen']++;
        this.log.add(now, `LEGEND: the DROWNED #${e.id} (${e.kind === 'cursed' ? 'CURSED, can be hurt' : 'an OMEN, harmless'}) rises at (${e.x}, ${e.y})`);
      } else if (e.type === 'ghostCry') L.cries++;
      else if (e.type === 'ghostSalvo') {
        L.salvos++;
        this.log.add(now, `LEGEND: the ghostly salvo hits ${who(world, e.shipId)}: -${e.hull} hull, ${e.men} men`);
      } else if (e.type === 'ghostLeap') L.leaps++;
      else if (e.type === 'ghostFaded') {
        L.faded++;
        this.log.add(now, `LEGEND: the omen fades before ${e.shipId !== undefined ? who(world, e.shipId) : 'nobody'}${e.clue ? ' and leaves a map' : ''}`);
      } else if (e.type === 'ghostDestroyed') {
        L.destroyed++;
        L.ghostGold += e.gold;
        this.log.add(now, `LEGEND: ${who(world, e.shipId)} sinks the Drowned: ${e.gold} gold${e.clue ? ' and a map' : ''}`);
      } else if (e.type === 'ghostGone') this.log.add(now, `LEGEND: the Drowned #${e.id} is gone`);
      else if (e.type === 'dutchmanBorn') {
        L.dutchman++;
        this.log.add(now, `LEGEND: the FLYING DUTCHMAN #${e.id} (empty, black sails) sails at (${e.x}, ${e.y})`);
      } else if (e.type === 'dutchmanMet') {
        L.dutchMet++;
        this.log.add(now, `LEGEND: ${who(world, e.shipId)} sees the Dutchman: ${e.graceSeconds} s to sink her`);
      } else if (e.type === 'dutchmanSunk') {
        L.dutchSunk++;
        this.log.add(now, `LEGEND: ${who(world, e.shipId)} sinks the Dutchman${e.fast ? ' FAST' : ''}: ${e.gold} gold, ${e.grape} grape, ${e.chain} chain${e.clue ? ', a map' : ''}`);
      } else if (e.type === 'dutchmanGone') this.log.add(now, `LEGEND: the Dutchman #${e.id} melts away${e.cursed ? ' (time lost)' : ' (nobody met her)'}`);
      else if (e.type === 'dutchmanCurse') {
        L.curses++;
        this.log.add(now, `LEGEND: THE CURSE: ${who(world, e.shipId)} is hunted for ${e.minutes} min (${e.hunters} outlaw warships told)`);
      } else if (e.type === 'curseEnded') this.log.add(now, `LEGEND: the curse on ${who(world, e.shipId)} ends (${e.why})`);
      else if (e.type === 'krakenBorn') {
        L.kraken++;
        this.log.add(now, `LEGEND: a kraken #${e.id} rises at (${e.x}, ${e.y}) in ${e.activeInSeconds} s`);
      } else if (e.type === 'krakenGrab') {
        L.grabs++;
        this.log.add(now, `LEGEND: a tentacle takes ${who(world, e.shipId)}`);
      } else if (e.type === 'krakenHit') {
        L.tentacleHits++;
        if (e.cut) this.log.add(now, `LEGEND: ${who(world, e.shipId)} cuts a tentacle of the kraken`);
      } else if (e.type === 'krakenSlain') {
        L.krakenGold += e.gold;
        this.log.add(now, `LEGEND: the kraken dives wounded; ${who(world, e.shipId)} gets ${e.gold} gold`);
      } else {
        if (e.slain) L.slain++;
        else L.dives++;
        this.log.add(now, `LEGEND: the kraken #${e.id} sinks ${e.slain ? '(slain)' : '(nobody fought it)'}`);
      }
    } else if (e.type === 'daylight') {
      // LS-2: night and day
      if (e.phase === 'night') this.nights++;
      if (e.phase === 'night' || e.phase === 'morning') this.log.add(now, e.phase === 'night' ? 'NIGHT: night falls; ships are seen at 40% of the day range, lit lanterns far off' : 'NIGHT: dawn breaks');
    } else if (e.type === 'lanterns') {
      if (world.captains?.some((c) => c.shipId === e.shipId)) this.log.add(now, `NIGHT: ${who(world, e.shipId)} ${e.on ? 'lights the lanterns' : 'puts out the lanterns'}`);
      else if (!e.on) this.darkBots++;
    } else if (e.type === 'rumour') {
      this.rumours++;
      this.log.add(now, `SEA EVENT: ${e.boy ? 'the stowaway' : `the letter of bottle #${e.fromId}`} tells ${who(world, e.shipId)} of ${e.kind === 'castaways' ? 'castaways' : 'wreckage'} #${e.targetId} at (${Math.round(e.x)}, ${Math.round(e.y)})`);
    }
  }

  /** Legends, weather, treasure, night, finds. */
  sumSea(): string[] {
    const out: string[] = [];
    const findLine = (k: string): string => {
      const f = this.finds[k] ?? { born: 0, seen: 0, byHuman: 0, byBot: 0, lost: 0, gold: 0, men: 0 };
      return `${k} ${f.born} born / ${f.seen} seen / ${f.byHuman} by people / ${f.byBot} by bots / ${f.lost} lost`;
    };
    const all = Object.values(this.finds);
    const ns = this.nightSightings;
    out.push(`   legends (LS-5 / LS-7): the real Dutchman: ${this.legend.dutchman} born, ${this.legend.dutchMet} met, ${this.legend.dutchSunk} sunk in time, ${this.legend.curses} curses; whirlpools ${this.legend.whirlpool} (ships torn ${this.legend.wpHits}); the Drowned: ${this.legend.omen} omens, ${this.legend.cursed} cursed (cries ${this.legend.cries}, salvos ${this.legend.salvos}, men overboard ${this.legend.leaps}, faded ${this.legend.faded}, sunk ${this.legend.destroyed} for ${this.legend.ghostGold} gold); krakens ${this.legend.kraken} (grabs ${this.legend.grabs}, arms hit ${this.legend.tentacleHits}, slain ${this.legend.slain} for ${this.legend.krakenGold} gold, dived alone ${this.legend.dives})`);
    out.push(`   weather (LS-3): rain ${this.weatherCount['rain'] ?? 0}, squalls ${this.weatherCount['squall'] ?? 0}, snow ${this.weatherCount['snow'] ?? 0}; sails split in gusts ${this.splits}; waterspouts ${this.spouts}, ships struck ${this.spoutHits}`);
    out.push(`   treasure (LS-4): maps ${this.treasureCount.maps}, X seen ${this.treasureCount.seenX}, digs ${this.treasureCount.digs} (stopped ${this.treasureCount.stopped}), chests ${this.treasureCount.chests}, empty holes ${this.treasureCount.empty}, ambushes ${this.treasureCount.ambushes}, gold ${this.treasureCount.gold}; places found ${this.treasureCount.places}, galleon dives ${this.treasureCount.salvage}, cove mends ${this.treasureCount.mends}`);
    out.push(`   night and day (LS-2): ${this.nights} nights fell; bots put out their lanterns ${this.darkBots} times; sightings at night ${ns.length} (median ${ns.length ? [...ns].sort((a, b) => a - b)[Math.floor(ns.length / 2)] : 0} m)`);
    out.push(`   sea events (LS-1): ${['flotsam', 'bottle', 'castaways'].map(findLine).join('; ')}; letters told of ${this.rumours} finds; gold found ${all.reduce((a, f) => a + f.gold, 0)}, castaways taken aboard ${all.reduce((a, f) => a + f.men, 0)}`);
    return out;
  }
}
