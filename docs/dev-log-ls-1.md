# LS-1: finds at sea (17 Dec 2026, `LS-1`)

First step of milestone LS "Living Sea" (D110, `docs/living-sea-plan-en.md` section 2): the frame of sea events and three kinds of finds.

## Rules (`sim/happenings.ts`, `data/seaEvents.json`)
- `world.happenings` (plain data: id, kind, place, radius, born / until tick, gold / men / item, `seenBy`), `world.happeningSeq`, own dice `world.happeningRng` (from the world's seed; the world's own dice are untouched).
- **Birth** once a second, each kind by its rate (`perHour`) up to `maxAlive`: near a living captain (the arena: any ship), 900-2500 m away, **ahead of his bow within 70 deg** (`aheadDeg`, so he sails into it), 500 m inside the storm band, 900 m from ports, never inside anybody's sight.
- **Sight**: a lookout sees a find at `seeM` (flotsam 500, bottle 250, castaways 900: the smoke) x its masts x the fog on the line. First sight: event `happeningSeen`.
- **Taking**: a ship (afloat, not struck, not a prize) whose hull comes within the find's radius at under 4 m/s. No new command.
  - **flotsam** (8 an hour, 8 min): 20-80 gold, 30% a cask of chain or grape (one broadside, up to the start amount);
  - **bottle** (3 an hour, 10 min): a letter tells of the nearest other find the reader has not seen (it is added to his `seenBy`: a chart mark, event `rumour`); with none, 10-30 gold of old coins;
  - **castaways** (3 an hour, 12 min): 55-75 m off a beach of a small island, 3-8 men join up to the full crew + surplus (M4c-4), each man 20% an old hand (+0.05 veterancy). A full ship cannot take them.
- **Bots**: a warship or pirate on cruise (not a trader, not an offender, out of port water) sails to the nearest find **its own lookout saw** within 900 m and eases sail at the end; a find seen breaks off nothing else (chases and fights come first).
- **Goal** `rescue` (Solo and LAN): half of the "survive" seeds now ask to rescue 1 or 2 groups of castaways (`noteRescue`). Gold from finds counts for "earn gold".
- **LAN**: the snapshot keeps only the captains in `seenBy`.
- Tuning flag `seaEvents: false` switches it off (not used yet).

## Screen and log
- `scenes/FindsView.ts`: wreckage (planks and a barrel), a rocking green bottle with a glint, castaways (a raft, three figures, one waves, a fire and smoke drifting down the wind), a pale ring, blinking in the last 20 s; 1.5x life size so they are not lost at zoom 1. Only finds the watcher knows (`view/finds.ts knownFinds`; the arena SEE ALL shows all).
- Chart: brown cross (wreckage), green drop (bottle), orange fire with smoke (castaways).
- Messages + a toast by the ship: `LOOKOUT: SMOKE ON A BEACH: CASTAWAYS, ON THE STARBOARD BOW, 640 M. COME ALONGSIDE SLOWLY`, `WRECKAGE: FOUND: 40 GOLD AND A CASK OF GRAPE SHOT`, `A LETTER IN A BOTTLE: "...SMOKE SEEN ON A BEACH..." MARKED ON YOUR CHART`, `CASTAWAYS: 5 MEN JOIN THE CREW (1 OLD HAND)`.
- Log: `SEA EVENT:` lines (born, first sighting and every human's, taken with what, gone, letter), summary `sea events (LS-1): ...`.

## Tests
`sim/happenings.test.ts` (12), `view/finds.test.ts` (3), `view/goal.test.ts` updated (seed 10 is now "rescue").

## Minor decisions (assistant)
Castaways drawn on a raft at the beach (the point is in the water); finds ahead of the captain's bow; rates 8 / 3 / 3 an hour; bots do not fight over a find; no new command for taking.

## Next
LS-2 night and day.
