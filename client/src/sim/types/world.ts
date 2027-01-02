// AUD-3: the world: everything above together; the arena, the captains, LAN. Plain data types (see ../types.ts).
import type { CaptainGoal } from '../captainGoals';
import type { Aboard, DiceGame } from './aboard';
import type { ElmoState, SirenState } from './myths';
import type { Boarding, Lifeboat } from './boarding';
import type { BotState } from './bot';
import type { ConvoyDue, ConvoyStat, Economy } from './economy';
import type { SimEvent } from './events';
import type { Ball, PendingShot, ShoreBattery } from './guns';
import type { LegendState } from './legends';
import type { AutoRoute, StandingOrders } from './orders';
import type { Happening, WeatherState, Wind } from './sea';
import type { ShipState } from './ship';
import type { FogState, ShipSight } from './sight';
import type { Contract, JobBook, TavernState } from './town';
import type { Told } from './told';
import type { TreasureState } from './treasure';
import type { Landing, Village, VillageIntel } from './village';

/** MP-1 (D107): a ship steered by a living person. */
export interface Captain {
  shipId: number;
  name: string;
  /** His side of a boarding (attack or defence) waits for his own plan (the boarding screen); false = AUTO. */
  manualBoarding: boolean;
  /** LAN-3: whom he sails for (absent: the side of the world, `World.captainSide`, as in Solo). `navy`: the nation of a navy captain. */
  side?: 'pirate' | 'navy' | 'renegade' | 'free';
  navy?: string;
  /** M4-4: he took a ship and has not decided yet: the prize waits struck (take / prize / sink / release). MP-2: `openedTick` for the LAN timer. */
  prizeWindow?: { prizeId: number; openedTick?: number };
}

/** MP-2 (D107): the timers of a LAN game (data/net.json): the world never waits longer than this for one person. */
export interface NetParams {
  prizeWindowSeconds: number; // the plunder window: then the bot rule decides (prizeChoiceFor)
  boardPlanSeconds: number; // a wave plan: then this wave is AUTO
  parleyAnswerSeconds: number; // an answer to a ransom offer or demand: then REFUSE
  respawnSeconds: number; // a sunk captain gets a new sloop after this (the screen asks for it; MP-3: the host does it)
  extrapolateMaxSteps: number; // MP-8: a late snapshot: the ships go on along their last way for at most this many steps, then stand still
  keyEverySeconds: number; // MP-8: a whole world (with the fog banks, which the client drifts itself in between) goes at least this often; the snapshots between are patches
  interpolationExtraSteps: number; // D108: the client draws this many steps (plus one snapshot gap) behind the newest snapshot
  interpolationMaxExtraSteps: number; // D108: and adds up to this much more when snapshots arrive unevenly
  snapshotEverySteps: number; // MP-3: the host sends the world to the clients every this many steps (2 = 15 times a second, 3 = 10)
  maxHumans: number; // MP-3: most living captains in one host game
  speedScale: number; // MP-7: every ship's speed in a LAN game (Solo plays x1.15 and may run time x2; the LAN is always x1). Host option --speed overrides
}

/** LIFE-1: the living sea of Solo and LAN (sim/fleet.ts): nations at war, lost ships replaced from the ports. Absent in the arena and in small test worlds. */
export interface FleetState {
  seed: number;
  navy: string; // the nation of a Navy captain
  due: { shipId: number; tick: number; x: number; y: number }[]; // lost ships: when the new one sails, and where the old one was lost
  lives: number; // new ships so far (for the names)
}

/** CR-1: somebody who saw what the free captain did and carries the news home. */
export interface Witness {
  shipId: number; // the ship that carries the news; of a boat: the sunk ship her men come from
  boat?: boolean; // survivors in a lifeboat
  guest?: boolean; // a ship of another side with those survivors aboard: she has no quarrel with him
  faction: string; // who will hear of it
  tellTick: number; // at the latest by then they know
  home?: { x: number; y: number }; // where she runs with it
}

/** CR-2: what a captain learns. */
export type CaptainSkill = 'combat' | 'navigation' | 'trade' | 'surgeon';

/** CR-0: the career of a free captain (his enemies are written on his ship: `ShipState.foes`). */
/** CR-4b: keep close and fire from your place; attack this ship; out of the fight and wait. */
export type SquadTemper = 'peaceful' | 'guard' | 'hunter'; // CR-4b3: whom she fights when he gives no order
export type SquadOrder = 'close' | 'attack' | 'away' | 'mend'; // CR-4b2: mend = lie to and mend, wherever she is

