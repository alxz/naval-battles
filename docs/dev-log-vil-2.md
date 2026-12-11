# Dev log VIL 2 (11 Dec 2026): MP-12b (arena from a LAN page) + VIL-1 (village rules) + VIL-2 (village screen)

**Version `VIL 2`.** Three steps in one delivery, by the developer's wish.

## MP-12b: the arena and Solo from a LAN page (fix list F12)
- Cause (log 17h11): the arena ran in the same page under the LAN game. `followLan` put the camera on ship 1 every frame (Space /
  NEXT did nothing); after LEAVE, `restart()` is closed in a LAN page, so the page stayed in the arena world: its bot ship 1 was
  "yours", a bot steered it and boarded; the LAN socket stayed open (the host saw ALEX-PC to the end with no orders).
- Now `start auto-bot` and `restart battle` in a LAN page open a new tab (`?arena` / plain address). The unlock (code of the day)
  goes along through localStorage for 30 s, one use (`view/devUnlock.ts`: `handOffUnlock`, `takeHandOff`, `soloAddress`).
  The LAN page stays in its game. The title screen opens the arena at once for `?arena`.
- Also `allied()` (`sim/fireLine.ts`): in Solo and LAN all enemy bots have team 1 but fight each other by flag, so an English and a
  Dutch bot were "friends" for the fire line (MP 11) and the credit (MP 12) (your log 16h51: FRIENDLY FIRE between them). Now
  friends = the same team and (team 0 or an arena caravan), or the same flag (`sameFlag`, never the black one).

## VIL-1: villages in the rules (`sim/villages.ts`, `data/villages.json`)
See `world-ideas-villages-en.md` (Built). Commands `villageLand`, `villageAssault`, `villageWithdraw`, `villageCrew`,
`villageLeave` (allowed for LAN clients). Events `villageLanded`, `villageStormed`, `villageWithdraw`, `villageCrew`, `villageLeft`.
`world.villages`, `world.landings`, `world.villageIntel[side]`, `world.captainSide`. `stepVillages` after `stepCredit`. The arena
has no villages. Bots leave villages alone (first version).

## VIL-2: what you see
- At sea: a dotted gold ring (150 m) round each pier's landing end, the pier as planks, the flag your side last saw over the village.
- The hint `G: LAND AT ...` / `SLOW DOWN TO LAND ...` (touch: the hint is the LAND button).
- The village screen (`scenes/VillageScreen.ts`): the 2.5D village (made by code; a blockhouse and flag staff when a flag flies),
  the defenders as a guess with a range (+-25%), "No flag: locals ... or pirates", sliders MEN and ITEMS, the odds by your guess,
  STORM! / WITHDRAW (PAY n); after a won storm or at your village: GARRISON, TREASURY, slider ASHORE, SET ASHORE / DONE. Keys:
  Enter, Esc, left / right (Shift: 10). Solo stands still; LAN shows the seconds left.
- The chart (your note of 18:11): only the villages your side knows: those it holds from the start, and those seen or visited since; a hut with the flag seen, your garrison in green. The landing rings show at every pier.

## Next: VIL-3 (your note of 18:11)
The storm becomes the boarding's rock-paper-scissors: a wave plan (style, sliders, items) against the defenders' plan, the same engine as `sim/boarding2.ts`, defenders +15%; the 2.5D village picture stays on the card.
- Messages: TAKEN / REPELLED / YOUR VILLAGE / LOST / HELD. Battle log: `VILLAGE:` lines and `villages: N taken in M storms`.

## Tests and checks
1230 tests (new: devUnlock hand-off 3, fireLine allied 1, villages 13, villageUi 3). Builds and host typecheck clean. Arenas 90 min:
seed 5150 collisions 194, friendly hits 5, 15 sinkings shared; seed 777 collisions 193, friendly hits 4 (13 before: same-flag
ships are friends now), 10 shared; warnings 0. Screenshots (headless Chrome, PC 1280 x 800 and phone 844 x 390 x2): the ring, the
hint, the screen, TAKEN / REPELLED cards, the chart.
