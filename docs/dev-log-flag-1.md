# FLAG-1: flags on the ships

30 December 2026, decision D204. The developer saw a black flag on a brigantine he had taken: it was painted into the picture of every ship and meant nothing. The rules of the game did not change.

| | Before | Now |
|---|---|---|
| the flag in the picture | black on every ship | the flag of her side on the staff: England, Spain, France, the Dutch, black, red (renegade), white (struck) |
| when it is seen | always | when it can be made out, about 400 m (less in fog); farther off the staff is empty |
| a false flag | | as you believe it |
| ships at the quays | a small sign at the stern | the flag of the port on the mast |
| the bars over a ship | covered the mast top | stand over the flag |

`tools/render_ship.py` draws the staff only; `tools/make_flags.py` draws the ship with and without a flag and keeps the difference, so a sail in front hides it. Places in `data/flagArt.json`, `flagPlace` in `view/flagArt.ts`, `showFlag` in `scenes/ShipArt.ts`, the rule `flagOn` in `scenes/sea/SeaPicture.ts`.

Minor decisions: the flag is a little bigger than a real one; a ship that sails straight to or from the viewer has her cloth turned a little; the small sign beside the bars stays; the flag does not flutter and does not follow the wind yet.

Checked: 2655 tests, tsc, builds, screens (computer and phone in Russian, iPad in English, a port). Not checked: real phones, the speed on a weak phone (one more small picture for every ship).