/** CR-4a: a companion of the free captain (sim/squad.ts). */
export interface Mate {
  shipId: number;
  farTicks?: number; // how long she has been far behind
  told?: boolean; // ... and he was told so
  order?: SquadOrder; // CR-4b: his order; absent: she judges by herself
  distM?: number; // CR-4b2, CLOSE: metres of water between the two hulls
  targetId?: number; // ... whom to attack; CR-5a: under 0 = no ship (sim/marks.ts)
  calmTicks?: number; // ... AWAY: how long the sea has been quiet
  wasPrize?: boolean; // ... ATTACK: she was somebody's prize already when he gave the order (to win her back)
  temper?: SquadTemper; // CR-4b3: absent = peaceful
}

/** ECO-1a: what his crews cost him (sim/upkeep.ts). */
export interface Upkeep {
  day: number; // the last day whose bill was made (or let off)
  rations: number; // food aboard: one man, one day; one store for all his ships
  stock: number; // the days of food a port fills up to
  crew: number; // how full a port keeps his crews (a share of the full crew)
  unpaid: number; // days in a row without full wages
  owed: number; // what the last day lacked
  hungry?: true;
  leftDay?: number; // the day men last went ashore for good
  foodOwed?: number; // a fraction of a gold piece
  bought?: { gold: number; alms?: true }; // this stay in port
  wrecked?: true; // his ship is lost: a new life begins with food
}

/** ECO-1b: where shared gold came from. */
export type HeapKind = 'prize' | 'hold' | 'ransom' | 'chest';
export type Heap = Partial<Record<HeapKind | 'duty' | 'crown', number>>; // duty, crown: taken before it came to him (told, not shared)
export type ShareHow = 'brothers' | 'fair' | 'mine';
export type ShareAnswer = ShareHow | 'always' | 'ask';

/** ECO-1b: the plunder and the crew (sim/shares.ts). */
export interface Shares {
  heap?: Heap; // not shared yet
  card?: true; // the crew asks
  always?: true; // by the custom, unasked
  greed?: number; // times in a row he kept all
  angryUntil?: number; // tick
  mutiny?: true; // some leave in the next port
  brothersDay?: number; // the day the Brotherhood last heard of it
}

export interface CareerState {
  shipId: number;
  upkeep?: Upkeep; // ECO-1a
  shares?: Shares; // ECO-1b
  strikes: Record<string, number>; // stray balls that hit a side that is not his enemy yet
  struckBy: number[]; // ships that fired on him first: he may answer
  xp?: number; // CR-2: his fame, from deeds; the level follows from it (absent: a career older than CR-2)
  skills?: Partial<Record<CaptainSkill, number>>; // CR-2: points spent
  hurt?: { men: number; tick: number }; // CR-2: men lost in the fights since the surgeon last worked, and when the last one fell
  witnesses?: Witness[]; // CR-1: who saw him and has not told yet
  purse?: number; // the gold saved from a lost ship, for the new life
  letter?: { from: string; against: string; paid: number; ships: number; share?: number }; // CR-3a: his letter of marque: whose, against whom, what it brought so far
  pardons?: Record<string, number>; // CR-3a: how often each side forgave him (the next time costs more)
  caught?: Record<number, { faction: string; shipClass: string }>; // CR-3a: ships he holds and has not decided about: the reward waits for that
  squad?: Mate[]; // CR-4a: the ships that sail with him
  closeM?: number; // NAV-2: the distance of his last order CLOSE
  temper?: SquadTemper; // CR-4b3: the temper he chose last: a new companion begins with it
  quarrels?: { id: number; hits: number; untilTick: number; fired?: number; his?: number }[]; // CR-4a: who fired on him, or whom he fires at: his companions' business for a while. CR-4b3: `fired` = her hits on him or his companions, `his` = his hits on her
  mark?: { id: number; untilTick: number }; // CR-5a: what he fired at last that is no ship (sim/marks.ts)
  sunk: number;
  taken: number;
  villages: number;
  lost: number; // ships he lost
  bestGold: number;
}

