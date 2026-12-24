# BS-1c: the boarding comes alive (24 Dec 2026, D143)

## What is seen and heard
| Moment of a wave | Picture | Sound |
|---|---|---|
| Before it | their captain's cry in a box | a horn and the same words spoken (9 texts) |
| First wave | grapples fly | a whistle and the clank of a hook |
| Ropes cut | splinters at the rail | an axe, a snapped rope |
| Grenade (yours only) | flies in an arch, smoke, a fire to the end of the wave, the view shakes | the burst, the crackle of fire |
| The fight | an officer falls if he was shot in this wave | steel, cries of the hurt (at most 3 a wave) |
| Men in the sea | splashes, a shark fin on each side | a splash |

Your ship sounds on the left, theirs on the right. At most 7 sounds at once (`maxSounds` in `data/boardScreen.json`): cries and the grenade always, other surplus ones are skipped.

## Voices: the change from the draft
The draft on the canvas was made with espeak-ng (GPL-3, with small recorded samples inside). The game uses **Flite** (Carnegie Mellon, a BSD-like licence) instead, so there is nothing to argue about. The horn is the one you chose. The captain's voice is different. If you dislike it: keep the horn only, or take the draft voices back; only files change.

Intelligibility check: a speech recogniser (pocketsphinx) chose among the 9 phrases. Voice `awb` 9 of 9, the others 8 or fewer. It does not replace your ears.

## A new idea: a queue of sounds
A volley is ten muskets in half a second; all of them together are noise. The screen remembers when each playing sound ends. With 7 playing, an ordinary sound is skipped; an important one plays anyway. `soundSlot` in `view/boardFx.ts`, with a test.

## Files
- `view/boardFx.ts` (+test): moments of a wave, sound names, the queue, fire, shark, arch.
- `scenes/BoardEffects.ts`: draws the grenade, fire, splinters, sharks.
- `tools/make_battle_sounds.py`: makes every `bs-*.wav`. Effects need numpy only; words need `flite` (Linux). The files are in the repository, nothing to install on Windows. `VOICES.txt`: the licence.
- The rules (`sim/`) are unchanged, so no arenas were run.

## Fixed on the way
In defence your grenade flashed on your own deck. It now lands on the enemy. The screen does not know about the grenades of an enemy bot and shows none.

## Not checked
Real iPhone, iPad, Android: sound and speed. The scene costs about 0.3 ms of CPU a frame in desktop Chrome; the drawing itself on a phone cannot be measured that way. LAN with two pages. The sounds add about 1.1 MB to the loading.
