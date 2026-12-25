# Dev log VB-2a: two tempos of a storm (25 Dec 2026)

Before the battle there are two big buttons: **QUICK STORM** (red, over the field, key Q): the bosun leads the whole storm in 15-25 seconds; **PLAN >**: everything as before. Under QUICK STORM: how many men he takes and the odds (GOOD, EVEN, BAD).

Stop him at any moment: STOP stands where READY was (while men fight, at the lower right of the field); choosing a style also gives you the command. In a battle of your own the button BOSUN hands it to him.

What he does: 1.6 men for each defender he guesses, most by the gate (where a spy has looked: at the thinnest watch), a powder keg for a gate, axes for the rest; three times of four he believes their shout; at the strong house terms first, then the storm; back to the boats with fewer than half their number.

Measured on hundreds of storms, bosun / a good plan: hamlets 100% / 100%, pirates 100% / 100% (4-12% more men lost), garrisons of 25-35 92-93% / 100%, a garrison of 60 91% / 96%. That is the rule of the plan: a little worse than a good plan, no punishment.

**Idea: a helper who presses the same buttons.** The bosun is not a rule of the game: `view/bosun.ts` reads only what the captain sees (`AssaultView`) and sends the captain's own commands. The LAN host knows nothing about him.

Minor decisions: only for your own storm (the elder keeps the defence); he does not touch your remembered plan; the fight is shown 1.5 times faster while he leads; secret deeds may come first; numbers in `data/assault.json`, `bosun`.

Next in VB-2: b) a hidden way, c) siege, d) villagers, e) each village with its own ground.
