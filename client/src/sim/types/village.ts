// AUD-3: villages: their guns, tolls, landings and storms. Plain data types (see ../types.ts).
import type { MindWhy } from './report';
import type { WaveStyle } from './boarding';
import type { OpenReport } from './report';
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
  look?: AssaultKind; // VB-1e: how it looked when it was taken (for the picture only)
  burntUntil?: number; // VB-2c: the tick its field has grown again
  arms?: ArmsKind; // VB-1f: what its holder gave the guard (none: the elder decides)
  captain?: number; // LAN-4: the ship of the living captain who took it (or put men into it): he alone gives the orders here
  watch?: WatchKind; // VB-1d: how its holder posted the guard (none: the village's own habit)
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
  assault?: Assault; // VB-1a: the battle for three roads (sim/assault.ts)
  since?: number; // LAN-4: the tick the boats came in (a captain's village has time to stand to arms)
  defender?: number; // LAN-4: the ship of the captain who commands the defence himself, on the spot
  helpers?: number; // MIS-1: men of his ship whom he took to the walls: the survivors go back aboard
  posts?: number[]; // LAN-4: ... and how he posted his men on the three roads (shares)
  trick?: VillageTrick; // VB-2c: what the captain on the walls has prepared (a LAN host tells the others of a bonfire only)
  siege?: Siege; // VB-2e
  counter?: boolean; // VB-2f: the captain on the walls pays people who watch for spies (stays on a LAN host)
  helped?: boolean; // VB-2e: a relief has already been sent for this landing
  deeds?: VillageDeeds; // VB-1a: what the secret deeds before it achieved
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

// --- VB-1a: the battle for the village: three roads at once, a square, a strong house (sim/assault.ts) ---

/** VB-1d: how a guard is posted on the three roads (shares in data/assault.json `watches`). */
export type WatchKind = 'even' | 'gate' | 'sides' | 'left' | 'right';

/** VB-1f: what the guard takes: pikes against a rush, muskets for a volley, water and earth against fire and grenades. */
export type ArmsKind = 'pikes' | 'muskets' | 'water';

export type AssaultKind = 'hamlet' | 'stockade' | 'garrison';
export type AssaultMeans = 'axes' | 'fire' | 'smoke' | 'grenades' | 'powder' | 'gun';
export type VillageDeed = 'spy' | 'bribe' | 'gate' | 'buy' | 'revolt'; // VB-2f: revolt: the villagers rise against those who took their village
export type CitadelChoice = 'terms' | 'storm';

/** VB-2c: where the smoke of a burning field goes: over the village, into the eyes of those on the beach, over the left or the right road. */
export type SmokeWay = 'village' | 'beach' | 'left' | 'right';

/** VB-2c: what the captain on the walls prepares, one thing at most: men hidden in the bushes, a bonfire (at night), his own field set alight. */
export type VillageTrick = 'none' | 'ambush' | 'fire' | 'burn' | 'grape' | 'dummies'; // VB-2d: grape: a gun of the village turned to the gate; VB-2f: dummies: men of straw on the weakest road

/** VB-2d: what the guns did in a round: the broadside of the ship, the field gun (the gate down, grape, no shot because they rushed it, lost). */
export interface GunNews {
  what: 'salvo' | 'gate' | 'grape' | 'silent' | 'lost';
  fell: number; // defenders
}

/** VB-2e: who runs to help a village: from a neighbour of the same holder or from his ship; `rounds` of the storm (or watches of a siege) till they are there. */
export interface ReliefForce {
  from: 'village' | 'ship';
  id: number;
  men: number;
  rounds: number;
}

/** VB-2e: what became of it: they are in, held up on the road (the rest comes a round later), or driven home. */
export interface ReliefNews {
  what: 'came' | 'held' | 'beaten';
  men: number; // who came in, or are left
  fell: number;
  lostA: number;
}

/** VB-2e: a village surrounded. A watch is some seconds long. */
export interface Siege {
  on: boolean; // false: the ring is open again, but what they suffered stays
  watches: number;
  nextTick: number;
  food: number; // watches
  foodStart: number;
  worn: number; // courage lost
  fled: number;
  sorties: number;
  sortieAt?: number; // the watch of the last one
  relief?: ReliefForce;
  block?: number; // men of the ring who lie in wait on the road
}

