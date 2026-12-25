# Dev log ST-2: wounds of a ship (25 Dec 2026)

## New idea: a wound
A ship had three numbers: hull, sails, crew. Now a hard hit may also leave a **wound** with a size from 0 to 1. The crew brings it down; at 0 it is closed.

| Wound | Comes from | What it does | A full crew mends it in |
|---|---|---|---|
| Fire | a ball in the hull, 2% | burns hull and sails and **grows** until it is fought | about 10 s at the start |
| Leak | a ball in the hull, 4.5% | the hull goes down slowly | 30 s |
| Rudder | a ball along the deck into the stern, 15% | she turns half as well | 30 s |
| Mast | chain in the rigging 10%, round shot 4% | a third of the speed is gone | 45 s |

## Who mends
The crew mends by itself, also in a fight, but **one wound at a time**. The usual order: fire, leak, rudder, mast. You may put any wound first. Fewer men work slower.

## What you see
1. A row of signs beside the ship panel. Green frame: in work. Red bar: how much is left.
2. A tap or click on a sign puts it first. On a computer also the key **J**: the next wound.
3. A burning ship is seen: flames and black smoke down the wind.
4. Words at the top: FIRE ABOARD!, HER MAST IS HIT, THE LEAK IS STOPPED.
5. The window of another ship seen close has a row DAMAGE.

## Minor decisions
1. A ship can sink by fire or leak; the win belongs to whoever made the wound.
2. During a boarding the wounds stand still: everybody fights.
3. Even a handful of men puts a fire out in the end.
4. One ball leaves at most one wound.
5. Bots mend in the usual order and never change it.
6. In LAN both see the wounds; each sets the order on his own ship only.

## Numbers
`data/wounds.json`: chances, damage, time to mend.

## Arena: 4 battles of 90 minutes, before and after
| | Before | After |
|---|---|---|
| Fights lost | 124 | 125 |
| Sunk | 42 | 37 |
| Wounds | - | 166 (fire 37, leak 76, rudder 37, mast 16) |
| Sunk by a wound | - | 0 |
| Collisions | 382 | 548 |
| Warnings | 0 | 0 |

The outcome hardly changed: a wound decides how a fight goes, not who wins. **Noticed:** more collisions, pairs that rub side by side for long. The cause is not known; to be looked at in ST-3 (manoeuvres).

## Checks
1990 tests, `tsc`, all builds, arenas. Screens: PC 1280x720, phone 844x390, iPad 1180x820. LAN: a test through the host code. **Not checked:** real devices; wounds in LAN on two pages.
