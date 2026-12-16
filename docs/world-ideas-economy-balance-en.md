# Economy balance: who pays, who spends (idea, 16 December 2026)

No code (D37). Your questions of 16 Dec: who earns from dues, supplies and hiring; what ports spend on; who pays convoys; should a port hold stock of powder and shot and buy it from merchants; how villages earn and spend.

## What the arena showed (seed 5150, 90 min, build E1-5)
Money **appears from nothing** in three places and hardly leaves:
- **Freight:** the loading port is paid for an arrived cargo and nobody pays it (`sim/trade.ts`).
- **Prize auction:** 28,349 gold for 15 prizes sold; the port took a 10% duty, the rest came to the captor from the air (`sim/prize.ts`).
- **Ship gold at birth** (`goldMin..goldMax`).
The sinks are tiny: insurance 300, prize money 100, tolls 640 (which only move money into village chests), supplies 65. Result: 25k in the ports (they started with 500 each), 6.5k in the Dutch guild, about 11k in village chests (at the 800 cap, bots fetched only 1.1k). Money piles up and does not move.

## Principle
One loop: **only production creates money** (sugar, coffee, rum, timber, fish); then it circulates port - merchant - port - guards - village. Whoever receives must spend: a port and a village have a **target reserve** (say 1500-3000 for a port). Above it they spend more (more guards, higher bounties, new ships born), below it they save (fewer guards, merchants avoid a poor port, weaker guns). The treasury holds near the target by itself and the balance is tuned with one number.

## Port: income
1. Entry fee (exists) and powder / hands sold (E1-5).
2. Duties on auctions and cargo (exist).
3. **Sale of its own production** to merchants: a cargo is loaded **for the merchant's money**, not for free.
4. A small share of prizes sold there.

## Port: spending (what makes a port alive)
1. **Buying cargo from arriving merchants.** The destination port **pays from its treasury** to the cargo's owner (guild or the loading port), instead of money coming from nowhere. A port with no money: the merchant goes elsewhere (`brokeGold` already works this way).
2. **Stores.** Stock of four goods: powder, shot, timber and sailcloth (repair), food. Repair, powder and hiring draw on the stores; empty stores = no powder or slow repair. Stores are refilled by **buying from merchants** that carry those goods (now "guns, powder, tobacco" sail for nothing). Price: base x (0.5 full store ... 2 empty): scarce goods pull caravans to where they are short. No micromanagement: four numbers per port.
3. **The port's fleet.** Its own warships are mended and resupplied **from the port treasury** (foreign ships and pirates pay themselves, as now). A poor port has a weak fleet: that is "keeping its guard".
4. **Shore defence.** A continuous upkeep (men and powder for the port guns) per minute by town size; unpaid: the guns fire less often, the garrison is smaller.
5. **Escorts.** The **cargo owner** pays (loading port for national merchants, guild for the Dutch) the escort captain directly, as now (`guards`), out of the freight income. **Insurance** is paid by a port insurance fund filled by **premiums** (5% of freight when a caravan sails) and paying for a lost merchant. More losses, more premium, higher freight.
6. **Hunters and bounties.** Merchant losses near a port raise the **bounty on a pirate** (now a flat 100): the port pays from its treasury to whoever sinks or takes him. Later: a contract "hunt this pirate".

## Villages
**Income:** (a) tolls at passage villages (exist); (b) **provisions and timber**: a village sells water, food, planks cheaply to ships that come to its pier (makes repair at sea a paid repair at a village); (c) pirate villages **buy loot** at half price: an alternative to the haven.
**Spending:** upkeep of garrison and guns per minute; unpaid, men run away and a storm is easier; **tribute to the owner** (port or haven) every few minutes, carried by the bot collectors (`chestTarget` exists); it grows with the men. The 800 cap becomes a result, not a wall.

## Order of work (small steps)
1. **E2-1 "The port pays":** the auction and freight are paid from the port treasury (not the air); the own fleet is mended from the treasury; shore defence upkeep. One target number. Check: 3 h arena, treasuries neither fall to zero nor grow without end.
2. **E2-2 "Stores and purchases":** four goods, price by stock, buying from merchants, empty store = no powder.
3. **E2-3 "Villages":** provisions, tribute, upkeep.
4. **E2-4 "Bounties and the insurance fund".**

## Questions for you
1. The port pays for prizes from its treasury (at most a share, say 50%): do you agree that the auction no longer creates gold?
2. A poor port is weaker (guns and fleet): do you want that risk, or only a ban on supplies?
3. The Dutch guild: one common purse as now, or one per town?
4. Start with E2-1 (the biggest effect on balance)?

## Decisions of 16 Dec (developer)
1. The port pays for prizes from its treasury (at most 50% of it): yes.
2. A poor port is weaker (guns and fleet): yes, try it.
3. The Dutch guild: every Dutch town has its own purse.
4. Start with E2-1: yes.
