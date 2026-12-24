import type { CaptainGoal } from './captainGoals';
// Plain data types for the simulation. Everything here is JSON-serializable.
// Units: game metres, seconds. x east, y south.
// Angles carry their unit in the name (plan D34): ...Rad = sim radians, 0 = east, clockwise.
// Game metres: ship sizes and speeds are about 2x real, so the fight fits on the screen (plan D26).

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

/** Gun and ball numbers for every ship. Loaded from `data/guns.json` (plan 4.4). */
export interface GunParams {
  muzzleSpeed: number; // m/s
  gravity: number; // m/s2
  gunHeight: number; // metres above the water
  maxElevationDeg: number;
  rippleSeconds: number; // the guns of one side fire one after another within this time
  inheritVelocity: number; // share of the ship's velocity the ball keeps (0..1)
  gunSpreadShare: number; // the guns sit along this share of the hull length
  maxBallSeconds: number; // safety limit: a ball older than this is removed
  damage: number; // hull points one round shot takes off (plan 4.4: hullPoints / hitsToSink)
  gunSigmaDeg: number; // base spread of one gun, degrees (plan 4.4: sigma_gun); tuned with tools/hit_table.py
  salvoSigmaDeg: number; // base error of a whole broadside, degrees (plan 4.4: sigma_salvo, the ship's roll)
  sailDamage: number; // sail points one ball takes off at sails share 1.0 (chain shot); see data/ammo.json
  crewKill: number; // sailors one ball kills at crew share 1.0 (round shot) when it hits the hull
  crewPerGun: number; // a gun needs this many sailors; with fewer, fewer guns fire (plan 4.4)
  maxReloadFactor: number; // a short crew reloads slower: reload x min(this, full crew / crew)
  // GN-1 (aimed fire): the firing arcs, the lead of the gunners and the spread of the reload of single guns
  arcBroadsideDeg: number; // a broadside gun trains this far either side of abeam
  arcChaserDeg: number; // a bow or stern gun trains this far either side of the centre line
  arcBroadsidePerBattleDeg: number; // the broadside arc grows with the captain's Battle skill by this much per level
  arcChaserPerBattleDeg: number; // the same for the chasers
  leadBase: number; // share of the target's own motion the gunners lead at Battle 0
  leadPerBattle: number; // added per Battle level
  leadMax: number; // never more than this share
  reloadJitter: number; // each gun reloads reloadSeconds x (1 +- this), seeded, so the guns drift apart
  settleBaseSeconds: number; // GN-2: seconds the guns need to settle on a point (a captain without Battle skill)
  settlePerBattleSeconds: number; // GN-2: faster by this much per Battle level
  settleMinSeconds: number;
  hastyScatter: number; // GN-2: a shot fired before the guns settled scatters this many times wider (1 = settled)
  settleLossPerDeg: number;
  gunElevShare: number; // GN-2d (your choice 20 Dec): the share of one gun's own error that goes up / down (range); sideways keeps all of it // GN-3: the guns lose this share of their settling for every degree they must be trained round (the aim swept, the ship turned)
}

/** The three kinds of ammunition (plan 4.5). A plain string, no enum. */
export type AmmoType = 'round' | 'chain' | 'grape';

/** One kind of ammunition (data/ammo.json). Shares multiply the base numbers in guns.json. */
export interface AmmoParams {
  name: string;
  short: string; // for the HUD
  hint: string; // M4d-3: one short line for the shot menu on a phone
  rangeShare: number; // share of the round shot's range (the muzzle speed is cut by its square root)
  spread: number; // multiplies the gun error (sigma_gun)
  pellets: number; // balls per gun (grape: a bag of small balls)
  hull: number; // share of guns.damage per ball (hull zone)
  sails: number; // share of guns.sailDamage per ball (rigging zone; a hull hit does nothing to the sails)
  crew: number; // share of guns.crewKill per ball (hull zone)
}

/** Port = left side looking forward, starboard = right side. */
/** A battery: the two broadsides, and (M3 step 7b) the stern chasers that fire astern. */
export type Side = 'port' | 'starboard' | 'stern' | 'bow';

/** A cannonball in flight. z is the height above the water. */
export interface Ball {
  id: number;
  shipId: number; // who fired it
  x: number;
  y: number;
  z: number;
  vx: number; // m/s
  vy: number;
  vz: number; // up is positive
  ageSeconds: number;
  /** Hull points this ball takes off, if not the usual `GunParams.damage` (a shore gun's heavier ball). */
  damage?: number;
  /** Share of the usual men a hit of this ball kills (a village's light gun kills fewer); absent = 1. */
  crewFactor?: number;
  /** What kind of ball it is; absent = round shot (shore guns fire round shot). */
  ammo?: AmmoType;
}

/** A gun that will fire a little later (ripple fire). */
export interface PendingShot {
  shipId: number;
  side: Side;
  gun: number; // 0 .. gunsPerSide-1, from stern to bow
  tick: number; // fires at the start of this step
  salvoErrorDeg: number; // the roll error of this broadside: the same for every gun in it
  ammo: AmmoType; // what the broadside was loaded with when it was ordered
  trainDeg?: number; // M3 step 7b/7c: the chasers trained this far off the centre line (+ = clockwise)
  aimDirRad?: number; // GN-1: the gun was trained on a point: the ball leaves in this direction (world radians) ...
  aimElevDeg?: number; // ... and at this elevation (the ship's own elevation is not used)
  scatterMul?: number; // GN-2: a hasty aimed shot scatters wider (1 = settled)
}

