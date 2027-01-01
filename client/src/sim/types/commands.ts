// AUD-3: what the player or a bot may do. Plain data types (see ../types.ts).
import type { IncidentAnswer } from './aboard';
import type { Broadside, RefitPlace, WoundKind } from './ship';
import type { CaptainSkill, ShareAnswer, SquadOrder, SquadTemper } from './world';
import type { AttackPlan, DefencePlan, PrizeChoice, WaveStyle } from './boarding';
import type { AssaultMeans, CitadelChoice, ArmsKind, VillageDeed, VillageTrick, WatchKind } from './village';
import type { AmmoType, Side } from './guns';
import type { Mind } from './report';
import type { Manoeuvre, StandingOrders } from './orders';

/** CR-3a: what a governor can be asked for. */
export type GovernorDeal = 'letter' | 'return' | 'pardon' | 'job'; // CR-3b: job: the work this host (`faction`) has today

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
  | { type: 'boardAnswer'; shipId: number; answer: 'accept' | 'refuse' | 'counter'; share?: number } // M4e-2: the defender answers the ransom; BS-1a: 'counter': the attacker names his own share in answer to an offer
  | { type: 'boardLeave'; shipId: number } // M4e-3: the attacker casts off his own ropes and leaves the fight
  | { type: 'callBoats'; shipId: number } // AG-1: a captain aground has his boats pull the ship off
  | { type: 'boardYield'; shipId: number } // M4e-4: the defender strikes in a boarding (your capitulation)
  | { type: 'fireAt'; shipId: number; x: number; y: number; targetId?: number; volley?: boolean; settle?: number; single?: boolean } // GN-2d: single = one gun only. GN-1: the guns that bear train on the point (metres) and fire; targetId gives the lead; volley = all at once
  | { type: 'fire'; shipId: number; side: Side; trainDeg?: number } // trainDeg: chasers only (stern 7b, bow 7c)
  | { type: 'jettison'; shipId: number } // M3 step 7b: throw the cargo over the side (faster)
  | { type: 'acceptContract'; shipId: number; offer: number } // LS-6: take an offer of the port you lie in
  | { type: 'abandonContract'; shipId: number } // LS-6
  | { type: 'dropRumour'; shipId: number; rumourId: number } // TAV-4: give a rumour up
  | { type: 'buyRefit'; shipId: number; place: RefitPlace } // SH-1: the shipyard of the port she lies in: the next level of one place
  | { type: 'buyRumour'; shipId: number; seller: number; turn?: number } // TAV-1: pay a man of the tavern (TAV-3: 2 is the passing guest, turn which of his stories)
  // Load the next broadsides with this kind of ammunition (keys 1 / 2 / 3).
  | { type: 'setAmmo'; shipId: number; ammo: AmmoType }
  // Test setup (lil-gui): let the computer steer this ship against `enemyId`, or stop (null).
  | { type: 'setBot'; shipId: number; enemyId: number | null; skilled?: boolean } // skilled: draw bot skills (M3 step 7c)
  // D73: the ship's route (up to maxPoints, the next point first), or none.
  | { type: 'setRoute'; shipId: number; points: { x: number; y: number }[]; known?: string[] } // M4g: `known` = the islands on your chart
  | { type: 'clearRoute'; shipId: number }
  | { type: 'setOrders'; shipId: number; orders: Omit<StandingOrders, 'shipId'> } // SO-1: what the helmsman does at a meeting
  | { type: 'manoeuvre'; shipId: number; order: Manoeuvre; targetId: number } // ST-3: keep off, get astern, run (sim/manoeuvre.ts); your hand on the helm, a course or clearRoute ends it
  | { type: 'setCourse'; shipId: number; headingRad: number } // HC-1: a click on the sea: the helmsman holds this heading (beats to windward along it); your hand on the helm ends it
  // VIL-1: land the boats at a village (near its pier, slow); then one choice within decideSeconds:
  | { type: 'villageLand'; shipId: number; villageId: number }
  | { type: 'dig'; shipId: number } // LS-4: dig up the chest of the map at hand (or dive on the wreck at hand)
  | { type: 'grantMap'; shipId: number } // LS-4: Solo / goal: the captain is handed a treasure map (the goal "find the treasure")
  // VB-1a: the battle for three roads (sim/villageAssault.ts). `men` and `means` are [left, centre, right].
  | { type: 'villageAttack'; shipId: number; men: number[]; means: AssaultMeans[]; style?: WaveStyle; torches?: boolean; burn?: boolean; salvo?: boolean; mind?: Mind } // VB-2c: torches at night, the field set alight; LOG-1: mind: why a bot or the bosun chose it (only for the report)
  | { type: 'villageSiege'; shipId: number; on: boolean } // VB-2e: stand round the village, or open the ring
  | { type: 'villageBlock'; shipId: number; on: boolean } // VB-2e: in a siege: a party waits for the relief on its road
  | { type: 'villageSortie'; shipId: number; villageId: number } // VB-2e: on the walls: a blow at the ring
  | { type: 'villageRound'; shipId: number; style: WaveStyle; block?: boolean; help?: boolean[]; citadel?: CitadelChoice; mind?: Mind } // the next round
  | { type: 'villageDeed'; shipId: number; deed: VillageDeed; road?: number } // before the attack: spy, bribe, gate, buy, revolt
  | { type: 'villageCounter'; shipId: number; villageId: number } // VB-2f: on the walls, before the fight: watch for spies
  | { type: 'villageWatch'; shipId: number; villageId: number; watch: WatchKind | 'auto' } // VB-1d: your village: how the guard is posted (auto: the elder decides)
  | { type: 'mendFirst'; shipId: number; wound: WoundKind | 'auto'; side?: Broadside } // ST-2: what the crew mends first; BT-1: `side`: the guns of this side
  | { type: 'villageArms'; shipId: number; villageId: number; arms: ArmsKind | 'auto' } // VB-1f
  | { type: 'villageAnswer'; shipId: number; villageId: number; accept: boolean } // VB-1d: your village: the answer to the terms
  | { type: 'incident'; shipId: number; answer: IncidentAnswer } // FUN-1: his answer to what happens on board
  | { type: 'diceStart'; shipId: number } // FUN-1: a game of Liar with the crew
  | { type: 'diceBid'; shipId: number; count: number; face: number }
  | { type: 'diceCall'; shipId: number } // LIAR!
  | { type: 'diceNext'; shipId: number }
  | { type: 'diceLeave'; shipId: number }
  | { type: 'mendName'; shipId: number; side: string } // REP-1: in a port: gold for one point of a bad name
  | { type: 'learnSkill'; shipId: number; skill: CaptainSkill } // CR-2: the free captain spends a point
  | { type: 'squadOrder'; shipId: number; order: SquadOrder | 'own'; targetId?: number; mateId?: number; distM?: number } // CR-4b: to his companions (or to one); own: judge by yourself
  | { type: 'squadTemper'; shipId: number; temper: SquadTemper; mateId?: number } // CR-4b3: whom she fights when he gives no order
  | { type: 'squadMen'; shipId: number; mateId: number; men: number } // CR-4b: so many men go over to her (less than 0: come back)
  | { type: 'setStores'; shipId: number; days?: number; crew?: number } // ECO-1a: food up to so many days, crews so full
  | { type: 'shareOut'; shipId: number; how: ShareAnswer } // ECO-1b: the crew's part of the plunder
  | { type: 'goEasy'; shipId: number } // EASY-1: from the captain's rules to the cabin boy's, for good
  | { type: 'squadSwap'; shipId: number; mateId: number } // CR-4c: he and her master change ships
  | { type: 'squadLeave'; shipId: number; mateId: number; how: 'sell' | 'free' } // CR-4b: she leaves him
  | { type: 'governor'; shipId: number; deal: GovernorDeal; faction: string } // CR-3a: in a port: buy a letter against this side, give it back, or pay for peace with this side
  | { type: 'newLife'; shipId: number; headingRad: number; aboard?: number } // CR-0: the career goes on after a lost ship. CR-4c: `aboard`: on this companion, not in a new sloop
  | { type: 'villageCommand'; shipId: number; villageId: number; on: boolean } // LAN-4: you are at your village when they come: command the defence yourself
  | { type: 'villagePosts'; shipId: number; villageId: number; men: number[] } // LAN-4: ... your men on the three roads
  | { type: 'villageTrick'; shipId: number; villageId: number; trick: VillageTrick } // VB-2c: on the walls, before the fight
  | { type: 'villageHelp'; shipId: number; villageId: number; men: number } // MIS-1: ... and men of your ship to the walls (before the fight)
  | { type: 'villageDefend'; shipId: number; villageId: number; style: WaveStyle } // LAN-4: ... the style of the coming round
  | { type: 'villageWithdraw'; shipId: number; mind?: Mind } // call the men back (a village not yours: pay the fee, provisions aboard)
  | { type: 'villageCrew'; shipId: number; ashore: number } // your village: put men ashore (+) or take men aboard (-)
  | { type: 'villageLeave'; shipId: number } // your village: done, the boats come back
