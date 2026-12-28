# NET-1 and NET-2: an honest and a thrifty snapshot

28 December 2026, decision D192. LAN and the tunnel only. Solo, Career and the arena are unchanged.

A **snapshot** is the state of the sea that the host sends to the page of a captain up to 30 times a second.

## NET-1: a page knows only what its captain sees

| It was | It is |
|---|---|
| the page got the whole sea: all ships, their gold, crew, the true flag under a false one, the aims of the bots, the dice (`rngState`) | it gets what the lookout of this captain sees |
| a ship over the horizon stood in the memory of the page | an empty place in the list is left: the number and `unseen` |
| the page told how well the guns had settled (`settle`), the host believed it | the page tells where it aims; the host counts and takes the smaller of the two |
| the battle log of a page told of the whole sea | it tells what the captain saw and heard; the whole story is at the host: `/logs/sea`, also inside `/logs/all` |

The technique is called **interest management**: the host holds the whole sea and makes a view for each player. What is not on the page cannot be read in the browser console.

- `net/captainView.ts`: `viewOf(world, shipId, told)`. The table `FIELDS` names every field of the world and what happens to it; a new field without a row does not compile.
- `net/captainEars.ts`: the same for events (`EARS`): heard by all, by the owner, by who is near, in the village, by nobody.
- `net/aimWatch.ts`: the host counts how long an aim has stood. Grace 0.12 for the delay of the line.
- `World.told` (`sim/types/told.ts`): what the host tells because the page can no longer work it out: the board of a port, the tavern, the gazette, how many men are seen in a village.

## NET-2: less data

| What | How |
|---|---|
| reload | was a new number per gun every step, is one time when the gun is ready (`readyAt`) |
| numbers | places to a centimetre, angles to 0.001 |
| the copy of the world on the page | gone: only the parts named in a patch are made new |

If screen code writes into the world of a page, that is an error at once in development and in tests (`RemoteSimulation.watchWrites`, a deep freeze). It is off in the finished game, because it costs time.

## Measured

27 ships, 2 captains, 10 minutes, seed 5150; every 30 seconds a captain is put beside another ship. For one captain:

| | It was | It is |
|---|---|---|
| at home, not packed | 20.2 KB/s | 6.5 KB/s |
| over the internet, packed | 6.2 KB/s | 1.7 KB/s |
| the page takes a snapshot | 0.35 ms | 0.05 ms |
| the host makes the snapshots for two | 1.6 ms | 1.1 ms |

A big fight beside the captain sends more. The time of the page was measured on the development server; a phone is slower.

## Decisions

- The own ship, friends among the captains, own prizes and the other ship of a boarding are seen in full.
- A ship whose flag cannot be read has the side "unknown" (`UNKNOWN_TEAM` 98).
- A ship under a false flag is, for the page, of the side she shows, until the black flag goes up.
- The target of a job or a rumour keeps her true name: the captain was told it.
- The whirlpool and the kraken are announced to all; the ghost, the Dutchman, the hydra and the sirens are heard within 2700 m.
- Board, tavern and gazette come for ports within 1500 m.
- The thinning of far ships (MP-10) is gone: there are no far ships on a page.

## What a page can still see

The weather of the whole sea and some village tricks (straw men). At home anybody can open `/logs/sea`; a guest from the tunnel gets 403. Page and host must be of the same version (the host serves its own page).

## Checks

2504 tests, before 2494 (`net/captainView.test.ts`). Both arenas give the same play (5150 `68f9c9b947eeee26`, 777 `fa4aceb993e1fb14`), warnings 0. `npm run fuzz` now holds the pages of four captains and compares each with the sea of the host; one acknowledgement in ten is lost.
