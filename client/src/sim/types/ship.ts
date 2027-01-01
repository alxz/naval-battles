// AUD-3: the ship: her class, her state, how she sails, damage and repair. Plain data types (see ../types.ts).
import type { AmmoType, Side } from './guns';

/** Fixed numbers for one class of ship. Loaded from `data/ships.json`. */
export interface ShipParams {
  name: string;
  rig: string; // key into polars.json: "foreAndAft", "mixed" or "square"
  length: number; // game metres, bow to stern
  beam: number; // game metres, side to side
  maxSpeed: number; // m/s at the best wind angle, full sails, full wind
  speedTimeConstant: number; // seconds: after this time the speed has made 63% of a change
  turnRate: number; // rad/s with the rudder fully over and good steerage
  minSteerShare: number; // 0..1: share of turnRate left when the ship barely moves
  gunsPerSide: number;
  reloadSeconds: number; // base reload time of one broadside
  hullPoints: number; // at 0 the ship sinks
  hullHeight: number; // metres from the water to the deck edge (hull hit zone)
  mastHeight: number; // metres from the water to the mast top (rigging hit zone above the hull)
  mass: number; // tons; in a collision the lighter ship suffers more
  crew: number; // sailors with a full crew (plan 4.10)
  sailCrew: number; // M3 step 7a: the men needed to sail her; with them aboard she keeps (almost) her full speed
  sailPoints: number; // how much shot the rigging takes before the sails are gone (M3 step 4)
  polar?: string; // M3 step 7a: key into polars.json when the class sails differently from its rig (the fluyt's tall masts); absent = rig
  cargoMin?: number; // M3 step 7a, traders: the hold is this full (0..1) at the least when she comes to sea ...
  cargoMax?: number; // ... and at the most
  goldMin?: number; // M4-2 (D94): the gold she carries (placeholder until the M5 economy), rolled the first time it is needed ...
  goldMax?: number; // ... up to this
  holdT?: number; // M4-2: the hold in tons (plunder moves cargo from hold to hold)
  valueGold?: number; // M4-2: what the ship is worth (a prize sold in port gives half, M4-3)
  ladenSlowdown?: number; // a full hold takes this share off her speed (0.15 = 15%)
  sternGuns?: number; // M3 step 7b: stern chasers firing astern (absent = none)
  bowGuns?: number; // M3 step 7c: bow chasers firing ahead, round shot only (absent = none)
  trader?: boolean; // M3 step 7b: a merchant: sails a trade run, runs from enemies, gets more for reaching port alive
}

/** One point of a polar table: at this wind angle the ship makes this share of maxSpeed. */
export interface PolarPoint {
  twaDeg: number;
  share: number;
}

/** How a rig sails at each wind angle. Loaded from `data/polars.json`. */
export interface Polar {
  name: string;
  noGoDeg: number; // closer to the wind than this, the sails give no drive
  points: PolarPoint[]; // sorted by twaDeg
}

/** SH-1: the places of a ship that a shipyard makes better. */
export type RefitPlace = 'hull' | 'guns' | 'sails';

/** REP-1: why a side thinks better or worse of him. */
export type ReputeWhy = 'job' | 'service' | 'dropped' | 'theft' | 'cheat' | 'attack' | 'hunt' | 'huntOff' | 'warship' | 'havenSale' | 'ransom' | 'dutchSaved' | 'peace' | 'gold' | 'boy' | 'helped' | 'shared'; // FUN-1: boy: a stowaway put ashore

/** REP-1: a captain's name with the five sides (sim/standing.ts). It goes with the man, not with the ship. */
export interface Repute {
  points: Record<string, number>; // -10 .. +10 by side; absent = 0
  drops?: Record<string, number>; // jobs dropped in a row, by side
  shut?: Record<string, number>; // houses that give him no work until this step (houseKey)
  words?: { side: string; by: number; why: ReputeWhy }[]; // the last things said of him, the newest first
}

