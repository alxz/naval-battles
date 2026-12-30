# NAV-2: the companion keeps up

30 December 2026, decision D205. From the developer's log of 30 Dec, 14:47: a frigate companion fell behind for ten minutes, again and again.

**Cause.** Since MP-15 every ship makes 3 to 4 m/s with her bow in the wind, but bots still beat at the old angle. A frigate at 65 degrees off the wind comes nearer by about 1.9 m/s, straight at the goal by 3.3; in the Windward Passage she got nowhere. The captain's own helmsman made the same mistake in a frigate.

**Now** `windwardCourse` tries courses every 5 degrees, reckons the speed she really makes on each and takes the best way made good. A sloop still beats. Companions and the helmsman of a person use it; other bots do not (the arena baseline stays).

Measured, 12 trials (four ways, three winds): at the end she is 200 to 430 m off, 1.1 km at worst; before 3 to 5 km on the way to Havana.

Also: the helmsman eases sail only for real enemies, waits longer for one more than 800 m behind; CLOSE remembers its distance (saved with the career), its list has NO ORDER; the shot in the guns is a small sign beside each battery on a calm sea; the flag of GOALS is your own; the shipyard names the side whose good opinion is missing; orders to the companion are in the battle log.

Not checked: real phones, a LAN game by eye.
