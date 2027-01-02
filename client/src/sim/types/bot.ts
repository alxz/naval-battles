// AUD-3: the bots and their numbers. Plain data types (see ../types.ts).
import type { Side } from './guns';
import type { Dodge } from './orders';

/** What a bot is doing now (plan 4.9: a state machine). */
export type BotMode = 'chase' | 'engage' | 'breakOff' | 'flee' | 'repair' | 'port' | 'outlaw' | 'idle' | 'finish' | 'ram' | 'trade' | 'board';

/** ST-1: how a bot captain likes to fight: with guns from afar, close and over the rail, or without risk. */
export type CaptainCharacter = 'gunner' | 'boarder' | 'careful';

/** ST-1: how a character differs from the usual bot (data/bots.json `characters`); what is absent is as usual. */
export interface CharacterParams extends Partial<Pick<BotParams, 'grapeRangeM' | 'grapeLeaveM' | 'ramChance' | 'leaveOdds' | 'leaveChance' | 'fleeHullShare'>> {
  share: number; // of the warship captains
  rangeShiftM: number; // metres added to the distance the bot likes
  aimErrorFactor?: number; // its error of the range x this
  seeksStern?: boolean; // of two loaded sides it takes the one whose course leads past the stern of the enemy
  chainFirst?: boolean; // chain shot into the sails first, while they still draw
  chainRangeM?: number; // ... from this close (chain flies about 140 m); with her sails torn it goes back to its own distance
  boardRatioFactor?: number; // the crew advantage it asks for before boarding x this
}

/** What makes one bot different from another, drawn once when it is created (seeded random). */
export interface BotPersonality {
  preferredRange: number; // metres it likes for a broadside fight
  patienceSeconds: number; // how long it chases without gaining before it gives up
  aimErrorSigmaDeg: number; // how well it judges the elevation (smaller = better gunner)
  courage?: number; // M3 step 7b: 0..1; it leaves a fight when its fear grows above this (absent = 0.7)
  character?: CaptainCharacter; // ST-1: warships only (absent = the usual bot)
  loner?: boolean; // M3 step 7c: true = avoids enemies others hunt, false = joins them (a pack bot), absent = neither
}

/**
 * A bot's memory. It lives in the world state (plain data), so saves and tests
 * repeat exactly. The bot changes its ship only through commands, like the player.
 */
