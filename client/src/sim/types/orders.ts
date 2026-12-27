// AUD-3: standing orders, routes and the helmsman. Plain data types (see ../types.ts).
import type { BotState } from './bot';

/** SO-1: whom the helmsman can meet on the way, and what he may do. */
export type MeetKind = 'merchant' | 'warship' | 'pirate' | 'legend';

export type OrderAct = 'go' | 'evade' | 'stop' | 'attack';

/** SO-2: a village that would fire on you: go round it, go on, silence its guns, or silence them and be told to land. */
export type VillageAct = 'round' | 'go' | 'silence' | 'land';

/** SO-1: the standing orders of one captain (sim/orders.ts). */
export interface StandingOrders {
  shipId: number;
  merchant: OrderAct;
  warship: OrderAct; // a warship of another nation (at war with you)
  pirate: OrderAct; // a pirate or a renegade
  legend: OrderAct;
  village: VillageAct; // a village that would fire on you
  friends: boolean; // tell the friends in sight of every armed enemy that comes close
}

/** SO-1: the numbers of the orders (data/orders.json). */
export interface OrderParams {
  meetM: number; // a ship this close is a meeting
  clearM: number; // farther than this (or out of sight) ...
  clearSeconds: number; // ... for this long: the meeting is over
  berthM: number; // he passes a danger at this distance
  huntedSeconds: number; // her bow on us this long: she is after us, he runs
  unknownM: number; // a ship whose class nobody can tell yet counts as a warship this close
  legendM: number;
  legendClearM: number;
  evadeMaxSeconds: number; // he turns aside for one ship at most this long, then makes for the next point under full sail ...
  ignoreSeconds: number; // ... and lets her be for this long
  callAgainSeconds: number; // the helmsman calls the friends again in the same fight only after this long
  attackHullShare: number; // SO-2: with less of your hull left than this he breaks the attack off
  takeHullShare: number; // a trader with less hull than this is not fired on any more: he brings you alongside
  attackMaxSeconds: number; // this long without coming within attackReachM: he gives her up
  attackReachM: number;
  alongsideSeconds: number; // alongside this long and you have not boarded: on with the voyage
  villageSeeM: number; // a hostile village this close is a meeting when the order is to silence it
  villageStandM: number; // he lies this far to seaward of her guns
  villageRoomM: number; // ... with at least this much water round the spot
  portHomeM: number; // the route ends in a port this close: no turning away
  villageRoundM: number; // the way goes round a hostile village at this distance (her guns reach 220 m)
  whirlpoolRoundM: number;
  whirlpoolSeeM: number;
  man: ManParams;
}

/** ST-3: what the helmsman does about one enemy until you say otherwise: keep 80 / 140 / 250 m off her broadside on, get astern of her, or run. */
export type Manoeuvre = 'near' | 'mid' | 'far' | 'stern' | 'away';

/** ST-3: the numbers of the manoeuvres (data/orders.json `man`). */
export interface ManParams {
  nearM: number;
  midM: number;
  farM: number;
  giveM: number; // an order is taken for a ship no farther than this
  lostSeconds: number; // out of sight this long: the manoeuvre ends
  freeM: number; // running: this far away you are free
  sternM: number; // he crosses her wake this far astern
  sternArcDeg: number; // within this of her keel line, astern: here the broadside rakes
  sternReachM: number; // ... and no farther than this
  sideM: number; // on the way round he keeps this far off her side
  readySeconds: number; // he turns broadside on when a side is loaded, or will be within this
  leadMaxSeconds: number; // he aims at where she will be, this far ahead at most
  gainM: number; // side by side: 1 m/s faster for so many metres she is ahead ...
  gainMps: number; // ... at most this much
  mateM: number; // bots: a friend this close who fights the same enemy: I go for her stern
}