export interface SiegeNews {
  what: 'begun' | 'watch' | 'sortie' | 'relief' | 'beaten' | 'flag' | 'over';
  men: number;
  food: number;
  gone?: number; // slipped away in this watch
  good?: boolean; // a sortie: for the village
  lostA?: number;
  lostD?: number;
  came?: number;
}

/** VB-2c: what a fire in the field does in round 1. */
export interface BurnEffect {
  defence: number[]; // on the three roads: the defenders' power (below 1: they cannot see whom to shoot at)
  aSpirit: number;
  dSpirit: number;
}

export interface VillageDeeds {
  done: VillageDeed[]; // each once; at most maxDeeds
  alarmed: boolean; // one failed: the defenders are up and no more deeds
  spied: boolean; // the split of the watch is known
  bribedRoad?: number; // half of this road's watch has gone
  gateOpen: boolean; // a peasant opens the gate at night
  // VB-2f
  insider?: boolean; // a man of yours is in the village: before each round he whispers their style
  informer?: boolean; // ... he lives there (hired in a tavern): he knows the men of straw, and the villagers trust him
  turned?: boolean; // the captain on the walls has bought him: he lies (stays on a LAN host)
  revolt?: boolean; // the villagers will rise
}

/** VB-2b: the land beside a road (sim/villageLand.ts). */
export type LandKind = 'open' | 'bush' | 'forest' | 'rock' | 'lake';
export type Riches = 'fish' | 'sheep' | 'orchard' | 'field';

export interface VillageLand {
  sides: LandKind[]; // left, by the gate, right
  back: 'jungle' | 'rock';
  riches: Riches[];
}

/** VB-2b: how the walk through the forest ended. */
export type TrailEnd = 'passed' | 'noticed' | 'late';

export interface LandParams {
  lakeWidth: number; // men abreast on the narrow bank
  trailShare: number; // of the party may go through the forest ...
  trailMax: number; // ... and never more than this
  hidden: number; // the chance to pass unseen, and what moves it
  night: number;
  fog: number;
  small: number; // up to so many men hide well
  perMan: number; // each man more
  sentry: number; // each man of the guard on that side
  alarm: number;
  least: number;
  most: number;
  blockShare: number; // so big a part of the guard there fells trees over the path: a round more
  habitForest: number; // a village left to itself keeps this part of its usual guard at a forest
  backFactor: number; // the guard struck in the back, in that one round
  backSpirit: number;
  botDares: number; // a bot goes by the path at this chance or better
  botShare: number; // ... with this part of the party: few men hide well
  richIncome: number; // each of the riches: more gold a minute
  fortressIncome: number;
  richGold: number; // gold found after a storm, for each of the riches
}

/** One of the three roads (0 left, 1 centre, 2 right). */
export interface AssaultRoad {
  a: number; // attackers on it
  aStart: number; // ... as they started (helpers added)
  d: number; // defenders
  dStart: number;
  means: AssaultMeans;
  idle: number; // rounds the defenders have stood with nobody coming
  repelled: boolean; // the group was thrown back and waits for your word: help a neighbour, or to the boats
}

