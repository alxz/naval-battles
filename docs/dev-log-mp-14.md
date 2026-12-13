# Dev log MP 14 (12 Dec 2026): fixes from the test of 13b

**Version `MP 14`.** Your LAN test `csgp-all-2026-12-12-20h55.txt` and notes of 12 Dec.

- **Villages and ports.** `tools/maps/caribbean.json`: `villageMinPortM` 1000 and `villageMinVillageM` 700; `build_map.py make_villages` moves a village along its island's coast to the nearest point that keeps both distances (when the island is too small it takes the best place it can). Moved: Gonave south, Beata north, Hispaniola south, Puerto Rico south (286 -> 1019 m from San Juan), Jamaica south, Tortuga north, both Juventud villages (535 / 670 m, as far as that island allows: the haven stands on it). Two villages on crowded small islands were dropped (Gonave north, Grand Cayman south): **21 villages** now.
- **Pirate villages by the haven.** A village whose nearest port is the pirate haven (within `havenVillageM` 3000) is a pirate village from the start, flag up, for every seed (`nearestPortIsHaven`, `sim/villages.ts`).
- **News of your villages on the screen.** An attack on a village of your side (alarm, fight, lost, held) now also shows near the ship for 15 s, not only in MESSAGES.
- **Ship card (I).** An icon in the top row of a computer (between the auto zoom and the clock); the card is live: it refreshes 2.5 times a second and in port water (`inSafeWater`) the sea goes on while it is open, so you watch the stores fill; at sea Solo still stops while it is open. New section GUNS: side guns (port + starboard), bow guns, stern guns.
- **Call for help.** Key **C** (a signal-flag button, the sixth one in the top panel on a phone): every warship friend you see within `helpRangeM` 1000 m, even one busy with a foe of its own, is sent against your fight (`sim/friends.ts callForHelp`, command `callHelp`, event `helpCalled`); one call per `helpCooldownSeconds` 30; the answer is a message (HELP CALLED / NO FRIENDS NEAR / NO ENEMY IN SIGHT / WAIT) and a `CALL:` log line.
- **Solid quay ships.** `sim/quay.ts`: two ships at a small port, three at a medium one, four at a large one, of different classes (frigate, fluyt, caravel, brigantine, sloop); their hulls are `structure` islands (`mapLand` adds them as `solids`), so ships cannot pass through them and the bots' routes go round them; a ship that would stand on land (a bent shore) is left out, picture and hull alike. Picture and hull read the same list (`QUAY_SHIPS`).
- **F14 (aim marks in LAN):** the log shows the marks were drawn (`crosses alive 1-2`, `side marks on`); not reproducible, the log line stays for the next test.

## Checks
Tests 1278 (new: friends call 3, quay 4, village rules, ship card guns, hud layout). Arenas 90 min seeds 5150 and 777 (quay hulls and moved villages change the map).
