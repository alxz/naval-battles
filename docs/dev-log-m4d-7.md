# Dev log M4d-7 (4 Dec 2026)

Version `M4d 7`, 860 tests. Your M4d-6 test (logs 1838 / 1849): double click works.

- **Aim a little far:** the double tap sets the elevation for 1.08 x the distance (`AIM_OVERSHOOT`, capped at the maximum): more accurate.
- **Phone fire buttons:** L / R / B / S are no longer on the phone screen; they appear in the same places, fainter (alpha 0.6), while a visible enemy is within 700 m and for 4 s after (`TouchControls.setFireShown`, `FIRE_BUTTONS_RANGE_M`). The long press for the shot menu lives on them, so it is available in contact only.
- **Lifeboats (your sunk sloop, no boat):** the old rule gave 5% of the crew (a sloop with 10 men left: 0), minimum 2. Now 25% of the crew, at most 12 men (`maxMen`), minimum 2.
- **STRUCK log line** now says how many men the winner has and how many it needs to board (`TOO FEW`).
- Question about a trader leaving a struck pirate: the idea file `docs/world-ideas-mercy-bounty-*.md` (D101, parked).