export interface BotState {
  dodge?: Dodge; // NAV-1: the side it took to keep clear of a ship
  shipId: number;
  place?: { id: number; settle?: number; rel?: number; board?: 'port' | 'starboard'; way?: BotState['route'] }; // CR-5a: a companion at work on a target that is no ship
  aimSettle?: number; // GN-3: how far (0..1) its guns have settled on the enemy (settleStep)
  aimRelRad?: number; // GN-3: the bearing of its aim point from the bow when it last thought
  escortOf?: number; // Squadrons: the leading trader of the caravan this warship guards (sim/convoy.ts)
  caravanOf?: number; // Squadrons 2: the leading trader of the caravan this trader sails with (absent: a leader or a lone trader)
  wait?: { seconds: number }; // Squadrons 2: a trader lying in port for an escort (up to waitS)
  waitCooldown?: number; // Squadrons 2: seconds before this trader may wait again (after it left the port)
  caravanNo?: number; // Squadrons 3: the serial number of the caravan this ship belongs to (view only: the badge and the colour)
  hold?: { seconds: number; on: boolean }; // CV-1: a leader at sea waits for her guard: how long this time, and whether she waits now
  escortRecall?: boolean; // VIL-9: this escort has gone too far from its caravan and is sailing back
  collectId?: number; // VIL-9: the village of its own side whose chest this bot is fetching
  escortAway?: number; // Squadrons 2: seconds this escort has been out of reach of its caravan
  enemyId: number;
  mode: BotMode;
  tack: -1 | 0 | 1; // beating against the wind: +1 = heading clockwise of the wind, -1 = anticlockwise, 0 = not beating
  tackSeconds: number; // how long on this tack (to avoid flipping: tackCooldownSeconds)
  side: Side | null; // the broadside it is turning toward the enemy
  aimErrorDeg: number; // its misjudgement of the elevation for the next broadside (new after every shot)
  personality: BotPersonality;
  chaseSeconds: number; // time in the current patience window of a chase
  chaseStartDistance: number; // distance at the start of that window
  breakOffLeft: number; // seconds left of sailing away after giving up
  // --- M3 step 4c / 5 (optional: absent = nothing going on) ---
  progress?: { x: number; y: number; seconds: number; travelledM?: number }; // the last "am I moving?" check: where it began, how long ago, the way made since
  escape?: { x: number; y: number; seconds: number }; // M3b 3o: a fleeing ship stuck in a pocket sails to this open-water point first
  unstickLeft?: number; // seconds left of working free on a chosen heading (it was stuck)
  unstickHeadingRad?: number;
  lastUnstick?: { x: number; y: number; headingRad: number; count: number; ageSeconds: number }; // M3b 3c: the last working free (again at the same place: longer, another heading)
  finishLeft?: number; // seconds left of a finishing attack in a port's safe water (mode 'finish')
  siege?: { enemyId: number; seconds: number }; // 3s: how long it has waited outside a port for this enemy
  ignore?: { enemyId: number; seconds: number }; // 3s: it gave up the siege of this enemy; no target of that kind for this long
  finishMemory?: { enemyId: number; seconds: number }; // it already decided about this enemy in safe water; ask again after this
  /** MP 19: who has fired on this trader (hit or near miss) and until when she may fight that ship back (sim/peace.ts). */
  foes?: { id: number; untilTick: number }[];
  /** MP 19: the port picked as the nearest by sea, kept until this step. */
  portPick?: { name: string; untilTick: number };
  hitBy?: { id: number; left: number }; // M4-6: who hit this ship last (an answer to fire: a target that shoots at us is a better target)
  waitingBerth?: boolean; // sailing to a port whose berths are full: waiting off the anchorage
  ramLeft?: number; // M3 step 6: seconds left of a deliberate ram (mode 'ram')
  ramMemory?: number; // seconds before it may weigh another ram
  // --- M3 step 6c ---
  route?: { goalX: number; goalY: number; points: { x: number; y: number }[]; ageSeconds: number; wide?: boolean }; // its way round the land (sim/path.ts)
  quietSeconds?: number; // seconds in a fight without firing a broadside (then it closes in)
  blockedSeconds?: number; // MP-11: how long a friend has stood on its line of fire (it holds the fire meanwhile)
  rammer?: boolean; // it has rammed an enemy on purpose and hit: now it likes the tactic (chain, grape, ram)
  flank?: { board?: 'port' | 'starboard'; way?: BotState['route'] }; // ST-3: a friend fights her broadside on: this bot goes for her stern
  // --- M3 step 7b: crew spirit and running ---
  fear?: number; // grows with hits, men lost and near misses (more under a black flag), fades slowly
  weighLeft?: number; // seconds until it weighs its chances again (3-6 s, random)
  weighDistance?: number; // the enemy's distance at the last weighing (is it gaining on us?)
  tradeTo?: { x: number; y: number }; // a trader's next stop on its trade run
  plan?: { x: number; y: number }[]; // M4b step 5b-1: its default route (stops chosen at birth, sailed round in turn)
  planIndex?: number; // the next stop of the plan
  // --- M4b step 5d (D74): it remembers a port it cannot get into ---
  lastGround?: { x: number; y: number; ageSeconds: number }; // M3b 3j: the last grounding (a second one in the same place starts working free at once)
  wasAground?: boolean; // was aground at the last decision (to count a new grounding once)
  portTrouble?: { port: string; count: number; seconds: number }; // failures (groundings, working free) near that port in the current window
  blockedPorts?: { port: string; seconds: number }[]; // ports it gives up on, and for how long still
  // --- M4b step 5b-2 (D82): renegades ---
  sinceTick?: number; // the tick of its last sinking, or of its birth / rebirth (for "sank nobody for 10 minutes")
  rams?: number; // collisions in which it was the rammer
  renegade?: boolean; // hunts anyone, across the map; hides no more (black flag, wider patrol)
  jettisonWait?: number; // M4-3: seconds until this trader may throw cargo again
  villageId?: number; // VIL-3: the village it sails to raid (its stop is the pier)
  postId?: number; // VIL-8: ordered to take this passage village for its side (the order stands while villageId is the same)
  siegeWatch?: number; // VB-2e: the last watch of its siege it has thought about
  stormed?: boolean; // VIL-4: its storm has begun (the raid ends when the landing does)
  beat?: { points: { x: number; y: number }[]; i: number }; // MIS-1: she sails this round while a job needs her watch
  tells?: { x: number; y: number }; // CR-1: she saw the free captain at work and runs home with the news
  ward?: number; // CR-3b: a merchant in the care of this captain (no caravan, no hired escort)
  sworn?: boolean; // MIS-1: this raid goes through, whatever the odds
  raidTick?: number; // VIL-3: the tick the raid was chosen (a raid that takes 10 minutes is given up)
}

