# FIX-1: a captain in a taken caravel

26 December 2026, decision D169. Reason: the log of the developer, 26 Dec 00:44.

## What the log showed
1. **`FRAME ERROR ... reading 'wait'`** a second after the player moved to a caravel. Once a second the caravans list the traders; a caravel looks like one, but a captain has no bot. The step failed once a second: a jerk, and the events of that step (sounds, messages, hits on the screen) were lost. Older than VB-2c; true for every taken caravel or fluyt.
2. **"YOU sunk by YOU".** The caravel was nearly shot to pieces and leaked from the player's own balls. The prize window did not say so; 21 seconds later she went down with the captain and his job.

## What changed
- The caravans list only ships with a bot.
- The prize window says in red `SHE SINKS IN ~20 S! HULL 5%, YOURS 60%` at TAKE and SEND AS PRIZE. `sinksIn` in `sim/wounds.ts` foretells it by the rules of the leak itself, with the men who go over. The rules of leaks are the same; the choice stays with the player.
- The log says "her own leak or fire" (`BY_OWN_WOUNDS`).