export interface Assault {
  kind: AssaultKind;
  phase: 'roads' | 'square' | 'citadel';
  round: number;
  roads: AssaultRoad[];
  square: { a: number; d: number };
  coming: { men: number; to: number }[]; // groups on the way: to a road (0..2) or the square (-1); they arrive after the next round
  torches?: boolean; // VB-2c: at night: they came with lights: all together, but seen
  fireAt?: number; // VB-2c: at night: a bonfire of the village lights this road
  burn?: { smoke: SmokeWay; by: 'a' | 'd' }; // VB-2c: the field before the gate burns
  ambush?: { road: number; men: number }; // VB-2c: men in the bushes till round 1 (stays on a LAN host)
  salvo?: number; // VB-2d: the ship fired first: 0..1 of a full broadside
  grape?: boolean; // VB-2d: a gun of the village points at the road to the gate
  gun?: { road: number; ready: boolean }; // VB-2d: the field gun of the attackers; ready from round 2 on
  breach?: boolean; // VB-2d: it has shot the gate down
  relief?: ReliefForce & { block?: number }; // VB-2e: help on its way; `block`: your men who wait for it on the road
  sides?: LandKind[]; // VB-2b: the land beside the three roads
  trail?: { men: number; road: number; rounds: number }; // VB-2b: a party in the forest on this side: rounds it still walks
  behind?: { road: number; men: number }; // VB-2b: the coming round: on this road the guard is struck in the back
  bare?: number; // VB-2b: on this road they fight past the barricade (the party came out of the forest there)
  sent: number;
  defStart: number;
  aSpirit: number; // 0..~110, one bar a side
  dSpirit: number;
  nextD?: WaveStyle; // the defenders' style (stays on a LAN host);  of the coming round, chosen before the attacker plans
  cry: WaveStyle; // what their captain shouts (true or a lie)
  whisper?: WaveStyle; // VB-2f: the style the man inside whispers for the coming round
  misheard?: number; // VB-2f: rounds in which he was wrong
  straw?: { road: number; men: number }; // VB-2f: men of straw on this road: they are seen till round 1 is over
  revolt?: number; // VB-2f: so many of the guard hold the angry villagers on the square
  lastA?: WaveStyle;
  away: number; // defenders who left the watch (bribed): they are back if the village holds
  inBoats: number; // attackers who went back to the boats
  fires: number; // houses set alight: each takes a share of the loot
  offered: boolean; // terms were offered once
  arms?: ArmsKind; // VB-1f: a living captain's village only
  dOrder?: WaveStyle; // LAN-4: the style the defending captain has ordered for the coming round (stays on a LAN host)
  waiting?: { untilTick: number; style: WaveStyle; block?: boolean; help?: boolean[]; citadel?: CitadelChoice }; // LAN-4: the attacker is ready, the defending captain still chooses
  believed?: boolean; // AI-1: the attacker answered their last shout: they lie more now
  asked?: { untilTick: number; style: WaveStyle }; // VB-1d: a living holder thinks about the terms; no answer = the storm, in this style
  lostA: number;
  lostD: number;
  rec?: OpenReport; // LOG-1: the report as it grows (stays on a LAN host)
}

/** AI-1: how a computer leads a storm. Bots are brave, cunning or careful; the bosun and the elders are steady. */
export type Nature = 'brave' | 'cunning' | 'careful' | 'steady';

export interface NatureParams {
  loss: number; // what the loss of ALL its men would cost, against 1 for a win
  dare: number; // it storms from this chance on
  wish: number; // it sends as few men as reach this chance
  quit: number; // in the fight: below this chance the boats go back
  whim: number; // how far a style strays from the best one
  deeds: number; // how much it likes secret deeds
  likes: Partial<Record<MindWhy, number>>; // added to the score of such a plan
  rush: number; // added to the score of a style
  volley: number;
  hold: number;
}

export interface BrainParams {
  firstLook: number; // battles in its head for each way to split the men
  secondLook: number; // ... for the best ways, with the things to carry
  best: number; // so many plans it chooses from
  sizes: number[]; // parties it thinks of, by the guess of the garrison
  pikes: number; // a rush against pikes is worth so much less
  itemCost: number;
  alarmCost: number;
  spyHidden: number; // so many hidden roads make a spy worth his price
  elderLook: number;
  elderSkill: number; // the battle skill he expects of those who come
  siege: { fearM: number; surer: number; hope: number }; // VB-2e: a sail this near ends a bot's siege; ...; the courage he thinks hunger will take
  natures: Record<Nature, NatureParams>;
}

