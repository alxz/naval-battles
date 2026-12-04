# Idea D101: what a winner does with a surrendered ship (parked, D37; your question 4 Dec)

Seen: a pirate (almost no crew left) attacks a trader, the trader wins, the pirate strikes, the trader sails on.
First, what the code does today: any winner with `sailCrew + 4` men boards a struck ship within 2500 m. M4d-7 makes the STRUCK log line say whether the winner has those men (`TOO FEW` otherwise): a trader that lost many men in the fight probably cannot, and that is realistic. The test of this idea starts there.

## Options (small first versions first)
1. **Bounty (my pick, simple).** A ship under the black flag (a renegade or pirate) carries a price on its head, paid by the nearest port's nation when the captor reaches that port: gold per ship + per man (captives are handed to the governor: "hanged" is a message, not an animation). A trader that boards a struck pirate then earns more than the ship is worth (half value + bounty) and the navy bots get a reason to take pirates alive. One number in `boarding.json` and one line in the sale.
2. **Prize crew from the beaten crew (D64).** The trader keeps 5% of the beaten crew (exists) and may press the rest into service while it is short of men: it can refill its own crew from captives up to the full crew. Makes boarding a way to heal a fight.
3. **Ransom.** A struck pirate with gold offers its purse; the winner takes it and lets the ship go (no prize sale). The winner's bot picks the better of sale, bounty and ransom by value.
4. **Convoy (later).** A trader that cannot spare a prize crew calls the nearest friendly warship (a flag signal) to take the prize for a share: needs squadrons / sides (M4c).

## Suggested order
After the auction 2 step: bounty (1) with a log line, then captives refilling the crew (2). Ransom and convoy wait for M4c (sides).