/** Bot behaviour numbers (data/bots.json). */
export interface BotParams {
  characters: Record<CaptainCharacter, CharacterParams>; // ST-1
  grapeRangeM: number; // closer than this the bot loads grape shot (if it has any)
  grapeLeaveM: number; // ... and goes back to round shot beyond this (a gap: no flip-flop)
  chainSpeedGap: number; // m/s: an enemy this much faster than the bot gets chain shot (stop the runner)
  chainMinEnemySails: number; // ... unless its sails are already below this share
  chainRangeShare: number; // ... and only within this share of the chain shot's reach
  thinkEveryTicks: number; // the bot thinks every N steps (3 = 10 times a second)
  engageRange: number; // metres: closer than this it fights
  chaseAgainRange: number; // metres: farther than this it chases again (gap = no flip-flop)
  preferredRange: number; // metres: the distance it likes for a broadside fight (middle of the personality range)
  preferredRangeSpread: number; // metres +- : each bot gets its own preferred range
  rangeBand: number; // metres +- around preferredRange where it sails straight across
  rangeBendDeg: number; // how much it bends its course to close or open the range
  fightSpeed: number; // m/s it aims for while fighting (it sets the sails by the wind for this)
  minSails: number; // never less sail than this (keep steering way)
  slowShare: number; // M3c: a straight course under this share of top speed is replaced by a better angle (0 = off)
  slowGain: number; // ... when the way made towards the goal is this many times better
  slowOffDeg: number; // ... at most this many degrees off the goal
  tackMarginDeg: number; // a course closer than no-go + this counts as "into the wind"
  closeHauledMarginDeg: number; // when beating, sail this far outside the no-go zone
  tackCooldownSeconds: number; // at least this long on one tack
  rudderGain: number; // rudder per radian of heading error
  rudderDeadDeg: number; // M4b 5c: a heading error this small gets no rudder (no hunting about the course)
  portFailCount: number; // M4b 5d: this many failures near one port within portFailWindowSeconds ...
  portFailWindowSeconds: number;
  portFailRadiusM: number; // ... closer to it than this (groundings, working free) ...
  portBlockSeconds: number; // ... and the bot counts the port closed for this long
  portDirectM: number; // MP 19: a port this close is taken as it is, without planning a way by sea
  portKeepSeconds: number; // MP 19: the port picked by the way by sea is kept this long
  rudderSlewPerThink: number; // M4b 5c: the rudder moves at most this much per decision (a helmsman is not instant)
  aimErrorMinDeg: number; // judgement error of the elevation, sigma: the best bot...
  aimErrorMaxDeg: number; // ...and the worst (each bot gets its own value between)
  elevationDegPerSecond: number; // how fast it can raise or lower the guns (the same as the player's keys)
  aimToleranceDeg: number; // fire when the guns are within this of the wanted elevation
  fireOffsetM: number; // fire when the aim point is at most this many metres off the line of fire (the guns fire straight abeam)
  fireRangeShare: number; // fire up to this share of the longest range
  landLookaheadSeconds: number; // look this far ahead for land
  landLookaheadMinM: number; // and at least this many metres
  fastSeaScale: number; // LAN-1: from this speed factor on (LAN 1.5; not Solo 1.15, not the arena) the bots look less far ahead in time and guards ease their sails in narrow water
  beatRoomSeconds: number; // LAN-1: beating to windward near land: no faster than the open water around her divided by this
  narrowMinMps: number; // ... but never slower than this (m/s): a ship needs way on to come about
  patienceMinSeconds: number; // a chase that gains less than giveUpGainM in this long (each bot its own value)...
  patienceMaxSeconds: number; // ...between min and max...
  giveUpGainM: number; // ...is given up
  breakOffSeconds: number; // then it sails away this long before it may chase again
  fleeHullShare: number; // with less hull than this share it runs away, then repairs at sea
  shipAvoidM: number; // it turns away from another ship this close ahead (plus half of both lengths)
  shipAvoidTurnDeg: number; // by this much
  portSeekRange: number; // a badly hurt bot runs for a port if one is within this many metres
  // M3 step 4c: chasing a runner, and getting unstuck
  runnerOpeningMps: number; // the enemy pulls away at least this fast (m/s): it is running
  chaseSpeedMargin: number; // then the bot sets its sails for the runner's speed plus this (m/s)
  weakHullShare: number; // an enemy with less hull than this is pressed hard (straight at it beyond the preferred range)
  stuckCheckSeconds: number; // every this long it checks that it moved...
  stuckMoveM: number; // ...at least this far while it wanted to move; if not, it works free:
  towFreeSeconds: number; // E1-4: a bot aground this long without a break is towed to open water by the harbour boats (a last resort)
  unstickSeconds: number; // on the best open, fast heading for this long
  // M3 step 5: a finishing attack in a port's safe water
  finishHitChance: number[][]; // [metres, share of balls that hit the hull] (from tools/hit_table.py)
  finishMargin: number; // it can finish if expected damage x this >= the enemy's hull left
  finishChance: number; // ...and then goes in with this chance (a personal roll)
  finishRecklessChance: number; // when it cannot, it still goes in with this chance (bots are not always wise)
  finishSeconds: number; // the attack lasts at most this long, then it leaves (it is an offender by then)
  siegeSeconds: number; // 3s: a hunter that has waited this long outside a port for the same enemy gives it up
  siegeIgnoreSeconds: number; // ...and leaves that enemy alone for this long (it goes back to its cruise)
  finishMemorySeconds: number; // a "no" stands this long before it may think again about the same enemy
  berthWaitM: number; // a full port: it waits this far off the anchorage
  // M3 step 6 (D45): seamanship part 2
  leadMaxSeconds: number; // a chaser steers for where the enemy will be, at most this far ahead (cuts it off)
  wearBelowMps: number; // a mixed rig wears (turns through downwind) instead of tacking when slower than this; a square rig always wears
  abeamBerthM: number; // water kept between its side and a ship alongside (other than a ram target)
  abeamTurnDeg: number; // how far it bears away from a ship too close alongside
  contactTurnDeg: number; // (not used since NAV-4, `partFrom`; kept so that the fingerprint of bots.json in the logs stays) after a collision: turn this far away from the other ship and ease sail, for the pause
  ramRangeM: number; // a ram is weighed only within this distance...
  ramMassShare: number; // ...against a ship at most 1 / this heavier, or a crippled one...
  ramChance: number; // ...and then tried with this chance (a personal roll; it is not always wise)
  ramSeconds: number; // a ram lasts at most this long
  ramMemorySeconds: number; // before it weighs another ram
  // M3 step 6c
  wearBelowMpsSquare: number; // a square rig wears when slower than this, and tacks (bow through the wind) when faster
  shoreTackSeconds: number; // beating along a shore: it goes about early (after this long on a tack) when land is ahead
  routeMarginM: number; // M3b 3j: room to the shore beyond the hull's reach that a route tries to keep (0 = none); a harbour or channel it closes falls back to the plain clearance
  routeSkipM: number; // the straight-line check ignores this much at both ends (a ship close to a shore, a goal in a harbour)
  routeReplanSeconds: number; // it plans its way round the land again after this long...
  routeGoalMoveM: number; // ...or when the goal has moved this far
  routeReachM: number; // a turning point of the way counts as reached this close
  quietCloseSeconds: number; // this long in a fight without a broadside: it closes in on the enemy
  shotTurnDeg: number; // a loaded side whose aim point is within this angle of the beam: it turns to put it on the beam
  rammerRamChance: number; // a rammer's chance to ram when the chance comes (others: ramChance)
  rammerMemorySeconds: number; // ... and how soon it weighs the next one
  rammerRangeM: number; // a rammer fights closer (its preferred range at most this)
  rammerGrapeM: number; // a rammer loads grape closer than this
  harbourSpeedMps: number; // M3 step 6d: in a harbour a bot sets its sails for at most this speed
  // --- M3 step 7b: crew spirit and running ---
  courageMin: number; // a warship's courage is drawn between these ...
  courageMax: number;
  traderCourageMin: number; // ... a trader's between these (much lower)
  traderCourageMax: number;
  fearPerHullShare: number; // fear from a hit: x the share of the full hull it took
  fearPerCrewShare: number; // fear from men lost: x the share of the full crew
  fearNearMiss: number; // fear from a ball splashing within nearMissM (a warning shot does the same)
  nearMissM: number;
  /** MP 19: how long a trader may fight back a ship that has fired on her, seconds. */
  traderGrudgeSeconds: number;
  fearNearMissWarship: number; // ... a warship's crew is used to it: much less
  traderSafeM: number; // a running trader keeps running until the enemy is this far
  blackFlagFear: number; // fear from a pirate (black flag) is multiplied by this
  fearDecayPerSecond: number; // fear fades this much a second
  weighMinSeconds: number; // it weighs its chances every weighMin..weighMax seconds (random)
  weighMaxSeconds: number;
  leaveOdds: number; // our strength / theirs below this: it may leave the fight ...
  leaveChance: number; // ... with this chance at each weighing
  desperateRangeM: number; // running, caught (the enemy is faster) and this close: ...
  desperateChance: number; // ... it may turn and ram in despair (chance per weighing) ...
  desperateHullShare: number; // ... when its hull or crew is below this share
  jettisonChance: number; // a running trader the enemy gains on throws its cargo over the side (chance per weighing)
  jettisonMinCargo: number;
  jettisonRangeM: number; // M4-3 (your test 3 Dec): only when the hunter is this close (in gun range): a trader can be caught laden
  jettisonShare: number; // M4-3: each time it throws this share of what is left (all of it when little is left)
  jettisonEverySeconds: number; // M4-3: and not again before this many seconds
  traderThreatM: number; // an enemy this close makes a trader decide: run (most) or fight
  traderFightCourage: number; // a trader fights only with at least this courage and the odds in its favour
  traderArriveM: number; // a stop of the trade run is reached this close
  searchArriveM: number; // M4b (D69): this close to an enemy's last known place with nobody in view, the search is over
  traderCruiseSails: number; // sails set on the trade run
  rescueSeekM: number; // M4-11: a ship on cruise that sees a lifeboat this close (m) and has room for its men sails to it
  rescueEnemyM: number; // M4-11: a ship with an enemy farther than this (m) still picks up a boat in sight
  rescueSlowM: number; // M4-11: within this distance (m) it eases the sails so the boat can come alongside
  warshipCruiseSails: number; // M3b 3k: sails a warship sets on patrol (no enemy in view)
  targetFringeM: number; // M3b 3l: a ship this close outside a port's safe water is not picked as a new target (0 = off)
  escapeSeconds: number; // M3b 3o: how long a fleeing ship stuck in a pocket heads for open water first (0 = off)
  escapeArriveM: number; // ... and it has arrived within this many metres of the point
  shoreGuardM: number; // M3b 3k: a fighting ship closer to land than its hull reach plus this turns along / away from the shore (0 = off)
  bystanderClearM: number; // M3b 3k: no fire while a ship the port protects is this close to the aim point
  routeStops: number; // M4b step 5b-1: stops in a bot's default route
  renegadeRouteStops: number; // M4b 5b-2: stops in a renegade's route (a wider patrol)
  traderIslandOffsetM: number; // a stop off a big island lies this far off its shore
  portArriveM: number; // 3ac: a route stop that is a port's anchorage counts as reached inside the safe water (a trader used to turn at 300 m, in the strait, and never came in)
  havenSmugglerShare: number; // 3y: the share of trade ships (by ship id) that dare to trade with the pirate haven (smugglers)
  harbourLengthShare: number; // a ship may use a harbour up an inlet if its length is at most this share of the harbour's radius
  rammerChainShare: number; // and chain shot (to tear the sails) within this share of the chain shot's reach
  traderMouthOffM: number; // a trade stop at a port up an inlet lies this far off the inlet's mouth (M3 step 8)
}