/** D73: the player's route. The autopilot steers the ship to each point in turn (rudder only; the sails stay the player's). */
export interface AutoRoute {
  shipId: number;
  points: { x: number; y: number }[]; // the points still ahead, the next one first
  tack: -1 | 0 | 1; // beating to the next point (headwind): +1 / -1 the tack, 0 straight at it
  tackSeconds: number; // how long on this tack (the bots' hysteresis)
  handSails?: boolean; // you touched the sails: the helmsman leaves them alone for the rest of this route
  // M4g (D106) the helmsman: what he knows and his plan to the next point.
  known?: string[]; // names of the islands he knows (your chart when the route was set, then what his lookout saw)
  legs?: { x: number; y: number }[]; // the way to the next point round the land he knows (turning points, the point last)
  legsFor?: { x: number; y: number }; // the point the legs were planned for
  later?: { x: number; y: number }[][]; // for the chart: the turning points between the later points (later[k]: from point k to point k + 1)
  lookSeconds?: number; // time since the lookout's last look
  replanSeconds?: number; // time since the last plan (no more than one plan per replanEverySeconds)
  narrow?: boolean; // the plan needed the narrow room (no way with shoreRoomM): its checks use the narrow grid
  groundings?: number; // times aground on this route
  wasAground?: boolean; // aground at the last think
  nearEnemy?: boolean; // an enemy warship was within enemyM at the last think (the ship then sails slower, F13)
  man?: { order: Manoeuvre; targetId: number; x: number; y: number; lost: number; tack: -1 | 0 | 1; tackSeconds: number; board?: 'port' | 'starboard'; way?: BotState['route'] }; // ST-3: a manoeuvre: it goes before the route, which waits
  // SO-1: the standing orders at work
  meet?: {
    kind: MeetKind | 'village'; act: OrderAct; id: number; x: number; y: number; seconds: number; clear: number; hunted?: number; side?: 1 | -1; hand?: number; tack: -1 | 0 | 1; tackSeconds: number;
    broke?: boolean; left?: number; settle?: number; rel?: number; board?: 'port' | 'starboard'; alongside?: number; way?: BotState['route']; // SO-2: the attack
  }; // the meeting going on (`hand`: the sails you had set)
  sailsBack?: number; // set the sails once to this: your own level from before the meeting
  ignore?: { id: number; untilTick: number }; // a ship he could not shake off: let her be for a while
  calledTick?: number; // the helmsman called the friends then (kept until the sea round you is clear)
  circles?: string; // the circles the plan goes round (a key: a change means a new plan)
  dodge?: Dodge; // NAV-1: the side he took to keep clear of a ship
  course?: number; // HC-1: a course by a click (radians): no points, no plan round the land, the sails stay yours
}

/** NAV-1: the side taken to keep clear of a ship (1: to starboard), and until when it is kept. */
export interface Dodge {
  side: 1 | -1;
  untilTick: number;
}

/** NAV-1: how a helmsman keeps clear of other ships (data/autopilot.json "clear", sim/clearance.ts). */
export interface ClearParams {
  roomM: number; // he wants this much water between the hulls
  openMps: number; // hulls closer than that already: the gap must open at least this fast
  lookSeconds: number; // he thinks both ships this far on ...
  stepSeconds: number; // ... in steps of this
  stepDeg: number; // he tries headings this far apart ...
  maxOffDeg: number; // ... up to this far off his course
  ironsCostDeg: number; // a heading into the wind counts as this many degrees worse
  otherSideCostDeg: number; // so does changing the side he has just taken
  holdSeconds: number; // he remembers that side this long
  landLookM: number; // no land within this on the new heading ...
  landLookSeconds: number; // ... or within this many seconds of sailing
  landRoomM: number; // ... and this much water to a shore through the whole turn
  corneredSails: number; // no clear heading: he takes sail in to this
}

/** M4g (D106): the helmsman's numbers (data/autopilot.json "helm"). */
export interface HelmParams {
  lookoutM: number; // the lookout sees land this far (less in fog)
  lookEverySeconds: number; // he looks round this often
  lookaheadSeconds: number; // the helmsman looks this many seconds of sailing ahead along the heading ...
  lookaheadMinM: number; // ... at least this far
  lookaheadLengths: number; // ... and at least this many ship lengths (a big ship turns wide)
  flipHoldSeconds: number; // after going about for a shore, no new turn for this long (a big ship needs it to come round)
  groundingsToGiveUp: number; // aground this many times on one route: the helm is yours
  enemyM: number; // an enemy warship this close slows the ship (the autopilot stays on, F13)
  enemySailsFactor: number; // F13: with an enemy in sight the helmsman sets this share of his sail level (0.75 = 25% slower)
  abortSails: number; // the sail level when he gives the helm back (unless you set the sails yourself)
  skipM: number; // the first metres of a leg not checked (the ship may lie close to a shore)
  legArriveM: number; // a turning point counts as reached this close
  replanEverySeconds: number; // the plan is made again at most this often
  shoreRoomM: number; // more room to the shore than the hull needs, for tacking (a narrow passage is planned without it) ...
  shoreRoomLengths: number; // ... at least this many ship lengths (a big ship tacks wide)
}

/** D73: the autopilot's numbers (data/autopilot.json). */
export interface AutopilotParams {
  maxPoints: number; // a route holds at most this many points (a fifth wipes the oldest)
  arriveM: number; // a point is reached this close
  sails: number; // the sail level the helmsman sets when the route starts (until you touch the sails)
  thinkEveryTicks: number; // the helmsman decides every this many steps
  clear: ClearParams; // NAV-1
  helm: HelmParams; // M4g (D106)
}
