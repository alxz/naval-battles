# Dev log MIS-1: three special jobs (25 Dec 2026)

They stand on the port board under the common jobs, in about six ports of ten, new every game day, in Career, Solo and LAN.

| Job | What to do | What is different |
|---|---|---|
| **RUN THE BLOCKADE** | reach the safe water of a port | two warships watch it and hunt you: night without lanterns, fog, wind |
| **TAKE HIM ALIVE** | board and take the ship yourself | sunk or taken by another: no pay |
| **RELIEVE A VILLAGE** | be there before a set hour | fight at sea or on the walls |

## The relief
The raider sails off the village till the hour (GOALS shows it), then goes for the pier and looks at nobody until somebody fires on him. Fight him at sea, or lie at the pier: the elder gives you the command, and **+5 MEN FROM SHIP** takes your own men to the walls (the survivors come back). Fallen: lost. Held without you: no pay.

## New idea: the ships of a job do not come out of thin air
They are real warships of the sea that no captain sees (farther than 1500 m); they are sent there and go home after the job. No fitting ships, no job on the board.

## Minor decisions
1. They are enemies of the captain of the job only, and fighting them does not hurt his name. 2. The smallest fitting ships are taken: a sloop must have a chance. 3. No landing within 8 minutes after the hour: the village is saved. 4. In LAN two captains with one job meet the same ships; the first is paid. 5. Numbers in `data/missions.json`. 6. Made before CR-1 at the developer's wish.

## Checks
`missions.test.ts` (the real map), `villageCaptain.test.ts`; screens on PC and phone. **Not checked:** the balance in live play; a relief on two live LAN screens.