/** The changing state of one ship. */
export interface ShipState {
  unseen?: true; // NET-1: only on the page of a LAN captain: she is out of his sight, the rest of this entry says nothing (net/captainView.ts)
  name?: string; // LIFE-1: the ship's own name (data/shipNames.json); a new life gets a new one
  homeClass?: string; // LIFE-1: ... and the class
  homeNation?: string; // LIFE-1: the flag she was launched under: a lost ship is replaced under it
  home?: number; // E1-2: a merchant's home port (index)
  consign?: { from: number; to: number; good: string; guild?: boolean; insured?: boolean }; // E1-2: what she carries, from which port to which
  id: number;
  shipClass: string; // key into the ships data, e.g. "sloop"
  x: number; // metres
  y: number; // metres
  headingRad: number;
  speed: number; // m/s
  rudder: number; // -1 (turn left) .. +1 (turn right)
  sailLevel: number; // 0 .. 1
  aground: boolean; // true after the last step hit land
  groundedSteps?: number; // E1-4: steps in a row aground (sim/towFree.ts)
  clearSteps?: number; // AG-1: a captain: steps afloat since he last touched (a short float does not start the count again)
  towSteps?: number; // AG-1: a captain: steps his own boats have been pulling
  elevationDeg: number; // gun elevation, 0 .. maxElevationDeg
  reloadPort: number; // seconds until the port battery is ready (0 = ready)
  reloadStarboard: number;
  reloadStern?: number; // M3 step 7b: seconds until the stern chasers are ready (absent = ready)
  seamanship?: number; // M3 step 7c: the crew's seamanship, speed x this (0.85..1.2; absent = 1)
  reloadBow?: number; // M3 step 7c: seconds until the bow chasers are ready (absent = ready)
  nation?: string; // M3 step 7b: the flag it sails under (view/flags.ts nations); 'pirates' frightens traders more
  hull: number; // hull points left
  sunk: boolean; // a sunk ship stays in the list (for the picture) but takes no part any more
  haggle?: number; // CR-2: the free captain's skill in trade: what yards and repair cost him, a factor (absent = 1)
  cheer?: { guns?: boolean; mend?: boolean }; // FUN-1: a cheerful crew loads or mends faster now (written by sim/aboard.ts)
  grim?: { unpaid?: true; hungry?: true; greedy?: true }; // ECO-1a: his crew is angry or hungry: it loads slower (written by sim/upkeep.ts)
  repute?: Repute; // REP-1: what each side thinks of her captain (a person only; absent = a stranger to all)
  battleSkill: number; // the captain's Battle skill 0..10 (plan 4.4 and 4.7); 4 for everyone until captains come (M6)
  team: number; // ships of different teams are enemies (0 = you, 1 = the bots, for now)
  refit?: Partial<Record<RefitPlace, number>>; // SH-1: what a shipyard did to her, by place: level 1 or 2 (absent = as built)
  wounds?: Partial<Record<WoundKind, number>>; // ST-2: open wounds and their size 0..1 (absent = none)
  gunsOut?: BrokenGun[]; // BT-1: the broken guns, the one in work first (absent = all whole); `wounds.gun` is the work left on it
  mendFirst?: WoundKind; // ST-2: what the captain wants mended first (absent = the usual order)
  woundedBy?: number; // ST-2: who made the last wound (she sinks by it: his win)
  repairing: boolean; // the crew is mending the hull this step (sim/repair.ts); set by the simulation
  /**
   * Port law (D40): set when this ship broke the peace of a port. `port` = index into the list of ports.
   * `forgiveLeft` = seconds it must still stay away (it only runs down beyond the port's law range).
   * Absent = a law-abiding ship.
   */
  offender?: { port: number; forgiveLeft: number };
  offences?: number; // E1-2b: breaches of port law in this life
  tollPaid?: number[]; // VIL-8: villages this voyage has paid its toll to
  tollOwed?: number[]; // VIL-8: ... and could not pay: their guns fire at her
  falseFlag?: string; // M4b step 5b-2 (D82): a pirate shows this flag from afar and hoists the black one close in (until it is a renegade)
  // M3 step 4. Absent = as good as new (a full rigging, a full crew, round shot, the starting stock).
  // Read them through sim/condition.ts and sim/ammo.ts, which fill in those defaults.
  sails?: number; // sail points left (0 .. the class's sailPoints)
  crew?: number; // sailors left (0 .. the class's crew)
  cargo?: number; // M3 step 7a: how full the hold is, 0..1 (traders only; absent = empty)
  ammo?: AmmoType; // what the next broadside is loaded with
  gunReload?: Partial<Record<Side, number[]>>; // GN-1: seconds until each gun of a battery is loaded again (absent = all loaded)
  ammoCarry?: number; // GN-1 / GN-3: the share (0..1) of a broadside of chain or grape fired by aimed fire and not yet paid for
  ammoLeft?: { chain: number; grape: number }; // broadsides of each left; round shot is not counted yet (bought in port in M5)
  /** M4-1 (D92): it has struck its colours to `byShipId`: sails down, no fire, a white flag. `aloneSeconds`: how long the captor has been away (re-hoists at rehoistSeconds). */
  struck?: { byShipId: number; seconds: number; aloneSeconds: number };
  gold?: number; // M4-2 (D94): the gold aboard (rolled from goldMin..goldMax the first time it is needed)
  debt?: number; // E2-3: what her captain owes to the Crown of her flag (a player only)
  repairOwed?: number; // E2-3: a fraction of a gold piece of repair not yet paid
  bounty?: number; // E2-4: the price on an outlaw's head (gold), raised by every merchant he sinks or takes
  debtSeen?: number; // E2-3: her gold when the debt was last looked at (half of every gain above it pays the debt back)
  lanterns?: boolean; // LS-2: false = lanterns put out (dark at night); undefined or true = lit
  veterancy?: number; // M4e-2: the crew's boarding veterancy 0..1 (snipers aim better)
  boardRopes?: number; // M4e-2: grapples aboard (refilled free in port until the M5 market)
  boardPikes?: number; // BS-1a: pikes aboard (some break in a boarding; refilled free in port)
  boardItems?: number; // M4e-2: boarding items aboard (grape, grenades, nets, armour, rum; one each per wave)
  boardCooldown?: number; // M4-2: seconds until it may try to board again (after a boarding was repelled)
  /** CR-0: the sides (nations, pirates) that hunt this free captain's ship; absent: at peace with all, or no free captain. */
  foes?: string[];
  patron?: string; // CR-3a: whose letter of marque her captain holds: that nation's ports treat her as their own
  /** M4-3 (D94): a prize under a prize crew of `captorId`, sailing to a port to be sold; it can be retaken. `team` / `nation`: what it was before. */
  prizeOf?: { captorId: number; seconds: number; bestPortM?: number; valueGold: number; team: number; nation?: string; own?: boolean; hitSeconds?: number[]; shelled?: number; auction?: number; auctionHeadingRad?: number; auctionPort?: number; portSeconds?: number }; // hitSeconds / shelled: M4-7, hits from the captor's own side and how many of them cut the price
  abandoned?: boolean; // M4-4: the hull the player left when he took a prize as his new ship (it goes down empty)
}

