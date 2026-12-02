# Dev log M3b 3s (2 Dec 2026): a siege is given up

Source: the 4 h log `naval-arena-log-2026-12-02-1438.txt`, analysis in `docs/bot-analysis-4h-en.md`.

## Change
- A hunter that has waited outside a port for the same enemy for `siegeSeconds` (240) gives it up: `bot.ignore` for `siegeIgnoreSeconds` (600). `chooseTargets` skips that enemy, the bot goes back to its cruise. `SIEGE:` log line and a `sieges given up` count in the summary. Numbers in `data/bots.json`, events type `siegeEnded`.
- Test `sim/siege3s.test.ts` (limits, an ignored enemy is not picked again).

## Result (arena 120 min, seed 5150)
Warnings 0, 4 sieges given up. Stays over 10 min inside a safe water did not go away (6 before, 6 after): several hunters take turns at the same trader, and in Santiago two caravels bounce off each other for 20 min inside the round bay (dozens of `collision:` lines at 60-250 m from the port). So the jam is a harbour-shape and traffic problem, not only a waiting problem.

## Not done
Retreat threshold by speed and retreat-port choice by arrival time: the data does not say which way it should go (frigates and fluyts die on the run, but a faster enemy kills a runner anyway); needs an A/B arena run first. Next: 3t, the map (Havana wider to the east and oval, the same for Santiago), where the traffic jam really sits.