/** Things that happened during one step, for the screen (sounds, splashes, flashes). */
export type SimEvent =
  | { type: 'portFee'; shipId: number; port: number; gold: number } // E1-1: came into a port and paid
  | { type: 'cargoLoaded'; shipId: number; from: number; to: number; good: string; tons: number } // E1-2: a merchant's new voyage
  | { type: 'tradeDone'; shipId: number; from: number; to: number; good: string; tons: number; gold: number ; duty?: number; guild?: boolean } // E1-2: arrived: port `from` earns
  | { type: 'cargoSold'; shipId: number; port: number; tons: number; gold: number } // E1-2: taken cargo sold
  | { type: 'portUnpaid'; shipId: number; port: number } // E1-1: came in with no gold for the fee
  | { type: 'crownAid'; nation: string; port: number; gold: number } // E2-3: the Crown helps a poor port
  | { type: 'crownTax'; nation: string; port: number; gold: number } // E2-3: the Crown takes a rich port's surplus
  | { type: 'debt'; shipId: number; nation: string; gold: number; total: number } // E2-3: a captain repairs on credit
  | { type: 'debtPaid'; shipId: number; nation: string; gold: number; left: number } // E2-3: part of a debt paid back
  | { type: 'patched'; shipId: number; port: number } // E2-3: no gold: a free patch to stay afloat
  | { type: 'gunFired'; shipId: number; side: Side; x: number; y: number; ammo?: AmmoType; balls?: number } // balls: grape fires 8 (absent = 1)
  | { type: 'splash'; x: number; y: number }
  | { type: 'hit'; shipId: number; byShipId: number; zone: 'hull' | 'rigging'; x: number; y: number; z: number; ammo: AmmoType; hullLost: number; sailsLost: number; crewLost: number }
  | { type: 'villageAlarm'; villageId: number; byShipId: number; called: number }
  | { type: 'toll'; shipId: number; villageId: number; port: number; gold: number } // VIL-8: a merchant paid a village's toll (into the village's chest, VIL-9)
  | { type: 'tollRefused'; shipId: number; villageId: number; port: number } // VIL-8: her port could not pay: the guns fire
  | { type: 'postOrder'; shipId: number; villageId: number } // VIL-8: a warship is sent to take a passage village
  | { type: 'villageLanded'; shipId: number; villageId: number; relation: 'own' | 'foe' | 'unknown'; shown: string; estimate: number; gold: number; ammo: boolean }
  | { type: 'villageWave'; shipId: number; villageId: number; wave: number; aStyle: WaveStyle; dStyle: WaveStyle; men: number; lostA: number; lostD: number; attackersLeft: number; defendersLeft: number; vetsLost: number; vetsLeft: number; end: 'next' | 'won' | 'lost' }
  | { type: 'goalDone'; shipId: number; name: string; text: string; done: number } // MP-13: a captain reached his goal (told to everybody)
  | { type: 'goalFailed'; shipId: number; name: string; text: string } // MP-13: a captain's goal is lost
  | { type: 'villageStormed'; shipId: number; villageId: number; men: number; items: number; chance: number; won: boolean; lostAttackers: number; lostDefenders: number; ownerBefore: string; gold: number }
  | { type: 'villageWithdraw'; shipId: number; villageId: number; fee: number }
  | { type: 'villageCrew'; shipId: number; villageId: number; ashore: number; garrison: number }
  | { type: 'villageLeft'; shipId: number; villageId: number; reason: 'done' | 'timeout' | 'moved' | 'lost' }
  | { type: 'credit'; shipId: number; topId: number; shares: { id: number; share: number }[] } // MP-12: who gets the winning points of this sinking (the biggest share first)
  | { type: 'holdFire'; shipId: number; friendId: number; through: boolean } // MP-11: a friend stands on the line of fire: held back, or fired through all the same
  | { type: 'auction'; shipId: number; byShipId: number; x: number; y: number; port: number } // M4-12 (D100): a prize reaches a port and the bidding starts
  | { type: 'lifeboat'; shipId: number; x: number; y: number; men: number } // M4-5 (D84): a sunk ship's survivors row away
  | { type: 'rescued'; shipId: number; byShipId: number; men: number } // M4-5: a ship took them aboard
  | { type: 'weatherBorn'; cellId: number; kind: WeatherKind; x: number; y: number; radiusM: number } // LS-3
  | { type: 'weatherGone'; cellId: number; kind: WeatherKind } // LS-3
  | { type: 'sailsSplit'; shipId: number; sails: number } // LS-3: a gust split the canvas of a ship under too much sail
  | { type: 'spoutBorn'; spoutId: number; x: number; y: number } // LS-3: a waterspout rose from a squall
  | { type: 'spoutHit'; shipId: number; spoutId: number; sails: number; hull: number; men: number } // LS-3
  | { type: 'spoutGone'; spoutId: number } // LS-3
  | { type: 'rumourBought'; shipId: number; rumourId: number; kind: RumourKind; gold: number; port: number } // TAV-1
  | { type: 'rumourOver'; shipId: number; rumourId: number; kind: RumourKind; why: 'done' | 'stale' | 'dropped' | 'taken'; byShipId?: number } // LAN-1: taken = another captain (byShipId) was faster
  | { type: 'contractAccepted'; shipId: number; kind: ContractKind; fromPort: number; toPort: number; pay: number; toName?: string; nightOnly?: boolean } // LS-6; QB-2: toName for a village goal
  | { type: 'contractDone'; shipId: number; kind: ContractKind; toPort: number; gold: number; jobs?: number; toName?: string } // LS-6; QB-1: `jobs` = the jobs this ship has done now
  | { type: 'contractStage'; shipId: number; kind: ContractKind; toName: string } // QB-4: the epic's first half is done: now bring it to the port
  | { type: 'contractWait'; shipId: number } // QB-2: at the centre of the port, but the contact meets you only in the dark
  | { type: 'contractFailed'; shipId: number; kind: ContractKind; reason: 'lost' | 'late' | 'abandoned' | 'gone' | 'taken'; byShipId?: number } // LS-6; LAN-1: taken = another captain did the same job first
  | { type: 'whirlpoolBorn'; id: number; x: number; y: number; activeInSeconds: number } // LS-5: the sea turns (a warning first)
  | { type: 'whirlpoolHit'; shipId: number; id: number; hull: number; men: number } // LS-5: a ship in the core
  | { type: 'whirlpoolGone'; id: number } // LS-5
  | { type: 'ghostBorn'; id: number; kind: 'omen' | 'cursed'; x: number; y: number } // LS-5: the Flying Dutchman rises out of the night
  | { type: 'ghostCry'; shipId: number; ghostId: number; line: number } // LS-5: the crew's terror (a line of the panic list)
  | { type: 'ghostSalvo'; ghostId: number; shipId: number; hull: number; men: number } // LS-5: the cursed one fires
  | { type: 'ghostLeap'; shipId: number; ghostId: number } // LS-5: a man jumps overboard
  | { type: 'ghostFaded'; id: number; shipId?: number; clue: boolean } // LS-5: an omen followed to the end leaves a map
  | { type: 'ghostDestroyed'; id: number; shipId: number; gold: number; clue: boolean } // LS-5: the cursed one sinks, a chest floats up
  | { type: 'ghostGone'; id: number } // LS-5: dawn or time
  | { type: 'dutchmanBorn'; id: number; x: number; y: number } // LS-7: the real Flying Dutchman, an empty black ship under torn sails
  | { type: 'dutchmanMet'; id: number; shipId: number; graceSeconds: number } // LS-7: a captain's lookout sees her: the clock starts
  | { type: 'dutchmanHit'; id: number; x: number; y: number; shipId: number } // LS-7b: a ball strikes her (sparks)
  | { type: 'dutchmanSunk'; id: number; x: number; y: number; shipId: number; fast: boolean; gold: number; clue: boolean; grape: number; chain: number } // LS-7: sunk in time
  | { type: 'dutchmanGone'; id: number; shipId?: number; cursed: boolean } // LS-7: she melts away (cursed: the time was lost, the hunt begins)
  | { type: 'dutchmanCurse'; shipId: number; minutes: number; hunters: number; why?: 'map' } // LS-7: pirates and renegades are told where you are; QB-4: `why` = you carry their map
  | { type: 'curseEnded'; shipId: number; why: 'time' | 'sunk' } // LS-7
  | { type: 'krakenBorn'; id: number; x: number; y: number; activeInSeconds: number } // LS-5
  | { type: 'krakenGrab'; shipId: number; krakenId: number } // LS-5: a tentacle takes a ship
  | { type: 'krakenHit'; shipId: number; krakenId: number; tentacle: number; hp: number; cut: boolean } // LS-5: your shot struck a tentacle
  | { type: 'krakenSlain'; id: number; shipId: number; gold: number; shares: number } // LS-5: three tentacles cut: it dives, the purse is shared
  | { type: 'krakenGone'; id: number; slain: boolean } // LS-5
  | { type: 'daylight'; phase: 'morning' | 'day' | 'evening' | 'night' } // LS-2: night falls, dawn breaks
  | { type: 'lanterns'; shipId: number; on: boolean } // LS-2: a captain lit or put out his lanterns
  | { type: 'happeningBorn'; id: number; kind: HappeningKind; x: number; y: number } // LS-1: something to find appeared at sea
  | { type: 'happeningSeen'; id: number; kind: HappeningKind; shipId: number; x: number; y: number } // LS-1: a ship's lookout saw it first
  | { type: 'happeningTaken'; id: number; kind: HappeningKind; shipId: number; gold: number; men: number; item?: string; vets?: number } // LS-1: a ship took it
  | { type: 'happeningLost'; id: number; kind: HappeningKind } // LS-1: nobody came in time
  | { type: 'rumour'; shipId: number; fromId: number; targetId: number; kind: HappeningKind; x: number; y: number } // LS-1: a letter in a bottle told of another find
  | { type: 'lifeboatLost'; shipId: number; men: number } // M4e-3: nobody took the boat in time
  | { type: 'treasureMap'; shipId: number; spot: number; cx: number; cy: number; source: 'captured' | 'village' | 'bottle' | 'clue' | 'goal' | 'tavern' } // LS-4: a ship got a treasure map (the X lies within `fuzzM` of the centre)
  | { type: 'treasureX'; shipId: number; spot: number; x: number; y: number } // LS-4: the lookout sees the mark of the map
  | { type: 'digStart'; shipId: number; what: 'dig' | 'salvage'; target: number; seconds: number } // LS-4: a landing party goes ashore to dig (or divers to the wreck)
  | { type: 'digStop'; shipId: number; what: 'dig' | 'salvage'; why: 'moved' | 'enemy' | 'sunk' } // LS-4: the work was broken off
  | { type: 'treasureDug'; shipId: number; spot: number; name: string; gold: number; item?: string; empty: boolean; clue: boolean; ambushId: number } // LS-4: a chest (or an empty hole); `ambushId` = the pirate that came, 0 none
  | { type: 'secretFound'; shipId: number; place: number; kind: SecretKind; name: string; x: number; y: number } // LS-4: a hidden place came into view
  | { type: 'salvaged'; shipId: number; place: number; gold: number } // LS-4: gold from the sunken galleon
  | { type: 'coveRepair'; shipId: number; place: number; from: number; to: number } // LS-4: the smugglers mend a hull for nothing
  | { type: 'sunk'; shipId: number; byShipId: number; x: number; y: number; speedBefore?: number; sailLevelBefore?: number; struck?: boolean } // how it sailed the moment before it sank (for the log)
  // Two ships ran into each other at (x, y); how many hull points each lost.
  | { type: 'collision'; shipA: number; shipB: number; damageA: number; damageB: number; x: number; y: number }
  // Port law (sim/law.ts, sim/shore.ts). `port` = index into the list of ports.
  | { type: 'offender'; shipId: number; port: number; reason: 'fired' | 'hit' | 'shot' | 'outlaw' } // 'outlaw' (M3b 3k): a renegade under the black flag came into the safe water
  | { type: 'pirateTurn'; shipId: number; reason: 'idle' | 'law' | 'rams'; renegade: boolean; was: string; falseFlag?: string } // M4b 5b-2: a bot turns pirate (hidden under a false flag, or a renegade with the black one)
  | { type: 'pardoned'; shipId: number; port: number }
  // M4-1 (D92): a ship strikes its colours (reason: a hit that killed men, a hopeless chase, a boarding round), or hoists them again.
  | { type: 'struck'; shipId: number; byShipId: number; reason: 'hit' | 'hopeless' | 'boarded'; crewShare: number; hullShare: number; chance: number }
  | { type: 'rehoisted'; shipId: number; byShipId: number }
  // M4-2 (D93, D94): a boarding begins, is repelled, or ends in a capture.
  | { type: 'boarding'; shipId: number; targetId: number; attackers: number; defenders: number; struck: boolean }
  | { type: 'repelled'; shipId: number; targetId: number; rounds: number; lostAttackers: number; lostDefenders: number }
  // M4e-2 (D102): one wave fought; the ropes were cut and the ships parted; the defender paid a ransom.
  | { type: 'boardWave'; shipId: number; targetId: number; wave: number; lostAttackers: number; lostDefenders: number; ropesCut: number; ropesLeft: number; report?: WaveReport }
  | { type: 'parted'; shipId: number; targetId: number; waves: number }
  | { type: 'withdrew'; shipId: number; targetId: number; waves: number } // M4e-3: the attacker left by his own choice
  | { type: 'ransom'; shipId: number; targetId: number; gold: number; waves: number }
  | { type: 'yielded'; shipId: number; byShipId: number; waves: number } // M4e-4: the defender struck in a boarding (then 'captured')
  | { type: 'parleyRefused'; shipId: number; targetId: number; share: number; from: 'attacker' | 'defender' } // M4e-4: a ransom offer or demand was refused
  | { type: 'helpCalled'; shipId: number; called: number; refused?: 'cooldown' | 'noFoe' | 'noFriend'; wait?: number } // 13c: the answer to a call for help
  | { type: 'netTimeout'; shipId: number; otherId: number; what: 'plan' | 'answer' | 'prize' } // MP-2: a captain did not answer in time; the default was taken
  // M4-3 (D94): what the captor did with its prize, and how a prize voyage ended.
  | { type: 'oldShipSold'; shipId: number; byShipId: number; gold: number; shipClass: string } // M4-4b: you took a prize as your ship: the old hull is sold for half its value
  | { type: 'oldShipSent'; shipId: number; byShipId: number; shipClass: string; men: number; gold: number } // M4e-5b: your old ship sails to port as your prize (sold there for `gold`)
  | { type: 'oldShipScuttled'; shipId: number; byShipId: number; shipClass: string } // M4e-5b: too few men to sail your old ship: scuttled
  | { type: 'prizeAsk'; shipId: number; byShipId: number } // M4-4: the player took a ship: the plunder window opens
  | { type: 'prizeChoice'; shipId: number; byShipId: number; choice: PrizeChoice; prizeCrew: number }
  | { type: 'salvage'; shipId: number; byShipId: number; gold: number; men: number } // M4-7: a beaten ship sunk on purpose still pays a little
  | { type: 'convoyReward'; shipId: number; role: 'trader' | 'escort'; gold: number; fought: boolean; port: string; traders: number } // UI 5: a ship brought a caravan home
  | { type: 'prizeSold'; shipId: number; byShipId: number; gold: number; port: number; bounty?: number; duty?: number }
  | { type: 'insurance'; shipId: number; port: number; gold: number } // E1-3 (port -1: the Dutch guild)
  | { type: 'bountyRaised'; shipId: number; victimId: number; gold: number } // E2-4: the new price on shipId's head
  | { type: 'bounty'; shipId: number; byShipId: number; gold: number; port: number } // E2-4: shipId = the outlaw beaten
  | { type: 'prizeMoney'; shipId: number; byShipId: number; gold: number; port: number } // E1-3: shipId = the enemy sunk
  | { type: 'rehomed'; shipId: number; from: number; to: number } // E1-3: her home port had no gold
  | { type: 'prizeLost'; shipId: number; byShipId: number; reason: 'time' }
  | { type: 'captured'; shipId: number; byShipId: number; retaken?: boolean; rounds: number; lostAttackers: number; lostDefenders: number; gold: number; cargoT: number; joined: number }
  | { type: 'shoreFired'; port: number; x: number; y: number }
  | { type: 'villageFired'; villageId: number; targetId: number; x: number; y: number; first: boolean }
  | { type: 'villageGunHit'; villageId: number; gun: number; shipId: number; x: number; y: number; hits: number; silenced: boolean; left: number } // VIL-7
  | { type: 'villageGunBack'; villageId: number; gun: number; x: number; y: number }
  // The auto-bot arena (sim/arena.ts):
  | { type: 'targetChosen'; shipId: number; targetId: number; distance: number }
  | { type: 'skills'; shipId: number } // M3 step 7c: a battle's bot got its skills (for the log)
  | { type: 'respawn'; shipId: number; x: number; y: number; port?: string } // `port` (LIFE-1): the port the new ship sails from
  | { type: 'convoy'; shipId: number; traderId: number } // Squadrons: this warship escorts that trader
  | { type: 'convoyNote'; what: 'wait' | 'escort' | 'join' | 'merge' | 'depart' | 'end' | 'leader' | 'hold' | 'sailOn'; shipId: number; otherId?: number; n?: number; m?: number; text?: string } // Squadrons 2: the life of a caravan (log lines)
  | { type: 'escaped'; shipId: number; byShipId: number; how: 'port' | 'away'; points?: number } // M3 step 7a (arena): hurt, and got away alive; 7b: the points it earned
  | { type: 'botLeaves'; shipId: number; enemyId: number; reason: 'fear' | 'odds' | 'trader'; fear: number; odds: number } // M3 step 7b: a bot leaves a fight early
  | { type: 'jettison'; shipId: number; cargo: number; left: number; x: number; y: number } // M3 step 7b: cargo over the side (M4-3: a part of it, where)
  | { type: 'landHit'; x: number; y: number; z: number } // M3 step 7b: a ball struck the land (a hill, a cliff)
  | { type: 'peace'; totalWins: number }
  // Bots (M3 step 4c / 5): for the arena log.
  | { type: 'botUnstick'; shipId: number; x: number; y: number; headingRad: number }
  | { type: 'towedFree'; shipId: number; x: number; y: number; toX: number; toY: number; seconds: number } // E1-4
  | { type: 'finishDecision'; shipId: number; enemyId: number; go: boolean; canFinish: boolean; expected: number; enemyHull: number }
  | { type: 'berthWait'; shipId: number; port: string; occupied: number; berths: number }
  | { type: 'siegeEnded'; shipId: number; enemyId: number } // 3s: a hunter gave up waiting outside a port
  | { type: 'portBlocked'; shipId: number; port: string; seconds: number }
  | { type: 'routePlanned'; shipId: number; stops: { x: number; y: number }[]; kind: 'ports' | 'islands' } // M4b step 5b-1: a bot got its default route
  | { type: 'helm'; shipId: number; what: 'land' | 'enemy' | 'noWay' | 'aground' | 'evade' | 'alarm' | 'resume' | 'persist' | 'round' | 'attack' | 'breakoff' | 'alongside' | 'silenced' | 'giveUp'; island?: string; kind?: MeetKind; targetId?: number } // M4g (D106): new land on the way (he goes round), or he gives the helm back
  | { type: 'routePoint'; shipId: number; left: number } // D73: a route point reached; `left` points still ahead (0: the autopilot is off) // D74: a bot gives up a port it cannot get into
  | { type: 'ramDecision'; shipId: number; enemyId: number; go: boolean; distance: number; desperate?: boolean } // desperate (M3 step 7b): a runner that cannot get away turns to ram
  | { type: 'rammerLearned'; shipId: number; enemyId: number }
  // M4b perception (sim/perception.ts): `shipId` is the watcher, `otherId` the ship it saw / lost / forgot.
  | { type: 'sighted'; shipId: number; otherId: number; level: SightLevel; distance: number; first: boolean; again?: boolean; levelNow?: SightLevel; heard?: boolean }
  // M4b step 4: `distance` from the watcher to the last known place; `why` = 'land' (in range, an island in the
  // way) or 'range' (too far, or gone from the watcher's reach).
  | { type: 'lostSight'; shipId: number; otherId: number; x: number; y: number; distance?: number; why?: 'land' | 'range' }
  | { type: 'forgotten'; shipId: number; otherId: number; x: number; y: number };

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

