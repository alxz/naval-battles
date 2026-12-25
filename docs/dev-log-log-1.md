# LOG-1: a report of every fight, and three villages in the north of Hispaniola

25 December 2026, decision D163.

## Why
A bot lost at a village and the log only said how many men fell. Why did it go left? Did it believe the shout? Was its guess of the garrison wrong? To mend bots we must see their reasons. And the north of the largest island had no village at all.

## New idea: a record of decisions
In large games a computer opponent keeps a "journal of thoughts": with an order it writes why it chose it. So do ours now. A command of a bot or of the bosun has the field `mind`: who decided (`by`), one word of reason (`why`) and the number it looked at (`score`). **It has no effect on the fight**: the random numbers and formulas are the same (a test and an arena prove it).

## What is in a report
- what the attacker **knew** (the flag, about how many men) and what was **true** (the owner, the men, the watch on each road, the guns);
- the secret deeds and the plan: men, means, reason;
- every round: men, spirit, style, who chose it and why, the shout and whether it was true, the dice, the losses;
- the end. A bot that landed and did not dare is a report too: "the odds are poor".

A boarding is written the same way, by waves.

## Where it is
SAVE LOG writes one file as before. The reports stand at its very end under `REPORTS OF THE FIGHTS`. After the words comes one line `FIGHT-JSON {...}`: the same for a program. The arena and LAN write them too. The last 150 fights are kept (5000 in the headless arena); they survive a reload of the page.

## Counting in Python
`tools/fights.py` reads one log or a folder: `python3 tools/fights.py logs`, and `--text fights.txt` gathers the reports in words in a file of their own. It shows who wins, how often a shout is true, which reason of a choice brings luck, and how wrong the guesses are. Standard library only.

## LAN
The report grows on the host and is not sent while the fight goes on: it holds what a person must not know. When the fight is over everybody gets it in his log. From a browser the host takes a reason only from the bosun and only a word of the list.

## Three villages
Monte Cristi, Puerto Plata and Samaná on the north coast. The old villages did not move and keep their numbers; old saves load: the new villages join a career that is already going. Relief, lakes, farms and fields come with VB-2b: `vb-2-plan-ru.md`, section 11.

## Code
`sim/types/report.ts`, `sim/battleRecord.ts`, event `battleReport`, `view/battleReport.ts`, `view/arenaLog.ts`, `tools/fights.py`, `tools/maps/caribbean.json`. Tests: `view/battleReport.test.ts`.

## What the first arenas showed
Two arenas of 90 minutes, warnings 0. On the old map the log of the new code equals the old one line for line: the report has no effect on the fight. Nobody came to the new villages at first: bots go to the toll posts before all; so Puerto Plata and Samaná became posts (10 landings in 180 minutes, merchants pay toll there). Over three arenas the bots won **all** 23 storms of villages and went away without a fight 40 times: too careful, the first work for AI-1. Who believed the shout had the better style in 78% of the rounds, a blind guess 27%: the shout is perhaps too honest.
