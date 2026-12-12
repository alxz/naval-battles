# Idea: villages to take (developer, 11 Dec 2026; first version built in VIL 2)

## The developer's idea
The villages on the map become goals. Each holds locals (almost no resistance), pirates or soldiers (strong). A captain lies at
the village's pier and lands a party (he chooses how many; a minimum stays aboard). The party meets whoever holds the village:
friends let it be (the captain may take ammunition and men from the garrison, up to his crew); enemies are fought (the
defenders +15%). A won or empty village can keep the captain's men: it pays him gold and its garrison grows. A village has room
for as many men as the biggest crew. Renegades take villages like anybody but are everybody's enemy.

Additions of 11 Dec (VIL-2): the chart shows each village as the captain's side last saw it (an ally's visit updates it for all
allies); the pier and a landing circle are drawn like a port's; one wave only, but after landing the captain has 15-30 s to choose
men and items on a screen like the boarding screen; a pirate village is not revealed before the storm; the defenders are shown
with a 25% error; a captain not sure of success may call the men back and pay the village a small sum (for the landing and
provisions: water, rum, food; never balls or men); the village picture is 2.5D pixel art; a flag flies at once over soldiers,
over locals only after a capture, over pirates only after a battle.

## Built (VIL 1 / VIL 2, 11 Dec)
- 23 villages from the map (`mapPicture.json` towns with `village`), each pier checked reachable by a sloop.
- Start by seed: about half locals 3-8 men (no flag), a quarter pirates 15-30 (no flag), the rest a garrison of the nearest
  port's nation 20-40 (flag). Room 180 (a frigate's crew).
- Landing: inside 150 m of the pier's sea end, below 1.5 m/s, G or the LAND button. 25 s to choose (LAN; Solo waits).
- Storm: one wave, chance = A / (A + D), A = men x (1 + 0.1 x items, at most 3), D = defenders x worth (locals 0.5, pirates 1,
  soldiers 1.2, a captain's men 1) x 1.15. Losses by the other side's share. Won: flag up, survivors are the garrison, the
  treasury is plunder, 1 winning point. Lost: survivors row back.
- Withdraw from a village not yours: 20 gold (or what you have). At your own village: treasury aboard, chain and grape refilled,
  men ashore / aboard.
- Treasury of a held village: 20 gold a minute up to 600. A captain's garrison: +1 man every 3 min.
- Knowledge by side: a raised flag seen within 400 m, a landing, a storm. The chart shows only villages the side holds or has seen.
- Numbers in `data/villages.json`; rules in `sim/villages.ts`; screen `scenes/VillageScreen.ts`.

## Built (VIL 3, 11 Dec)
- After a win the window becomes your village's window with a banner TAKEN! that stays; icon rows; slider GARRISON: men back to the ship or more ashore.
- Your own village is visited with any crew (treasury, ammunition, men); the hint says what you get.
- Bots raid villages (30% of a warship's route picks, nearest village of somebody else within 5000 m): land, wait 10 s, storm at 60% or better by their own guess, else withdraw.
- The alarm: boats ashore at a village with an owner call the owner's warships within 3500 m (target = the landing ship); a message to the owner's side.

## Built (VIL 4, 12 Dec)
- The storm in up to 4 waves by the boarding's rock-paper-scissors (rush > volley > hold > rush), defenders +15%; the garrison has a habit style and sometimes counters yours; bots go on or withdraw by their guess. See `docs/dev-log-vil-4.md`.

## Parked (D37)
- More of a land battle (several waves, defenders' walls).
- Bots that retake villages; nation patrols that come to a lost village; bots that grow a garrison.
- Different villages (size, income, goods), provisions as real stores (water, rum, food) after M5.
- Renegade flag picture (inverted) on the village screen.
- MP-13 goals: "take village X", "hold 2 villages for 10 min".

## Next: VIL-5 (developer, 12 Dec)
- Storm picture: bigger, seen more from above (like the villages on the islands in the game); 2-4 attackers' boats in the water (by party size), half-turned 2.5D; defenders (and small barricades, small cannons) by the village; attackers land at the water's edge; shots, flashes, smoke at the start as in a boarding; at the end the winner's flag over the village. Animation runs in parallel with the decision clock.