/** M4c-2: headway against the wind (data/upwind.json). All ships have it from the start; a skilled crew makes more of it. */
export interface UpwindParams {
  minMps: number; // speed with the bow dead into the wind (before the crew's skill)
  edgeMps: number; // speed at the edge of the no-go angle (before the crew's skill)
  topMps: number; // no crew makes more than this
  skillGain: number; // how fast it grows with seamanship: factor = 1 + skillGain x (seamanship - 1)
  minSkillFactor: number; // the worst crews still make this share
}

/** M3 step 7c: the ranges of the bot skills (data/skills.json, sim/skills.ts). */
export interface SkillParams {
  seamanshipMin: number;
  seamanshipMax: number;
  turnPerSeamanship: number;
  gunneryMin: number;
  gunneryMax: number;
  neutralGunnery: number;
  reloadPerGunnery: number;
  lonerShare: number;
  lonerCrowd: number;
  packCrowd: number;
  fleeEdgeWeight: number;
}

/** Collisions and repair (data/damage.json). */
/** ST-2: what a hard hit may leave besides the hull points (sim/wounds.ts). */
export type WoundKind = 'fire' | 'leak' | 'rudder' | 'mast' | 'jib' | 'gun'; // BT-1: jib (the fore sail), gun

/** BT-1: the two sides of guns, and the parts of the hull a ball can come in at (sim/parts.ts). */
export type Broadside = 'port' | 'starboard';
export type ShipPart = 'waterline' | 'bow' | 'stern' | Broadside;
export interface BrokenGun {
  side: Broadside;
  gun: number; // 0 at the stern
}