/** The changing state of one ship. */
export interface ShipState {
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
  groundedSteps?: number; // E1-4: steps in a row aground (a bot's: sim/towFree.ts)
  elevationDeg: number; // gun elevation, 0 .. maxElevationDeg
  reloadPort: number; // seconds until the port battery is ready (0 = ready)
  reloadStarboard: number;
  reloadStern?: number; // M3 step 7b: seconds until the stern chasers are ready (absent = ready)
  seamanship?: number; // M3 step 7c: the crew's seamanship, speed x this (0.85..1.2; absent = 1)
  reloadBow?: number; // M3 step 7c: seconds until the bow chasers are ready (absent = ready)
  nation?: string; // M3 step 7b: the flag it sails under (view/flags.ts nations); 'pirates' frightens traders more
  hull: number; // hull points left
  sunk: boolean; // a sunk ship stays in the list (for the picture) but takes no part any more
  battleSkill: number; // the captain's Battle skill 0..10 (plan 4.4 and 4.7); 4 for everyone until captains come (M6)
  team: number; // ships of different teams are enemies (0 = you, 1 = the bots, for now)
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
  boardItems?: number; // M4e-2: boarding items aboard (grape, grenades, nets, armour, rum; one each per wave)
  boardCooldown?: number; // M4-2: seconds until it may try to board again (after a boarding was repelled)
  /** M4-3 (D94): a prize under a prize crew of `captorId`, sailing to a port to be sold; it can be retaken. `team` / `nation`: what it was before. */
  prizeOf?: { captorId: number; seconds: number; bestPortM?: number; valueGold: number; team: number; nation?: string; hitSeconds?: number[]; shelled?: number; auction?: number; auctionHeadingRad?: number; auctionPort?: number; portSeconds?: number }; // hitSeconds / shelled: M4-7, hits from the captor's own side and how many of them cut the price
  abandoned?: boolean; // M4-4: the hull the player left when he took a prize as his new ship (it goes down empty)
}

/**
 * M4b (D41): what a ship knows about another ship it has seen. Level 1 = something is there (a place only),
 * 2 = a silhouette (the class, course and speed), 3 = the flag, 4 = close enough to see hull, sails and crew.
 * Bots decide only from these lists (step 2 of M4b); they do not read the world.
 */
export type SightLevel = 1 | 2 | 3 | 4;

export interface Contact {
  id: number; // the other ship
  level: SightLevel; // the best level reached so far (what it has learned stays known)
  levelNow: SightLevel; // the level at the last sighting (what can be seen of it at this moment)
  visible: boolean; // seen at the last update (false = last known place only)
  x: number; // where it was when last seen
  y: number;
  headingRad?: number; // from level 2
  speed?: number;
  shipClass?: string;
  nation?: string; // from level 3
  hullShare?: number; // level 4: hull left, 0..1
  seenTick: number; // the world tick of the last sighting
  firstTick: number; // the tick of the first sighting
}

/** One ship's list of contacts (plain data in the world: `world.sight`). */
export interface ShipSight {
  shipId: number;
  contacts: Contact[];
}

/** The wind as a ship feels it right now. */
export interface WindNow {
  fromRad: number; // where the wind comes FROM, sim radians
  strength: number; // 0 (calm) .. 1 (strong)
}

/** One wind for the whole sea (plan 4.2). */
export interface Wind extends WindNow {
  baseFromRad: number; // the drift wanders around this direction
  shiftInSeconds?: number; // the base direction swings to a new one in this many seconds (set at the first drift)
}

