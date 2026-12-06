# Your Solo game of 6 Dec, read as a captain's log, and ideas for a better game (parked, D37)

Source: `naval-battle-log-2026-12-06-1158.txt` (iPad, 36 game minutes, `M4e 5a`, 6 bots, goal SINK 3 SHIPS). Everything below "Ideas" is **parked** (D37): nothing enters M4e. Each idea names the milestone where it would fit best.

## What you did
1. **02:24** grappled the Spanish sloop (58 men against 42). Two waves cost you 18 men and them 37; they paid a 69 gold ransom.
2. **03:05-04:40** the hidden pirate sloop (false English flag) came at you. You rammed it three times and shot its crew down to 33%; it struck at 03:45, but you sank it instead of boarding (grape, 20 m). 3 men from its boat joined you.
3. **05:27** the Spanish sloop came back with 8% crew and tried to ram you. You took it in one wave (29 against 5) and sent it to Santiago: **sold for 1000 gold**.
4. **07:04-11:34** the Dutch frigate chased you. You sat in Santiago's safe water; it waited outside, then went in "reckless", came out and **ran aground four times** at 24-43 m from the shore.
5. **12:53** you grappled the grounded frigate with 28 men against 67: they cut all your ropes in two waves. You then **rammed it** (your hull −63) and shot its crew down to 29%; it **struck at 13:38** (one more ram at 14:43, −75).
6. **14:10-14:38** you went into Santiago twice for a few seconds, came back and took the struck frigate at 15:17 without a fight (17 men against 41). You moved into it; the old sloop sank.
7. **16:17-21:08** five minutes in Santiago filled the frigate's crew (180 men at 34:29).
8. **27:02-34:29** with the frigate you hunted traders: the caravel ran away three times; the fluyt threw cargo four times (64% > 15%) and was taken 180 against 15, sent as a prize.

Result: 1 sunk, 3 taken, about 3500 gold (ransom, plunder, two sales and the old sloop); you lost no fight. Your own hull lost 95 points, mostly to your own rams.

## What it says about your tactics
- **Grape, ram, board** is your core: grape takes the crew down, rams finish a ship that turns away, and a boarding takes a beaten ship cheaply. It works, because a bot strikes when it loses men and a struck ship waits for you.
- **Port as a shield**: the frigate could not follow you into safe water without breaking the law; while it hesitated it hurt itself on the shore. Clever, but the bot's mistake, not a fight you won.
- **The frigate was the turning point**: from 28 men in a sloop to 180 men in a frigate in five minutes, for free. After that no trader can fight back (odds 0.12-0.15, they only run).
- **Weak spots**: the first frigate boarding (28 against 67) was hopeless and cost 10 men (they lost 11); the boarding screen's odds bar and the tips should now make that clearer. Ramming costs you more hull than it costs them in most of your collisions (−73 / −61, −79 / −16, −63 / −12, −75 / −25).

## Where the bots are weak (seen in this game)
- **B1. A warship fights next to the shore** (frigate in `engage` mode at 24-43 m from Cuba, four groundings in 70 s) and **goes into safe water "reckless"** to finish an enemy it cannot hurt (expects 0 damage). Fit: **M4c** (with the split of `bot.ts`): no engage turn toward land closer than its turning circle; never a reckless entry with an expected damage of 0.
- **B2. A struck ship waits too long**: it stayed struck for 1.5 min while you went into port and back (re-hoist only when no captor within 500 m). Fit: M4c, small: a struck ship re-hoists when its captor is in port or sails away, or a friend comes near.
- **B3. Traders never call for help**: two Dutch traders and the Dutch frigate sailed in the same waters but never together. Fit: **Squadrons** (escorts, convoys).
- **B4. Nobody punishes a rammer**: a rammer is close and slow, a perfect target for a point-blank broadside with grape; bots fire as usual. Fit: M4c (a "rammer close" rule in the fire choice).
- **B5. Bots do not adapt in a boarding**: their style follows a preset; a bot could answer the style you used last wave (RUSH > VOLLEY > HOLD). Fit: after veterancy (M4e-5c) or M4c.

## Ideas to make Solo more interesting for a human (parked)
1. **Crew is not free** (M5, economy): sailors are hired in port for gold, a few per minute; a frigate needs upkeep. Taking a frigate with 19 men then means a real choice: sail it short-handed (slow, weak guns) or pay to fill it.
2. **Fame brings hunters** (M4c with D101 bounty): every ship you take raises your notoriety; at each level a nation sends a pair of warships (or a pirate hunter with a veteran crew) after you. The bigger your ship, the bigger the hunters.
3. **Convoys and escorts** (Squadrons): fat traders sail with an escort; taking the prize means beating or luring away the escort first. Good for the boarding screen too (a second ship comes alongside).
4. **Solo goals with a twist** (D99): "take a fluyt with at least half a hold", "bring a prize to Tortuga within 10 min", "sink the pirate hunter". Short contracts give a reason to choose targets.
5. **Ramming has a price** (M4c): a ram also hurts your bow guns and can break your bowsprit (speed down); a deliberate ram angers the port nations (law, D40).
6. **Weather in the fight** (parked, day/night and weather): a squall that ends a chase, night that lets a trader slip away.
7. **Captives** (D101): the beaten crew below deck can be ransomed in port or join you later; a full ship of captives is a risk (mutiny).
8. **Difficulty grows with your ship**: in a frigate, bots ask more (traders sail in pairs, warships come in twos); in a sloop the sea stays kind.
