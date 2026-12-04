# Dev log M4d-5 / M4-11 / M4-12 (4 Dec 2026)

Version `M4d 5`. Your M4d-4 test (logs 1701 / 1714): iPhone bottom band OK, ARENA RESULTS OK.

## Your question: the ships that sailed into Havana and vanished
They were sold prizes. The log lines `PRIZE: ... sends it as a prize to port`, then `PRIZE SOLD: #10 Coral Fang reached Havana: 1000 gold to #1 Black Gull` (21:56). The winner takes the beaten ship as a prize, both sail to a port, the prize is sold at once, and in the arena the sold ship vanishes and comes back at a random place after `respawnSeconds`. Nothing showed it on screen. Hence D100.

## M4-12 (D100) auction, first version
- `sim/prize.ts`: a prize in a port's safe water starts the bidding (`prize.auction`), event `auction`. The ship rests 1 s, turns 3 times clockwise, 3 times back (`auctionHeading`, pure, tested), 10 s in all (`PRIZE.auction*` in `boarding.json`), then `prizeSold` as before. Bots leave a ship on the block alone.
- `scenes/Auction.ts`: a pulsing yellow-white ring and `AUCTION` above the ship; at the sale a victory ring flashes and fades (5 s). Three bell rings at the start, one at the sale (`bell.wav`, made by `tools/make_bell.py`, heard by distance like the other sounds).
- Log: `AUCTION:` line.
- Not in this first version (D37): the ship melting away and a new one appearing in the middle of the harbour under the new flag, the ship moving to the centre of the circle. In Solo the sold ship still changes flag at the sale; in the arena it still vanishes and respawns.

## M4-11 bots save lifeboats
Your log: 5 boats launched in 90 min, 0 men taken aboard: bots never looked for boats. Now a ship on cruise (no enemy, not an offender) that sees a boat within `rescueSeekM` 700 m and has room aboard sails to it and eases the sails within `rescueSlowM` 120 m (the boat is taken at 30 m and 6 m/s); a winner whose enemy is beyond `rescueEnemyM` 500 m does the same. Arena 90 min seed 5150: 11 boats, 2 men taken aboard (was 0), 11 AUCTION lines, warnings 0. Few rescues: most ships have a full crew or do not see the boat (700 m).. `boatToRescue` in `sim/lifeboat.ts`, tested.
## Lifeboats on screen (answer)
A boat is a small sprite that drifts down the wind (0.4 m/s) for 120 s and then fades out; nothing rows it, so it looks like it melts in place. Only 5 boats appear because most beaten ships strike and are boarded instead of sinking, and a boat needs 2+ men (5% of the crew). A rowing animation and more boats (also from scuttled prizes) are small follow-ups.

## Step 5b (your test 4 Dec: the auction looked odd, no rescue seen)
- Auction: the prize now first sails to the centre circle (`auctionCentreM` 80 m of the anchorage; after `auctionArriveSeconds` 60 s in a crowded harbour it starts anyway). It turns ONCE clockwise in 5 s and once back in 5 s (`auctionTurns` 1, `auctionTurnSeconds` 5; 1 s rest first, 11 s in all; all in `boarding.json`). The ring flickers faster and faster, then flashes white and bursts into sparks (`scenes/Auction.ts`).
- Lifeboats: before, a picture of the boat faded by itself for 2 minutes, picked up or not, so a rescue could not be seen. Now `scenes/LifeboatView.ts` draws the boats from `world.lifeboats`: taken aboard = gone, a green ring at the rescuer; the boat rocks, pulses a pale ring and blinks in its last 15 s.