/**
 * A piece of land: a polygon of corners in game metres. Three sources (sim/data.ts):
 *   data/islands.json           islands made by hand
 *   data/islandsGenerated.json  islands made by tools/make_islands.py, each with a picture
 *   the reef at the edge of the chart, built from data/world.json
 */
export interface Island {
  name: string;
  points: { x: number; y: number }[];
  /** 'reef' = the edge of the chart; 'big' | 'medium' | 'small' from the generator; 'structure' = a pier or a moored boat; none = hand-made. */
  kind?: string;
  /** A ready picture at 1 pixel per metre: file in assets/islands/, and where its top left corner goes. */
  picture?: { file: string; x: number; y: number };
  /**
   * A neutral port on this island: the anchorage, a point in open water off the pier, and the
   * places of its shore guns (both written by make_islands.py).
   */
  port?: { x: number; y: number; guns?: { x: number; y: number }[] };
  /** M3b (D83): the ports of a map island (an island may have several); `owner` is the nation whose flag the port flies. */
  ports?: { name: string; owner: string; x: number; y: number; guns?: { x: number; y: number }[]; towM?: number; quay?: { x: number; y: number }; haven?: boolean; harbourR?: number }[];
  /** A river mouth a ship can sail into: the middle of its mouth and its head (written by make_islands.py). */
  inlet?: {
    x: number;
    y: number;
    headX: number;
    headY: number;
    /** The middle line from the mouth to the head, then the middle of the harbour. */
    path?: { x: number; y: number }[];
    harbour?: { x: number; y: number; r: number };
  };
  /** Solid things on the water that belong to this island: quay, piers, moored boats (written by make_islands.py). */
  solids?: { name: string; points: { x: number; y: number }[] }[];
}

/** The sea: a rectangle closed by a reef (data/world.json). Beyond it lies the open ocean, not in this game. */
export interface WorldBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  reefWidth: number; // metres; the reef lies inside the rectangle, along its four sides
  startX?: number; // where your ship starts in Solo (new sea: map.json start; test sea: 160, 90)
  startY?: number;
  stormBandM?: number; // M3b (D83): the storm band inside the edge: fog and a current, in front of the reef wall
  spawnMinM?: number; // M4b 5d: the bots of a battle start between these distances from you (data/world.json)
  spawnMaxM?: number;
}

