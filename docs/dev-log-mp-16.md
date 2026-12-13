# MP 16 (13 Dec 2026): village guns, first version

Item 2 of `docs/next-chat-start-2026-12-13.md`, first half of the parked idea `world-ideas-village-guns-en.md`.

## Rules (`sim/villageGuns.ts`, numbers in `data/villages.json` `guns`)
- A village fires only if it flies a flag and is not the locals'. Hidden pirates stay silent (the guns would give them away).
- 2 guns with 6 men or more, 3 guns from 25 men. A village you take gets guns too.
- Range 220 m, an arc of 150 degrees to seaward (the line of the pier). Reload 15 s, one gun after another.
- A ball takes 6 hull points (a port gun: 40) and kills a quarter of the usual men (`Ball.crewFactor`).
- Enemies: a nation's garrison fires at the black flag (on the Navy side also at the other side's ships of another nation); a pirate village fires at the flags of nations; a renegade is everybody's enemy. Never at its own side.
- Left alone: trader bots, prizes, struck ships, ships in a boarding.
- The guns cannot be destroyed yet. Bots do not steer round them yet.

## Screen and log
- Little cannons on the shore (only where your side knows the flag); a dashed red arc when they fire at you.
- Message `<NAME> FIRES ON YOU` (again after 30 s of silence), shore gun flash, smoke and sound.
- Log: `VILLAGE: the guns of X village open fire on ...`, and a summary line `village guns: ...`.

## Checked
1289 tests, `tsc`, `npm run build`, `npm run build:test`. Two 90-min arenas (seeds 5150, 777): warnings 0 (the arena has no villages, so it only shows that nothing else broke). A headless run of the LAN world (25 bots, 40 min, seeds 5150 / 777 / 31): the guns opened fire 11 / 4 / 28 times, 43 / 13 / 128 hits, ships sunk 0 / 0 / 1. Phone screenshot 844 x 390.