/** ST-2: the numbers of the wounds (data/wounds.json). Shares are of the full hull or the full sails. */
export interface WoundParams {
  chance: { fire: number; leakWater: number; leakHigh: number; rudderStern: number; mastRound: number; mastChain: number; gun: number; jib: number }; // for one ball that hits there
  parts: { waterShare: number; endShare: number }; // BT-1: the waterline is this share of the hull's height, the bow and the stern this share of her length
  fireStart: number; // the size of a new fire (it grows)
  fireGrowsPerSecond: number;
  fireHullPerSecond: number; // at size 1
  fireSailsPerSecond: number;
  leakHullPerSecond: number;
  rudderTurn: number; // the turning left with a fresh rudder wound
  mastSpeed: number; // the speed left with a fresh mast wound
  jibTurn: number; // BT-1: the turning left with a torn fore sail
  mendSeconds: Record<WoundKind, number>; // a full crew, from size 1
  leastWork: number; // the slowest a short crew works (share of a full one)
}

/** ST-1: which end of the ship a ball came in at when it flies along the deck. */
export type RakeEnd = 'bow' | 'stern';

/** ST-1: what a ball along the deck does more than a ball across it. */
export interface RakeEffect {
  crew: number; // men lost x this
  hull: number; // hull points x this
  gunChance: number; // round shot: the chance that a loaded gun is thrown over and must be loaded anew
}

