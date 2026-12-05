# Proposal D102 / D103: a boarding scene in Solo and a splash screen (5 Dec 2026)

Status: **proposal**, waiting for the developer. Not in the started M4d (D37); proposed as a small milestone **M4e "The face of the game"** after the responsive windows. Mock-ups: `docs/art/mock-boarding.png`, `docs/art/mock-splash.png`. Full text in Russian: `ui-proposal-boarding-splash-ru.md`.

## Part 1. Boarding (D102)
Now: boarding follows the rules (D93), but the player only watches. Known games use three devices: show the fight (Sid Meier's Pirates! crews fight behind the captains' duel; Windrose, AC IV go to the deck), short decisions per round (Naval Action: Attack / Defend / Brace / muskets, a feint), skill (Pirates! fencing).
- **A. A living deck (show only):** camera closes in on the locked pair; grappling hooks, ropes, tiny crew figures (red ours, blue theirs; one = 3-5 men), falling figures for losses, musket smoke, steel sounds; a tug-of-war strength bar, men counts, ROUND n/6; white flag or cut ropes at the end. No rule change. 1 step.
- **B. Captain's orders (recommended with A):** each 2 s round one order of three: ATTACK beats VOLLEY, VOLLEY beats DEFEND, DEFEND beats ATTACK; winner × 1.25, loser × 0.8 (data). No input = last order (the game never waits). Bots pick too, before seeing yours, by character from the seed and the world RNG; the enemy's last order is shown. Grape on the deck before boarding: +10% in round 1. Command `boardOrder`, pure `orderFactor` with a test; the arena tests the balance. 1-2 steps; on a phone three big buttons where the fire buttons were.
- **C. Captains' duel (later):** three strokes high / middle / low against the enemy's; skill, not tactics; 2-3 steps of art. Parked.
- **Recommendation:** A, then B.

## Part 2. Splash screen (D103)
A living sunset sea with a pirate sloop and a distant trader, gulls; `NAVAL-BATTLES`, `CARIBBEAN 1650-1720`; a plate: "You are the captain of a pirate sloop. Read the wind, fire broadsides, board and take ships, sell prizes in port. Goal: the most gold and the most ships sunk or taken."; buttons `TO BATTLE!` (Solo), `ARENA`, `HOW` (one screen of controls); `A GAME BY ALEXEYZ`, version; blinking `TAP TO SET SAIL` (the first tap also unlocks iOS audio); waves and gulls sound. `scenes/TitleScene.ts` first, `view/titleLayout.ts` (pure, tested, responsive). English text like the rest of the UI. 1 step.

## Questions
1. Boarding: A, A+B (recommended), other; keep C as an idea? 2. Splash: text and buttons OK, English OK? 3. Place: M4e after responsive windows, or right after auction 2.
