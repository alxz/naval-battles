# Idea: the own ship on the browser's own clock (client-side prediction) (10 Dec 2026, parked, D37)

Why: after MP 8 the traffic is small and the picture is smooth in theory, but the ship you steer is still drawn 70-130 ms behind the host (the snapshot buffer) and your rudder order needs a round trip plus the buffer before you see it. In the best games of this kind (and in every action game with a host) the player's own vehicle is not drawn from the buffer: the browser moves it at once by the same rules, and corrects it softly when the host's answer differs.

## First version (proposal, one step)

1. The browser keeps the host's own ship state (from the newest snapshot, not from the buffer) and steps it with `sim/step.ts` `stepShip` (the same function: wind, sails, rudder, speed) for the time that passed since that snapshot, using the orders it has sent since (`setRudder`, `setSails`: they are "set to this value" orders, so the last of each is enough). No bots, no guns, no boarding on the browser.
2. The screen draws the own ship (and the camera follows it) from this prediction; the other ships from the buffer as now.
3. The host numbers the orders of a captain (`seq`) and writes the last number it used into the snapshot (`ack`); the browser throws away what the host has already used.
4. When a snapshot comes, the browser compares its own ship at the host's tick with the host's one: a small error (under 2 m) is slid away over 200 ms; a big one (a collision, grounding, a boarding lock, a respawn) is taken at once.
5. Land: the same `touchesLand` check as the host, so the ship does not sail over an island in the picture and jump back.

## Risks and what to measure first

- Collisions with ships and the shore guns' effects are only known to the host: expect small jumps at a collision. Accept.
- A boarded or aground ship: no prediction (the state comes from the host).
- Do it only if the MP 8 counters (`late snapshots ...`) say the rest of the picture is smooth and the developer still feels the steering lag.

## Not the same as

Running the whole sim on the browser (all bots, deterministic lockstep): much bigger, breaks as soon as a number differs; not for this game's scale.
