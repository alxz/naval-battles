# Dev log M3b 3y: haven rules v2, real ship sprites at the quays

2 Dec 2026, version `M3b 3y`. Your log 18:39 and your notes.

## Log 18:39 (2 h, seed 5150)
Warnings 0, groundings low (fluyt 10 separate, frigate 5), collisions 71. Haven: 8 visits, 63 ship-minutes, 3 ships at once; mostly Black Tide (sloop, pirate). Two traders (a fluyt, a brigantine) lay there too, which is what you asked to restrict (below).

## The pirate haven: your questions
- Who may lie there: pirates (black flag or hidden) and renegades; plus "bold traders" (smugglers): 12% of the trade ships, fixed by a hash of the ship id (`havenSmugglerShare` in bots.json, `havenAccess` in sim/nation.ts). Traders that are not smugglers, and the warships of the nations, are not let in.
- The law: whoever has no right to lie there and enters its safe water is outlawed at once (an offender of the haven), so its guns fire at it. Pirates and smugglers are not outlawed. A ship that fires inside becomes an offender as at any port.
- Guns: the haven now has 3 shore guns (made by the map tool, 120-160 m from the anchorage). A moat or a bastion is not drawn yet (the town picture has earth banks round guns, like the other ports; a fort wall is only drawn for large towns). Parked as a small next step.
- Bots: portsForBot lets a pirate or a smuggler use the haven; others never choose it.

## Quay ships
The old side-view sailing ships are gone. Every medium and large town (not villages, not the small haven town) has two real ships standing still: a fluyt and a caravel, the real sprites (hull + sail layer with its own colour lot + the port's flag at the stern). `quayShips` (view/portTown.ts) lays them out: bow out to sea along the pier (so they follow the port's direction), 12 m clear of the piers, stern 14 m off the shore. `PortTowns.update(s, t, art, detail)` draws them with `showShip`/`showSails`. A picture only: not solid, no ram damage (D37).

## Not done yet (next steps, in this order)
1. Big lighthouse with a working light beam on the spit at Havana (rock behind the gun); a tall lighthouse and steep cliffs on the island opposite Leogane, with one more gun aimed at the Leogane harbour.
2. Clear the forest round towns, fields and sugar-cane plots, towns set back from the shore.
3. A moat / bastion round the haven guns.
