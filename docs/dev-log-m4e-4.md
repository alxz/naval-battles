# Dev log — M4e-4: the boarding screen for your defence, ransom both ways, striking (5 Dec 2026, version `M4e 4`)

## What it does
When a bot grapples you in Solo, the same boarding screen opens in defence mode (the sea stands still; your ship is on the left as always, red coats; theirs on the right). Each wave comes when you press **HOLD!** with your plan; until then they wait (as they wait for your ATTACK! when you board).
- **Sliders:** LINE 1 (at the rail), LINE 2 (behind it), SNIPERS, CUTTERS (to cut their ropes; before the first wave at most a quarter of the crew, after it 2 a rope that holds). Every man may stand in a line: the defender keeps no reserve share.
- **Items:** NETS, GRENADES, ARMOUR, RUM, while the hold has them. **STYLE** as in attack; the presets answer their last style, the first wave starts with HOLD (it beats a RUSH).
- **Their demand:** when the bot asks a ransom (from the second wave, its rule of M4e-2), a card covers the scene: `THEY DEMAND A RANSOM - 50% OF YOUR GOLD: 250 GOLD` with **PAY** and **REFUSE**. Pay: the gold goes, they cast off (90 s before a new grapple). Refuse: the wave goes on at once. With AUTO on, the bosun answers by the bots' rule (pays only when losing badly or the morale is gone).
- **OFFER 50% / 75%:** from the second wave you may offer a ransom yourself (both sides share the limit of 2 offers). A bot attacker takes half your gold when its odds are poor (under 1.3 to 1), three quarters when fair (under 2 to 1), all of it only when strong and shaken (morale under 0.5); with no gold aboard it refuses (`botAcceptsOffer`, numbers `offerPoorRatio`, `offerFairRatio` in `boarding.json`). A refusal goes into the log.
- **STRIKE:** your capitulation. The first tap turns the button into SURE? for 3 s; the second strikes: they take your ship (`boardYield`, events `yielded` and `captured`), the end card says YOUR SHIP IS TAKEN, and after CONTINUE comes the defeat banner as before (a new start in port waits for saves, M6).
- **End cards:** THROWN BACK!, ROPES CUT! (your cutters set you free), THEY CAST OFF!, RANSOM PAID, YOUR SHIP IS TAKEN. The defeat banner no longer pops up over the screen: it waits for CONTINUE.
- **Animation:** their boarders (blue) cross to your deck, the clash is at your rail; the log speaks of your losses first (`WAVE 2: LOST 4, KILLED 9`, `YOU CUT 2 ROPES`, `THEY TAKE YOUR DECKS!`).

## Code
- `sim/`: `Parley.from` may be `defender`; `boardParley` from either side, `boardAnswer` by the side that did not offer; command `boardYield`; `yieldBoarding`; `botAcceptsOffer`; events `yielded`, `parleyRefused` (log lines `STRIKES`, `RANSOM REFUSED`). `world.boardingAutoDefence` is now false in Solo (kept for tests and the arena stays AUTO through `boardingManual`).
- `view/boardingPlan.ts`: the defender's sliders, items, presets, AUTO, answer, report lines; tests.
- `scenes/BoardingScreen.ts`: two modes; the demand card; STRIKE with confirmation. `SeaScene`: opens the screen for your defence too; the banner waits.

## Checks
956 tests; `npm run build`, `build:test`; headless Chrome (PC 1280 x 800, phone 844 x 390, with the real ship sheets): a brigantine grapples you, HOLD!, a wave, their demand (PAY / REFUSE), REFUSE and the next wave, STRIKE with SURE?, the end card, the banner after CONTINUE; a sloop thrown back on the phone. Arenas (90 min, M4e 4): seed 5150 - 22 contested grapples, 40 waves, captured 73%, repelled 14%, ransom 14% (1281 gold), warnings 0; seed 777 - 29 grapples, 55 waves, captured 90%, repelled 10%, warnings 0; RANSOM REFUSED lines 1 and 3.

## Next
M4e-5: animation and sound, veterancy, a phone pass, the 4 h arena (closes M4 too).
