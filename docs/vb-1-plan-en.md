# VB-1: the village battle - proposal (22 Dec 2026, not agreed yet)

Window sketch: `docs/art/vb-1-mockup.png` (layout and buttons; the game picture will be more detailed, like the tavern).

## Kept from today's storm
Waves (up to 4), RUSH > VOLLEY > HOLD > RUSH, losses, morale, veterans, items, night landing, village guns, withdrawal fee. The wave formula (`resolveStormWave`) runs once per sector.

## Three sectors
| Sector | Trait |
|---|---|
| Left: pier and stores | quick landing but under the gun (a little more loss while it stands) |
| Centre: square, blockhouse, flag | barricade bonus for the defender; take the centre, take the village |
| Right: the grove | cover (HOLD is stronger), slow: first exchange from wave 2 |

## Flow
1. **Deploy:** split the party over three sectors with a style each; up to 3 items in all; men may stay in the boats as a reserve.
2. **Wave:** all sectors fight at once, 3-4 s of animation, then `LEFT + · CENTRE = · RIGHT -`.
3. **Between waves:** change styles, send the reserve, or withdraw.
4. **Breakthrough:** a sector's garrison down to 40% - it is yours, and its men flank the neighbour (+25%) from the next wave. The enemy can do the same.
5. **Win:** the centre taken (head on or after both flanks). **Lose:** the party down to 40% or 4 waves gone.

## Extras (optional)
- **Ship broadside** once a battle on one sector, if she is in range and loaded.
- **Scouting:** a tavern rumour about this village shows exact numbers per sector and the garrison's habit.

## Advice
- Small villages (garrison under 12) keep the quick one-sector fight.
- 40 s to decide (25 today). Solo waits under the window, LAN clock runs.
- Two deliveries: **VB-1a** rules, tests, bots; **VB-1b** window and animation. Broadside and scouting later.

## Questions
1. Three sectors and "centre wins" - good?
2. Broadside and scouting in the first version or later?
3. Keep small villages as they are?

Later: VB-2 defence of your village, VB-3 port storm.
