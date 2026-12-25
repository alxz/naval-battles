# Dev log SH-1: the shipyard (25 Dec 2026)

A gold SHIPYARD button in the port card, beside TAVERN; Solo, Career and LAN.

| Place | Level I / II | Drawback |
|---|---|---|
| PLANKING | balls harm the hull 12% / 24% less | speed -3% / -6%, turn -5% / -10% |
| HEAVY GUNS | +12% / +25% harm to hulls | loading +4% / +8%, 5 / 6 men a gun (4 before) |
| MORE SAIL | speed +5% / +10% | sails take 20% / 40% more harm |

Price: a share of the worth of the class (15% / 30%, guns 20% / 35%; a sloop: 300 / 600, guns 400 / 700), times how the port sees your flag, as for repair. An enemy port does no work. The gold goes to the port's treasury.

The work stays with the hull: lost with her; if you take a prize it stays on the old ship, which is sold dearer by half of what was spent. A career save keeps it.

The screen: your ship on the slip, changed by every level; now and next side by side, green and red; YES / NO; the section FROM THE SHIPYARD on the ship card. In LAN the window closes after 30 seconds without a touch.

**Idea: factors instead of new ship numbers.** The class numbers stay. The ship carries only her levels (`ShipState.refit`) and the rules ask `sim/refit.ts` for a factor; without a refit it is 1 everywhere.

Minor decisions: the work is done at once; every port has a yard, the haven too; planking helps against balls only; bots buy nothing; a level cannot be taken off; numbers in `data/shipyard.json`.

**A fix of CR-1 (your log 25 Dec, 11:52).** A Spanish fluyt already taken by a pirate still counted as Spanish: YOU HIT A SHIP OF SPAIN and NOBODY WILL TELL came three times in a row. Now a prize belongs to those who sail her; the prize of the captain your job names is fair game too; a prize retaken from her captor and sold offends nobody; a witness taken by others is silent.

Not yet: seeing the refit of others through the spyglass; special guns, name and look of the ship.
