// AUD-3: what happened during one step. Plain data types (see ../types.ts).
import type { IncidentAnswer, IncidentKind } from './aboard';
import type { Broadside, RefitPlace, ReputeWhy, ShipPart, WoundKind } from './ship';
import type { CaptainSkill, SquadOrder, SquadTemper } from './world';
import type { PrizeChoice, WaveReport, WaveStyle } from './boarding';
import type { BattleReport } from './report';
import type { ReliefNews, SiegeNews, GunNews, TrailEnd, VillageDeed } from './village';
import type { AmmoType, Side } from './guns';
import type { Manoeuvre, MeetKind } from './orders';
import type { HappeningKind, WeatherKind } from './sea';
import type { SightLevel } from './sight';
import type { ContractKind, RumourKind } from './town';
import type { SecretKind } from './treasure';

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
  | { type: 'wound'; shipId: number; byShipId: number; kind: WoundKind; stage: 'hit' | 'mended' | 'sank'; side?: Broadside } // ST-2
  | { type: 'hit'; shipId: number; byShipId: number; zone: 'hull' | 'rigging'; x: number; y: number; z: number; ammo: AmmoType; hullLost: number; sailsLost: number; crewLost: number; rake?: 'bow' | 'stern'; part?: ShipPart; gunLost?: true }
  | { type: 'villageAlarm'; villageId: number; byShipId: number; called: number }
  | { type: 'toll'; shipId: number; villageId: number; port: number; gold: number } // VIL-8: a merchant paid a village's toll (into the village's chest, VIL-9)
  | { type: 'tollRefused'; shipId: number; villageId: number; port: number } // VIL-8: her port could not pay: the guns fire
  | { type: 'postOrder'; shipId: number; villageId: number } // VIL-8: a warship is sent to take a passage village
  | { type: 'villageLanded'; shipId: number; villageId: number; relation: 'own' | 'foe' | 'unknown'; shown: string; estimate: number; gold: number; ammo: boolean }
  | { type: 'goalDone'; shipId: number; name: string; text: string; done: number } // MP-13: a captain reached his goal (told to everybody)
  | { type: 'goalFailed'; shipId: number; name: string; text: string } // MP-13: a captain's goal is lost
  | { type: 'villageStormed'; shipId: number; villageId: number; men: number; items: number; chance: number; won: boolean; lostAttackers: number; lostDefenders: number; ownerBefore: string; gold: number; terms?: boolean; siege?: boolean }
  | { type: 'villageSiege'; shipId: number; villageId: number; news: SiegeNews } // VB-2e
  | { type: 'villageWithdraw'; shipId: number; villageId: number; fee: number }
  | { type: 'villageRound'; shipId: number; villageId: number; round: number; phase: 'roads' | 'square' | 'citadel'; aStyle: WaveStyle; dStyle: WaveStyle; cry: WaveStyle; a: number[]; d: number[]; lostA: number; lostD: number; end: 'next' | 'won' | 'terms' | 'lost'; trail?: TrailEnd; ambush?: { road: number; lost: number }; guns?: GunNews[]; relief?: ReliefNews; straw?: { road: number; men: number }; revolt?: number } // VB-1a: a, d = [left, centre, right, square]
  | { type: 'battleReport'; shipId: number; report: BattleReport } // LOG-1: a fight for a village or a deck is over: all about it, for the log
  | { type: 'villageDeed'; shipId: number; villageId: number; deed: VillageDeed; ok: boolean; gold: number } // VB-1a
  | { type: 'villageCounter'; shipId: number; villageId: number; found: boolean } // VB-2f: shipId = the captain on the walls: a spy was found (and bought), or none yet
  | { type: 'villageTerms'; shipId: number; villageId: number; state: 'asked' | 'accepted' | 'refused' | 'silent'; ownerId: number; men: number; gold: number; late?: true } // VB-1d: shipId attacks; what the holder kept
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
  | { type: 'captainLevel'; shipId: number; level: number } // CR-2: his fame grew: a point to spend
  | { type: 'upkeep'; shipId: number; what: 'dawn' | 'paid' | 'left' | 'stores'; gold?: number; owed?: number; days?: number; men?: number; hungry?: boolean; alms?: boolean } // ECO-1a
  | { type: 'guardPay'; shipId: number; villageId?: number; gold: number; owed: number; men: number } // ECO-1c: dawn in his villages: all that was paid (no village named), or one that lacked gold
  | { type: 'shareOut'; shipId: number; how: 'brothers' | 'fair' | 'mine'; heap: number; gold: number; auto?: boolean; mutiny?: boolean } // ECO-1b: the plunder is shared
  | { type: 'mutiny'; shipId: number; men: number } // ECO-1b: men leave a captain who keeps all
  | { type: 'squadNews'; shipId: number; otherId: number; what: 'joined' | 'behind' | 'back' | 'lost' | 'taken' | 'beaten' | 'gone' | 'calm' | 'sold' | 'freed' | 'mended' | 'ordered' | 'temper' | 'swapped' | 'aboard' | 'silenced' | 'hurt'; temper?: SquadTemper; order?: SquadOrder | 'own'; distM?: number; targetId?: number } // CR-4a: `otherId` = the companion
  | { type: 'learned'; shipId: number; skill: CaptainSkill; points: number } // CR-2
  | { type: 'surgeon'; shipId: number; men: number } // CR-2: after a fight: so many of the lost are on their feet again
  | { type: 'bargain'; shipId: number; gold: number; port: number; of: 'job' | 'prize' } // CR-2: he talked the port into paying more
  | { type: 'refitted'; shipId: number; place: RefitPlace; level: number; gold: number; port: number } // SH-1
  | { type: 'rumourBought'; shipId: number; rumourId: number; kind: RumourKind; gold: number; port: number } // TAV-1
  | { type: 'rumourOver'; shipId: number; rumourId: number; kind: RumourKind; why: 'done' | 'stale' | 'dropped' | 'taken'; byShipId?: number } // LAN-1: taken = another captain (byShipId) was faster
  | { type: 'jobNews'; shipId: number; kind: ContractKind; what: 'tip' | 'raider' | 'far' | 'port'; toName: string; otherId?: number } // CR-3b: word of the hunted ship; a raider comes out; the merchant is alone; she makes for another port
  | { type: 'reliefHour'; villageId: number; byShipId: number } // MIS-1: the raider makes for the pier
  | { type: 'letter'; shipId: number; state: 'given' | 'returned' | 'lost' | 'paid'; from: string; against: string; gold: number; victimId?: number } // CR-3a: the letter of marque; paid: for the ship victimId
  | { type: 'peaceBought'; shipId: number; faction: string; gold: number; port: number } // CR-3a: a side forgave the free captain
  | { type: 'incident'; shipId: number; kind: IncidentKind } // FUN-1: something happens on board
  | { type: 'incidentDone'; shipId: number; kind: IncidentKind; answer: IncidentAnswer; port?: number; men?: number; gold?: number; guns?: number; mend?: number } // FUN-1: his answer; guns, mend: minutes of good cheer
  | { type: 'aboardNews'; shipId: number; what: 'boyAshore' | 'ratFound' | 'cheerOver' | 'letterDone' | 'letterLate' | 'brotherFound' | 'brotherLost'; port?: number; gold?: number }
  | { type: 'sirensBorn'; id: number; x: number; y: number } // FUN-2: singing by an island
  | { type: 'sirensSong'; id: number; shipId: number } // the song has reached this captain's ship
  | { type: 'sirensGone'; id: number; x: number; y: number; why: 'gun' | 'held' | 'rocks' | 'dawn'; shipId?: number } // shipId: the captain who ended it
  | { type: 'elmo'; shipId: number; lights: 1 | 2 } // FUN-2: blue fire on her masts
  | { type: 'lightning'; shipId: number; x: number; y: number; hit: 'sea' | 'gone' | 'fire' | 'mast' } // gone: she had left the squall
  | { type: 'dice'; shipId: number; what: 'start' | 'sail' | 'left' | 'late' | 'won' | 'lost'; gold: number } // FUN-1: the gold that goes to him (or that he staked)
  | { type: 'repute'; shipId: number; side: string; by: number; now: number; why: ReputeWhy } // REP-1: a side thinks better or worse of a captain
  | { type: 'standing'; shipId: number; faction: string; state: 'warned' | 'enemy' | 'peace' | 'seen' | 'unseen'; ships?: number; boat?: boolean; seconds?: number } // CR-0: how a side thinks of the free captain now
  | { type: 'contractAccepted'; shipId: number; kind: ContractKind; fromPort: number; toPort: number; pay: number; toName?: string; nightOnly?: boolean } // LS-6; QB-2: toName for a village goal
  | { type: 'contractDone'; shipId: number; kind: ContractKind; toPort: number; gold: number; jobs?: number; toName?: string; payPort?: number } // LS-6; QB-1: `jobs` = the jobs this ship has done now
  | { type: 'contractStage'; shipId: number; kind: ContractKind; toName: string } // QB-4: the epic's first half is done: now bring it to the port
  | { type: 'contractWait'; shipId: number } // QB-2: at the centre of the port, but the contact meets you only in the dark
  | { type: 'contractFailed'; shipId: number; kind: ContractKind; reason: 'lost' | 'late' | 'abandoned' | 'gone' | 'taken' | 'fallen' | 'held'; byShipId?: number } // LS-6; LAN-1: taken = another captain did the same job first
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
  | { type: 'hydraBorn'; id: number; x: number; y: number; activeInSeconds: number } // HYD-1
  | { type: 'hydraRises'; id: number; x: number; y: number }
  | { type: 'hydraSpit'; id: number; x: number; y: number } // a head spits (its place)
  | { type: 'hydraFire'; id: number; x: number; y: number; shipId?: number; hull?: number } // the fire lands: on this ship, or in the water
  | { type: 'hydraHit'; shipId: number; hydraId: number; head: number; hp: number; cut: boolean; left: number } // left: heads that still stand
  | { type: 'hydraGrown'; id: number; head: number; x: number; y: number }
  | { type: 'hydraSlain'; id: number; shipId: number; gold: number; shares: number }
  | { type: 'hydraGone'; id: number; x: number; y: number; slain: boolean }
  | { type: 'daylight'; phase: 'morning' | 'day' | 'evening' | 'night' } // LS-2: night falls, dawn breaks
  | { type: 'lanterns'; shipId: number; on: boolean } // LS-2: a captain lit or put out his lanterns
  | { type: 'happeningBorn'; id: number; kind: HappeningKind; x: number; y: number } // LS-1: something to find appeared at sea
  | { type: 'happeningSeen'; id: number; kind: HappeningKind; shipId: number; x: number; y: number } // LS-1: a ship's lookout saw it first
  | { type: 'happeningTaken'; id: number; kind: HappeningKind; shipId: number; gold: number; men: number; item?: string; vets?: number } // LS-1: a ship took it
  | { type: 'happeningLost'; id: number; kind: HappeningKind } // LS-1: nobody came in time
  | { type: 'rumour'; shipId: number; fromId: number; boy?: boolean; targetId: number; kind: HappeningKind; x: number; y: number } // LS-1: a letter in a bottle told of another find
  | { type: 'lifeboatLost'; shipId: number; men: number; x: number; y: number } // M4e-3: nobody took the boat in time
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
  | { type: 'parleyCounter'; shipId: number; targetId: number; share: number; gold: number } // BS-1a: the attacker (shipId) answers an offer with his own sum
  | { type: 'boardCry'; shipId: number; targetId: number; wave: number; style: WaveStyle; text: string } // BS-1a: the captain of shipId cries before a wave (only to a living captain)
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
  | { type: 'prizeSold'; shipId: number; byShipId: number; gold: number; port: number; bounty?: number; duty?: number; crown?: number; crownTo?: string; own?: boolean } // REP-1: crown: the share of the Crown whose letter he holds; own: his old ship, no prize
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
  | { type: 'boatsCalled'; shipId: number; seconds: number } // AG-1: seconds aground when the captain called them
  | { type: 'towedFree'; shipId: number; x: number; y: number; toX: number; toY: number; seconds: number } // E1-4
  | { type: 'finishDecision'; shipId: number; enemyId: number; go: boolean; canFinish: boolean; expected: number; enemyHull: number }
  | { type: 'berthWait'; shipId: number; port: string; occupied: number; berths: number }
  | { type: 'siegeEnded'; shipId: number; enemyId: number } // 3s: a hunter gave up waiting outside a port
  | { type: 'portBlocked'; shipId: number; port: string; seconds: number }
  | { type: 'routePlanned'; shipId: number; stops: { x: number; y: number }[]; kind: 'ports' | 'islands' } // M4b step 5b-1: a bot got its default route
  | { type: 'helm'; shipId: number; what: 'land' | 'enemy' | 'noWay' | 'aground' | 'evade' | 'alarm' | 'resume' | 'persist' | 'round' | 'attack' | 'breakoff' | 'alongside' | 'silenced' | 'giveUp'; island?: string; kind?: MeetKind; targetId?: number } // M4g (D106): new land on the way (he goes round), or he gives the helm back
  | { type: 'manoeuvre'; shipId: number; targetId: number; order: Manoeuvre; what: 'start' | 'lost' | 'free' | 'done' | 'aground' } // ST-3: the helmsman takes the order, or gives the helm back
  | { type: 'routePoint'; shipId: number; left: number } // D73: a route point reached; `left` points still ahead (0: the autopilot is off) // D74: a bot gives up a port it cannot get into
  | { type: 'ramDecision'; shipId: number; enemyId: number; go: boolean; distance: number; desperate?: boolean } // desperate (M3 step 7b): a runner that cannot get away turns to ram
  | { type: 'rammerLearned'; shipId: number; enemyId: number }
  // M4b perception (sim/perception.ts): `shipId` is the watcher, `otherId` the ship it saw / lost / forgot.
  | { type: 'sighted'; shipId: number; otherId: number; level: SightLevel; distance: number; first: boolean; again?: boolean; levelNow?: SightLevel; heard?: boolean }
  // M4b step 4: `distance` from the watcher to the last known place; `why` = 'land' (in range, an island in the
  // way) or 'range' (too far, or gone from the watcher's reach).
  | { type: 'lostSight'; shipId: number; otherId: number; x: number; y: number; distance?: number; why?: 'land' | 'range' }
  | { type: 'forgotten'; shipId: number; otherId: number; x: number; y: number };