/** MP-1 (D107): a ship steered by a living person. */
export interface Captain {
  shipId: number;
  name: string;
  /** His side of a boarding (attack or defence) waits for his own plan (the boarding screen); false = AUTO. */
  manualBoarding: boolean;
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

/** E1-1: the numbers of the money (data/economy.json). */
export interface EconomyParams {
  fenceShare?: number; // E2-3: at a pirate haven the fences pay this share of a prize's price (money from outside)
  colonialGoods?: string[]; // E2-3: goods the Crown buys for Europe (the money that comes into the world)
  crownDutyShare?: number; // E2-3: the Crown's duty on colonial goods bought
  crownStartTreasury?: number; // E2-3: a nation's Crown at the start
  brethrenStartTreasury?: number; // E2-3: the Brethren of the Coast (pirates) at the start
  reserveGold?: number; // E2-3: a port keeps this much; above it the Crown taxes
  crownTaxShare?: number; // E2-3: share of the surplus over the reserve taken a minute
  aidTo?: number; // E2-3: the Crown tops a poor port (under poorBelow) up to this
  repairPricePerHull?: number; // E2-3: gold for a hull point mended (times the flag factor)
  repairPricePerSail?: number; // E2-3: ... a sail point
  patchShare?: number; // E2-3: a ship with no gold is patched free up to this share of hull and sails
  creditShare?: number; // E2-3: a captain may owe his Crown up to this share of his ship's value
  repayShare?: number; // E2-3: share of every gain of gold that pays the debt back
  productionPerMinute?: number; // E2-1: gold a port makes a minute from its own production
  gunUpkeepPerMinute?: number; // E2-1: ... a gun of the port costs a minute
  garrisonUpkeepPerMinute?: number; // E2-1: ... the garrison costs a minute
  repairGoldPerHull?: number; // E2-1: gold a port pays for a hull point mended on its own warship
  repairGoldPerSail?: number; // E2-1: ... a sail point
  poorBelow?: number; // E2-1: under this treasury a port is poor: slow guns
  poorReloadFactor?: number; // E2-1: ... shore guns reload this much slower
  prizePayShare?: number; // E2-1: a port pays for a prize at most this share of its treasury
  crewPrice?: number; // E1-5: gold for one new hand (times the relation's dues factor)
  chainPrice?: number; // E1-5: gold for one broadside of chain shot (times class and dues factor)
  grapePrice?: number; // E1-5: ... of grape shot
  startTreasury: number; // gold every port begins with
  entryFee: number; // gold for coming into a port
  freeSeconds: number; // ...then she goes out and in for nothing for this long
  leaveMarginM: number; // she has left the port this far outside the safe water
  unpaidCrewShare: number; // with no gold: new hands sign on up to this share of a full crew
  goods: Record<string, number>; // E1-2: gold per ton of each good
  produces: Record<string, string[]>; // E1-2: what a port makes (by name); it buys everything else
  otherGoods: string[]; // ... a port not named here makes these
  farBonusPerKm: number; // the freight grows by this share for every km by sea
  upwindDeg: number; // E1-4b: a way within this many degrees of where the wind blows from is beaten up on tacks ...
  upwindWeight: number; // ... and a merchant takes it with this share of its weight (dead to windward)
  freightMult: number; // E1-2b: all freight is paid this many times
  havenMult: number; // E1-2b: a pirate haven pays this many times for plunder and contraband
  smugglerRunShare: number; // E1-2b: how often a smuggler takes her new load to a haven
  crewShare: number; // of the freight, to the merchant's own purse
  plunderPrice: number; // gold per ton of cargo taken from somebody
  merchantOtherFlagShare: number; // E1-3: this share of the merchants flies another flag than the Dutch
  guildStartTreasury: number; // E1-3: the Dutch guilds' common purse at the start
  portDutyShare: number; // E1-3: of a Dutch freight, to the ports (half where loaded, half where landed; none in a haven)
  saleDutyShare: number; // E1-3: of every prize sold, to the port
  insuranceGold: number; // E1-3: paid for a merchant lost out of a caravan or from beside her escort
  prizeMoneyGold: number; // E1-3: paid by a nation port to its warship for an enemy sunk
  brokeGold: number; // E1-3: a port with less than this cannot keep its merchants
  bountyPerMerchant?: number; // E2-4: added to an outlaw's price for every merchant he sinks or takes
  bountyMax?: number; // E2-4: the most a price on a head can grow to
}

/** E1-1: the money of one port. */
export interface PortMoney {
  treasury: number;
  fees: number; // entry fees taken since the start, gold
  paid: number; // calls paid for
  unpaid: number; // calls of ships with no gold for the fee
  trade: number; // E1-2: gold earned by cargoes loaded here
  cargoes: number; // ...and how many arrived
  guards: number; // E1-2b: paid to escorts
  tollsPaid: number; // VIL-8: ... and paid for the merchants that loaded here
  duties?: number; // E1-3: taken on Dutch cargoes and on prizes sold
  insurance?: number; // E1-3: paid for merchants lost
  prizeMoney?: number; // E1-3: paid to warships
  supplies?: number; // E1-5: gold taken for powder (chain and grape shot) and new hands
  produced?: number; // E2-1: made by the port's own production
  upkeep?: number; // E2-1: paid for the guns and the garrison
  repairs?: number; // E2-1: paid for the repair of its own warships
  freightPaid?: number; // E2-1: paid to merchants for cargoes that arrived here
  prizesBought?: number; // E2-1: paid to captors for prizes sold here
  pending?: number; // E2-1: a fraction of a gold piece not yet taken
  crownAid?: number; // E2-3: a port: aid received from its Crown; a Crown: aid given
  crownTax?: number; // E2-3: a port: tax paid to its Crown; a Crown: tax taken
  colonial?: number; // E2-3: a Crown: duty on colonial goods bought for Europe
  warrants?: number; // E2-3: a Crown: paid for the repair and supply of its own warships
  lent?: number; // E2-3: a Crown: lent to its captains (repaid: `repaid`)
  repaid?: number; // E2-3: a Crown: debts paid back
  repairSold?: number; // E2-3: a port: gold taken for repair
  bounties?: number; // E2-4: paid to warships for outlaws beaten
  noWork?: number[]; // LAN-1: ... and the numbers of the board's offers the port could not pay now
  poor?: boolean; // UI-6: set only in the copy a host sends to people who may not see the purse: poor or not
}

/** E1-1: where a ship is as to the ports. */
export interface PortCall {
  port: number; // the port whose safe water she is in (-1: none)
  served: boolean; // this stay is paid for (or free)
  until: Record<number, number>; // per port: free in and out until this step
  noted?: boolean; // the port has noted that she cannot pay
  patched?: boolean; // E2-3: she was given the free patch in this stay (told once)
}

export interface Economy {
  ports: PortMoney[]; // by port index
  guild?: PortMoney; // E1-3: the Dutch merchant guilds (no port of their own: a purse that lives in the world)
  crowns?: Record<string, PortMoney>; // E2-3: the purse of each nation's Crown (the pirates' one is the Brethren of the Coast), by nation
  calls: Record<number, PortCall>; // by ship id
  hidden?: boolean; // UI-6: set only in the copy a host sends to people who may not see the money: the purses hold no numbers
  open?: boolean; // UI-6: set only in the copy a host sends when its admin let the captains see the money of the ports
}

/** LIFE-1: the living sea of Solo and LAN (sim/fleet.ts): nations at war, lost ships replaced from the ports. Absent in the arena and in small test worlds. */
export interface FleetState {
  seed: number;
  navy: string; // the nation of a Navy captain
  due: { shipId: number; tick: number; x: number; y: number }[]; // lost ships: when the new one sails, and where the old one was lost
  lives: number; // new ships so far (for the names)
}

export interface World {
  tavern?: TavernState; // TAV-1: the rumours bought (sim/tavern.ts)
  fleet?: FleetState;
  lamps?: { ports: number[]; houses: number[] }; // LS-3b: the harbour lamps and lighthouses now (0 out, 0.5 dim, 1 burning), once a second (sim/daylight.ts stepLamps)
  economy?: Economy; // E1-1: made at the first step (sim/economy.ts)
  convoyStats?: Record<number, ConvoyStat>; // UI 5: per ship: caravans joined, brought home, fought for, reward gold
  convoyDue?: ConvoyDue[]; // UI 5: voyages that have just ended in port, open for 60 s for the members to arrive
  caravanSeq?: number; // Squadrons 3: how many caravans have been numbered so far
  speedScale?: number; // AUD-1c: every ship's speed in this battle x this (the simulation writes its tuning here for the helmsmen; absent = 1)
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
  captainSide?: 'pirate' | 'navy' | 'renegade';
  /** MP-13: the goals of the captains of a LAN game, by name (sim/captainGoals.ts); absent in Solo and the arena. */
  goals?: Record<string, CaptainGoal>;
  /** LS-6: the carry contracts taken from a port's board (one a ship). */
  contracts?: Contract[];
  jobBook?: JobBook; // QB-1
  goalSeed?: number; // MP-13: mixed into the goal seeds (the host's seed)
  /** MP-12: who hurt which ship (damage ledger, enemies only), the winning points of every ship and the sinkings credited (sim/credit.ts). */
  credit?: { damage: Record<number, Record<number, number>>; points: Record<number, number>; sinks: Record<number, number> };
}

/** One fog bank: a band of puffs lying along the wind (sim/fog.ts). Puff places are relative to the bank's middle. */
export interface FogBank {
  x: number; // metres, the middle of the bank
  y: number;
  speed: number; // the bank drifts at this share of the drift speed
  reachM: number; // no puff reaches farther than this from the middle (a quick cut-off)
  puffs: { along: number; across: number; size: number }[]; // along = metres down the wind, across = to the side, size = diameter
}

export interface FogState {
  banks: FogBank[];
}

/** The changing state of one port's shore battery (plain data, like everything in the world). */
export interface ShoreBattery {
  port: number; // index into the list of ports
  reloads: number[]; // seconds until each gun is loaded again
  gapLeft: number; // seconds until the battery may fire its next gun (the guns fire one after another)
  aimErrorDeg: number; // the gunners' misjudgement of the elevation for the next shot
}

/** The guns of a port (data/shore.json). They obey the same ballistics and random errors as ship guns. */
export interface ShoreParams {
  muzzleSpeed: number; // m/s: heavier guns than a ship's
  gunHeight: number; // metres above the water: they stand on the shore
  minElevationDeg: number; // they can point a little down at a ship close by
  maxElevationDeg: number;
  reloadSeconds: number; // per gun
  damage: number; // hull points per hit
  gunSigmaDeg: number; // base spread of one gun (firm ground: steadier than a ship's deck)
  aimErrorSigmaDeg: number; // how well the gunners judge the elevation
  battleSkill: number; // the gunners' skill 0..10, used in the same sigma formula as ships
  thinkEveryTicks: number; // the battery looks for a target every N steps
}

/** One bot of the arena and its score. */
/** UI 5: what a ship did in caravans. */
export type RumourKind = 'treasure' | 'merchant' | 'village' | 'outlaw';

/** TAV-1: a rumour you paid for: the facts as they were when you heard it. */
export interface Rumour {
  id: number;
  shipId: number;
  kind: RumourKind;
  port: number; // the tavern
  seller: number;
  price: number;
  x: number; // where to look
  y: number;
  radiusM?: number;
  boughtTick: number;
  expireTick: number;
  targetId?: number; // the merchant or the outlaw
  villageId?: number;
  mapId?: number;
  spot?: number; // LAN-1: the X of that map (sim/treasure.ts)
  by?: number; // LAN-1: the ship that did what the rumour tells of (sank the outlaw, dug up the chest ...)
  place?: string; // the island or the village
  good?: string;
  fromPort?: number;
  toPort?: number;
  gold?: number; // the bounty, or the chest
  men?: number;
  owner?: string;
}

export interface TavernState {
  rumours: Rumour[];
  /** "ship:port:seller:day:kind": nobody sells you two rumours in a day. */
  bought: string[];
  seq: number;
}

export interface ConvoyStat {
  joined: number; // caravans it sailed in (a new caravan number counts)
  done: number; // voyages it brought home (arrived within a minute of the leader)
  defended: number; // of those, voyages in which it also fought for the caravan (an escort that hit or sank an enemy)
  gold: number; // reward gold
  lastNo?: number; // the caravan number it was last counted in
  fought?: boolean; // this voyage: an escort has fired at an enemy
}

/** UI 5: a voyage that ended at a port: members that arrive before `untilTick` are paid. */
export interface ConvoyDue {
  port: string;
  x: number;
  y: number;
  untilTick: number;
  traders: number; // traders that finished the voyage
  payer?: number; // E1-2b: the port that pays the escorts
  members: { id: number; role: 'trader' | 'escort'; paid?: boolean }[];
}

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

/** What a bot is doing now (plan 4.9: a state machine). */
export type BotMode = 'chase' | 'engage' | 'breakOff' | 'flee' | 'repair' | 'port' | 'outlaw' | 'idle' | 'finish' | 'ram' | 'trade' | 'board';

/** M4c-2: headway against the wind (data/upwind.json). All ships have it from the start; a skilled crew makes more of it. */
export interface UpwindParams {
  minMps: number; // speed with the bow dead into the wind (before the crew's skill)
  edgeMps: number; // speed at the edge of the no-go angle (before the crew's skill)
  topMps: number; // no crew makes more than this
  skillGain: number; // how fast it grows with seamanship: factor = 1 + skillGain x (seamanship - 1)
  minSkillFactor: number; // the worst crews still make this share
}

/** What makes one bot different from another, drawn once when it is created (seeded random). */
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

/** MP-11: how bots treat a friend on their line of fire (data/friendFire.json, sim/fireLine.ts). */
export interface FriendFireParams {
  laneLengthShare: number; // a friend is on the line when its centre is within this share of its length (+ laneExtraM) of the line
  laneExtraM: number;
  minAlongM: number; // ... and between this distance from the muzzle and the aim point
  rollSeconds: number; // a new "fire anyway" roll every this many seconds
  humanFactor: number; // the chance is multiplied by this when the friend is a human captain
  careSigmaGood: number; // aim error (deg) of a skilled gunner: full care from the gunnery ...
  careSigmaBad: number; // ... and of a poor one: none
  careWeightSkill: number; // care = this x gunnery care + (1 - this) x a stable personal hash
  recklessCap: number; // the chance never goes above this
  defaultCourage: number;
  blockedNudgeSeconds: number; // a bot held back this long turns a little away from the friend ...
  nudgeRad: number; // ... by this much
}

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

/** MP-12: how the winning points of a sinking are shared (data/credit.json). */
export interface CreditParams {
  hullWeight: number;
  sailWeight: number;
  crewWeight: number;
  lastBallShare: number; // the last ball's shooter gets this share of the point on top
  sinkPoints: number;
  capturePoints: number; // points of one capture by boarding (to the boarder)
}

export interface BotPersonality {
  preferredRange: number; // metres it likes for a broadside fight
  patienceSeconds: number; // how long it chases without gaining before it gives up
  aimErrorSigmaDeg: number; // how well it judges the elevation (smaller = better gunner)
  courage?: number; // M3 step 7b: 0..1; it leaves a fight when its fear grows above this (absent = 0.7)
  loner?: boolean; // M3 step 7c: true = avoids enemies others hunt, false = joins them (a pack bot), absent = neither
}

/**
 * A bot's memory. It lives in the world state (plain data), so saves and tests
 * repeat exactly. The bot changes its ship only through commands, like the player.
 */
export interface BotState {
  shipId: number;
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
  stormed?: boolean; // VIL-4: its storm has begun (the raid ends when the landing does)
  raidTick?: number; // VIL-3: the tick the raid was chosen (a raid that takes 10 minutes is given up)
}

/** Bot behaviour numbers (data/bots.json). */
export interface BotParams {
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
  contactTurnDeg: number; // after a collision: turn this far away from the other ship and ease sail, for the pause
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

/** Live tuning numbers (lil-gui sliders). Not game rules: they help us find the right feel. */
export interface Tuning {
  speedScale: number; // multiplies every ship's speed; 1 = the numbers in ships.json
  windDrift: boolean; // let the wind wander slowly (plan 4.2)
  seaEvents?: boolean; // LS-1: false switches the finds at sea off (tests that count every die)
  huntPlayer?: boolean; // TEST only (M4b 5b-2): warships and pirates are told where you are every 20 s (a rumour reaches them); it breaks "bots do not cheat", so it is off by default and the logs say TEST
}

export const DEFAULT_TUNING: Tuning = { speedScale: 1, windDrift: true };

/** Everything the player or a bot may do goes through a command. */
export type Command =
  | { type: 'setRudder'; shipId: number; value: number; auto?: boolean } // auto: from the autopilot; a rudder input without it switches the autopilot off (D73)
  | { type: 'setLanterns'; shipId: number; on: boolean } // LS-2: light or put out the lanterns
  | { type: 'setSails'; shipId: number; value: number; auto?: boolean } // auto: from the autopilot; a sail input without it keeps the sails in your hand while the route lasts (M4b 5b-2)
  // Test setup only (scale test, later scenario tests): put a ship somewhere, stopped.
  | { type: 'placeShip'; shipId: number; x: number; y: number; headingRad: number; shipClass?: string }
  // Test setup now (lil-gui); later sea events can change the wind the same way.
  | { type: 'setWind'; fromRad: number; strength: number }
  | { type: 'setElevation'; shipId: number; valueDeg: number }
  | { type: 'prizeDecision'; shipId: number; prizeId: number; choice: PrizeChoice } // M4-3: the captor decides (the player from M4-4; bots by prizeChoiceFor)
  | { type: 'addCaptain'; shipId: number; name: string; manualBoarding: boolean } // MP-1: a living person steers this ship (his captures ask for a decision)
  | { type: 'removeCaptain'; shipId: number } // MP-1: the person left; the ship is nobody's
  | { type: 'callHelp'; shipId: number } // 13c (your wish 12 Dec): call the friends you see (within helpRangeM) to your fight
  | { type: 'setNet'; on: boolean } // MP-2: LAN rules on / off (the host sets them; Solo can test them)
  | { type: 'board'; shipId: number; targetId: number } // M4-2 (D93): grapple and board the target when canBoard allows
  | { type: 'boardPlan'; shipId: number; plan: AttackPlan | DefencePlan } // M4e-2 (D102): the plan of the next wave (the attacker's or the defender's by the ship)
  | { type: 'boardParley'; shipId: number; share: number } // M4e-2: the attacker asks a ransom (a share of the defender's gold)
  | { type: 'boardAnswer'; shipId: number; answer: 'accept' | 'refuse' } // M4e-2: the defender answers the ransom
  | { type: 'boardLeave'; shipId: number } // M4e-3: the attacker casts off his own ropes and leaves the fight
  | { type: 'boardYield'; shipId: number } // M4e-4: the defender strikes in a boarding (your capitulation)
  | { type: 'fireAt'; shipId: number; x: number; y: number; targetId?: number; volley?: boolean; settle?: number; single?: boolean } // GN-2d: single = one gun only. GN-1: the guns that bear train on the point (metres) and fire; targetId gives the lead; volley = all at once
  | { type: 'fire'; shipId: number; side: Side; trainDeg?: number } // trainDeg: chasers only (stern 7b, bow 7c)
  | { type: 'jettison'; shipId: number } // M3 step 7b: throw the cargo over the side (faster)
  | { type: 'acceptContract'; shipId: number; offer: number } // LS-6: take an offer of the port you lie in
  | { type: 'abandonContract'; shipId: number } // LS-6
  | { type: 'dropRumour'; shipId: number; rumourId: number } // TAV-4: give a rumour up
  | { type: 'buyRumour'; shipId: number; seller: number; turn?: number } // TAV-1: pay a man of the tavern (TAV-3: 2 is the passing guest, turn which of his stories)
  // Load the next broadsides with this kind of ammunition (keys 1 / 2 / 3).
  | { type: 'setAmmo'; shipId: number; ammo: AmmoType }
  // Test setup (lil-gui): let the computer steer this ship against `enemyId`, or stop (null).
  | { type: 'setBot'; shipId: number; enemyId: number | null; skilled?: boolean } // skilled: draw bot skills (M3 step 7c)
  // D73: the ship's route (up to maxPoints, the next point first), or none.
  | { type: 'setRoute'; shipId: number; points: { x: number; y: number }[]; known?: string[] } // M4g: `known` = the islands on your chart
  | { type: 'clearRoute'; shipId: number }
  | { type: 'setOrders'; shipId: number; orders: Omit<StandingOrders, 'shipId'> } // SO-1: what the helmsman does at a meeting
  | { type: 'setCourse'; shipId: number; headingRad: number } // HC-1: a click on the sea: the helmsman holds this heading (beats to windward along it); your hand on the helm ends it
  // VIL-1: land the boats at a village (near its pier, slow); then one choice within decideSeconds:
  | { type: 'villageLand'; shipId: number; villageId: number }
  | { type: 'dig'; shipId: number } // LS-4: dig up the chest of the map at hand (or dive on the wreck at hand)
  | { type: 'grantMap'; shipId: number } // LS-4: Solo / goal: the captain is handed a treasure map (the goal "find the treasure")
  | { type: 'villageAssault'; shipId: number; men: number; items: number; style?: WaveStyle } // VIL-4: one wave of the storm: put these men more ashore, these items more, in this style (rush when missing)
  | { type: 'villageWithdraw'; shipId: number } // call the men back (a village not yours: pay the fee, provisions aboard)
  | { type: 'villageCrew'; shipId: number; ashore: number } // your village: put men ashore (+) or take men aboard (-)
  | { type: 'villageLeave'; shipId: number } // your village: done, the boats come back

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
  // SO-1: the standing orders at work
  meet?: {
    kind: MeetKind | 'village'; act: OrderAct; id: number; x: number; y: number; seconds: number; clear: number; hunted?: number; side?: 1 | -1; hand?: number; tack: -1 | 0 | 1; tackSeconds: number;
    broke?: boolean; left?: number; settle?: number; rel?: number; board?: 'port' | 'starboard'; alongside?: number; way?: BotState['route']; // SO-2: the attack
  }; // the meeting going on (`hand`: the sails you had set)
  sailsBack?: number; // set the sails once to this: your own level from before the meeting
  ignore?: { id: number; untilTick: number }; // a ship he could not shake off: let her be for a while
  calledTick?: number; // the helmsman called the friends then (kept until the sea round you is clear)
  circles?: string; // the circles the plan goes round (a key: a change means a new plan)
  course?: number; // HC-1: a course by a click (radians): no points, no plan round the land, the sails stay yours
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
  helm: HelmParams; // M4g (D106)
}

/** Collisions and repair (data/damage.json). */
export interface DamageParams {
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

/** M4-1 (D92): when a ship strikes its colours (data/boarding.json "surrender"). */
export interface SurrenderParams {
  crewHigh: number; // above this crew share it never strikes for its losses
  crewLow: number; // at this share and below the base chance is 1
  exponent: number; // the curve between them: ((crewHigh - c) / (crewHigh - crewLow)) ^ exponent
  traderFactor: number; // x the chance for a trader
  blackFlagFactor: number; // ... when the enemy flies the black flag
  poorOdds: number; // ... when our odds are below this
  poorOddsFactor: number;
  soundHull: number; // ... when our hull share is above this (a sound ship holds on)
  soundHullFactor: number;
  boardedFactor: number; // ... in a boarding round (M4-2)
  fearFactor: number; // ... when the bot's fear is above its courage
  hopelessRangeM: number; // the hopeless trader: chased by a black flag within this range ...
  hopelessOdds: number; // ... odds below this and fear above courage ...
  hopelessChance: number; // ... strikes at a weighing with this chance, whatever its crew
  rehoistSeconds: number; // no captor within rehoistRangeM for this long: it hoists its colours again
  rehoistRangeM: number;
  classFactor: Record<string, number>; // M4-9: x the chance for a class (the caravel struck in 82% of its lost fights) ...
}

/** M4-2 (D93): two ships locked together while their crews fight. */
export interface Boarding {
  attackerId: number;
  defenderId: number;
  round: number; // rounds fought so far
  seconds: number; // since the grapple
  startAttackers: number; // the attacker's crew at the start
  startDefenders: number;
  offsetX: number; // the defender's place relative to the attacker, kept while locked
  offsetY: number;
  // M4e-2 (D102): waves. `round` counts the waves fought.
  clock: number; // seconds since the last wave (or the grapple)
  ropes: number; // grapples still holding (0 until the first wave throws them)
  thrown: boolean; // the first wave has thrown the ropes
  moraleA: number; // 0..1
  moraleD: number;
  lostA: number; // men lost so far
  lostD: number;
  attPlan?: AttackPlan; // the plan of the next wave (a bot or AUTO side makes its own when the wave is due)
  defPlan?: DefencePlan;
  styleA?: WaveStyle; // the styles of the last wave (a bot counters them)
  styleD?: WaveStyle;
  waiting?: 'attacker' | 'defender' | 'parley'; // the screen waits for this side (a manual player)
  waitSeconds?: number; // MP-2: how long the boarding has waited for a person (LAN timers)
  parley?: Parley;
  parleys: number;
  parleyAskedWave?: number; // the wave a bot already thought about a ransom in
  report?: WaveReport;
}

export type WaveStyle = 'rush' | 'volley' | 'hold';

/** The attacker's plan for one wave (M4e-2). Men: boarders + snipers + holders at most the committed share of the crew. */
export interface AttackPlan {
  ropes: number; // used by the first wave only
  boarders: number;
  snipers: number;
  holders: number; // one per rope
  style: WaveStyle;
  grape: boolean;
  grenades: boolean;
  armour: boolean;
  rum: boolean;
}

/** The defender's plan for one wave. */
export interface DefencePlan {
  line1: number;
  line2: number;
  snipers: number;
  cutters: number;
  style: WaveStyle;
  nets: boolean;
  grenades: boolean;
  armour: boolean;
  rum: boolean;
}

/** A ransom offer: the attacker asks `share` of the defender's gold; the defender answers (M4e-2). */
export interface Parley {
  share: number;
  from: 'attacker' | 'defender'; // M4e-4: the defender may offer a ransom too; the other side answers
}

/** What a wave did (the screen's report; enemy numbers it shows are bands, see sim/boarding2.ts `scoutBand`). */
export interface WaveReport {
  wave: number;
  lostA: number;
  lostD: number;
  ropesCut: number;
  ropesLeft: number;
  crossed: number;
  broke: boolean;
  decks: boolean;
  officerA: boolean;
  officerD: boolean;
  styleA: WaveStyle;
  styleD: WaveStyle;
  styleWinner: 'attacker' | 'defender' | null;
}

/** M4-2 (D93): boarding numbers (data/boarding.json "boarding"). */
export interface BoardingParams {
  rangeM: number; // hull gap at most
  relSpeedMps: number; // relative speed at most
  roundSeconds: number;
  maxRounds: number; // no result after this many: repelled
  lossPerPower: number; // k: men lost per round = k x the other side's power
  rollMin: number;
  rollMax: number;
  battleBonus: number; // power x (1 + battleBonus x Battle + moraleBonus x Morale)
  moraleBonus: number;
  defenderBonus: number;
  beatenShare: number; // a crew below this share of its full crew ...
  beatenFactor: number; // ... fights at this factor
  repelShare: number; // the attacker's crew share below this: repelled
  repelLossShare: number; // the attacker lost more than this share of its boarders: repelled
  cooldownSeconds: number; // wait after being repelled
  joinShare: number; // D64: this share of the beaten crew joins the winner
  pressBelow: number; // M4c-9 (D101): a winner with less than this share of its full crew ...
  pressShare: number; // ... also presses this share of the beaten crew into service (captives refill the crew)
  botCrewRatio: number; // a pirate bot boards a fighting target when its crew is this many times the target's ...
  botSlowSails: number; // ... and the target's sails are below this share ...
  botSlowMps: number; // ... or its speed below this
  botRangeM: number; // ... within this range
  botTraderRangeM: number; // M4-6: a pirate boards a TRADER (fleeing or not) this close, if it is hurt or outnumbered ...
  botTraderHullShare: number;
  boardStrikeRatio: number; // M4-10: a defender may strike in a boarding round only when its men x this are fewer than the boarders
  botBoldRatio: number; // M4-9: a pirate whose crew is this many times the target's boards even a sound target ...
  botBoldShare: number; // ... if its pair hash falls in this share of pairs (some pirates are bold), so some boardings are repelled // ... its hull share below this (it is already half beaten: take it, do not sink it)
  struckRangeM: number; // any hunter goes to take a struck enemy within this range
}

/** M4-3 (D94): what a captor does with a ship it has taken. 'take' (move to it) is the player's only, M4-4. */
export type PrizeChoice = 'take' | 'prize' | 'sink' | 'release';

/** M4-3 (D94): prize numbers (data/boarding.json "prize"). */
export interface PrizeParams {
  crewShare: number; // the prize crew: this share of the prize's sailing crew ...
  crewMin: number; // ... at least this many
  spareCrew: number; // a bot sends a prize only if it keeps its own sailing crew plus this many
  bountyShare: number; // M4c-9 (D101): a prize that was under the black flag brings this share of its value more, from a port of a nation
  valueShare: number; // the captor gets this share of the prize's value when it reaches a port
  seconds: number; // a prize that has not reached a port by then is lost (the arena gives the ship back)
  releaseIgnoreSeconds: number; // a released ship is left alone this long by its captor
  ownHitsFree: number; // M4-7: the captor's side may hit its own prize this often within ownHitsSeconds without a penalty ...
  ownHitsSeconds: number;
  ownHitPenalty: number; // ... each further hit cuts the sale price by this share
  salvageGoldShare: number; // M4-7: sinking a beaten enemy still brings this share of its value (ship, or cargo gold) ...
  auctionCentreM: number; // M4-12b: the bidding starts when the prize is this close (m) to the port's anchorage (the centre circle) ...
  auctionArriveSeconds: number; // ... or after this long in the port's safe water (a crowded harbour)
  auctionSeconds: number; // M4-12 (D100): the bidding at the port lasts this long before the prize is sold ...
  auctionSettleSeconds: number; // ... the ship first rests this long, then turns
  auctionTurns: number; // ... turns clockwise this many times, then the same number back
  auctionTurnSeconds: number; // ... each direction takes this long
  salvageCrewShare: number; // ... and this share of its crew joins the winner (at least one man)
}

/** M4-5 (D84): a boat with survivors. */
export interface Lifeboat {
  fromId: number; // the sunk ship
  x: number;
  y: number;
  men: number;
  seconds: number; // how long it has been afloat
}

export interface LifeboatParams {
  maxMen: number; // M4-11c: at most this many men in one boat
  share: number; // part of the crew that gets away
  minMen: number; // fewer than this: no boat
  seconds: number; // a boat nobody takes vanishes after this
  pickupM: number; // a ship whose centre is this near takes the men (the old rule; M4e-3 adds pickupGapM by the hull)
  pickupGapM: number; // M4e-3: a ship whose hull is this near the boat takes the men (as near as a boarding)
  maxSpeedMs: number; // ... if it goes no faster than this
  driftMs: number; // the boat drifts down the wind
}

/** M4e-2 (D102): numbers of the boarding waves (data/boarding.json "wave"). */
export interface WaveParams {
  waveSeconds: number; // a bot / AUTO wave every this many seconds of game time
  maxWaves: number;
  reserveShare: number; // this share of the crew always stays aboard
  menPerRope: number; // men one rope carries across in a wave
  boardersPerRope: number; // calibration 5 Dec: a plan may throw one rope per this many boarders (more ropes than the crossing needs)
  deckReserve: number; // share of the defender's reserve that joins the fight on the decks after a breakthrough
  decksCaptureRatio: number; // decks taken and the defender's men below this x the boarders left: the ship is taken (no surrender roll)
  offerPoorRatio: number; // M4e-4: a bot attacker below this men ratio takes half the defender's gold as a ransom
  offerFairRatio: number; // ... below this, three quarters; above, only all of it with low morale
  repelLossShare: number; // the attacker is thrown back after losing this share of the men he could commit
  defenderBonus: number; // calibration 5 Dec: the defender's own-deck bonus in a wave (the old rounds used boarding.defenderBonus 1.1)
  rollMin: number; // calibration 5 Dec: each side's luck in a wave's clash, a roll rollMin..rollMax (wider than the old rounds)
  rollMax: number;
  maxRopes: number;
  shots: number; // shots per sniper per wave
  snipeBase: number;
  snipeVet: number;
  snipeMax: number;
  vetWin: number; // M4e-5c: veterancy a crew gains by winning a contested boarding (capture or repel)
  vetPower: number; // M4e-5c: line power x (1 + vetPower x veterancy)
  vetBotMax: number; // M4e-5c: a warship or pirate bot is born with up to this much (by its gunnery)
  vetTraderMax: number; // M4e-5c: a trader, up to this much
  rumAim: number;
  rumPower: number;
  officerChance: number; // per sniper hit
  cutLow: number; // chance a rope is cut with one cutter ...
  cutHigh: number; // ... with two
  holderFactor: number;
  exchanges: number; // clashes with line 1
  deckExchanges: number; // clashes on the decks after a breakthrough
  breakShare: number; // a line at or under this share of its start is broken
  netsFactor: number;
  grenadeFactor: number;
  armourLoss: number;
  grapeShare: number;
  styleWin: number;
  styleLose: number;
  moraleStart: number;
  moraleFloor: number; // power x (floor + slope x morale)
  moraleSlope: number;
  moraleGain: number;
  officerMorale: number;
  decksMorale: number;
  cutMorale: number;
  repelMorale: number;
  scoutErrorMin: number;
  scoutErrorMax: number;
  parleyShares: number[];
  maxParleys: number;
  parleyChance: number; // a bot attacker asks for a ransom at the start of a later wave with this chance ...
  parleyMinWave: number;
  ransomCooldownSeconds: number;
  rebornSeconds: number; // UI 4: a sold prize and its old captor may not hit or board each other for this long (or until she is far from the port, or the captor did another deed)
  rebornPortFactor: number; // ... or until she is this many safe-zone radii from the port she was sold at
  truceSeconds: number; // M4f-2: after a boarding that ends without a capture the two ships may not hit each other this long
  stock: Record<string, { ropes: number; items: number }>;
}

/** LS-1 (D110): the kinds of things to find at sea (more come in later LS steps). */
export type HappeningKind = 'flotsam' | 'bottle' | 'castaways';

/** LS-1: something to find at sea (data/seaEvents.json). Plain data in the world. */
export type ContractKind = 'valuables' | 'spy' | 'vip' | 'agent' | 'scout' | 'hunt' | 'epicMap' | 'epicBeak'; // QB-3: hunt a named outlaw ship; QB-4: epics (the pirates' map, the kraken's beak); QB-2: 'agent' = a spy planted at the centre of a foreign port (some only at night), 'scout' = a spy to a pirate village
/** LS-6: an offer on a port's board (drawn from the slot, not stored). */
export interface ContractOffer {
  index: number;
  kind: ContractKind;
  toPort: number;
  toName: string;
  pay: number;
  limitMin?: number;
  /** QB-2: a village is the goal (toPort is -1). */
  toVillage?: number;
  /** QB-2: counts only in the dark. */
  nightOnly?: boolean;
  /** QB-3: the ship to hunt. */
  targetId?: number;
}
/** LS-6: a contract a ship has taken. */
export interface Contract {
  shipId: number;
  kind: ContractKind;
  fromPort: number;
  toPort: number;
  pay: number;
  acceptedTick: number;
  deadlineTick?: number;
  /** QB-1: the pay is held back from the giving port's treasury when the job is taken (a sure pay), and goes back to it if the job is lost. */
  escrow?: boolean;
  /** QB-2: the name of the goal (a port or a village), the village id (toPort is -1), the dark-only rule, and a flag that the contact waits for night. */
  toName?: string;
  toVillage?: number;
  nightOnly?: boolean;
  waiting?: boolean;
  /** QB-3: the hunted ship. QB-4: an epic has two stages: fetch (the map at the village, the kraken's beak), then deliver to the giving port. */
  targetId?: number;
  /** JOB-1: where the port said the hunted ship was when the job was taken (the tip: she sails on). */
  tipX?: number;
  tipY?: number;
  stage?: 'fetch' | 'deliver';
  /** QB-4: the kraken was called for this job (once it dives away it may be called again). */
  summoned?: boolean;
}

/** QB-1: the quest book of the world: jobs done by each ship, and the slot a job was last done in (it is off the board for a while). */
export interface JobBook {
  done: Record<number, number>;
  taken: Record<string, number>;
}

export interface Happening {
  id: number;
  kind: HappeningKind;
  x: number;
  y: number;
  /** How near a ship's hull must come to take it, metres. */
  radiusM: number;
  bornTick: number;
  untilTick: number;
  gold?: number;
  men?: number;
  /** Of the castaways: how many are old hands (veterans). */
  vets?: number;
  /** Of the flotsam: a cask of powder ('chain' | 'grape': one broadside more). */
  item?: string;
  /** Ships whose lookout has seen it (or that heard of it from a letter). */
  seenBy: number[];
}

export interface HappeningKindParams {
  perHour: number;
  maxAlive: number;
  lifeSeconds: number;
  radiusM: number;
  /** A lookout at the reference mast sees it this far (times the masts and the fog). */
  seeM: number;
  /** Where: 'open' = open water at least minLandM from land; 'shore' = 40-90 m off the beach of a small island. */
  place: 'open' | 'shore';
  minLandM: number;
  goldMin?: number;
  goldMax?: number;
  itemChance?: number;
  menMin?: number;
  menMax?: number;
  vetChance?: number;
}

export interface SeaEventParams {
  everyTicks: number;
  /** A new find is born this far from a living captain (min, max), so it can be found. */
  nearMinM: number;
  nearMaxM: number;
  /** A new find is born ahead of the captain, within this many degrees of his heading (so he sails into it). */
  aheadDeg: number;
  minPortM: number;
  edgeM: number;
  /** A ship takes a find when its hull is within the find's radius and it goes slower than this (m/s). */
  takeMps: number;
  /** A bot on cruise sails to a find it has seen within this range. */
  botSeekM: number;
  botSlowM: number;
  vetGain: number;
  kinds: Record<HappeningKind, HappeningKindParams>;
}

/** LS-3 (D110): the kinds of weather cells. */
export type WeatherKind = 'rain' | 'squall' | 'snow';

/** LS-3: a cell of weather drifting down the wind. */
export interface WeatherCell {
  id: number;
  kind: WeatherKind;
  x: number;
  y: number;
  radiusM: number;
  /** 0..1: how hard (a squall's gusts, the rain's density). */
  strength: number;
  bornTick: number;
  untilTick: number;
  /** Drift speed x the wind's drift. */
  speed: number;
}

/** LS-3: a waterspout: a column that wanders and mauls a ship it touches (once per ship). */
export interface Waterspout {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radiusM: number;
  untilTick: number;
  touched: number[];
}

export interface WeatherState {
  cells: WeatherCell[];
  spouts: Waterspout[];
  seq: number;
  rngState: number;
  /** The Christmas season: cells in the north fall as snow. */
  snow?: boolean;
}

/** LS-4 (D110): the kinds of secret places (data/secrets.json). */
export type SecretKind = 'cove' | 'wreck' | 'ice';

/** LS-4: a treasure map in a captain's hands: the circle centre is `fuzzM` off the true spot. */
export interface TreasureMap {
  id: number;
  shipId: number;
  spot: number;
  cx: number;
  cy: number;
  fuzzM: number;
  /** The lookout has seen the X (within revealM of the shore point). */
  revealed?: boolean;
}

/** LS-4: work going on: a landing party digging, or divers at the wreck. */
export interface TreasureDig {
  shipId: number;
  what: 'dig' | 'salvage';
  /** Index of the spot (dig) or of the place (salvage). */
  target: number;
  startX: number;
  startY: number;
  leftS: number;
}

export interface TreasureState {
  maps: TreasureMap[];
  digs: TreasureDig[];
  /** Spots already dug (nobody digs twice). */
  dug: number[];
  /** Places a captain has seen: [shipId, place index]. */
  known: [number, number][];
  /** Wreck salvaged once per captain: [shipId, place index]. */
  salvaged: [number, number][];
  /** The tick from which a ship may be mended by the smugglers again, by ship id. */
  coveReady: Record<number, number>;
  /** Ships being mended at the cove just now. */
  coveBusy: number[];
  /** Bot ships that sail to dig a map they hold (at most maxBotDiggers). */
  diggers: number[];
  seq: number;
  rngState: number;
}

export interface TreasureSpot {
  /** The mark: a point on the beach. */
  x: number;
  y: number;
  /** Where a ship lies to land the party: open water a little off the beach. */
  landX: number;
  landY: number;
  island: string;
  /** 0 poor, 1 fair, 2 rich. */
  rich: 0 | 1 | 2;
  special?: 'santa';
}

export interface SecretPlace {
  kind: SecretKind;
  name: string;
  x: number;
  y: number;
  /** LS-4b: for a place on a shore (the ice cove): the beach point behind it, on dry land. */
  beachX?: number;
  beachY?: number;
}

export interface SecretsParams {
  everyTicks: number;
  digRangeM: number;
  digSeconds: number;
  digMaxMps: number;
  digDriftM: number;
  digEnemyM: number;
  mapFuzzM: number;
  revealM: number;
  mapChance: { captured: number; village: number; bottle: number };
  gold: [number, number][];
  santaGold: [number, number];
  itemChance: number;
  ambushChance: number;
  ambushRangeM: number;
  emptyChance: number;
  maxMapsPerShip: number;
  maxBotDiggers: number;
  botSeekM: number;
  maxSpots: number;
  spotMinPortM: number;
  salvage: { seconds: number; rangeM: number; goldMin: number; goldMax: number };
  cove: { rangeM: number; repairShare: number; perSecond: number; cooldownS: number };
  places: { kind: SecretKind; name: string; island?: string; side?: 'n' | 's'; near?: string; dx?: number; dy?: number; seeM: number }[];
}

// ---- LS-5 (D110): light legends (sim/legends.ts, data/legends.json) ----

export interface Whirlpool {
  id: number;
  x: number;
  y: number;
  /** It pulls from this tick (before it only shows: the warning). */
  activeTick: number;
  untilTick: number;
}

export interface Tentacle {
  x: number;
  y: number;
  hp: number;
  cut: boolean;
  /** The ship it holds now, if any. */
  holds?: number;
}

export interface Kraken {
  id: number;
  x: number;
  y: number;
  activeTick: number;
  untilTick: number;
  tentacles: Tentacle[];
  /** Damage dealt to the tentacles by ship id (the purse is shared by it). */
  damage: Record<number, number>;
  /** The last tick a ship was within `lonelyM`. */
  lastNearTick: number;
}

export interface Ghost {
  id: number;
  kind: 'omen' | 'cursed';
  x: number;
  y: number;
  headingRad: number;
  speed: number;
  bornTick: number;
  untilTick: number;
  hull: number;
  hullMax: number;
  /** Seconds each ship has followed an omen within `followM` (ship id -> seconds). */
  follow: Record<number, number>;
  damage: Record<number, number>;
  nextSalvoTick: number;
  nextLeapTick: number;
  nextCryTick: number;
}

/** LS-7 (your note 18 Dec): the real Flying Dutchman: an empty black ship under torn sails that sails the open sea. */
export interface Dutchman {
  id: number;
  x: number;
  y: number;
  headingRad: number;
  speed: number;
  bornTick: number;
  /** She melts away unmet at this tick. */
  untilTick: number;
  hull: number;
  hullMax: number;
  /** Damage dealt by ship id. */
  damage: Record<number, number>;
  /** When a captain's lookout first saw her, and whose. The clock of the curse runs from it. */
  metTick?: number;
  metBy?: number;
}

/** LS-7: the hunt on a ship that met the Dutchman and did not sink her in time. */
export interface Curse {
  shipId: number;
  untilTick: number;
  nextTellTick: number;
}

export interface LegendState {
  rngState: number;
  seq: number;
  whirlpools: Whirlpool[];
  ghost?: Ghost;
  dutchman?: Dutchman;
  curses?: Curse[];
  kraken?: Kraken;
  /** For the log: how many were born. */
  born: { whirlpool: number; omen: number; cursed: number; kraken: number; dutchman?: number };
}

export interface LegendParams {
  everyTicks: number;
  nearMinM: number;
  nearMaxM: number;
  aheadDeg: number;
  minPortM: number;
  edgeM: number;
  whirlpool: { perHour: number; warnSeconds: number; lifeMinS: number; lifeMaxS: number; minLandM: number; pullRadiusM: number; coreM: number; pullMps: number; swirlDegPerS: number; hullPerS: number; sailsPerS: number; manEveryS: number; avoidM: number };
  ghost: { perHour: number; lifeMinS: number; lifeMaxS: number; minLandM: number; cursedShare: number; speedMps: number; turnDegPerS: number; seeM: number; cryRangeM: number; cryEveryS: number; fearRangeM: number; fearPerS: number; followM: number; followSeconds: number; hullMax: number; cursedRangeM: number; reloadFactor: number; leapEveryS: number; salvoEveryS: number; salvoRangeM: number; salvoHull: number; salvoMen: [number, number]; goldMin: number; goldMax: number; hitRadiusM: number; avoidM: number };
  dutchman: { perHour: number; lifeS: number; seeM: number; speedMps: number; turnDegPerS: number; minLandM: number; hitRadiusM: number; hullMax: number; graceS: number; fastS: number; fadeS: number; curseS: number; huntRangeM: number; tellEveryS: number; goldMin: number; goldMax: number; fastGoldFactor: number; grapeNorms: number; chainNorms: number };
  kraken: { perHour: number; maxY: number; minLandM: number; minPortM: number; warnSeconds: number; lifeSeconds: number; lonelyM: number; lonelySeconds: number; tentacles: number; tentacleHp: number; reachM: number; tipMps: number; seekM: number; grabM: number; hitRadiusM: number; topM: number; hullPerS: number; manEveryS: number; axePerS: number; cutToDive: number; gold: number; ammoDamage: { round: number; grape: number; chain: number }; avoidM: number };
}
