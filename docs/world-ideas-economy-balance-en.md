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

## Review of 16 Dec (evening): simpler, still a living world

After E2-1 your notes: the economy grew complex and players will not understand the rules; the 12 a minute is arbitrary; free repair of foreign ships contradicts "everything for money"; a poor port needs credit; Spain has 4 ports, the others 2.

### What similar games do
- **Sid Meier's Pirates!**: a town has a wealth level and a size, few prices, rules visible on one screen. A living world without a spreadsheet.
- **Port Royale, Patrician**: supply and demand per good per town. Deep, but hard for a newcomer, and those are economy games; ours is about fighting.
- **MMO economies (EVE, WoW): "faucets and sinks"**: money enters through a few clear faucets and leaves through sinks; the rest only moves it. Balance holds when the faucets are few and visible.

Conclusion: take the Pirates! model (few numbers, all visible) with one faucet / sink rule.

### Proposed model "Crown, port, captain"
**Three rules for the player** (one HOW page and a line in the port window):
1. Money comes from Europe: the Crown pays for colonial goods (sugar, coffee, tobacco) brought to a port of its nation.
2. Everything else is paid from a pocket: fee, repair, powder, hands, escort, prizes. Prices are shown in the port window and depend on the flag.
3. No money: your own flag gives credit (to a limit), a foreign port does not serve you, but a patch to stay afloat is always free.

**How it answers your points:**
- **"Production 12 a minute"** goes. The faucet becomes trade, as you said: the Crown buys colonial goods from its merchants. More voyages, richer nation; piracy hits the economy directly. 12 was a tuning number (an average treasury of about 2000 in 3 h), with no meaning.
- **Goods are not split.** Two kinds of cargo: **colonial** (sugar, coffee, tobacco: the Crown pays, money enters the world) and **supplies** (powder, shot, timber, food: a port buys them for its store, money moves from port to merchant). A port's store is one number, 0-100%: repair, powder and hands come out of it; an empty store means slow repair and no powder.
- **The Crown** (one per nation; the "Brethren of the Coast" for pirates at the havens). It taxes a port's income above its reserve and **subsidises** a poor port under the threshold: "the nation helps its town", without interest or repayment: simpler than a loan and clear to the player ("CROWN AID +300").
- **Repair for money for everyone.** One price list, times the flag relation (own x0.5 ... enemy: hull only). Warships of the nation (bots, and the player in the navy) are mended **on the Crown's warrant**: the Crown pays, not the captain. Pirates at their haven: the Brethren's chest, if it has money.
- **A player with no money.** Credit from his own flag up to a limit (say 30% of the ship's value); half of his next income (prizes, sales) pays it back. No credit for pirates and renegades. **A patch to 30% hull** is free wherever he is served: the player is never stuck.
- **Prizes.** The port buys: price = hull x condition + cargo in the hold, at most 50% of the treasury (as now). Later the port sells the ship to the guild and a new merchant is born from it: prizes and new ships become one market.
- **Escort and insurance** are paid by the cargo owner at departure: a premium, a share of the cargo value. The insurance fund pays for a lost merchant.
- **The Dutch** (your decision): every town with Dutch merchants has its own guild purse.
- **A customs sloop** for a port (fast sloop, range a little beyond the safe water): a good idea, parked for a "port guard" step.
- **Repair of a port's wrecked guns:** with storming towns, later.

### Ports and nations
Now: Spain 4 (Havana, Santiago, Santo Domingo, San Juan), England 2 (Port Royal, English Harbour), France 2 (Leogane, Tortuga), pirates 2. An even 3/3/3 needs a ninth port, i.e. map work.

| Option | Spain | England | France | Map | For | Against |
|---|---|---|---|---|---|---|
| **A (yours)**: Santo Domingo to England, English Harbour removed | Havana, Santiago, San Juan | Port Royal, Santo Domingo | Leogane, Tortuga | the east shrinks back (no Antigua) | a smaller world, shorter routes | 3/2/2; a Spanish name for an English port (rename?) |
| **B**: Santo Domingo to France (all Hispaniola French) | Havana, Santiago, San Juan | Port Royal, English Harbour | Leogane, Tortuga, Santo Domingo | unchanged (owners only) | one island per nation, easy to remember; map and old seeds stay | 3/2/3; the east stays big |
| **C**: A + a new French port | 3 | 2 + ? | 3 | more work | even | a new port, map rebuild |

**Fairness by the nation's money, not by the number of ports.** If the faucet belongs to the nation (Crown), not to each port, England's two ports are each richer, and one number evens it out without map work. Recommended: **B** plus the Crown: a quick step (owners only in `tools/maps/caribbean.json`), readable geography ("Cuba and Puerto Rico Spanish, Hispaniola French, Jamaica and Antigua English"). For a smaller world, A, with a rebuild of the eastern map.

### Order (replaces E2-2 .. E2-4 above)
1. **E2-2 "Nations and ports":** the chosen map option.
2. **E2-3 "Crown and price list":** a nation's treasury, tax and subsidy, the faucet from colonial goods (instead of 12 a minute), paid repair for everyone, the Crown's warrant for its fleet, player credit, free patch; a "Rules of the world" HOW page and the price list in the port window.
3. **E2-4 "Stores":** one number per port, supplies brought by merchants.
4. **E2-5 "Villages"**, **E2-6 "Prizes to market, customs sloop, bounties"**.

### Questions
1. Ports: option A, B or C?
2. The "Crown, port, captain" model (three rules): fine?
3. Player credit from his own flag with a limit, and a free patch to 30%: yes?
4. Faucet from colonial goods instead of 12 a minute: yes?

## Decisions of 16 Dec (evening, developer)
Ports option B; the model "Crown, port, captain" yes; player credit with a limit and a free patch to 30% yes; the Crown's faucet from colonial goods instead of 12 a minute yes. E2-2 done (Santo Domingo French). Next: E2-3 Crown and price list.
