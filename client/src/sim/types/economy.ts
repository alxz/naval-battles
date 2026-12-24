// AUD-3: the money of the ports, caravans' pay. Plain data types (see ../types.ts).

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

/** UI 5: what a ship did in caravans. */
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
