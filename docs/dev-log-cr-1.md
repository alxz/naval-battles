# Dev log CR-1: reputation with witnesses (25 Dec 2026)

A side used to learn of an attack at once. Now it learns only when a witness comes home to his own.

| Who saw it | When the side knows |
|---|---|
| The ship you attacked | when she reaches the nearest port or village of her side, at the latest in 2-7 minutes |
| Another ship of that side that could read your flag | the same |
| Survivors in a boat | when another ship takes them up, or the boat drifts out within 1800 m of a port or village |
| A port or village of the side within 900 m | at once (less far at night) |
| An auction of the prize | at once, when the bidding starts |
| A village you storm | at once |

To keep them silent: sink or take the witness; take the boat up yourself; change ships with nobody of theirs near. A ship you let go tells.

On the screen: the messages YOU WERE SEEN and NOBODY WILL TELL; gold pins with **!** on at most three witnesses (a ship only where you last saw her); WITNESS and the time on the ship card; your name in the ports there (FREE CAPTAIN, RAIDER, PIRATE, PIRATE HUNTER, OUTCAST).

**New idea: a delayed event.** An attack writes down news: who carries it, to whom, the latest tick. Each step checks whether she arrived, whether the time is over, whether she still floats. The news is part of the career save.

Minor decisions: a witness herself holds you for an enemy, the rest of her side does not yet; she sails home, leaves her caravan and looks for no fight (only an enemy within 300 m turns her aside), unless she escorts, raids or stands watch; others may catch her on the way and the news is lost; a ship of another side brings survivors home without a quarrel; a renegade, the ship of your job and whoever fired first offend nobody at the auction; the name changes no rule. Numbers: `data/career.json`, `witness`.

Not yet: sinking a boat, a "suspicion" state. LAN and plain Solo are unchanged.
