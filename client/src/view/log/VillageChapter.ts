import { villageOwnerId, villageOfOwner } from '../../sim/villageGuns';
import { VILLAGES } from '../../sim/villages';
import { PORTS } from '../../sim/port';
import type { SimEvent, World } from '../../sim/types';
import { who, villageName, portName } from './words';
import type { ArenaLog } from '../arenaLog';

/** What this chapter takes from the book. */
type Book = Pick<
  ArenaLog,
  'add'
>;

/** AU2-12: the villages: landings, storms, sieges, guns, tolls. */
export class VillageChapter {
  private readonly log: Book;

  constructor(log: Book) {
    this.log = log;
  }

  /** M3 step 7c: wins and losses by skill level (low / mid / high seamanship and gunnery). */
  private villageStorms = 0; // VIL-1
  private villageWaves = 0; // VIL-4
  private villageAlarms = 0; // VIL-3
  private villageOpened = 0; // VIL-6: times village guns opened fire
  private villageShots = 0;
  private villageSilenced = 0; // VIL-7: village guns wrecked
  private villageGunHits = 0;
  private villageHits = 0;
  private villageHull = 0;
  private villageSank = 0;
  private villageTaken = 0;
  private tollsPaid = 0; // VIL-8
  private chestGold = 0; // VIL-9
  private chestCalls = 0; // VIL-9
  private tollGold = 0;
  private tollsRefused = 0;
  private postOrders = 0;

  /** The villages: landings, storms, sieges, guns, tolls. */
  tell(e: SimEvent, now: number, world: World): void {
    if (e.type === 'villageFired') {
      this.villageShots++;
      if (e.first) {
        this.villageOpened++;
        this.log.add(now, `VILLAGE: ${who(world, villageOwnerId(e.villageId))} open fire on ${who(world, e.targetId)}`);
      }
    }
    if (e.type === 'villageGunHit') {
      this.villageGunHits++;
      const name = world.villages?.find((x) => x.id === e.villageId)?.name ?? `village ${e.villageId}`;
      if (e.silenced) {
        this.villageSilenced++;
        this.log.add(now, `VILLAGE: ${who(world, e.shipId)} silences a gun of ${name} village (${e.left} still working)`);
      } else this.log.add(now, `VILLAGE: ${who(world, e.shipId)} hits a gun of ${name} village (${e.hits})`);
    }
    if (e.type === 'villageGunBack') this.log.add(now, `VILLAGE: a gun of ${world.villages?.find((x) => x.id === e.villageId)?.name ?? `village ${e.villageId}`} village is mended`);
    if (e.type === 'hit' && villageOfOwner(e.byShipId) > 0) {
      this.villageHits++;
      this.villageHull += e.hullLost;
    }
    if (e.type === 'sunk' && villageOfOwner(e.byShipId) > 0) this.villageSank++;
    if (e.type === 'toll') {
      this.tollsPaid++;
      this.tollGold += e.gold;
      this.log.add(now, `TOLL: ${who(world, e.shipId)} passes ${villageName(world, e.villageId)} village: ${e.port < 0 ? 'the Dutch guild' : portName(e.port)} pays ${e.gold} gold into its chest`);
    } else if (e.type === 'tollRefused') {
      this.tollsRefused++;
      this.log.add(now, `TOLL: ${e.port < 0 ? 'the Dutch guild' : portName(e.port)} has no gold for the toll of ${villageName(world, e.villageId)} village: its guns fire at ${who(world, e.shipId)}`);
    } else if (e.type === 'postOrder') {
      this.postOrders++;
      this.log.add(now, `POST: ${who(world, e.shipId)} is sent to take ${villageName(world, e.villageId)} village (held by ${world.villages?.find((v) => v.id === e.villageId)?.owner ?? '?'})`);
    } else if (e.type === 'villageLanded' || e.type === 'villageStormed' || e.type === 'villageWithdraw' || e.type === 'villageCrew' || e.type === 'villageLeft') {
      // VIL-1: the landings at villages
      const v = world.villages?.find((x) => x.id === e.villageId);
      const at = `${v?.name ?? 'village ' + e.villageId}`;
      const by = who(world, e.shipId);
      if (e.type === 'villageLanded' && e.relation === 'own' && e.gold > 0) {
        this.chestCalls++; // VIL-9
        this.chestGold += e.gold;
      }
      if (e.type === 'villageLanded') this.log.add(now, `VILLAGE: ${by} lands at ${at} (${e.relation}, flag ${e.shown}, defenders guessed ${e.estimate}${e.gold > 0 ? `, treasury ${e.gold} gold aboard` : ''}${e.ammo ? ', ammunition refilled' : ''})`);
      else if (e.type === 'villageStormed') {
        this.villageStorms++;
        if (e.won) this.villageTaken++;
        this.log.add(now, `VILLAGE: ${by} storms ${at} (held by ${e.ownerBefore}) with ${e.men} men and ${e.items} items, chance ${Math.round(e.chance * 100)}%: ${e.won ? 'TAKEN' : 'REPELLED'}; lost ${e.lostAttackers}, defenders lost ${e.lostDefenders}${e.gold > 0 ? `, plunder ${e.gold} gold` : ''}`);
      } else if (e.type === 'villageWithdraw') this.log.add(now, `VILLAGE: ${by} calls the boats back from ${at}${e.fee > 0 ? `, pays ${e.fee} gold` : ''}`);
      else if (e.type === 'villageCrew') this.log.add(now, `VILLAGE: ${by} ${e.ashore > 0 ? `puts ${e.ashore} men ashore at` : `takes ${-e.ashore} men aboard from`} ${at}; garrison ${e.garrison}`);
      else if (e.reason !== 'done') this.log.add(now, `VILLAGE: ${by} leaves ${at} (${e.reason})`);
    } else if (e.type === 'villageRound') {
      // VB-1a: one round of the battle for three roads
      const v = world.villages?.find((x) => x.id === e.villageId);
      this.villageWaves++;
      this.log.add(now, `VILLAGE: round ${e.round} at ${v?.name ?? 'village ' + e.villageId} by ${who(world, e.shipId)} (${e.phase}): ${e.aStyle} v ${e.dStyle} (cry ${e.cry}), left/centre/right/square ${e.a.join('/')} v ${e.d.join('/')}, lost ${e.lostA} v ${e.lostD} -> ${e.end}`);
    } else if (e.type === 'villageSiege') {
      // VB-2e
      const n = e.news;
      const at = world.villages?.find((x) => x.id === e.villageId)?.name ?? 'village ' + e.villageId;
      const what = { begun: 'the ring closes', watch: `a watch${n.gone ? `, ${n.gone} slip away` : ''}`, sortie: `a SORTIE, ${n.good ? 'they bring food in' : 'driven back'} (lost ${n.lostA ?? 0} v ${n.lostD ?? 0})`, relief: `a RELIEF gets in: ${n.came ?? 0} men`, beaten: `the relief is driven home (lost ${n.lostA ?? 0} v ${n.lostD ?? 0})`, flag: 'the WHITE FLAG', over: 'the ring opens' }[n.what];
      this.log.add(now, `VILLAGE: siege of ${at} by ${who(world, e.shipId)}: ${what}; ${n.men} men, food ${n.food}`);
    } else if (e.type === 'villageDeed') {
      const v = world.villages?.find((x) => x.id === e.villageId);
      this.log.add(now, `VILLAGE: ${who(world, e.shipId)} tries ${e.deed} at ${v?.name ?? 'village ' + e.villageId} for ${e.gold} gold: ${e.ok ? 'done' : 'failed, the village is up'}`);
    } else if (e.type === 'villageCounter') {
      this.log.add(now, `VILLAGE: ${who(world, e.shipId)} has people watching for spies at ${world.villages?.find((x) => x.id === e.villageId)?.name ?? 'village ' + e.villageId}: ${e.found ? 'a SPY is found and bought' : 'none yet'}`);
    } else if (e.type === 'villageTerms') {
      // VB-1d
      const v = world.villages?.find((x) => x.id === e.villageId);
      const said = e.state === 'asked' ? 'has to answer the terms' : e.state === 'accepted' ? `${e.late ? 'gives no answer, the terms are taken' : 'accepts the terms'}: ${e.men} men walk home, ${e.gold} gold kept` : e.state === 'silent' ? 'gives no answer: the storm' : 'refuses the terms: the storm';
      this.log.add(now, `VILLAGE: terms at ${v?.name ?? 'village ' + e.villageId} from ${who(world, e.shipId)}: ${who(world, e.ownerId)} ${said}`);
    } else if (e.type === 'helpCalled') {
      // 13c: a call for help
      this.log.add(now, `CALL: ${who(world, e.shipId)} calls for help: ${e.refused ? 'refused (' + e.refused + (e.wait ? ', ' + e.wait + ' s' : '') + ')' : e.called + ' friend' + (e.called === 1 ? '' : 's') + ' sent'}`);
    } else if (e.type === 'villageAlarm') {
      // VIL-3: the owner's ships are called to a village with boats ashore
      const v = world.villages?.find((x) => x.id === e.villageId);
      this.villageAlarms++;
      this.log.add(now, `VILLAGE: ALARM at ${v?.name ?? 'village ' + e.villageId} (held by ${v?.owner ?? '?'}): boats of ${who(world, e.byShipId)} ashore, ${e.called} ship${e.called === 1 ? '' : 's'} called`);
    }
  }

