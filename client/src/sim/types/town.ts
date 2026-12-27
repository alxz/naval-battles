// AUD-3: the town: jobs of the board and rumours of the tavern. Plain data types (see ../types.ts).

export type RumourKind = 'treasure' | 'merchant' | 'village' | 'outlaw' | 'informer'; // VB-2f: a man of yours in a village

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

export type ContractKind = 'valuables' | 'spy' | 'vip' | 'agent' | 'scout' | 'hunt' | 'epicMap' | 'epicBeak' | 'blockade' | 'alive' | 'relief' | 'warrant' | 'guard'; // CR-3b: from a governor's house (sim/governorJobs.ts); // MIS-1: sim/missions.ts; QB-3: hunt a named outlaw ship; QB-4: epics (the pirates' map, the kraken's beak); QB-2: 'agent' = a spy planted at the centre of a foreign port (some only at night), 'scout' = a spy to a pirate village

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
  /** REP-1: what a hero gets on top (out of the same purse, when the job is done), and that the Brotherhood took this hunt amiss. */
  bonus?: number;
  huntCost?: boolean;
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
  /** MIS-1: the ships this job has put to sea: the watch before a port, the raider at a village. */
  guards?: number[];
  /** MIS-1: the hour at which the raider storms the village; the captain has been there. */
  raidTick?: number;
  there?: boolean;
  /** CR-3b: who pays (a nation's Crown or the Dutch guild; none = the port), the merchant in his care, how long he has been too far from her (steps). */
  payer?: string;
  wardId?: number;
  farTicks?: number;
  /** QB-4: the kraken was called for this job (once it dives away it may be called again). */
  summoned?: boolean;
}

/** QB-1: the quest book of the world: jobs done by each ship, and the slot a job was last done in (it is off the board for a while). */
export interface JobBook {
  done: Record<number, number>;
  taken: Record<string, number>;
}