export interface World {
  /** NET-1: only on the page of a LAN captain: this world holds what he sees and no more (net/captainView.ts); what he cannot work out from it, the host tells him here. */
  told?: Told;
  tavern?: TavernState; // TAV-1: the rumours bought (sim/tavern.ts)
  fleet?: FleetState;
  lamps?: { ports: number[]; houses: number[] }; // LS-3b: the harbour lamps and lighthouses now (0 out, 0.5 dim, 1 burning), once a second (sim/daylight.ts stepLamps)
  economy?: Economy; // E1-1: made at the first step (sim/economy.ts)
  convoyStats?: Record<number, ConvoyStat>; // UI 5: per ship: caravans joined, brought home, fought for, reward gold
  convoyDue?: ConvoyDue[]; // UI 5: voyages that have just ended in port, open for 60 s for the members to arrive
  caravanSeq?: number; // Squadrons 3: how many caravans have been numbered so far
  speedScale?: number; // AUD-1c: every ship's speed in this battle x this (the simulation writes its tuning here for the helmsmen; absent = 1)
  easy?: true; // EASY-1: the rules of the cabin boy (sim/easy.ts)
  tick: number; // how many simulation steps have run
  rngState: number; // the seeded random generator (sim/random.ts)
  wind: Wind;
  ships: ShipState[];
  balls: Ball[];
  pendingShots: PendingShot[];
  nextBallId: number;
  events: SimEvent[]; // cleared at the start of every step
  bots: BotState[]; // ships steered by the computer (sim/bot.ts)
  boardings?: Boarding[]; // M4-2 (D93): ships locked together in a boarding
  /**
   * MP-1 (D107): the living captains (Solo: one; the LAN game: one per person). Each has his own boarding mode and his
   * own plunder window (sim/captains.ts). Absent = no person (arena, bot tests).
   */
  captains?: Captain[];
  /** MP-2 (D107): LAN rules: the world never stops for one person; windows close by timers (data/net.json). Absent = Solo. */
  net?: boolean;
  /** M4-5 (D84): boats with the survivors of sunk ships; a ship that touches one takes the men aboard. */
  lifeboats?: Lifeboat[];
  /** LS-1 (D110): things to find at sea (flotsam, bottles, castaways), sim/happenings.ts. */
  happenings?: Happening[];
  /** LS-2 (D110): night and day; no field = always day (sim/daylight.ts). */
  daylight?: { startS: number };
  /** LS-3 (D110): rain, squalls, snow, waterspouts (sim/weather.ts); no field = always fair. */
  weather?: WeatherState;
  happeningSeq?: number;
  /** LS-1: the happenings' own seeded random numbers (adding them changes no other dice). */
  happeningRng?: { rngState: number };
  /** LS-4 (D110): treasure maps, digging, secret places (sim/treasure.ts); own dice inside. */
  treasure?: TreasureState;
  /** LS-5 (D110): whirlpools, the Flying Dutchman, the kraken (sim/legends.ts); own dice inside. */
  legends?: LegendState;
  /** D73: a ship's own route (autopilot): the helmsman steers it through these points, rudder only (sim/autopilot.ts). */
  routes?: AutoRoute[];
  /** SO-1: the captains' standing orders for the helmsman, one entry a ship (sim/orders.ts). Absent: he keeps the route. */
  orders?: StandingOrders[];
  /** The shore batteries' timers, one entry per port (sim/shore.ts). Made at the first step if absent. */
  shore?: ShoreBattery[];
  /** The auto-bot arena: every ship is a bot, each fights for itself (sim/arena.ts). Absent in a normal game. */
  arena?: ArenaState;
  /** M3 step 6 (D44): pairs of ships that just collided: no new damage between them before `untilTick`. Absent = none. */
  contacts?: { a: number; b: number; untilTick: number; avoidUntilTick?: number }[];
  /** M4f-2: pairs that just ended a boarding without a capture: no hits between them before `untilTick` (sim/truce.ts). */
  reborn?: { shipId: number; captorId: number; port: number; untilTick: number; deeds: number }[]; // UI 4: re-born (sold) ships and the captor they must not meet
  deeds?: Record<number, number>; // UI 4: how many ships each ship has captured or sunk
  truces?: { a: number; b: number; untilTick: number }[];
  helpCalls?: Record<number, number>; // 13c: the tick of the last call for help of each captain (the cooldown)
  /** M4b (D41): what every ship has seen of the others (sim/perception.ts). Made at the first update if absent. */
  sight?: ShipSight[];
  /** M4b step 5a: fog banks for the rules (sim/fog.ts). Absent = clear air everywhere. */
  fog?: FogState;
  /** M4b step 5a: ships that fired lately: heard and seen by their smoke within revealM until `untilTick`. */
  gunfire?: { shipId: number; untilTick: number }[];
  /** VIL-1: the villages (absent in the arena), the landings going on, and what each side knows of the villages (by side key). */
  villages?: Village[];
  postOrders?: Record<string, { tick: number; villageId: number }>; // VIL-8: the last order each side gave
  landings?: Landing[];
  villageIntel?: Record<string, Record<number, VillageIntel>>;
  /** VIL-1: the side the captains sail for (Solo and LAN; absent in the arena): a renegade captain holds villages for himself alone. */
  captainSide?: 'pirate' | 'navy' | 'renegade' | 'free';
  /** FUN-1: life on board of every captain's ship, by ship id (sim/aboard.ts), and the games of dice going on (sim/dice.ts). */
  aboard?: Record<number, Aboard>;
  dice?: DiceGame[];
  /** FUN-2: the sirens (sim/sirens.ts) and St Elmo's fire (sim/elmo.ts). */
  sirens?: SirenState;
  elmo?: ElmoState;
  career?: CareerState; // CR-0: the free captain of a career (sim/career.ts)
  /** MP-13: the goals of the captains of a LAN game, by name (sim/captainGoals.ts); absent in Solo and the arena. */
  goals?: Record<string, CaptainGoal>;
  /** LS-6: the carry contracts taken from a port's board (one a ship). */
  contracts?: Contract[];
  jobBook?: JobBook; // QB-1
  goalSeed?: number; // MP-13: mixed into the goal seeds (the host's seed)
  /** MP-12: who hurt which ship (damage ledger, enemies only), the winning points of every ship and the sinkings credited (sim/credit.ts). */
  credit?: { damage: Record<number, Record<number, number>>; points: Record<number, number>; sinks: Record<number, number> };
}

