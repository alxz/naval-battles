// AUD-3: villages: their guns, tolls, landings and storms. Plain data types (see ../types.ts).
import type { WaveStyle } from './boarding';
import type { ShoreParams } from './guns';

/** VIL-1: the villages of the map (data/villages.json, sim/villages.ts). */
export interface VillageGunParams extends ShoreParams {
  minMen: number; // a garrison smaller than this cannot work its guns
  bigMen: number; // from this garrison on there is one gun more
  count: number;
  bigCount: number;
  rangeM: number; // from the gun to the ship
  arcDeg: number; // the whole arc, centred on the line out to sea (along the pier)
  sideM: number; // the guns stand this far from each other along the shore
  crewFactor: number; // share of the usual men a hit kills
  quietSeconds: number; // after this silence the next shot at a ship is news again ("first")
  hitsToSilence: number; // round balls that wreck one gun
  hitRadiusM: number; // a ball passing this close to a gun hits it ...
  gunTopM: number; // ... when it is no higher than this over the gun's ground
  maxGroundM: number; // your test 17 Dec: a gun stands no higher than this above the sea (a ball can reach it)
  restoreSeconds: number; // a wrecked gun is back after this long
  stormBonusPerGun: number; // the garrison is worth this much more for every working gun
}

/** The state of a village's little battery (made at its first shot). */
export interface VillageBattery {
  ready: number[]; // the tick from which each gun is loaded again
  gapTick: number; // no gun fires before this tick (one after another)
  aimErrorDeg: number;
  targetId?: number; // the last ship fired at
  lastTick: number;
}

export interface VillageParams {
  roomMen: number; // VIL-9: the most men a village holds
  guns: VillageGunParams;
  landRadiusM: number; // a ship may land its men within this of the pier's sea end
  maxLandSpeedMps: number; // ... going no faster than this
  decideSeconds: number; // after the boats are in: the time to choose (assault / withdraw / men ashore); then it decides itself
  sightM: number; // a passing ship of a captain's side sees a raised flag from this far (the side's chart learns it)
  shareLocals: number; // at the start: this share of the villages has only locals (a few men, no flag) ...
  sharePirates: number; // ... this share pirates (no flag until a battle); the rest a garrison of the nearest port's nation
  havenVillageM: number; // 13c: a village this close to the pirate haven (nearer than any other port) is a pirate village, flag up, from the start
  locals: [number, number]; // men at the start (from, to)
  pirates: [number, number];
  navy: [number, number];
  strength: { locals: number; pirates: number; navy: number; held: number }; // a defender's worth by who holds the village ('held': a captain's men)
  defenderBonus: number; // defenders fight this much better (your rule: +15%)
  itemBonus: number; // each boarding item taken ashore (grenades, ...) makes the landing party this much stronger
  maxItems: number;
  lossShare: number; // the loser's men lost = its men x the other side's share of strength x this (the winner's in the same way)
  estimateError: number; // the defenders are shown within +- this share (like the boarding screen's guess)
  minAboardShare: number; // at least this share of the full crew (and never fewer than the sailing crew) stays aboard
  incomePerMinute: number; // the treasury of a held village (not locals) grows by this ...
  treasuryCap: number; // ... up to this; the captain who lands at his own village takes it, a captor takes it as plunder
  growSeconds: number; // a captain's garrison grows by one man every this many seconds (up to the village's room)
  withdrawFee: number; // gold paid to a village that is not yours for landing and provisions, when you call your men back
  capturePoints: number; // winning points for taking a village (MP-12 credit)
  // --- VIL-3: bots raid villages and the owner's ships answer the alarm ---
  botRaidShare: number; // when a bot picks its next stop, this share of the picks is a raid on a village of someone else
  botRaidRangeM: number; // ... the nearest such village within this far
  botExtraMen: number; // a bot raids only with this many men more than must stay aboard
  botDecideSeconds: number; // the boats lie ashore this long before the bot decides (storm or withdraw)
  botStormMin: number; // the bot storms when the odds by its own guess (all the men it can spare) are at least this
  botKeepOn: number; // a bot goes on with the storm while its men ashore are at least this share of its guess of the garrison
  botStormWish: number; // ... and sends only as many men as it takes to reach this chance (the rest stay aboard)
  alarmRangeM: number; // a landing on a village calls the owner's warships within this far
  alarmEverySeconds: number; // ... the call is renewed this often
  // --- VIL-4: the storm in waves, the boarding's rock-paper-scissors ---
  defenderSkill: number; // the garrison's battle skill (the boarding formula)
  habitShare: number; // a garrison fights in its village's habit style this share of the time
  vetBonus: number; // VIL-4b: a veteran in the landing party counts as 1 + vetBonus men; veterans fall like the others
  ownWindowSeconds: number; // VIL-4b: how long your own / just taken village window stays open (any action restarts it)
  counterShare: { locals: number; pirates: number; navy: number; held: number }; // ... else it answers your last style with the style that beats it this share of the rest
  toll: TollParams; // VIL-8: the passage posts
}

