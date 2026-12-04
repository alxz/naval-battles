# Plan v0.7 update: M4 "Boarding and Capture" (3 Dec 2026, version M4 8)

To be folded into `naval-game-plan-v0.7-en.md` later; until then this file is the truth for section 4.7, the M4 checklist and D92-D97.

## 4.7 Capture and boarding (as built)
- **Surrender (D92):** a bot ship strikes its colours after losing men (chance 0 at 40% crew, 1 at 20%, times trader, black flag, poor odds, fear; a sound hull holds on); a hopeless trader strikes to a black flag within 300 m. Struck: sails down, no fire, white flag, re-hoists after 90 s with no captor within 500 m.
- **Boarding (D93):** command `board` within 15 m hull gap and 5 m/s; ships locked; 2 s rounds (up to 6), losses = 0.12 x the other side's power, defender x1.1, a beaten crew x0.7; captured when the defender strikes or has no men; repelled at 25% crew or half the boarders lost, 30 s wait. Player: G or the BOARD button. Bots: struck enemies; pirates also slow weak ones and hurt traders (hull <= 60%, within 320 m).
- **After a capture (D94):** plunder gold and cargo, 5% of the beaten crew join (D64), then four choices: take the ship (old ship sold for half its value), send as prize (prize crew, sold for half the value in any port, lost after 15 min, can be retaken; -10% per own hit beyond 2 in 10 s), sink (salvage 5% value and 1% crew), let go.
- **Lifeboats (D84):** 5% of a sunk crew row away; a ship within 30 m takes them aboard.
- Solo: bots in a new battle 6-8; GOLD / SHIP line; boarding win / repelled messages 10 s.

## M4 checklist
- Done: D92, D93, D94, D84 first version, player side, take the ship, final screens, log counters.
- Result of the 4 h arena (seed 5150): warnings 0; 67 captures; 0 repelled (open); traders struck 64% of lost fights (target 40-60%, caravel 82%); prizes 26 sold, 25 retaken.
- M4-9 (4 Dec): caravel class factor 0.35 and bold pirates; repelled boardings now occur (4 of 106 on three 90 min seeds), caravel 55-67%. Open: sloop / brigantine strike rate too high; bots do not rescue lifeboats (proposal in `dev-log-m4-7.md`).

## Decisions
- D92-D95 confirmed 2 Dec. D96 (boarding parties) parked. D97 (Solo sides Pirate / Renegade / Navy) and the M4c roadmap wait for your yes or no (`docs/solo-roadmap-en.md`).
- M4-10 (4 Dec): strikes in a boarding only when losing; bold pirates at 0.9 x; 19 of 139 boardings repelled on three 90 min seeds. Decisions 4 Dec: M4c yes (sides first), "slaves" -> "captives", port rule unchanged. D98 proposed (`ui-proposal-mobile-messages-en.md`).