  /** VIL: the villages' lines of a summary (arena results and a battle log). */
  villageSummary(): string[] {
    const out: string[] = [];
    if (this.villageStorms > 0) out.push(`   villages: ${this.villageTaken} taken in ${this.villageStorms} storms in ${this.villageWaves} waves, ${this.villageAlarms} alarms`);
    if (this.villageShots > 0) out.push(`   village guns: opened fire ${this.villageOpened} times, ${this.villageShots} balls, ${this.villageHits} hits (${Math.round(this.villageHull)} hull points), ${this.villageSank} ships sunk`);
    if (this.villageGunHits > 0) out.push(`   village guns struck ${this.villageGunHits} times, silenced ${this.villageSilenced}`);
    return out;
  }

  /** VIL-8: the toll posts: what was paid, who holds the passage villages, what each port got and paid. */
  tollSummary(world: World): string[] {
    if (!world.villages || this.tollsPaid + this.tollsRefused + this.postOrders === 0) return [];
    const posts = world.villages.filter((v) => VILLAGES.toll.posts.includes(v.name));
    const out = [`   toll posts: ${this.tollsPaid} tolls paid (${this.tollGold} gold), ${this.tollsRefused} refused; ${this.postOrders} orders to take a post`];
    out.push(`   passage villages now: ${posts.map((v) => `${v.name} ${v.owner}${v.flagUp ? '' : ' (no flag)'} ${v.men} men`).join('; ')}`);
    const eco = world.economy;
    out.push(`   village chests: ${this.chestGold} gold fetched in ${this.chestCalls} calls; now ${world.villages.filter((v) => v.treasury >= 1).map((v) => `${v.name} ${Math.floor(v.treasury)}`).join(', ') || 'all empty'}`);
    if (eco) out.push(`   port tolls paid: ${PORTS.map((p, k) => `${p.name} ${eco.ports[k]?.tollsPaid ?? 0}`).join('; ')}`);
    return out;
  }
}