/** VIL-8: village tolls and the orders to take the passage villages (data/villages.json `toll`). */
export interface TollParams {
  collectMinGold: number; // VIL-9: a bot warship of the holder calls for the chest when it holds at least this
  collectRangeM: number; // VIL-9: ... and it passes within this distance
  gold: number; // a foreign merchant pays this to a village whose guns she passes, once a voyage
  posts: string[]; // the villages on the passages: a side sends a warship to take one
  orderEverySeconds: number; // a side gives such an order this often at most
  orderRangeM: number; // ... to a free warship this near the village
  minLandMen: number; // ... that can land at least this many men
  garrisonMen: number; // it puts no more men than this ashore (or as many as it takes to win), so as not to strip itself
  busyEnemyM: number; // on its way it turns aside only for an enemy this close
}

/** VIL-1: one village. `owner`: 'locals', a nation, 'pirates' or 'renegade:<ship id>'. */
export interface Village {
  id: number;
  name: string;
  x: number; // the flag (the middle of the village)
  y: number;
  pierX: number; // the sea end of the pier: the landing place
  pierY: number;
  owner: string;
  flagUp: boolean; // a flag flies (a nation's garrison at once; locals never; pirates and any captor after a battle)
  men: number;
  room: number; // the most men it holds (the biggest crew of a class)
  treasury: number; // gold gathered for its holder
  growSeconds?: number; // time since the last man joined a captain's garrison
  battery?: VillageBattery; // VIL-6
  gunHits?: number[]; // VIL-7: round balls that struck each gun since it was last whole
  gunDownUntil?: number[]; // VIL-7: the tick each wrecked gun is back (0 = working)
  held?: boolean; // VIL-8: taken in a storm: its garrison grows, a bot's too
}

/** VIL-1: a ship's men in the boats at a village, waiting for the captain's choice. */
export interface Landing {
  shipId: number;
  villageId: number;
  untilTick: number; // then it decides itself (withdraw, or just leave at your own village)
  estimate: number; // the defenders as the landing party guesses them (exact at your own village)
  shown: string; // the owner as seen: the flag, or 'none' (locals and hidden pirates look the same)
  alarmed?: boolean; // VIL-3: the owner's ships were called (the 'villageAlarm' event came out)
  storm?: Storm; // VIL-4: the storm is on: waves done, men ashore, what the defenders did
}

/** VIL-4: a storm in progress. Waves like the boarding's; between waves the captain may add men, change style, or withdraw. */
export interface Storm {
  wave: number; // waves fought
  men: number; // attackers alive ashore
  sent: number; // all men put ashore so far
  items: number; // boarding items committed so far (they count in every wave)
  lostA: number; // attackers lost so far
  lostD: number; // defenders lost so far
  vets: number; // veterans among the men ashore (VIL-4b)
  vetsLost: number;
  defStart: number; // the garrison when the storm began
  estimate: number; // the defenders left as the landing party guesses them
  aMorale: number;
  dMorale: number;
  lastA?: WaveStyle; // the styles of the last wave
  lastD?: WaveStyle;
}

/** VIL-1: what one side (a nation, the pirates, one renegade) last learned about a village: shown owner, men if landed, when. */
export interface VillageIntel {
  shown: string;
  men?: number;
  tick: number;
}
