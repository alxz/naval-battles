# MP 19 (14 Dec 2026): your test of 14 Dec

Logs: Solo `naval-battle-log-2026-12-14-1144.txt`, arena `naval-arena-log-2026-12-14-1215.txt`.

## Fixed
1. **A captured ship kept the pirate flag.** What a ship had seen of another was never rewritten for pirates, so after the capture the old watchers still saw the black flag. The earlier fix (M4-7) covered only a sold prize. Now every change of flag goes through `retellFlag` (`sim/nation.ts`): prize choice, taken ship, sale, convoy, arena respawn.
2. **Shooting into a safe harbour was not punished.** The law looked only at where the shooter stood when he ordered the broadside, and at balls that hit. Now a gun going off inside the safe water breaks the peace (`onGunFired`), and a ball coming down within 60 m of a protected ship in safe water is a shot at her (`onBallDown`, `data/damage.json` `shotNearM`).
3. **Traders attacked.** Three causes: a brave trader engaged, a fleeing trader fired, traders boarded struck ships. Now an honest trader fights only a ship that hit or nearly hit it, for 90 s (`sim/peace.ts`). A pirate on a merchant hull is rare (20% of those the lot makes pirates) and always under a false flag.
4. **Port Royal:** the quay ships lie east of the anchorage, off the entrance (`data/moorings.json`).
5. **Bots stuck in a bay** (RUM RUNNER #13): the bot took the port nearest in a straight line (Léogâne, behind the hills) and ran aground for 9 minutes. Now the nearest port **by sea** is chosen (`nearestPortBySea`, `sim/bot.ts`).

## Changed
- Port counters are off by default. **U** shows them for 30 s (a phone or iPad: tap the port name). The pause window has a **PORTS** button: ON U / ON TAP or ALWAYS; the browser remembers it. The tuning panel entry moved to View.

## Not done yet
Economy (port fees, trade earnings, earnings in the port counters) and the lake with a canal near Léogâne: to be discussed first.

## Checks
All 1304 tests, `tsc`, `npm run build`, `npm run build:test`, headless bundle; two 90-minute arenas; phone screenshots 844 x 390 (port counters, quay, pause window). The first arenas showed two warnings, both fixed: a trader born 59 m from a quay ship of Port Royal (`traderSpawnLandM` 70), and a prize swinging onto a shore while on the block at Cutlass Cove.