/** One bot of the arena and its score. */
export interface Pilot {
  shipId: number;
  number: number; // shown as "#3"
  name: string;
  wins: number; // ships it sank
  losses: number; // times it was sunk
  balls: number; // balls it fired
  hullHits: number; // balls of its own that hit an enemy hull
  sinceSeconds: number; // how long its present ship has been afloat
  escapes?: number; // M3 step 7a: times it was shot at, hurt, and got away alive (half a win each)
  escapePoints?: number; // M3 step 7b: what those escapes are worth (traders: 1 into port, 0.25 at sea)
  captures?: number; // M4-3: ships it took by boarding (also counted in wins)
  gold?: number; // M4-4b: plunder from its boardings and the sale of its prizes
  prizesSold?: number; // M4-4b: its prizes that reached a port (half a point each)
  points?: number; // MP-12: winning points by contribution (sinkings shared by damage, a capture 1); absent = wins
}

export interface ArenaState {
  pilots: Pilot[];
  totalWins: number;
  peace: boolean; // after winsToPeace wins nobody attacks any more
  respawns: { shipId: number; seconds: number }[]; // sunk ships come back after this many seconds
  retargetSeconds: number; // until the next choice of targets
  seed?: number; // M4b 5b-2: the arena's seed (a respawn gets its birth flag back)
  /** M3 step 7a: ships under attack: who hit them and how long ago (for "got away alive"). */
  threats?: { shipId: number; byShipId: number; quietSeconds: number }[];
  /** ... and who already got away from whom in this life (one half win per pair and life, not one at every dash into safe water). */
  escapedFrom?: { shipId: number; byShipId: number }[];
  /** M4-3: ships taken by boarding whose prize voyage has not ended yet (counted once as a loss; they come back when it ends). */
  taken?: number[];
}

/** MP-12: how the winning points of a sinking are shared (data/credit.json). */
export interface CreditParams {
  hullWeight: number;
  sailWeight: number;
  crewWeight: number;
  lastBallShare: number; // the last ball's shooter gets this share of the point on top
  sinkPoints: number;
  capturePoints: number; // points of one capture by boarding (to the boarder)
}

/** Live tuning numbers (lil-gui sliders). Not game rules: they help us find the right feel. */
export interface Tuning {
  speedScale: number; // multiplies every ship's speed; 1 = the numbers in ships.json
  windDrift: boolean; // let the wind wander slowly (plan 4.2)
  seaEvents?: boolean; // LS-1: false switches the finds at sea off (tests that count every die)
  huntPlayer?: boolean; // TEST only (M4b 5b-2): warships and pirates are told where you are every 20 s (a rumour reaches them); it breaks "bots do not cheat", so it is off by default and the logs say TEST
}

export const DEFAULT_TUNING: Tuning = { speedScale: 1, windDrift: true };
