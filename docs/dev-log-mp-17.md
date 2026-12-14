# MP 17 (13 Dec 2026): village guns, part 2

## From the LAN log of 13 Dec 19:00 (MP 16, 38 min)
- Net fine: ping about 20 ms, 60 fps.
- Village guns opened fire 7 times (once on the captain), no ship sunk by them.
- The ship lay aground by Santiago for 302 s with no orders sent (04:15 - 09:17); taken as time away from the game.
- The `village guns:` summary line was missing from a battle log (it was only in the arena results). Fixed.

## Rules (numbers in `data/villages.json` `guns`)
- Round shot wrecks a gun: 3 balls (`hitsToSilence`) passing within 10 m of it and no more than 6 m over its ground. Grape and chain do nothing to it. Ships of the holder's own side or flag cannot harm it.
- A wrecked gun is back after 180 s (`restoreSeconds`).
- In a storm every working gun adds 12% to the worth of the garrison (`stormBonusPerGun`; 3 guns: x1.36). The bots and the odds on the screen count it.

## Screen and log
- A wrecked gun: broken barrel and smoke; the red arc goes when all are silent.
- Messages `GUN HIT` (n of 3) and `GUN SILENCED`; the village window shows `(2 GUNS)` by the odds.
- Log: `VILLAGE: ... hits / silences a gun of X village`, `a gun of X village is mended`, summary lines.

## Probe (real map, ship lying still, best elevation)
A sloop wrecks her first gun after 2-3 broadsides (median), a frigate after 1-2.

## Checked
1292 tests, `tsc`, `npm run build`, `npm run build:test`. Two 90-min arenas (seeds 5150, 777): warnings 0 (collisions 334 / 174; the arena has no villages). Phone screenshots 844 x 390.
