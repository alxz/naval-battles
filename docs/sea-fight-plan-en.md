# Sea fight: parts of a ship and the aim (draft plan)

1 Jan 2027. Chosen by the developer as the next plan after ECO-1c. **No code yet**; numbers are for trying. Before the code: sketches and the answers below. Russian copy (longer): `sea-fight-plan-ru.md`.

Today the hull is one box. `ballHit` already knows the point of the hit; no rule reads it.

| Step | What |
|---|---|
| **BT-1 Parts** | waterline: leaks far more often; gun deck port and starboard: a gun of THAT side is out until mended (never the last one); bow: torn headsail, worse turning; stern: rudder as now; masts as now. One silhouette of the ship shows the parts, a tap puts one first. Bots turn their sound side to the enemy |
| **BT-3 Damage on the pictures** (the developer's idea, 1 Jan) | broken mast, torn sails, holes, smashed gun ports, flames on the part that burns, a low hull with a leak. Made by `tools/render_ship.py` from its 3D model as layers over the sound ship, like sails and flags; a broken mast needs its own sheet. First one class |
| **BT-2 Where to aim** | LOW: leaks, sinks, some balls lost in the water; DECK (default, as today): guns and men; HIGH: masts and sails, many misses. One button. A cabin boy's gunner chooses |

Advised order: BT-1, BT-3, BT-2. Later: water in the hold, smoke and the weather gauge, fire at the powder, double shot, red-hot shot.

Risks: too many signs on a phone; the length of a fight (compare arenas before and after); the new fields of a ship in LAN.

Questions: 1. Are guns mended in a fight, slowly (advised), or after it? 2. A wounded captain: put off (advised)? 3. The order?