export interface DamageParams {
  /** ST-1: raking fire: a ball within arcDeg of the keel. signArcDeg: the RAKE sign is a little stricter, so it never promises too much. */
  rake: { arcDeg: number; signArcDeg: number; stern: RakeEffect; bow: RakeEffect };
  collision: {
    minClosingSpeed: number; // m/s: slower contacts do only the scrape (scrapeHull), not the ram formula
    scrapeHull: number; // M3b 3i: hull points of every touch, however slow (shared by mass: the lighter ship loses more)
    // M3 step 6 (D44): damage = hullPerMps2 x (closing - minClosingSpeed)^2 x mass share x place x own-speed factor
    hullPerMps2: number; // hull points per (m/s)^2 above the minimum, for two ships of equal mass
    bowFactor: number; // a ship that hits with its bow takes only this share (the bow is strong)
    bowArcDeg: number; // "with its bow" = the other ship lies within this angle of dead ahead
    sideArcDeg: number; // struck "amidships" = within this angle of the beam (full damage)
    endFactor: number; // struck near the bow or the stern (not amidships, not with its own bow)
    alongsideDeg: number; // hulls within this angle of each other (either way) = side against side...
    alongsideFactor: number; // ...and both take only this share
    pairPauseSeconds: number; // after a damaging contact the same two ships take no new damage for this long
    avoidSeconds: number; // ...and the bots of the pair steer clear of each other this long
    maxHullShare: number; // one collision takes at most this share of a ship's full hull (a head-on crash is bad, not fatal)
    speedKept: number; // share of its speed a ship keeps after a damaging collision
    gapM: number; // metres of water left between the hulls after they are pushed apart
  };
  repair: {
    seaMaxShare: number; // repair at sea mends the hull up to this share of the full hull
    maxSails: number; // only with the sails at or below this (almost stopped)
    safeRange: number; // only with no enemy afloat within this many metres
    sharePerSecond: number; // share of the full hull mended per second
    sailsMaxShare: number; // the crew mends the sails at sea up to this share
    sailsPerSecond: number; // share of the full sails mended per second at sea
  };
  /** A badly damaged ship sails slower (M3 step 1b). */
  slowdown: {
    startShare: number; // below this share of the hull the ship slows down
    minFactor: number; // at hull 0 the target speed is this share of what it would be
    freeSpeed: number; // m/s: speeds up to this are never cut (a wreck can still crawl into port)
  };
  /** A short-handed ship sails and turns worse (M3 step 4b): nobody to trim the sails and haul the braces. */
  crew: {
    // M3 step 7a: a ship needs only its sailing crew (ShipParams.sailCrew) to keep its speed.
    speedMinFactor: number; // with no crew left the target speed is this share (a straight line up to the sailing crew)
    speedLossFull: number; // with exactly the sailing crew left the speed is 1 - this x the share of men lost (a small loss)
    turnMinFactor: number; // with no crew left the turn rate is this share
    accelSlowdown: number; // speeding up and slowing down take 1 + this x the share of men lost times longer
    crowdPerMetre: number; // a ball kills guns.crewKill men on a deck this crowded (men per metre of length); fewer on an emptier deck
    grapeCoverHeightM: number; // grape kills fewer men behind sides higher than this (x this / hullHeight)
  };
  /** AG-1: a captain aground: the boats are offered after offerSeconds, pull for towSeconds; afloat for clearSeconds ends it. */
  aground: { offerSeconds: number; towSeconds: number; clearSeconds: number };
  /** A neutral port ("Open Sea" package C). */
  port: {
    safeRange: number; // metres round the anchorage: no ship here can fire or be damaged
    dockRange: number; // within this of the anchorage a ship can repair
    maxDockSpeed: number; // ... if it moves no faster than this, m/s
    maxShare: number; // the port mends the hull up to this share of the full hull
    sharePerSecond: number; // share of the full hull mended per second in port
    sailsPerSecond: number; // share of the full sails mended per second in port (up to all of them)
    crewPerSecond: number; // sailors who join per second in port (until the tavern comes in M5)
    berths: number; // ships that can lie at the anchorage at once (M3 step 5)...
    berthsInlet: number; // ...fewer in a small harbour up an inlet
    towMps: number; // M3 step 6c: in a harbour, boats tow a ship with any sail set at least this fast (even into the wind)
    towPathM: number; // ...up an inlet: within this many metres of its middle line
    /** Port law (D40): firing in safe water is allowed but punished. */
    law: {
      shooterHullShare: number; // a broadside fired unlawfully in safe water costs the shooter this share of its full hull
      damageFactor: number; // a ball that hits a law-abiding ship in safe water does only this share of its damage
      shotNearM: number; // MP 19: a ball down this close to a protected ship in safe water counts as a shot at her
      leaveFactor: number; // the shore guns fire at an offender within safeRange x this of the anchorage
      forgiveSeconds: number; // an offender must stay beyond that range this long to be pardoned
    };
  };
}

/** Renegades and false flags (data/renegade.json, D82). */
export interface RenegadeParams {
  hiddenMaxShare: number; // E1-2b: no warship turns hidden pirate while this share of the warships is pirate already
  renegadeOffences: number; // E1-2b: this many breaches of port law in one life make a renegade
  checkEverySeconds: number; // how often the rules look at every bot
  idleSeconds: number; // a bot that sank nobody this long (and is alive) may change its flag
  idleChance: number; // ... with this chance at each check
  hoistM: number; // a false flag comes down this close (the black flag goes up)
  falseFlagShare: number; // share of the pirates that start under a false flag
  traderPirateShare: number; // MP 19: of the traders the lot made pirates, so many stay pirates (hidden)
  ramsMin: number; // the bot with the most rams is a renegade, if it has at least this many
}