export interface AssaultParams {
  exchanges: number;
  widthSide: number;
  widthGate: number;
  widthSquare: number;
  gateBonus: number;
  barricadeBonus: number;
  cartsBonus: number;
  citadelBonus: number;
  forestFactor: number; // round 1: the men on a side road come out of the bushes
  surpriseFactor: number; // round 1 at night with no alarm
  smokeFactor: number;
  pikesRushFactor: number;
  cannonShare: number; // grape at the gate in round 1: this share of the front falls
  brokenShare: number;
  repelledShare: number;
  takenSpirit: number;
  repelledSpirit: number;
  alarmSpirit: number;
  attackerSpirit: number;
  veteranSpirit: number;
  fireLootLoss: number;
  citadelMin: number;
  termsShare: number; // defenders who leave on terms take this share of the chest
  maxDeeds: number;
  splits: number[][];
  watches: Record<WatchKind, number[]>;
  armsBonus: number; // the right arms at the right moment
  elder: { sees: number }; // VB-1f: the chance that he sees where they go
  termsSeconds: number; // a living holder answers the terms within this time
  toArmsSeconds: number; // LAN-4: nobody storms a living captain's village sooner than this after his boats came in
  orderSeconds: number; // LAN-4: a captain on the walls has this long for his order when the attacker is ready
  alarmSeconds: number; // a bot waits so long before it attacks a village of a living captain: time to post the guard
  kinds: Record<AssaultKind, { spirit: number; cryTruth: number; gate: boolean; citadel: 'none' | 'house' | 'church'; pikes: boolean; cannon: boolean; bell: [number, number]; maxRounds: number; terms: number; buy: number }>;
  deeds: { spy: DeedChance; bribe: DeedChance; gate: DeedChance; revolt: DeedChance; buy: { goldPerMan: number; slope: number } };
  night: { lost: number; torchSpirit: number; fireLight: number; bonfire: number }; // VB-2c: without lights this share comes a round late; ...; the light of a fire against a hidden party; how often a village keeps a bonfire
  ambush: { share: number; kill: number; least: number; habit: number; rush: number; volley: number; hold: number; dark: number; cover: number; spirit: number; wary: number }; // VB-2c
  burn: Record<SmokeWay, BurnEffect> & { minWind: number; minutes: number; cost: number; homeCost: number; water: number }; // VB-2c
  guns: { full: number; gate: number; kill: number; spirit: number; earth: number; silence: number; crew: number; grape: number; cost: number }; // VB-2d
  relief: { villageM: number; shipM: number; share: number; keep: number; least: number; most: number; shipRounds: number; nearM: number; nearRounds: number; farRounds: number; night: number; spirit: number; blockShare: number; blockLeast: number; kill: number; back: number; flee: number }; // VB-2e
  siege: { watchSeconds: number; base: number; perRich: number; most: number; fed: number; hungry: number; wornMost: number; flee: number; flag: number; chest: number; leastMen: number; leastShare: number; picket: number; reliefLater: number; sortie: number; sortieNight: number; sortieShare: number; sortieLeast: number; sortieFactor: number; sortieFood: number; sortieSpirit: number; sortieRest: number }; // VB-2e
  spies: SpyParams; // VB-2f
  lieShift: number; // AI-1: when the attacker has just believed a shout, the next one is so much less often true
  bosun: { good: number; even: number; readySeconds: number; speed: number }; // VB-2a: the quick storm; AI-1: his words for the odds
  bot: { feintMen: number };
  brain: BrainParams;
}

/** VB-2f: the man inside, the men of straw, the villagers who rise. */
export interface SpyParams {
  truth: number; // how often the man inside is right
  counterGold: number; // what it costs to have spies watched for
  strawShare: number; // of the garrison: so many men of straw ...
  strawLeast: number; // ... and never fewer
  strawHabit: number; // a village left to itself puts them up on this share of the days
  revoltShare: number; // of the guard: must hold the square against the villagers
  revoltSpirit: number;
  revoltWorn: number; // a village that was not stormed rises only when a siege has taken this much courage
  revoltHungry: number; // hunger adds up to this to the chance
  informer: number; // ... an informer this
  doubt: number; // wrong so many times: a computer no longer listens to him
  walls: number; // ... and a captain on the spot leaves this share of it
  most: number;
}

export interface DeedChance {
  gold: number;
  night: number;
  day: number;
}
