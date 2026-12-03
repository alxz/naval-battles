# Plan v0.7 update — 2 Dec 2026 (3w–3ac)

Folds into `naval-game-plan-v0.7-en.md` (status line, section 2 table, M3c checklist, appendix B) at the next plan edit.

## Status line (replaces the 2 Dec line)
M0, M1, M2 (R1), M2b, M3, M4b, M3b done · **M3c "Cuba and the Caymans" in progress** (3p–3ac): 8 ports incl. the Pirate Haven, lighthouses, pirate haven rules, port traffic fix, guns / circles / markets per port · version `M3b 3ac`, 726 tests · next: rest of M3c, then M4 boarding (D64), Squadrons, M5+ · open decision O1.

## Decisions (section 2)
| # | Topic | Decision | Status |
|---|---|---|---|
| D86 | Pirate haven | **Built** (3w–3ac). A small round harbour on Isla de la Juventud with a fort, a moat and shore guns. `havenAccess`: pirates always, traders by id hash 12% (`havenSmugglerShare`), others no. Intruders without access are outlawed at once; renegades with access are not. Pirates and smugglers have the haven among their route stops. Replaces "no shore guns" of the idea | Built 2 Dec, confirm |
| D90 | Port arrival radius | A route stop at a port anchorage (haven included) counts as reached within `portArriveM` = 150 m; open-water stops keep `traderArriveM` 300 m. Cause: 300 m was outside the 255 m safe water, so traders turned in the strait. Arena 90 min: Havana 1 → 22 visits, Santiago 0 → 4–8, Santo Domingo 0 → 10 | Built 2 Dec (3ac) |
| D91 | Port layout by hand | Guns are placed per port in `caribbean.json` (`gunsPx`, `[x, y, 1]` = aimed at the harbour), safe circles by `px`, towns fixed by `townPx`; Havana and Leogane get a market with a road (`market`); Leogane a town hall and nobles (`hall`) and cleared forest (`clearM`). Guns may stand beyond the 260 m rule where the developer asks (harbour mouths, opposite shores) | Built 2 Dec (3ac), on the developer's list |

## M3c checklist (section 6.2)
- [x] Step 1 (3p, 3q): Havana, Santiago, Cuba shortened, Juventud, Caymans.
- [x] 3r–3ab: Pirate Haven (7th→8th port), haven rules, lighthouses with a flame, cane fields, forest cleared, towns inland, quay ships as real sprites.
- [x] 3ac: traffic fix (D90) and port layout (D91).
- [ ] Traffic to Leogane, San Juan and the haven is still 1–3 visits per 90 min (rare routes, not blocked): watch in the next log; no tuning yet (D37).
- [ ] Villages on Cuba and the new islands.
- [ ] Browser check; 4 h arena on the final map.

## Appendix B (change history)
2 Dec (late): D86 built, D90, D91; M3c in progress (3w–3ac).
